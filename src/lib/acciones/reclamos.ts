"use server";

// Reclamar un lugar y proponer ediciones del responsable verificado.
// Todo se escribe con el cliente CON SESIÓN (RLS + validar_solicitud de la migración 16) y queda
// 'pendiente': nada se publica solo. Un admin lo resuelve con resolver_solicitud() (admin-revision.ts).
// El contacto del reclamo lo ve solo el admin y se anula 30 días después de resolver (aplicar_retencion).

import { refresh } from "next/cache";
import { auditar } from "@/lib/acciones/auditoria";
import { esErrorDeInfraestructura, esUuid, falloBase, usuarioParaAccion } from "@/lib/acciones/comun";
import { consumirCupoDiario, devolverCupoDiario } from "@/lib/acciones/limites";
import { leerReclamable } from "@/lib/datos/reclamable";
import { exito, fallo, type CodigoErrorComun, type Fallo, type Resultado } from "@/lib/resultado";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { HorarioTramo } from "@/lib/tipos";
import { esquemaCambiosDueno, esquemaReclamo, normalizarHorarios } from "@/lib/validacion/reclamo";

export type { DatosReclamo, RelacionReclamo } from "@/lib/validacion/reclamo";
export type { HorarioTramo } from "@/lib/tipos";

const RECLAMOS_POR_DIA = 3;
const RECLAMOS_POR_DIA_IP = 10;
const EDICIONES_POR_DIA = 5;
const EDICIONES_POR_DIA_IP = 20;

const MENSAJE_NO_VERIFICABLE = "No pudimos comprobar tus límites de uso. Probá de nuevo en un rato.";
const MENSAJE_NO_RECLAMABLE = "Este lugar no se puede reclamar: es un espacio público o no es un comercio.";
const MENSAJE_PENDIENTES = "Tenés demasiadas solicitudes pendientes. Esperá a que las revisemos.";

export type CodigoReclamo = CodigoErrorComun | "ya_verificado" | "no_reclamable" | "duplicado" | "cuenta_nueva";
export type CodigoEdicion = CodigoErrorComun | "no_responsable" | "sin_cambios" | "duplicado";

/** Cambios que puede pedir el responsable verificado (una clave presente reemplaza el valor actual). */
export type CambiosDueno = Partial<{
  telefono: string;
  whatsapp: string;
  instagram: string;
  web: string;
  horario_nota: string;
  horarios: HorarioTramo[];
}>;

function camposDe(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const issue of issues) {
    const clave = String(issue.path[0] ?? "general");
    if (!(clave in campos)) campos[clave] = issue.message;
  }
  return campos;
}

/** Errores de los triggers de la migración 16 (los textos de la base son aptos para mostrar). */
function mapearErrorSolicitud(error: { code?: string; message?: string }, contexto: string): Fallo<CodigoReclamo> {
  const mensaje = error.message ?? "";
  if (error.code === "P0001") {
    if (mensaje.includes("muy nueva")) return fallo("cuenta_nueva", "Tu cuenta es muy nueva para enviar solicitudes. Probá de nuevo más tarde.");
    if (mensaje.includes("ya tiene un responsable")) return fallo("ya_verificado", "Este lugar ya tiene un responsable verificado. Si es un error, escribinos desde Contacto.");
    if (mensaje.includes("no se puede reclamar")) return fallo("no_reclamable", MENSAJE_NO_RECLAMABLE);
    if (mensaje.includes("pendientes")) return fallo("limite", MENSAJE_PENDIENTES);
    if (mensaje.includes("Términos")) return fallo("sin_consentimiento", "Antes de seguir, aceptá los Términos y confirmá que tenés 18 años o más.");
  }
  if (error.code === "22023") return fallo("datos_invalidos", mensaje || "Hay datos con un formato inválido.");
  if (error.code === "23505") return fallo("duplicado", "Ya tenés una solicitud igual esperando revisión.");
  return falloBase(error, contexto);
}

