"use server";

// Server Actions del panel admin. Cada una:
//   1. Exige admin (adminParaAccion: sesión + email en ADMIN_EMAILS + rol en la base).
//   2. Escribe con el cliente CON SESIÓN del admin: la RLS vuelve a chequear es_admin().
//   3. Invalida la caché con updateTag (el admin ve el cambio al instante).
//   4. Devuelve un Resultado tipado; nunca lanza hacia la UI.

import { updateTag } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { adminParaAccion, esUuid, falloBase, limpiarTexto, slugificar, sufijoAzar, textoOpcional } from "@/lib/acciones/comun";
import { TAG_CATEGORIAS } from "@/lib/datos/categorias";
import { TAG_TEMPORADA } from "@/lib/datos/temporada";
import { TAG_RANKINGS } from "@/lib/datos/ranking";
import { TAG_LUGARES, tagLugar } from "@/lib/datos/lugares";
import { BUCKET_FOTOS, BUCKET_FOTOS_PENDIENTES } from "@/lib/datos/mapeos";
import { auditar } from "@/lib/acciones/auditoria";
import { despacharTrasModerar } from "@/lib/correo/tras-moderar";
import { esEtiqueta, type HorarioTramo } from "@/lib/tipos";
import { esquemaCambiosDueno, normalizarHorarios } from "@/lib/validacion/reclamo";
import { exito, fallo, type CodigoErrorComun, type Resultado } from "@/lib/resultado";

type Decision = "aprobado" | "rechazado";
const esDecision = (d: unknown): d is Decision => d === "aprobado" || d === "rechazado";
const URL_IMAGEN = /^(\/[\w\-./]+|https:\/\/[^\s]+)$/;

function invalidarLugar(slug?: string | null) {
  updateTag(TAG_LUGARES);
  updateTag(TAG_RANKINGS);
  if (slug) updateTag(tagLugar(slug));
}

function capturar(contexto: string, e: unknown) {
  console.error(`[admin] ${contexto}:`, e instanceof Error ? e.message : e);
  return fallo("error", "Algo salió mal. Probá de nuevo.");
}

// ---------------------------------------------------------------------------
// Lugares
// ---------------------------------------------------------------------------
/**
 * Aprueba o rechaza un lugar propuesto. Al aprobar, también aprueba sus
 * categorías pendientes; al rechazar, las rechaza (el motivo es obligatorio y
 * lo ve la persona en Mi cuenta).
 */
export async function moderarLugar(lugarId: string, decision: Decision, motivo?: string): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(lugarId) || !esDecision(decision)) return fallo("datos_invalidos", "Datos inválidos.");
    const motivoLimpio = textoOpcional(motivo, 300);
    if (decision === "rechazado" && !motivoLimpio) {
      return fallo("datos_invalidos", "Escribí el motivo del rechazo.", { motivo: "Escribí el motivo del rechazo." });
    }

    const supabase = await crearClienteServidor();
    const ahora = new Date().toISOString();
    const { data, error } = await supabase
      .from("lugares")
      .update({
        estado: decision,
        motivo_rechazo: decision === "rechazado" ? motivoLimpio : null,
        revisado_por: admin.id,
        revisado_en: ahora,
      })
      .eq("id", lugarId)
      .select("slug")
      .maybeSingle();
    if (error) return falloBase(error, "Moderar lugar");
    if (!data) return fallo("no_encontrado", "El lugar no existe.");

    const { data: categoriasModeradas, error: errorCats } = await supabase
      .from("lugar_categorias")
      .update({ estado: decision, revisado_por: admin.id, revisado_en: ahora })
      .eq("lugar_id", lugarId)
      .eq("estado", "pendiente")
      .select("categoria_id");
    if (errorCats) return falloBase(errorCats, "Moderar categorías del lugar");

    // El estado del lugar lo audita un trigger; las categorías resueltas en masa se registran acá.
    const categoriasResueltas = ((categoriasModeradas ?? []) as { categoria_id: string }[]).map((c) => c.categoria_id);
    if (categoriasResueltas.length > 0) {
      await auditar(admin.id, `lugar_categoria.${decision}_en_masa`, "lugar_categorias", lugarId, { categorias: categoriasResueltas });
    }

    invalidarLugar(data.slug as string);
    despacharTrasModerar();
    return exito(null, decision === "aprobado" ? "Lugar aprobado: ya aparece en sus rankings." : "Lugar rechazado.");
  } catch (e) {
    return capturar("moderarLugar", e);
  }
}

