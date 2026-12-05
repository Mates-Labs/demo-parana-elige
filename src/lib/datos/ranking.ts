// Rankings públicos (vista "ranking" + "conteo_votos"), cacheados.
// Después de cada voto se invalida con revalidateTag(tag, "max"): los números
// exactos en vivo los da Supabase Realtime en el navegador (ver HANDOFF).

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { obtenerCategoria, obtenerCategorias } from "@/lib/datos/categorias";
import { obtenerTemporadaActual } from "@/lib/datos/temporada";
import {
  aLugarResumen,
  COLUMNAS_FOTO,
  COLUMNAS_LUGAR_RESUMEN,
  porcentaje,
  type FilaFoto,
  type FilaLugarResumen,
} from "@/lib/datos/mapeos";
import type { CategoriaConSeccion, LugarResumen, PuestoRanking, RankingCategoria } from "@/lib/tipos";

export const TAG_RANKINGS = "rankings";
export const tagRanking = (categoriaId: string) => `ranking:${categoriaId}`;

type FilaRanking = { categoria_id: string; lugar_id: string; votos: number; posicion: number };
type FilaLugarConFotos = FilaLugarResumen & { fotos: FilaFoto[] | null };

/** Lugares resumidos (con su foto de portada) por id. */
async function lugaresPorId(ids: string[]): Promise<Map<string, LugarResumen>> {
  const mapa = new Map<string, LugarResumen>();
  if (ids.length === 0) return mapa;
  const { data, error } = await crearClientePublico()
    .from("lugares")
    .select(`${COLUMNAS_LUGAR_RESUMEN}, fotos (${COLUMNAS_FOTO})`)
    .in("id", ids)
    .eq("estado", "aprobado");
  if (error) {
    console.error("[datos/ranking] Error leyendo lugares:", error.message);
    return mapa;
  }
  for (const fila of data as unknown as FilaLugarConFotos[]) {
    mapa.set(fila.id, aLugarResumen(fila, fila.fotos));
  }
  return mapa;
}

function armarPuestos(filas: FilaRanking[], lugares: Map<string, LugarResumen>): { puestos: PuestoRanking[]; total: number } {
  const total = filas.reduce((suma, f) => suma + f.votos, 0);
  const puestos = filas
    .filter((f) => lugares.has(f.lugar_id))
    .sort((a, b) => a.posicion - b.posicion || lugares.get(a.lugar_id)!.nombre.localeCompare(lugares.get(b.lugar_id)!.nombre, "es"))
    .map((f) => ({
      lugar: lugares.get(f.lugar_id)!,
      votos: f.votos,
      posicion: Number(f.posicion),
      porcentaje: porcentaje(f.votos, total),
    }));
  return { puestos, total };
}

/** Ranking completo de una categoría por id, en la temporada activa. */
async function rankingPorCategoriaId(categoriaId: string, temporadaId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_RANKINGS, tagRanking(categoriaId));

  const { data, error } = await crearClientePublico()
    .from("ranking")
    .select("categoria_id, lugar_id, votos, posicion")
    .eq("temporada_id", temporadaId)
    .eq("categoria_id", categoriaId)
    .order("posicion");

  if (error) {
    console.error("[datos/ranking] Error leyendo el ranking:", error.message);
    return { puestos: [] as PuestoRanking[], total: 0 };
  }
  const filas = data as FilaRanking[];
  const lugares = await lugaresPorId(filas.map((f) => f.lugar_id));
  return armarPuestos(filas, lugares);
}

/**
 * Ranking de una categoría por slug. null si la categoría no existe o está oculta
 * (la página debería llamar a notFound()).
 */
export async function obtenerRanking(slugCategoria: string): Promise<RankingCategoria | null> {
  if (!supabaseConfigurado()) return null;
  const [categoria, temporada] = await Promise.all([obtenerCategoria(slugCategoria), obtenerTemporadaActual()]);
  if (!categoria) return null;
  if (!temporada) return { categoria, temporada: null, puestos: [], totalVotos: 0 };

  const { puestos, total } = await rankingPorCategoriaId(categoria.id, temporada.id);
  return { categoria, temporada, puestos, totalVotos: total };
}

/** Total de votos de cada categoría activa en la temporada activa: { [categoriaId]: total }. */
export async function obtenerTotalesPorCategoria(): Promise<Record<string, number>> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_RANKINGS);

  if (!supabaseConfigurado()) return {};
  const temporada = await obtenerTemporadaActual();
  if (!temporada) return {};

  const { data, error } = await crearClientePublico()
    .from("totales_categoria")
    .select("categoria_id, total_votos")
    .eq("temporada_id", temporada.id);
  if (error) {
    console.error("[datos/ranking] Error leyendo totales:", error.message);
    return {};
  }
  return Object.fromEntries(
    (data as { categoria_id: string; total_votos: number | null }[]).map((f) => [f.categoria_id, f.total_votos ?? 0]),
  );
}

/** Total de votos de toda la temporada (suma de las categorías activas). */
export async function obtenerTotalVotosTemporada(): Promise<number> {
  const [totales, categorias] = await Promise.all([obtenerTotalesPorCategoria(), obtenerCategorias()]);
  return categorias.reduce((suma, c) => suma + (totales[c.id] ?? 0), 0);
}

/**
 * Para el inicio ("Los favoritos de Paraná"): el 1° puesto de cada categoría pedida.
 * Por defecto, las destacadas. Omite las categorías sin lugares.
 */
export async function obtenerFavoritos(
  cantidad = 6,
): Promise<{ categoria: CategoriaConSeccion; puesto: PuestoRanking; totalVotos: number }[]> {
  const categorias = await obtenerCategorias();
  const elegidas = [...categorias.filter((c) => c.destacada), ...categorias.filter((c) => !c.destacada)];
  const resultado: { categoria: CategoriaConSeccion; puesto: PuestoRanking; totalVotos: number }[] = [];
  for (const categoria of elegidas) {
    if (resultado.length >= cantidad) break;
    const ranking = await obtenerRanking(categoria.slug);
    const primero = ranking?.puestos[0];
    if (ranking && primero) resultado.push({ categoria, puesto: primero, totalVotos: ranking.totalVotos });
  }
  return resultado;
}

/** Portada del inicio: el ganador actual de la categoría es_portada (con su foto o la imagen de la categoría). */
export async function obtenerPortada(): Promise<{ categoria: CategoriaConSeccion; ganador: PuestoRanking | null } | null> {
  const categorias = await obtenerCategorias();
  const categoria = categorias.find((c) => c.es_portada);
  if (!categoria) return null;
  const ranking = await obtenerRanking(categoria.slug);
  return { categoria, ganador: ranking?.puestos[0] ?? null };
}
