// Rankings públicos (vista "ranking" + "conteo_votos"), cacheados.
// Después de cada voto se invalida con revalidateTag(tag, "max"): los números
// exactos en vivo los da Supabase Realtime en el navegador (ver HANDOFF).

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { obtenerCategoria, obtenerCategorias } from "@/lib/datos/categorias";
import { obtenerTemporadaActual } from "@/lib/datos/temporada";
import { ordenarPuestos } from "@/lib/ranking-orden";
import {
  aLugarResumen,
  COLUMNAS_FOTO,
  COLUMNAS_HORARIOS,
  COLUMNAS_LUGAR_RESUMEN,
  type FilaFoto,
  type FilaLugarResumen,
} from "@/lib/datos/mapeos";
import { esEtiqueta, type CategoriaConSeccion, type Etiqueta, type LugarResumen, type PuestoRanking, type RankingCategoria } from "@/lib/tipos";

export const TAG_RANKINGS = "rankings";
export const tagRanking = (categoriaId: string) => `ranking:${categoriaId}`;

type FilaRanking = { categoria_id: string; lugar_id: string; votos: number; posicion: number };
type FilaLugarConFotos = FilaLugarResumen & { etiquetas: string[] | null; fotos: FilaFoto[] | null };
type LugarConEtiquetas = { resumen: LugarResumen; etiquetas: Etiqueta[] };

/** Lugares resumidos (con su foto de portada y etiquetas) por id. */
export async function lugaresPorId(ids: string[]): Promise<Map<string, LugarConEtiquetas>> {
  const mapa = new Map<string, LugarConEtiquetas>();
  if (ids.length === 0) return mapa;
  const { data, error } = await crearClientePublico()
    .from("lugares")
    .select(`${COLUMNAS_LUGAR_RESUMEN}, etiquetas, fotos (${COLUMNAS_FOTO}), ${COLUMNAS_HORARIOS}`)
    .in("id", ids)
    .eq("estado", "aprobado");
  if (error) {
    console.error("[datos/ranking] Error leyendo lugares:", error.message);
    return mapa;
  }
  for (const fila of data as unknown as FilaLugarConFotos[]) {
    mapa.set(fila.id, { resumen: aLugarResumen(fila, fila.fotos), etiquetas: (fila.etiquetas ?? []).filter(esEtiqueta) });
  }
  return mapa;
}

/** Votos vigentes de la última semana por lugar de una categoría (vista votos_semana). */
async function votosSemanaPorLugar(categoriaId: string): Promise<Map<string, number>> {
  const mapa = new Map<string, number>();
  const { data, error } = await crearClientePublico()
    .from("votos_semana")
    .select("lugar_id, votos")
    .eq("categoria_id", categoriaId);
  if (error) {
    // La tendencia es secundaria: sin ella el ranking igual se muestra.
    console.error("[datos/ranking] Error leyendo la tendencia semanal:", error.message);
    return mapa;
  }
  for (const f of data as { lugar_id: string; votos: number }[]) mapa.set(f.lugar_id, f.votos);
  return mapa;
}

/** Arma los puestos: votos desc y, ante empate, por nombre (orden estable; con 0 votos, alfabético). */
function armarPuestos(
  filas: FilaRanking[],
  lugares: Map<string, LugarConEtiquetas>,
  semana: Map<string, number>,
): { puestos: PuestoRanking[]; total: number } {
  const base = filas.flatMap((f) => {
    const l = lugares.get(f.lugar_id);
    return l ? [{ lugar: l.resumen, votos: f.votos, votosSemana: semana.get(f.lugar_id) ?? 0, etiquetas: l.etiquetas }] : [];
  });
  const puestos = ordenarPuestos(base);
  return { puestos, total: puestos.reduce((suma, p) => suma + p.votos, 0) };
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
  const [lugares, semana] = await Promise.all([lugaresPorId(filas.map((f) => f.lugar_id)), votosSemanaPorLugar(categoriaId)]);
  return armarPuestos(filas, lugares, semana);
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
