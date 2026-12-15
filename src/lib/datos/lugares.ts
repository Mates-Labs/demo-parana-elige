// Lugares públicos (solo aprobados): perfil, fotos, rankings y mapa. Cacheados.

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { obtenerCategorias } from "@/lib/datos/categorias";
import { obtenerTemporadaActual } from "@/lib/datos/temporada";
import { TAG_RANKINGS } from "@/lib/datos/ranking";
import { leerReclamable } from "@/lib/datos/reclamable";
import {
  aFoto,
  aLugarResumen,
  COLUMNAS_FOTO,
  COLUMNAS_HORARIOS,
  COLUMNAS_LUGAR_RESUMEN,
  porcentaje,
  type FilaFoto,
  type FilaLugarResumen,
} from "@/lib/datos/mapeos";
import {
  esEtiqueta,
  type HorarioTramo,
  type Lugar,
  type LugarDetalle,
  type LugarMapa,
  type RankingDeLugar,
  type VerificadoLugar,
} from "@/lib/tipos";

export const TAG_LUGARES = "lugares";
export const tagLugar = (slug: string) => `lugar:${slug}`;

const COLUMNAS_LUGAR =
  "id, slug, nombre, descripcion, direccion, barrio, lat, lng, whatsapp, instagram, telefono, web, estado, es_ejemplo, rubro, etiquetas, horario_nota, verificado_en";

type FilaLugar = Omit<Lugar, "estado"> & {
  estado: string;
  etiquetas: string[] | null;
  horario_nota: string | null;
  verificado_en: string | null;
  horarios_lugar: { dia: number; abre: string; cierra: string }[] | null;
  fotos: FilaFoto[] | null;
  lugar_categorias: { categoria_id: string; estado: string }[] | null;
};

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
    .select(`${COLUMNAS_LUGAR}, fotos (${COLUMNAS_FOTO}), lugar_categorias (categoria_id, estado), horarios_lugar (dia, abre, cierra)`)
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

  const [todas, temporada] = await Promise.all([obtenerCategorias(), obtenerTemporadaActual()]);
  // Solo las categorías ACTIVAS donde el lugar está aprobado.
  const propias = new Set((fila.lugar_categorias ?? []).filter((lc) => lc.estado === "aprobado").map((lc) => lc.categoria_id));
  const categorias = todas.filter((c) => propias.has(c.id));
  const rankings: RankingDeLugar[] = [];

  if (temporada && categorias.length > 0) {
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

  // Insignia "verificado por el dueño / el encargado" (columna de la migración 16: si todavía no existe, cae en "encargado").
  let verificado: VerificadoLugar | null = null;
  if (fila.verificado_en) {
    const { data: rolFila, error: errorRol } = await supabase.from("lugares").select("verificado_por_rol").eq("id", fila.id).maybeSingle();
    if (errorRol) console.warn("[datos/lugares] verificado_por_rol:", errorRol.message);
    const rol = (rolFila as { verificado_por_rol: string | null } | null)?.verificado_por_rol;
    verificado = { rol: rol === "duenio" ? "duenio" : "encargado", desde: fila.verificado_en };
  }
  const reclamable = (await leerReclamable(supabase, fila.id, fila.slug)) === true;
  const horarios: HorarioTramo[] = (fila.horarios_lugar ?? [])
    .filter((h) => Number.isInteger(h.dia) && h.dia >= 0 && h.dia <= 6)
    .map((h) => ({ dia: h.dia as HorarioTramo["dia"], abre: h.abre.slice(0, 5), cierra: h.cierra.slice(0, 5) }))
    .sort((a, b) => a.dia - b.dia || a.abre.localeCompare(b.abre));

  const {
    fotos: _sinFotos,
    lugar_categorias: _sinCategorias,
    horarios_lugar: _sinHorarios,
    verificado_en: _sinVerificado,
    horario_nota,
    etiquetas,
    ...lugar
  } = fila;
  void _sinFotos;
  void _sinCategorias;
  void _sinHorarios;
  void _sinVerificado;
  return {
    ...lugar,
    estado: "aprobado",
    etiquetas: (etiquetas ?? []).filter(esEtiqueta),
    fotos,
    rankings,
    verificado,
    reclamable,
    horarios,
    horarioNota: horario_nota,
  };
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
 * Lugares aprobados CON coordenadas que compiten en alguna categoría ACTIVA, con
 * sus categorías activas y su mejor puesto en la temporada activa (solo si ya
 * tienen votos: con 0 votos no hay puesto que mostrar). Es lo que dibuja el mapa.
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
      .select(`${COLUMNAS_LUGAR_RESUMEN}, fotos (${COLUMNAS_FOTO}), lugar_categorias (categoria_id, estado), ${COLUMNAS_HORARIOS}`)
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

  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));

  // Mejor puesto de cada lugar en cualquier ranking activo (solo con votos).
  const mejor = new Map<string, { posicion: number; categoria: string }>();
  if (temporada) {
    const { data: filas, error: errorRanking } = await supabase
      .from("ranking")
      .select("categoria_id, lugar_id, posicion, votos")
      .eq("temporada_id", temporada.id)
      .in(
        "categoria_id",
        categorias.map((c) => c.id),
      )
      .gt("votos", 0);
    if (errorRanking) console.error("[datos/lugares] Error leyendo puestos del mapa:", errorRanking.message);
    for (const f of (filas ?? []) as { categoria_id: string; lugar_id: string; posicion: number }[]) {
      const actual = mejor.get(f.lugar_id);
      const nombre = categoriaPorId.get(f.categoria_id)?.nombre;
      if (nombre && (actual === undefined || Number(f.posicion) < actual.posicion)) {
        mejor.set(f.lugar_id, { posicion: Number(f.posicion), categoria: nombre });
      }
    }
  }

  return (data as unknown as FilaLugarMapa[]).flatMap((fila) => {
    if (fila.lat === null || fila.lng === null) return [];
    const cats = (fila.lugar_categorias ?? [])
      .filter((lc) => lc.estado === "aprobado")
      .map((lc) => categoriaPorId.get(lc.categoria_id))
      .filter((c) => c !== undefined)
      .map((c) => ({ slug: c.slug, nombre: c.nombre, seccion_slug: c.seccion_slug }));
    if (cats.length === 0) return [];
    const puesto = mejor.get(fila.id);
    return [
      {
        ...aLugarResumen(fila, fila.fotos),
        lat: fila.lat,
        lng: fila.lng,
        categorias: cats,
        mejorPosicion: puesto?.posicion ?? null,
        mejorCategoria: puesto?.categoria ?? null,
      },
    ];
  });
}