/** Aprueba o rechaza que un lugar participe en una categoría puntual. */
export async function moderarCategoriaDeLugar(lugarId: string, categoriaId: string, decision: Decision): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(lugarId) || !esUuid(categoriaId) || !esDecision(decision)) return fallo("datos_invalidos", "Datos inválidos.");
    const supabase = await crearClienteServidor();
    const { data, error } = await supabase
      .from("lugar_categorias")
      .update({ estado: decision, revisado_por: admin.id, revisado_en: new Date().toISOString() })
      .eq("lugar_id", lugarId)
      .eq("categoria_id", categoriaId)
      .select("lugar_id");
    if (error) return falloBase(error, "Moderar categoría de lugar");
    if (!data?.length) return fallo("no_encontrado", "Esa propuesta no existe.");
    invalidarLugar();
    await auditar(admin.id, `lugar_categoria.${decision}`, "lugar_categorias", lugarId, { categoria_id: categoriaId });
    return exito(null, decision === "aprobado" ? "Aprobado." : "Rechazado.");
  } catch (e) {
    return capturar("moderarCategoriaDeLugar", e);
  }
}

export type DatosLugarAdmin = {
  /** Sin id = crear un lugar nuevo (queda aprobado). Con id = editar. */
  id?: string | null;
  nombre: string;
  /** Opcional al crear (se genera del nombre). */
  slug?: string | null;
  descripcion?: string | null;
  direccion?: string | null;
  barrio?: string | null;
  lat?: number | null;
  lng?: number | null;
  instagram?: string | null;
  whatsapp?: string | null;
  rubro?: string | null;
  telefono?: string | null;
  web?: string | null;
  etiquetas?: string[];
  /** Tramos de horario (hasta 14). Ausente = no se tocan; [] = se borran todos. */
  horarios?: HorarioTramo[];
  /** Nota libre de horario (hasta 200). Ausente = no se toca; "" o null = se borra. */
  horarioNota?: string | null;
  /** Categorías en las que compite (quedan aprobadas). Reemplaza las actuales. */
  categoriaIds: string[];
  /** Por defecto 'aprobado' al crear; al editar se conserva si no se manda. */
  estado?: "pendiente" | "aprobado" | "rechazado";
  /** Obligatorio en true si quitar categorías borra votos (la acción informa cuántos y no cambia nada sin esto). */
  confirmarBorrarVotos?: boolean;
};

