// Reseñas públicas por lugar (solo publicadas, de lugares aprobados): lista paginada, resumen de
// recomendación y la reseña propia de la persona logueada. Las lecturas públicas van cacheadas con
// etiquetas por lugar (tagResenas) y se invalidan al instante cuando una reseña se publica, se edita,
// se borra, se oculta o se modera. Nunca devuelven usuario_id, email ni hash de IP: la fuente es la
// vista resenas_publicas (autor abreviado, "Pedro R.").
// Requiere la migración 15; sin ella devuelven vacío (con `error: true` en la lista) y lo registran.

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { obtenerUsuarioActual } from "@/lib/auth";
import { TAG_LUGARES } from "@/lib/datos/lugares";
import {
  esAspecto,
  porcentajeRecomienda,
  RESENAS_POR_PAGINA,
  RESENAS_POR_PAGINA_MAX,
  type Aspecto,
  type EstadoResena,
  type MiResena,
  type ResenaPublica,
  type ResumenResenas,
} from "@/lib/resenas";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { crearClientePublico } from "@/lib/supabase/publico";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Invalida TODAS las reseñas cacheadas (moderación masiva, suspensión de una cuenta). */
export const TAG_RESENAS = "resenas";
/** Invalida los resúmenes por lugar usados en las tarjetas del ranking. */
export const TAG_RESENAS_RESUMEN = "resenas-resumen";
export const tagResenas = (lugarId: string) => `resenas:${lugarId}`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}T[0-9:.]+(?:Z|[+-]\d{2}:\d{2})$/;
const MAX_IDS_RESUMEN = 100;

const RESUMEN_VACIO: ResumenResenas = { cantidad: 0, recomiendan: 0, porcentaje: null, aspectosTop: [] };

// ---------------------------------------------------------------------------
// Cursor opaco de paginación: base64url de { c: creado_en, i: id }
// ---------------------------------------------------------------------------
type Cursor = { creadoEn: string; id: string };

export function codificarCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify({ c: c.creadoEn, i: c.id })).toString("base64url");
}

/** null si el cursor no es válido (se valida el formato: lo recibe una API pública). */
export function decodificarCursor(valor: string): Cursor | null {
  if (valor.length > 200 || !/^[A-Za-z0-9_-]+$/.test(valor)) return null;
  try {
    const o = JSON.parse(Buffer.from(valor, "base64url").toString("utf8")) as { c?: unknown; i?: unknown };
    if (typeof o.c !== "string" || typeof o.i !== "string") return null;
    if (!FECHA_ISO.test(o.c) || !UUID.test(o.i)) return null;
    return { creadoEn: o.c, id: o.i };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Lugar por slug (para GET /api/resenas)
// ---------------------------------------------------------------------------
/** id de un lugar APROBADO a partir de su slug; null si no existe o no está aprobado. */
export async function obtenerIdLugarPublico(slug: string): Promise<string | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_LUGARES);

  if (!supabaseConfigurado()) return null;
  const { data, error } = await crearClientePublico().from("lugares").select("id").eq("slug", slug).eq("estado", "aprobado").maybeSingle();
  if (error) {
    console.error("[datos/resenas] Error buscando el lugar:", error.message);
    return null;
  }
  return (data as { id: string } | null)?.id ?? null;
}

// ---------------------------------------------------------------------------
// Lista pública paginada
// ---------------------------------------------------------------------------
export type PaginaResenas = {
  items: ResenaPublica[];
  /** Cursor opaco para pedir la página siguiente; null si no hay más. */
  siguiente: string | null;
  /** true si la lectura falló (la lista vacía no significa "sin reseñas"). */
  error?: true;
};

type FilaPublica = { id: string; recomienda: boolean; texto: string; aspectos: string[] | null; autor: string; creado_en: string };

/** Reseñas publicadas de un lugar, de la más nueva a la más vieja. `cursor` sale de la página anterior. */
export async function obtenerResenasPublicas(
  lugarId: string,
  opciones: { cursor?: string | null; limite?: number } = {},
): Promise<PaginaResenas> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_RESENAS, tagResenas(lugarId));

  const vacio: PaginaResenas = { items: [], siguiente: null };
  if (!supabaseConfigurado() || !UUID.test(lugarId)) return vacio;
  const limite = Math.min(Math.max(Math.trunc(opciones.limite ?? RESENAS_POR_PAGINA), 1), RESENAS_POR_PAGINA_MAX);
  const cursor = opciones.cursor ? decodificarCursor(opciones.cursor) : null;
  if (opciones.cursor && !cursor) return vacio;

  let consulta = crearClientePublico()
    .from("resenas_publicas")
    .select("id, recomienda, texto, aspectos, autor, creado_en")
    .eq("lugar_id", lugarId)
    .order("creado_en", { ascending: false })
    .order("id", { ascending: false })
    .limit(limite + 1);
  if (cursor) consulta = consulta.or(`creado_en.lt.${cursor.creadoEn},and(creado_en.eq.${cursor.creadoEn},id.lt.${cursor.id})`);

  const { data, error } = await consulta;
  if (error) {
    console.error("[datos/resenas] Error leyendo reseñas:", error.code, error.message);
    return { ...vacio, error: true };
  }
  const filas = (data ?? []) as unknown as FilaPublica[];
  const hayMas = filas.length > limite;
  const pagina = hayMas ? filas.slice(0, limite) : filas;
  return {
    items: pagina.map((f) => ({
      id: f.id,
      recomienda: f.recomienda,
      texto: f.texto,
      aspectos: (f.aspectos ?? []).filter(esAspecto),
      autor: f.autor,
      creadoEn: f.creado_en,
    })),
    siguiente: hayMas ? codificarCursor({ creadoEn: pagina[pagina.length - 1].creado_en, id: pagina[pagina.length - 1].id }) : null,
  };
}

