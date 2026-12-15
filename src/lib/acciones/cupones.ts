"use server";

// Server Actions de cupones. El admin los carga y los pausa con su sesión (RLS + validar_cupon + auditoría
// en la base). El canje lo hace el responsable verificado del lugar o un admin: se llama a canjear_cupon()
// con la clave secreta indicando quién canjea, y la función vuelve a comprobar el permiso.
// La entrega al votar NO está acá: está en acciones/votar.ts.
// IMPORTANTE: mientras ajustes_cupones.cupones_activos sea false no se entrega ni se muestra nada.

import { updateTag } from "next/cache";
import { adminParaAccion, esUuid, falloBase, usuarioParaAccion } from "@/lib/acciones/comun";
import { normalizarCodigo } from "@/lib/cupones";
import { TAG_CUPONES } from "@/lib/datos/cupones";
import { exito, fallo, type CodigoErrorComun, type Fallo, type Resultado } from "@/lib/resultado";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { EstadoCupon } from "@/lib/tipos";
import { esquemaCambioEstado, esquemaCupon } from "@/lib/validacion/cupon";

export type CodigoErrorCanje = CodigoErrorComun | "no_existe" | "ya_usado" | "vencido" | "suspendido" | "no_responsable";

function capturar(contexto: string, e: unknown): Fallo<"error"> {
  console.error(`[cupones] ${contexto}:`, e instanceof Error ? e.message : e);
  return fallo("error", "Algo salió mal. Probá de nuevo.");
}

/** Errores de la tabla cupones y de validar_cupon (los textos 22023 los escribe nuestra base). */
function falloCupon(error: { code?: string; message?: string }, contexto: string): Fallo<CodigoErrorComun> {
  if (error.code === "22023" && error.message) return fallo("datos_invalidos", error.message);
  if (error.code === "23505") return fallo("datos_invalidos", "Ese lugar ya tiene un cupón activo. Pausalo o finalizalo antes.");
  if (error.code === "23503") return fallo("datos_invalidos", "El lugar no existe.");
  if (error.code === "23514") return fallo("datos_invalidos", "Revisá las fechas, el tope y los textos del cupón.");
  if (error.code === "P0001") return fallo("datos_invalidos", error.message ?? "No se pudo guardar el cupón.");
  return falloBase(error, contexto);
}

// ---------------------------------------------------------------------------
// Admin: alta, edición y estado
// ---------------------------------------------------------------------------

/**
 * Crea un cupón (queda en borrador) o edita uno (`datos.id`). Con códigos ya entregados la base solo deja
 * subir el tope: texto, fechas y lugar son inmutables. Se activa con cambiarEstadoCupon().
 */
export async function guardarCupon(datos: unknown): Promise<Resultado<{ id: string }>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;

    const parsed = esquemaCupon.safeParse(datos);
    if (!parsed.success) {
      const campos: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const clave = String(issue.path[0] ?? "general");
        if (!(clave in campos)) campos[clave] = issue.message;
      }
      return fallo("datos_invalidos", Object.values(campos)[0] ?? "Revisá los datos del cupón.", campos);
    }
    const v = parsed.data;
    const supabase = await crearClienteServidor();

    const fila = {
      lugar_id: v.lugarId,
      titulo: v.titulo,
      condiciones: v.condiciones,
      desde: v.desde,
      hasta: v.hasta,
      canje_hasta: v.canjeHasta,
      tope: v.tope,
      pedido_por: v.pedidoPor,
    };

    if (v.id) {
      const { data, error } = await supabase.from("cupones").update(fila).eq("id", v.id).select("id").maybeSingle();
      if (error) return falloCupon(error, "guardarCupon (editar)");
      if (!data) return fallo("no_encontrado", "El cupón no existe.");
      updateTag(TAG_CUPONES);
      return exito({ id: data.id as string }, "Cupón guardado.");
    }

    const { data, error } = await supabase
      .from("cupones")
      .insert({ ...fila, estado: "borrador", creado_por: admin.id })
      .select("id")
      .single();
    if (error) return falloCupon(error, "guardarCupon (crear)");
    updateTag(TAG_CUPONES);
    return exito({ id: data.id as string }, "Cupón creado como borrador. Activalo cuando el local lo confirme.");
  } catch (e) {
    return capturar("guardarCupon", e);
  }
}

/**
 * Activa, pausa o finaliza un cupón. Pausar deja de entregar (los códigos ya entregados siguen valiendo).
 * Finalizar es definitivo. Un lugar solo puede tener un cupón activo. Aunque se active, nada se entrega ni se
 * muestra mientras cupones_activos sea false.
 */