/** Carga o edita un lugar directamente (con lat/lng y categorías). */
export async function guardarLugar(datos: DatosLugarAdmin): Promise<Resultado<{ id: string; slug: string }, CodigoErrorComun | "confirmar_votos">> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;

    const campos: Record<string, string> = {};
    const id = datos?.id ?? null;
    if (id !== null && !esUuid(id)) return fallo("datos_invalidos", "Lugar inválido.");
    const nombre = limpiarTexto(datos?.nombre, 80);
    if (nombre.length < 2) campos.nombre = "Escribí el nombre.";

    let slug = datos?.slug ? slugificar(datos.slug) : "";
    if (datos?.slug && !slug) campos.slug = "Slug inválido (solo letras, números y guiones).";

    const categoriaIds = [...new Set(Array.isArray(datos?.categoriaIds) ? datos.categoriaIds : [])];
    if (!categoriaIds.every(esUuid)) campos.categoriaIds = "Hay una categoría inválida.";

    // Los campos de contacto que no vienen (undefined) no se tocan al editar: así no se borran por accidente.
    const instagram = datos?.instagram === undefined ? undefined : (textoOpcional(datos.instagram, 31)?.replace(/^@/, "") ?? null);
    if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) campos.instagram = "Usuario de Instagram inválido.";
    const whatsapp = datos?.whatsapp === undefined ? undefined : (textoOpcional(datos.whatsapp, 25)?.replace(/[^0-9]/g, "") ?? null);
    if (whatsapp && !/^[0-9]{8,15}$/.test(whatsapp)) campos.whatsapp = "Número inválido (solo dígitos con código de país).";
    const telefono = datos?.telefono === undefined ? undefined : textoOpcional(datos.telefono, 20);
    if (telefono && !/^\+?[0-9 ()-]{6,20}$/.test(telefono)) campos.telefono = "Teléfono inválido.";
    const web = datos?.web === undefined ? undefined : textoOpcional(datos.web, 200);
    if (web && !/^https?:\/\/\S+$/.test(web)) campos.web = "La web tiene que empezar con http:// o https://";
    const rubro = datos?.rubro === undefined ? undefined : textoOpcional(datos.rubro, 60);
    let etiquetas: string[] | undefined;
    if (datos?.etiquetas !== undefined) {
      etiquetas = [...new Set(Array.isArray(datos.etiquetas) ? datos.etiquetas : [])];
      if (!etiquetas.every(esEtiqueta) || etiquetas.length > 8) campos.etiquetas = "Hay una etiqueta inválida.";
    }

    // Mismas reglas que la edición del responsable (formato, sin solapes, tope de 14 y nota de 200).
    let horarios: HorarioTramo[] | undefined;
    let horarioNota: string | null | undefined;
    const analisisHorarios = esquemaCambiosDueno.safeParse({
      ...(datos?.horarios !== undefined ? { horarios: datos.horarios } : {}),
      ...(datos?.horarioNota !== undefined ? { horario_nota: datos.horarioNota ?? "" } : {}),
    });
    if (!analisisHorarios.success) {
      for (const issue of analisisHorarios.error.issues) {
        const clave = issue.path[0] === "horario_nota" ? "horarioNota" : "horarios";
        campos[clave] ??= issue.message;
      }
    } else {
      if (analisisHorarios.data.horarios !== undefined) horarios = normalizarHorarios(analisisHorarios.data.horarios as HorarioTramo[]);
      if (analisisHorarios.data.horario_nota !== undefined) horarioNota = analisisHorarios.data.horario_nota || null;
    }

    let lat: number | null = null;
    let lng: number | null = null;
    if (datos?.lat != null || datos?.lng != null) {
      const la = Number(datos.lat);
      const ln = Number(datos.lng);
      if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) {
        campos.ubicacion = "Coordenadas inválidas.";
      } else {
        lat = la;
        lng = ln;
      }
    }
    const estado = datos?.estado;
    if (estado && !["pendiente", "aprobado", "rechazado"].includes(estado)) campos.estado = "Estado inválido.";

    if (Object.keys(campos).length > 0) return fallo("datos_invalidos", "Revisá los datos marcados.", campos);

    const supabase = await crearClienteServidor();
    const fila: Record<string, unknown> = {
      nombre,
      descripcion: textoOpcional(datos?.descripcion, 1000),
      direccion: textoOpcional(datos?.direccion, 150),
      barrio: textoOpcional(datos?.barrio, 60),
      lat,
      lng,
    };
    const opcionales = { instagram, whatsapp, telefono, web, rubro, etiquetas, horario_nota: horarioNota };
    for (const [clave, valor] of Object.entries(opcionales)) if (valor !== undefined) fila[clave] = valor;

    let sacar: string[] = [];
    let votosPerdidos = 0;
    let resultado: { id: string; slug: string; slugAnterior?: string };
    if (id) {
      const { data: anterior } = await supabase.from("lugares").select("slug").eq("id", id).maybeSingle();
      if (!anterior) return fallo("no_encontrado", "El lugar no existe.");

      // Sacar un lugar de una categoría borra sus votos ahí (FK compuesto con on delete cascade).
      // Se cuentan ANTES de tocar nada: sin confirmación explícita, no se cambia nada.
      const { data: actuales, error: errorActuales } = await supabase.from("lugar_categorias").select("categoria_id").eq("lugar_id", id);
      if (errorActuales) return falloBase(errorActuales, "Leer categorías del lugar");
      sacar = ((actuales ?? []) as { categoria_id: string }[]).map((f) => f.categoria_id).filter((c) => !categoriaIds.includes(c));
      if (sacar.length > 0) {
        const { count, error: errorVotos } = await supabase
          .from("votos")
          .select("id", { count: "exact", head: true })
          .eq("lugar_id", id)
          .in("categoria_id", sacar);
        if (errorVotos) return falloBase(errorVotos, "Contar votos afectados");
        votosPerdidos = count ?? 0;
        if (votosPerdidos > 0 && datos.confirmarBorrarVotos !== true) {
          return fallo(
            "confirmar_votos",
            `Quitar ${sacar.length === 1 ? "esa categoría" : "esas categorías"} borra ${votosPerdidos} ${votosPerdidos === 1 ? "voto" : "votos"} de este lugar. Confirmá para continuar.`,
            { votosPerdidos: String(votosPerdidos) },
          );
        }
      }

      const cambios: Record<string, unknown> = { ...fila };
      if (slug) cambios.slug = slug;
      if (estado) {
        cambios.estado = estado;
        cambios.revisado_por = admin.id;
        cambios.revisado_en = new Date().toISOString();
      }
      const { data, error } = await supabase.from("lugares").update(cambios).eq("id", id).select("id, slug").single();
      if (error || !data) return falloBase(error, "Editar lugar");
      resultado = { id: data.id as string, slug: data.slug as string, slugAnterior: anterior.slug as string };
    } else {
      slug = slug || `${slugificar(nombre) || "lugar"}-${sufijoAzar()}`;
      const { data, error } = await supabase
        .from("lugares")
        .insert({
          ...fila,
          slug,
          origen: "admin",
          estado: estado ?? "aprobado",
          propuesto_por: admin.id,
          revisado_por: admin.id,
          revisado_en: new Date().toISOString(),
        })
        .select("id, slug")
        .single();
      if (error || !data) return falloBase(error, "Crear lugar");
      resultado = { id: data.id as string, slug: data.slug as string };
    }

    // Sincronizar categorías: borra las que ya no están, agrega/aprueba las nuevas.
    if (sacar.length > 0) {
      const { error } = await supabase.from("lugar_categorias").delete().eq("lugar_id", resultado.id).in("categoria_id", sacar);
      if (error) return falloBase(error, "Quitar categorías");
      await auditar(admin.id, "lugar.quitar_categorias", "lugares", resultado.id, { categorias: sacar, votos_borrados: votosPerdidos });
      updateTag(TAG_RANKINGS);
    }
    if (categoriaIds.length > 0) {
      const { error } = await supabase.from("lugar_categorias").upsert(
        categoriaIds.map((categoria_id) => ({
          lugar_id: resultado.id,
          categoria_id,
          estado: "aprobado" as const,
          revisado_por: admin.id,
          revisado_en: new Date().toISOString(),
        })),
        { onConflict: "lugar_id,categoria_id" },
      );
      if (error) return falloBase(error, "Guardar categorías");
    }

    let errorHorarios = false;
    if (horarios !== undefined) errorHorarios = !(await reemplazarHorarios(supabase, resultado.id, horarios));

    invalidarLugar(resultado.slug);
    await auditar(admin.id, id ? "lugar.editar" : "lugar.crear", "lugares", resultado.id, {
      nombre,
      categorias: categoriaIds.length,
      ...(horarios !== undefined ? { horarios: horarios.length, horarios_guardados: !errorHorarios } : {}),
    });
    if (resultado.slugAnterior && resultado.slugAnterior !== resultado.slug) updateTag(tagLugar(resultado.slugAnterior));
    if (estado === "aprobado" || estado === "rechazado") despacharTrasModerar();
    if (errorHorarios) {
      // El resto ya quedó guardado. Al crear, repetir el envío duplicaría el lugar: hay que editarlo.
      return fallo("error", id ? "Se guardó el lugar, pero no los horarios. Probá de nuevo." : "El lugar se creó, pero no los horarios: cargalos editándolo.", {
        horarios: "No se pudieron guardar los horarios.",
      });
    }
    return exito({ id: resultado.id, slug: resultado.slug }, id ? "Lugar actualizado." : "Lugar creado.");
  } catch (e) {
    return capturar("guardarLugar", e);
  }
}