/** Entrada del buscador: un lugar en una categoría donde compite. */
export type EntradaIndice = {
  lugarId: string;
  slug: string;
  nombre: string;
  barrio: string | null;
  categoriaSlug: string;
  categoriaNombre: string;
  /** null si la categoría todavía no tiene votos (no hay puesto que mostrar). */
  posicion: number | null;
};

/**
 * Índice plano para el buscador del ranking: cada lugar en cada categoría activa
 * donde compite. Cacheado una hora: cambiar de nombre o de categoría no es urgente.
 */
export async function obtenerIndiceBusqueda(): Promise<EntradaIndice[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG_LUGARES, TAG_RANKINGS);

  if (!supabaseConfigurado()) return [];
  const supabase = crearClientePublico();
  const [categorias, temporada] = await Promise.all([obtenerCategorias(), obtenerTemporadaActual()]);
  if (!temporada || categorias.length === 0) return [];

  const [{ data: filas, error }, { data: lugares, error: errorLugares }] = await Promise.all([
    supabase
      .from("ranking")
      .select("categoria_id, lugar_id, votos, posicion")
      .eq("temporada_id", temporada.id)
      .in(
        "categoria_id",
        categorias.map((c) => c.id),
      ),
    supabase.from("lugares").select("id, slug, nombre, barrio").eq("estado", "aprobado"),
  ]);
  if (error || errorLugares) {
    console.error("[datos/lugares] Error armando el índice de búsqueda:", (error ?? errorLugares)?.message);
    return [];
  }

  const lugarPorId = new Map((lugares as { id: string; slug: string; nombre: string; barrio: string | null }[]).map((l) => [l.id, l]));
  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));
  const totales = new Map<string, number>();
  for (const f of filas as { categoria_id: string; votos: number }[]) {
    totales.set(f.categoria_id, (totales.get(f.categoria_id) ?? 0) + f.votos);
  }

  return (filas as { categoria_id: string; lugar_id: string; posicion: number }[]).flatMap((f) => {
    const lugar = lugarPorId.get(f.lugar_id);
    const categoria = categoriaPorId.get(f.categoria_id);
    if (!lugar || !categoria) return [];
    return [
      {
        lugarId: lugar.id,
        slug: lugar.slug,
        nombre: lugar.nombre,
        barrio: lugar.barrio,
        categoriaSlug: categoria.slug,
        categoriaNombre: categoria.nombre,
        posicion: (totales.get(f.categoria_id) ?? 0) > 0 ? Number(f.posicion) : null,
      },
    ];
  });
}