// ---------------------------------------------------------------------------
// Resumen de recomendación
// ---------------------------------------------------------------------------
/**
 * Cantidad de reseñas publicadas, cuántas recomiendan, % (solo con 5 o más reseñas) y los aspectos más
 * mencionados. Nunca se emite como aggregateRating (no son estrellas).
 */
export async function obtenerResumenResenas(lugarId: string): Promise<ResumenResenas> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_RESENAS, tagResenas(lugarId));

  if (!supabaseConfigurado() || !UUID.test(lugarId)) return RESUMEN_VACIO;
  const supabase = crearClientePublico();

  const [{ data: val, error: errorVal }, { data: aspectos, error: errorAsp }] = await Promise.all([
    supabase.from("valoraciones_lugar").select("cantidad, recomiendan").eq("lugar_id", lugarId).maybeSingle(),
    supabase.from("resenas_publicas").select("aspectos").eq("lugar_id", lugarId).limit(500),
  ]);
  if (errorVal || errorAsp) {
    console.error("[datos/resenas] Error leyendo el resumen:", (errorVal ?? errorAsp)?.message);
    return RESUMEN_VACIO;
  }
  const fila = val as { cantidad: number; recomiendan: number } | null;
  if (!fila || fila.cantidad <= 0) return RESUMEN_VACIO;

  const cuenta = new Map<Aspecto, number>();
  for (const f of (aspectos ?? []) as { aspectos: string[] | null }[]) {
    for (const a of f.aspectos ?? []) if (esAspecto(a)) cuenta.set(a, (cuenta.get(a) ?? 0) + 1);
  }
  const aspectosTop = [...cuenta.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([aspecto, cantidad]) => ({ aspecto, cantidad }));

  return {
    cantidad: fila.cantidad,
    recomiendan: fila.recomiendan,
    porcentaje: porcentajeRecomienda(fila.recomiendan, fila.cantidad),
    aspectosTop,
  };
}

/**
 * Resumen de muchos lugares en UNA consulta (chip de las tarjetas del ranking). Solo trae lugares con
 * reseñas; los demás no aparecen en el resultado. Hasta 100 ids. `aspectosTop` va vacío acá.
 */
export async function obtenerResumenPorLugares(ids: string[]): Promise<Record<string, ResumenResenas>> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_RESENAS, TAG_RESENAS_RESUMEN);

  const validos = [...new Set(ids)].filter((i) => UUID.test(i)).slice(0, MAX_IDS_RESUMEN);
  if (!supabaseConfigurado() || validos.length === 0) return {};
  const { data, error } = await crearClientePublico().from("valoraciones_lugar").select("lugar_id, cantidad, recomiendan").in("lugar_id", validos);
  if (error) {
    console.error("[datos/resenas] Error leyendo resúmenes:", error.message);
    return {};
  }
  const salida: Record<string, ResumenResenas> = {};
  for (const f of (data ?? []) as { lugar_id: string; cantidad: number; recomiendan: number }[]) {
    if (f.cantidad <= 0) continue;
    salida[f.lugar_id] = {
      cantidad: f.cantidad,
      recomiendan: f.recomiendan,
      porcentaje: porcentajeRecomienda(f.recomiendan, f.cantidad),
      aspectosTop: [],
    };
  }
  return salida;
}

// ---------------------------------------------------------------------------
// Mi reseña (con sesión: lee cookies, va dentro de <Suspense>)
// ---------------------------------------------------------------------------
/** La reseña de la persona logueada sobre el lugar, en cualquier estado. null si no hay sesión o no reseñó. */
export async function obtenerMiResena(lugarId: string): Promise<MiResena | null> {
  if (!UUID.test(lugarId)) return null;
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return null;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("resenas")
    .select("id, recomienda, texto, aspectos, estado, motivo_rechazo, actualizado_en")
    .eq("lugar_id", lugarId)
    .eq("usuario_id", usuario.id)
    .maybeSingle();
  if (error) {
    console.error("[datos/resenas] Error leyendo mi reseña:", error.code, error.message);
    return null;
  }
  if (!data) return null;
  const f = data as unknown as {
    id: string;
    recomienda: boolean;
    texto: string | null;
    aspectos: string[] | null;
    estado: EstadoResena;
    motivo_rechazo: string | null;
    actualizado_en: string;
  };
  return {
    id: f.id,
    recomienda: f.recomienda,
    texto: f.texto ?? "",
    aspectos: (f.aspectos ?? []).filter(esAspecto),
    estado: f.estado,
    motivoRechazo: f.motivo_rechazo,
    actualizadaEn: f.actualizado_en,
  };
}