/**
 * Reemplaza los tramos de un lugar. Primero agrega los nuevos y recién después borra los que sobran:
 * si algo falla a mitad, nunca queda el lugar sin horarios. Devuelve false si no se pudo completar.
 */
async function reemplazarHorarios(
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>,
  lugarId: string,
  tramos: HorarioTramo[],
): Promise<boolean> {
  if (tramos.length > 0) {
    const { error } = await supabase
      .from("horarios_lugar")
      .upsert(
        tramos.map((t) => ({ lugar_id: lugarId, dia: t.dia, abre: t.abre, cierra: t.cierra })),
        { onConflict: "lugar_id,dia,abre,cierra", ignoreDuplicates: true },
      );
    if (error) {
      console.error("[admin] Guardar horarios:", error.code, error.message);
      return false;
    }
  }
  const { data, error } = await supabase.from("horarios_lugar").select("id, dia, abre, cierra").eq("lugar_id", lugarId);
  if (error) {
    console.error("[admin] Leer horarios:", error.code, error.message);
    return false;
  }
  const clave = (dia: number, abre: string, cierra: string) => `${dia}|${abre.slice(0, 5)}|${cierra.slice(0, 5)}`;
  const vigentes = new Set(tramos.map((t) => clave(t.dia, t.abre, t.cierra)));
  const sobran = (data as { id: string; dia: number; abre: string; cierra: string }[])
    .filter((t) => !vigentes.has(clave(t.dia, t.abre, t.cierra)))
    .map((t) => t.id);
  if (sobran.length === 0) return true;
  const { error: errorBorrar } = await supabase.from("horarios_lugar").delete().in("id", sobran);
  if (errorBorrar) console.error("[admin] Borrar horarios viejos:", errorBorrar.code, errorBorrar.message);
  return !errorBorrar;
}

