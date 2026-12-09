// Lugares públicos (solo aprobados): perfil, fotos, rankings y mapa. Cacheados.

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { obtenerCategorias } from "@/lib/datos/categorias";
import { obtenerTemporadaActual } from "@/lib/datos/temporada";
import { TAG_RANKINGS } from "@/lib/datos/ranking";
import {
  aFoto,
  aLugarResumen,
  COLUMNAS_FOTO,
  COLUMNAS_LUGAR_RESUMEN,
  porcentaje,
  SIN_DATOS_GOOGLE,
  type FilaFoto,
  type FilaLugarResumen,
} from "@/lib/datos/mapeos";
import type { DatosGoogle, Lugar, LugarDetalle, LugarMapa, RankingDeLugar } from "@/lib/tipos";

export const TAG_LUGARES = "lugares";
export const tagLugar = (slug: string) => `lugar:${slug}`;

const COLUMNAS_LUGAR =
  "id, slug, nombre, descripcion, direccion, barrio, lat, lng, whatsapp, instagram, estado, es_ejemplo";

type FilaLugar = Omit<Lugar, keyof DatosGoogle | "rubroGoogle"> & { fotos: FilaFoto[] | null };

/**
 * Perfil público de un lugar APROBADO: datos, fotos aprobadas (portada primero)
 * y en qué rankings participa con su puesto. null si no existe o no está aprobado.
 */
export async function obtenerLugar(slug: string): Promise<LugarDetalle | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_LUGARES, tagLugar(slug), TAG_RANKINGS);

  if (!supabaseConfigurado()) return null;
  const supabase = crearClientePublico();

  const { data, error } = await supabase
    .from("lugares")
    .select(`${COLUMNAS_LUGAR}, fotos (${COLUMNAS_FOTO})`)
    .eq("slug", slug)
    .eq("estado", "aprobado")
    .maybeSingle();

  if (error) {
    console.error("[datos/lugares] Error leyendo el lugar:", error.message);
    return null;
  }
  if (!data) return null;

  const fila = data as unknown as FilaLugar;
  const fotos = (fila.fotos ?? [])
    .filter((f) => f.estado === "aprobado")
    .sort((a, b) => Number(b.es_portada) - Number(a.es_portada) || a.creado_en.localeCompare(b.creado_en))
    .map(aFoto);

  const [categorias, temporada] = await Promise.all([obtenerCategorias(), obtenerTemporadaActual()]);
  const rankings: RankingDeLugar[] = [];

  if (temporada) {
    const { data: filasRanking, error: errorRanking } = await supabase
      .from("ranking")
      .select("categoria_id, lugar_id, votos, posicion")
      .eq("temporada_id", temporada.id)
      .in(
        "categoria_id",
        categorias.map((c) => c.id),
      );
    if (errorRanking) {
      console.error("[datos/lugares] Error leyendo rankings del lugar:", errorRanking.message);
    } else {
      const filas = filasRanking as { categoria_id: string; lugar_id: string; votos: number; posicion: number }[];
      for (const categoria of categorias) {
        const deCategoria = filas.filter((f) => f.categoria_id === categoria.id);
        const propia = deCategoria.find((f) => f.lugar_id === fila.id);
        if (!propia) continue;
        const total = deCategoria.reduce((s, f) => s + f.votos, 0);
        rankings.push({
          categoria,
          posicion: Number(propia.posicion),
          votos: propia.votos,
          porcentaje: porcentaje(propia.votos, total),
          total: deCategoria.length,
        });
      }
    }
  }

  const { fotos: _sinFotos, ...lugar } = fila;
  void _sinFotos;
  return { ...lugar, ...SIN_DATOS_GOOGLE, rubroGoogle: null, fotos, rankings };
}

/** Slugs de todos los lugares aprobados (para generateStaticParams o sitemap). */
export async function obtenerSlugsLugares(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG_LUGARES);

  if (!supabaseConfigurado()) return [];
  const { data, error } = await crearClientePublico().from("lugares").select("slug").eq("estado", "aprobado");
  if (error) {
    console.error("[datos/lugares] Error leyendo slugs:", error.message);
    return [];
  }
  return (data as { slug: string }[]).map((f) => f.slug);
}

type FilaLugarMapa = FilaLugarResumen & {
  fotos: FilaFoto[] | null;
  lugar_categorias: { categoria_id: string; estado: string }[] | null;
};

/**
 * Todos los lugares aprobados CON coordenadas, con sus categorías activas y su
 * mejor puesto en la temporada activa. Es lo que dibuja el mapa.
 */
export async function obtenerLugaresMapa(): Promise<LugarMapa[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_LUGARES, TAG_RANKINGS);

  if (!supabaseConfigurado()) return [];
  const supabase = crearClientePublico();

  const [{ data, error }, categorias, temporada] = await Promise.all([
    supabase
      .from("lugares")
      .select(`${COLUMNAS_LUGAR_RESUMEN}, fotos (${COLUMNAS_FOTO}), lugar_categorias (categoria_id, estado)`)
      .eq("estado", "aprobado")
      .not("lat", "is", null)
      .order("nombre"),
    obtenerCategorias(),
    obtenerTemporadaActual(),
  ]);

  if (error) {
    console.error("[datos/lugares] Error leyendo lugares del mapa:", error.message);
    return [];
  }

  // Mejor puesto de cada lugar en cualquier ranking activo.
  const mejorPuesto = new Map<string, number>();
  if (temporada) {
    const { data: filas } = await supabase
      .from("ranking")
      .select("lugar_id, posicion, votos")
      .eq("temporada_id", temporada.id)
      .in(
        "categoria_id",
        categorias.map((c) => c.id),
      )
      .gt("votos", 0);
    for (const f of (filas ?? []) as { lugar_id: string; posicion: number }[]) {
      const actual = mejorPuesto.get(f.lugar_id);
      if (actual === undefined || f.posicion < actual) mejorPuesto.set(f.lugar_id, Number(f.posicion));
    }
  }

  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));

  return (data as unknown as FilaLugarMapa[]).flatMap((fila) => {
    if (fila.lat === null || fila.lng === null) return [];
    const cats = (fila.lugar_categorias ?? [])
      .filter((lc) => lc.estado === "aprobado")
      .map((lc) => categoriaPorId.get(lc.categoria_id))
      .filter((c) => c !== undefined)
      .map((c) => ({ slug: c.slug, nombre: c.nombre, seccion_slug: c.seccion_slug }));
    return [
      {
        ...aLugarResumen(fila, fila.fotos),
        lat: fila.lat,
        lng: fila.lng,
        categorias: cats,
        mejorPosicion: mejorPuesto.get(fila.id) ?? null,
      },
    ];
  });
}