// ---------------------------------------------------------------------------
// Reclamar un lugar ("¿Es tu lugar?")
// ---------------------------------------------------------------------------
export async function solicitarReclamo(datos: unknown): Promise<Resultado<{ id: string }, CodigoReclamo>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;

    // Honeypot: un robot completa el campo oculto. Se responde "bien" sin guardar nada.
    const trampa = typeof datos === "object" && datos !== null ? (datos as { trampa?: unknown }).trampa : undefined;
    if (typeof trampa === "string" && trampa.trim() !== "") {
      return exito({ id: crypto.randomUUID() }, "¡Gracias! Recibimos tu solicitud.");
    }

    const analisis = esquemaReclamo.safeParse(datos);
    if (!analisis.success) return fallo("datos_invalidos", "Revisá los datos marcados.", camposDe(analisis.error.issues));
    const d = analisis.data;

    const supabase = await crearClienteServidor();

    const { data: lugar, error: errorLugar } = await supabase
      .from("lugares")
      .select("id, slug, verificado_en")
      .eq("id", d.lugarId)
      .eq("estado", "aprobado")
      .maybeSingle();
    if (errorLugar) return falloBase(errorLugar, "Leer lugar del reclamo");
    if (!lugar) return fallo("no_encontrado", "Ese lugar ya no está publicado.");
    if ((lugar as { verificado_en: string | null }).verificado_en) {
      return fallo("ya_verificado", "Este lugar ya tiene un responsable verificado. Si es un error, escribinos desde Contacto.");
    }

    const reclamable = await leerReclamable(supabase, d.lugarId, (lugar as { slug: string }).slug);
    if (reclamable === null) return fallo("error", "No pudimos enviar tu solicitud. Probá de nuevo en un rato.");
    if (!reclamable) return fallo("no_reclamable", MENSAJE_NO_RECLAMABLE);

    const { data: abierta } = await supabase
      .from("solicitudes_lugar")
      .select("id")
      .eq("lugar_id", d.lugarId)
      .eq("usuario_id", usuario.id)
      .eq("tipo", "reclamo")
      .eq("estado", "pendiente")
      .maybeSingle();
    if (abierta) return fallo("duplicado", "Ya enviaste un reclamo de este lugar. Lo estamos revisando.");

    const cupo = await consumirCupoDiario("reclamo", usuario.id, RECLAMOS_POR_DIA, RECLAMOS_POR_DIA_IP);
    if (cupo === "excedido") return fallo("limite", "Hoy ya enviaste varios reclamos. Probá de nuevo mañana.");
    if (cupo === "error") return fallo("error", MENSAJE_NO_VERIFICABLE);

    const { data, error } = await supabase
      .from("solicitudes_lugar")
      .insert({
        lugar_id: d.lugarId,
        usuario_id: usuario.id,
        tipo: "reclamo",
        relacion: d.relacion,
        mensaje: d.mensaje,
        contacto: d.contacto,
        prueba: d.prueba ?? null,
        cambios: {},
      })
      .select("id")
      .single();
    if (error || !data) {
      if (esErrorDeInfraestructura(error)) await devolverCupoDiario("reclamo", usuario.id);
      return mapearErrorSolicitud(error ?? {}, "Insertar reclamo");
    }

    const id = (data as { id: string }).id;
    // Sin el contacto: la auditoría no guarda datos personales.
    await auditar(usuario.id, "reclamo.solicitar", "solicitudes_lugar", id, { lugar_id: d.lugarId, relacion: d.relacion });
    refresh();
    return exito({ id }, "Recibimos tu solicitud. Te escribimos al contacto que dejaste para verificarla.");
  } catch (e) {
    console.error("[reclamos] solicitarReclamo:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos enviar tu solicitud. Probá de nuevo en un rato.");
  }
}