/** Borra TODOS los lugares de ejemplo (y sus votos/fotos/conteos). Irreversible. */
export async function borrarDatosEjemplo(): Promise<Resultado<{ borrados: number }>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.rpc("borrar_datos_ejemplo");
    if (error) return falloBase(error, "Borrar datos de ejemplo");
    invalidarLugar();
    await auditar(admin.id, "ejemplos.borrar", "lugares", null, { borrados: Number(data ?? 0) });
    return exito({ borrados: Number(data ?? 0) }, `Se borraron ${Number(data ?? 0)} lugares de ejemplo.`);
  } catch (e) {
    return capturar("borrarDatosEjemplo", e);
  }
}

// ---------------------------------------------------------------------------
// Fotos
// ---------------------------------------------------------------------------
/**
 * Aprueba o rechaza una foto. Al aprobar, la mueve de "fotos-pendientes" al
 * bucket público "fotos" (misma ruta). `comoPortada` la marca como portada del lugar.
 * Al rechazar, el archivo se borra (la fila queda con el motivo para Mi cuenta).
 */
export async function moderarFoto(
  fotoId: string,
  decision: Decision,
  opciones: { motivo?: string; comoPortada?: boolean } = {},
): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(fotoId) || !esDecision(decision)) return fallo("datos_invalidos", "Datos inválidos.");
    const motivo = textoOpcional(opciones.motivo, 300);
    if (decision === "rechazado" && !motivo) {
      return fallo("datos_invalidos", "Escribí el motivo del rechazo.", { motivo: "Escribí el motivo del rechazo." });
    }

    const supabase = await crearClienteServidor();
    const { data: foto, error: errorFoto } = await supabase
      .from("fotos")
      .select("id, ruta, estado, lugar_id, lugares (slug)")
      .eq("id", fotoId)
      .maybeSingle();
    if (errorFoto) return falloBase(errorFoto, "Leer foto");
    if (!foto) return fallo("no_encontrado", "La foto no existe.");
    const ruta = foto.ruta as string;
    const lugarRel = foto.lugares as { slug: string } | { slug: string }[] | null;
    const slugLugar = Array.isArray(lugarRel) ? lugarRel[0]?.slug : lugarRel?.slug;

    if (decision === "aprobado" && foto.estado !== "aprobado") {
      // Mover el archivo: bajar del bucket privado y subir al público.
      const { data: archivo, error: errorBajar } = await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).download(ruta);
      if (errorBajar || !archivo) {
        console.error("[admin] No se pudo bajar la foto:", errorBajar?.message);
        return fallo("no_encontrado", "No se encontró el archivo de la foto.");
      }
      const { error: errorSubir } = await supabase.storage
        .from(BUCKET_FOTOS)
        // Sin upsert: upsert exige una política de SELECT sobre storage.objects que no queremos dar.
        .upload(ruta, archivo, { contentType: archivo.type || "image/webp", cacheControl: "31536000" });
      // "Ya existe" = un intento anterior la publicó y falló después: seguimos.
      const yaExiste = errorSubir && /exists|duplicate/i.test(errorSubir.message);
      if (errorSubir && !yaExiste) {
        console.error("[admin] No se pudo publicar la foto:", errorSubir.message);
        return fallo("error", "No se pudo publicar la foto. Probá de nuevo.");
      }
    }

    if (opciones.comoPortada && decision === "aprobado") {
      await supabase.from("fotos").update({ es_portada: false }).eq("lugar_id", foto.lugar_id as string).eq("es_portada", true);
    }

    const { error } = await supabase
      .from("fotos")
      .update({
        estado: decision,
        motivo_rechazo: decision === "rechazado" ? motivo : null,
        revisado_por: admin.id,
        revisado_en: new Date().toISOString(),
        ...(decision === "aprobado" && opciones.comoPortada ? { es_portada: true } : {}),
        ...(decision === "rechazado" ? { es_portada: false } : {}),
      })
      .eq("id", fotoId);
    if (error) return falloBase(error, "Moderar foto");

    // Limpieza de archivos (si falla no es grave: se loguea).
    if (decision === "aprobado") {
      const { error: e1 } = await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).remove([ruta]);
      if (e1) console.warn("[admin] No se pudo borrar la copia pendiente:", e1.message);
    } else {
      await supabase.storage.from(BUCKET_FOTOS_PENDIENTES).remove([ruta]);
      if (foto.estado === "aprobado") await supabase.storage.from(BUCKET_FOTOS).remove([ruta]);
    }

    invalidarLugar(slugLugar);
    despacharTrasModerar();
    return exito(null, decision === "aprobado" ? "Foto aprobada y publicada." : "Foto rechazada.");
  } catch (e) {
    return capturar("moderarFoto", e);
  }
}