export async function cambiarEstadoCupon(id: string, estado: Exclude<EstadoCupon, "borrador">): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    const parsed = esquemaCambioEstado.safeParse({ id, estado });
    if (!parsed.success) return fallo("datos_invalidos", "Datos inválidos.");

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.from("cupones").update({ estado: parsed.data.estado }).eq("id", parsed.data.id).select("id").maybeSingle();
    if (error) return falloCupon(error, "cambiarEstadoCupon");
    if (!data) return fallo("no_encontrado", "El cupón no existe.");

    updateTag(TAG_CUPONES);
    const mensajes = { activo: "Cupón activado.", pausado: "Cupón pausado: no se entregan más códigos.", finalizado: "Cupón finalizado." } as const;
    return exito(null, mensajes[parsed.data.estado]);
  } catch (e) {
    return capturar("cambiarEstadoCupon", e);
  }
}

// ---------------------------------------------------------------------------
// Canje
// ---------------------------------------------------------------------------

type RespuestaCanje = {
  resultado: "ok" | "no_existe" | "ya_usado" | "vencido" | "suspendido" | "no_responsable" | "limite";
  titulo?: string;
  usado_en?: string;
};

/**
 * Marca un código como usado. Lo pueden hacer el responsable verificado de ESE lugar o un admin.
 * 30 intentos por día y por persona. "no_existe" también cuando el código es de otro lugar (no se revela).
 * Se canjea una sola vez, aunque lleguen dos pedidos a la vez.
 */
export async function canjearCupon(
  codigo: string,
  lugarId: string,
): Promise<Resultado<{ titulo: string; usadoEn: string }, CodigoErrorCanje>> {
  try {
    const usuario = await usuarioParaAccion({ exigirConsentimiento: false });
    if ("ok" in usuario) return usuario;
    if (!esUuid(lugarId)) return fallo("datos_invalidos", "No pudimos identificar el lugar. Recargá la página.");

    // Lo evidentemente inválido ni llega a la base.
    const normalizado = normalizarCodigo(codigo);
    if (!normalizado) return fallo("no_existe", "Ese código no existe. Revisalo: tiene 8 letras y números (sin 0, O, 1 ni I).");

    const { data, error } = await crearClienteAdmin().rpc("canjear_cupon", {
      p_codigo: normalizado,
      p_lugar: lugarId,
      p_actor: usuario.id,
    });
    if (error) {
      console.error("[cupones] canjear_cupon:", error.code, error.message);
      return fallo("error", "No pudimos comprobar el código. Probá de nuevo en un rato.");
    }

    const r = data as RespuestaCanje;
    switch (r.resultado) {
      case "ok":
        return exito({ titulo: r.titulo ?? "", usadoEn: r.usado_en ?? new Date().toISOString() }, "Código canjeado.");
      case "no_existe":
        return fallo("no_existe", "Ese código no existe para este lugar.");
      case "ya_usado":
        return fallo("ya_usado", "Ese código ya fue canjeado.");
      case "vencido":
        return fallo("vencido", "Ese código venció.");
      case "suspendido":
        return fallo("suspendido", "Ese código está suspendido y no se puede canjear.");
      case "no_responsable":
        return fallo("no_responsable", "Solo el responsable verificado del lugar puede canjear códigos.");
      case "limite":
        return fallo("limite", "Hiciste demasiados intentos hoy. Probá de nuevo mañana.");
      default:
        console.error("[cupones] Respuesta inesperada de canjear_cupon:", r);
        return fallo("error", "No pudimos comprobar el código. Probá de nuevo en un rato.");
    }
  } catch (e) {
    return capturar("canjearCupon", e);
  }
}

/** Solo admin: deshace un canje marcado por error. */
export async function deshacerCanje(codigoId: string): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(codigoId)) return fallo("datos_invalidos", "Datos inválidos.");

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.rpc("deshacer_canje", { p_codigo_id: codigoId });
    if (error) {
      if (error.code === "P0002") return fallo("no_encontrado", "El código no existe.");
      return falloBase(error, "deshacerCanje");
    }
    if ((data as { resultado: string }).resultado === "no_usado") return fallo("datos_invalidos", "Ese código no estaba canjeado.");
    return exito(null, "Canje deshecho: el código vuelve a estar vigente.");
  } catch (e) {
    return capturar("deshacerCanje", e);
  }
}