// ---------------------------------------------------------------------------
// Edición del responsable verificado (siempre queda pendiente de moderación)
// ---------------------------------------------------------------------------
export async function proponerEdicionLugar(lugarId: string, cambios: unknown): Promise<Resultado<{ id: string }, CodigoEdicion>> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;
    if (!esUuid(lugarId)) return fallo("datos_invalidos", "Lugar inválido.");

    const analisis = esquemaCambiosDueno.safeParse(cambios);
    if (!analisis.success) return fallo("datos_invalidos", "Revisá los datos marcados.", camposDe(analisis.error.issues));
    const pedido = analisis.data;

    const supabase = await crearClienteServidor();

    // Solo el responsable verificado de ese lugar (la base lo vuelve a exigir para horarios).
    const { data: responsable } = await supabase
      .from("lugar_responsables")
      .select("rol")
      .eq("lugar_id", lugarId)
      .eq("usuario_id", usuario.id)
      .maybeSingle();
    if (!responsable) return fallo("no_responsable", "Solo la persona responsable verificada de este lugar puede proponer cambios.");

    const [{ data: lugar, error: errorLugar }, { data: tramos }] = await Promise.all([
      supabase.from("lugares").select("telefono, whatsapp, instagram, web, horario_nota").eq("id", lugarId).eq("estado", "aprobado").maybeSingle(),
      supabase.from("horarios_lugar").select("dia, abre, cierra").eq("lugar_id", lugarId),
    ]);
    if (errorLugar) return falloBase(errorLugar, "Leer lugar de la edición");
    if (!lugar) return fallo("no_encontrado", "Ese lugar ya no está publicado.");
    const actual = lugar as { telefono: string | null; whatsapp: string | null; instagram: string | null; web: string | null; horario_nota: string | null };

    // Solo viajan los campos que de verdad cambian.
    const aEnviar: Record<string, unknown> = {};
    for (const clave of ["telefono", "whatsapp", "instagram", "web"] as const) {
      const nuevo = pedido[clave];
      if (nuevo !== undefined && nuevo !== (actual[clave] ?? "")) aEnviar[clave] = nuevo;
    }
    if (pedido.horario_nota !== undefined && pedido.horario_nota !== (actual.horario_nota ?? "")) aEnviar.horario_nota = pedido.horario_nota;
    if (pedido.horarios !== undefined) {
      const nuevos = normalizarHorarios(pedido.horarios as HorarioTramo[]);
      const hoy = normalizarHorarios(
        ((tramos ?? []) as { dia: number; abre: string; cierra: string }[]).map((t) => ({
          dia: t.dia as HorarioTramo["dia"],
          abre: t.abre.slice(0, 5),
          cierra: t.cierra.slice(0, 5),
        })),
      );
      if (JSON.stringify(nuevos) !== JSON.stringify(hoy)) aEnviar.horarios = nuevos;
    }
    if (Object.keys(aEnviar).length === 0) return fallo("sin_cambios", "No hay cambios respecto de lo que ya figura en la ficha.");

    const { data: abierta } = await supabase
      .from("solicitudes_lugar")
      .select("id")
      .eq("lugar_id", lugarId)
      .eq("usuario_id", usuario.id)
      .eq("tipo", "correccion")
      .eq("estado", "pendiente")
      .maybeSingle();
    if (abierta) return fallo("duplicado", "Ya tenés un cambio esperando revisión para este lugar. Cuando lo revisemos podés proponer otro.");

    const cupo = await consumirCupoDiario("edicion", usuario.id, EDICIONES_POR_DIA, EDICIONES_POR_DIA_IP);
    if (cupo === "excedido") return fallo("limite", "Hoy ya propusiste varios cambios. Probá de nuevo mañana.");
    if (cupo === "error") return fallo("error", MENSAJE_NO_VERIFICABLE);

    const { data, error } = await supabase
      .from("solicitudes_lugar")
      .insert({
        lugar_id: lugarId,
        usuario_id: usuario.id,
        tipo: "correccion",
        mensaje: `Edición propuesta por el responsable verificado. Campos: ${Object.keys(aEnviar).join(", ")}.`,
        cambios: aEnviar,
      })
      .select("id")
      .single();
    if (error || !data) {
      if (esErrorDeInfraestructura(error)) await devolverCupoDiario("edicion", usuario.id);
      const f = mapearErrorSolicitud(error ?? {}, "Insertar edición");
      // "ya_verificado" / "cuenta_nueva" no aplican a una edición: se muestran como datos inválidos.
      if (f.codigo === "ya_verificado" || f.codigo === "cuenta_nueva") return fallo("datos_invalidos", f.mensaje);
      return f as Fallo<CodigoEdicion>;
    }

    const id = (data as { id: string }).id;
    await auditar(usuario.id, "edicion.proponer", "solicitudes_lugar", id, { lugar_id: lugarId, campos: Object.keys(aEnviar) });
    refresh();
    return exito({ id }, "Recibimos tus cambios. Se publican cuando los revisemos.");
  } catch (e) {
    console.error("[reclamos] proponerEdicionLugar:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos enviar tus cambios. Probá de nuevo en un rato.");
  }
}