/** Marca una foto ya aprobada como portada de su lugar. */
export async function marcarFotoPortada(fotoId: string): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(fotoId)) return fallo("datos_invalidos", "Foto inválida.");
    const supabase = await crearClienteServidor();
    const { data: foto } = await supabase
      .from("fotos")
      .select("lugar_id, estado, lugares (slug)")
      .eq("id", fotoId)
      .maybeSingle();
    if (!foto) return fallo("no_encontrado", "La foto no existe.");
    if (foto.estado !== "aprobado") return fallo("datos_invalidos", "Primero aprobá la foto.");
    await supabase.from("fotos").update({ es_portada: false }).eq("lugar_id", foto.lugar_id as string).eq("es_portada", true);
    const { error } = await supabase.from("fotos").update({ es_portada: true }).eq("id", fotoId);
    if (error) return falloBase(error, "Marcar portada");
    const rel = foto.lugares as { slug: string } | { slug: string }[] | null;
    invalidarLugar(Array.isArray(rel) ? rel[0]?.slug : rel?.slug);
    return exito(null, "Portada actualizada.");
  } catch (e) {
    return capturar("marcarFotoPortada", e);
  }
}

// ---------------------------------------------------------------------------
// Categorías
// ---------------------------------------------------------------------------
export type CambiosCategoria = {
  activa?: boolean;
  destacada?: boolean;
  /** Solo una categoría puede ser portada: marcar una desmarca la anterior. */
  es_portada?: boolean;
  orden?: number;
  nombre?: string;
  titulo?: string;
  descripcion?: string | null;
  emoji?: string | null;
  imagen_url?: string | null;
  imagen_autor?: string | null;
  imagen_licencia?: string | null;
  imagen_fuente_url?: string | null;
};

export async function actualizarCategoria(categoriaId: string, cambios: CambiosCategoria): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(categoriaId) || typeof cambios !== "object" || cambios === null) return fallo("datos_invalidos", "Datos inválidos.");

    const fila: Record<string, unknown> = {};
    const campos: Record<string, string> = {};
    for (const clave of ["activa", "destacada", "es_portada"] as const) {
      if (cambios[clave] !== undefined) {
        if (typeof cambios[clave] !== "boolean") campos[clave] = "Valor inválido.";
        else fila[clave] = cambios[clave];
      }
    }
    if (cambios.orden !== undefined) {
      if (!Number.isInteger(cambios.orden) || cambios.orden < 0 || cambios.orden > 1000) campos.orden = "Orden inválido.";
      else fila.orden = cambios.orden;
    }
    if (cambios.nombre !== undefined) {
      const n = limpiarTexto(cambios.nombre, 60);
      if (n.length < 2) campos.nombre = "Nombre muy corto.";
      else fila.nombre = n;
    }
    if (cambios.titulo !== undefined) {
      const t = limpiarTexto(cambios.titulo, 80);
      if (t.length < 2) campos.titulo = "Título muy corto.";
      else fila.titulo = t;
    }
    if (cambios.descripcion !== undefined) fila.descripcion = textoOpcional(cambios.descripcion, 300);
    if (cambios.emoji !== undefined) fila.emoji = textoOpcional(cambios.emoji, 8);
    if (cambios.imagen_url !== undefined) {
      const u = textoOpcional(cambios.imagen_url, 500);
      if (u && !URL_IMAGEN.test(u)) campos.imagen_url = "La imagen tiene que ser una ruta local (/...) o una URL https.";
      else fila.imagen_url = u;
    }
    if (cambios.imagen_autor !== undefined) fila.imagen_autor = textoOpcional(cambios.imagen_autor, 120);
    if (cambios.imagen_licencia !== undefined) fila.imagen_licencia = textoOpcional(cambios.imagen_licencia, 60);
    if (cambios.imagen_fuente_url !== undefined) {
      const u = textoOpcional(cambios.imagen_fuente_url, 500);
      if (u && !/^https:\/\//.test(u)) campos.imagen_fuente_url = "La fuente tiene que ser una URL https.";
      else fila.imagen_fuente_url = u;
    }
    if (Object.keys(campos).length > 0) return fallo("datos_invalidos", "Revisá los datos marcados.", campos);
    if (Object.keys(fila).length === 0) return fallo("datos_invalidos", "No hay cambios para guardar.");

    const supabase = await crearClienteServidor();
    if (fila.es_portada === true) {
      const { error } = await supabase.from("categorias").update({ es_portada: false }).eq("es_portada", true).neq("id", categoriaId);
      if (error) return falloBase(error, "Desmarcar portada anterior");
    }
    const { data, error } = await supabase.from("categorias").update(fila).eq("id", categoriaId).select("id");
    if (error) return falloBase(error, "Actualizar categoría");
    if (!data?.length) return fallo("no_encontrado", "La categoría no existe.");

    updateTag(TAG_CATEGORIAS);
    updateTag(TAG_RANKINGS);
    updateTag(TAG_LUGARES);
    await auditar(admin.id, "categoria.actualizar", "categorias", categoriaId, { cambios: fila });
    return exito(null, "Categoría actualizada.");
  } catch (e) {
    return capturar("actualizarCategoria", e);
  }
}

// ---------------------------------------------------------------------------
// Temporadas
// ---------------------------------------------------------------------------
export type DatosTemporada = {
  id?: string | null;
  slug: string;
  nombre: string;
  /** ISO 8601 o null (= abierta desde ya). */
  inicia_en?: string | null;
  /** ISO 8601 o null (= sin cierre). */
  termina_en?: string | null;
  /** Activar una desactiva las demás (solo una activa a la vez). */
  activa?: boolean;
};

function fechaOpcional(valor: unknown): string | null | undefined {
  if (valor === null || valor === "") return null;
  if (valor === undefined) return undefined;
  if (typeof valor !== "string") return undefined;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export async function guardarTemporada(datos: DatosTemporada): Promise<Resultado<{ id: string }>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    const campos: Record<string, string> = {};
    const id = datos?.id ?? null;
    if (id !== null && !esUuid(id)) return fallo("datos_invalidos", "Temporada inválida.");
    const slug = slugificar(String(datos?.slug ?? ""));
    if (!slug) campos.slug = "Slug inválido.";
    const nombre = limpiarTexto(datos?.nombre, 40);
    if (nombre.length < 2) campos.nombre = "Nombre muy corto.";
    const inicia = fechaOpcional(datos?.inicia_en);
    const termina = fechaOpcional(datos?.termina_en);
    if (datos?.inicia_en && inicia === undefined) campos.inicia_en = "Fecha inválida.";
    if (datos?.termina_en && termina === undefined) campos.termina_en = "Fecha inválida.";
    if (inicia && termina && termina <= inicia) campos.termina_en = "El cierre tiene que ser después del inicio.";
    if (Object.keys(campos).length > 0) return fallo("datos_invalidos", "Revisá los datos marcados.", campos);

    const supabase = await crearClienteServidor();
    const activar = datos.activa === true;
    if (id && datos.activa === false) {
      // Solo una temporada puede estar activa: desactivar la activa dejaría el sitio sin temporada.
      const { data: actual, error: errorActual } = await supabase.from("temporadas").select("activa").eq("id", id).maybeSingle();
      if (errorActual) return falloBase(errorActual, "Leer temporada");
      if (actual?.activa === true) {
        return fallo("datos_invalidos", "Para cerrar la temporada usá Cerrar votación o activá otra.", {
          activa: "Para cerrar la temporada usá Cerrar votación o activá otra.",
        });
      }
    }
    const fila: Record<string, unknown> = { slug, nombre, inicia_en: inicia ?? null, termina_en: termina ?? null };
    // Orden seguro: primero se guarda la temporada SIN activarla (si falla, nada cambió) y recién
    // después se pasa la activación. El índice único "una sola activa" obliga a apagar la anterior primero.
    if (activar) {
      if (!id) fila.activa = false;
    } else if (datos.activa !== undefined) {
      fila.activa = Boolean(datos.activa);
    }

    const consulta = id
      ? supabase.from("temporadas").update(fila).eq("id", id).select("id").single()
      : supabase.from("temporadas").insert(fila).select("id").single();
    const { data, error } = await consulta;
    if (error || !data) return falloBase(error, "Guardar temporada");
    const temporadaId = data.id as string;

    if (activar) {
      const { data: previas, error: errorPrevias } = await supabase.from("temporadas").select("id").eq("activa", true).neq("id", temporadaId);
      if (errorPrevias) return falloBase(errorPrevias, "Leer temporada activa");
      const idsPrevios = ((previas ?? []) as { id: string }[]).map((t) => t.id);
      if (idsPrevios.length > 0) {
        const { error: errorApagar } = await supabase.from("temporadas").update({ activa: false }).in("id", idsPrevios);
        if (errorApagar) return falloBase(errorApagar, "Desactivar temporada anterior");
      }
      const { error: errorActivar } = await supabase.from("temporadas").update({ activa: true }).eq("id", temporadaId);
      if (errorActivar) {
        // Si no se pudo activar la nueva, se devuelve la activa anterior para no dejar el sitio sin temporada.
        if (idsPrevios.length > 0) {
          const { error: errorRevertir } = await supabase.from("temporadas").update({ activa: true }).in("id", idsPrevios);
          if (errorRevertir) console.error("[admin] No se pudo revertir la temporada anterior:", errorRevertir.message);
        }
        return falloBase(errorActivar, "Activar temporada");
      }
      fila.activa = true;
    }

    updateTag(TAG_TEMPORADA);
    updateTag(TAG_RANKINGS);
    updateTag(TAG_LUGARES);
    await auditar(admin.id, id ? "temporada.editar" : "temporada.crear", "temporadas", temporadaId, fila);
    return exito({ id: temporadaId }, "Temporada guardada.");
  } catch (e) {
    return capturar("guardarTemporada", e);
  }
}

/** Cierra la votación de una temporada ahora mismo (termina_en = ahora). */
export async function cerrarTemporada(temporadaId: string): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(temporadaId)) return fallo("datos_invalidos", "Temporada inválida.");
    const supabase = await crearClienteServidor();
    const { data: t } = await supabase.from("temporadas").select("inicia_en").eq("id", temporadaId).maybeSingle();
    if (!t) return fallo("no_encontrado", "La temporada no existe.");
    const ahora = new Date();
    const inicio = t.inicia_en ? new Date(t.inicia_en as string) : null;
    const cambios = inicio && inicio >= ahora ? { inicia_en: null, termina_en: ahora.toISOString() } : { termina_en: ahora.toISOString() };
    const { error } = await supabase.from("temporadas").update(cambios).eq("id", temporadaId);
    if (error) return falloBase(error, "Cerrar temporada");
    updateTag(TAG_TEMPORADA);
    updateTag(TAG_RANKINGS);
    await auditar(admin.id, "temporada.cerrar", "temporadas", temporadaId, cambios);
    return exito(null, "Votación cerrada.");
  } catch (e) {
    return capturar("cerrarTemporada", e);
  }
}

// ---------------------------------------------------------------------------
// Alertas de votos sospechosos
// ---------------------------------------------------------------------------
/**
 * "normal": la alerta se descarta (los votos siguen contando).
 * "anular": anular_votos_alerta() marca esos votos como anulados (dejan de contar, no se borran).
 */
export async function resolverAlerta(
  alertaId: string,
  accion: "normal" | "anular",
  nota?: string,
): Promise<Resultado<{ votosAnulados: number }>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;
    if (!esUuid(alertaId) || (accion !== "normal" && accion !== "anular")) return fallo("datos_invalidos", "Datos inválidos.");
    const notaLimpia = textoOpcional(nota, 500);
    const supabase = await crearClienteServidor();

    if (accion === "anular") {
      const { data, error } = await supabase.rpc("anular_votos_alerta", { p_alerta_id: alertaId, p_nota: notaLimpia });
      if (error) {
        if (error.code === "P0002") return fallo("no_encontrado", "La alerta no existe.");
        return falloBase(error, "Anular votos");
      }
      updateTag(TAG_RANKINGS);
      updateTag(TAG_LUGARES);
      const n = Number(data ?? 0);
      await auditar(admin.id, "alerta.anular_votos", "alertas_votos", alertaId, { votos_anulados: n });
      return exito({ votosAnulados: n }, `Se anularon ${n} votos.`);
    }

    const { data, error } = await supabase
      .from("alertas_votos")
      .update({ estado: "descartada", nota: notaLimpia, revisado_por: admin.id, revisado_en: new Date().toISOString() })
      .eq("id", alertaId)
      .select("id");
    if (error) return falloBase(error, "Descartar alerta");
    if (!data?.length) return fallo("no_encontrado", "La alerta no existe.");
    await auditar(admin.id, "alerta.descartar", "alertas_votos", alertaId, {});
    return exito({ votosAnulados: 0 }, "Alerta marcada como normal.");
  } catch (e) {
    return capturar("resolverAlerta", e);
  }
}
