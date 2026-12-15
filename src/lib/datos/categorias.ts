// Lecturas públicas de secciones y categorías.
// Usan "use cache": se sirven desde caché y se renuevan solas cada hora
// (o al instante cuando un admin edita algo: updateTag("categorias")). Las categorías casi
// no cambian y solo las toca el panel de admin, que invalida la etiqueta; así la portada y el
// resto de las páginas no se regeneran cada minuto por nada.

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";
import {
  aCategoria,
  aCategoriaConSeccion,
  aSeccion,
  COLUMNAS_CATEGORIA,
  COLUMNAS_SECCION,
  uno,
  type FilaCategoria,
  type FilaSeccion,
} from "@/lib/datos/mapeos";
import type { CategoriaConSeccion, SeccionConCategorias } from "@/lib/tipos";

export const TAG_CATEGORIAS = "categorias";

type FilaSeccionConCategorias = FilaSeccion & { categorias: FilaCategoria[] };
type FilaCategoriaConSeccion = FilaCategoria & {
  secciones: { slug: string; nombre: string } | { slug: string; nombre: string }[] | null;
};

/**
 * Secciones con sus categorías ACTIVAS, ordenadas. Las secciones vacías no se devuelven.
 * Devuelve null si Supabase no está configurado todavía.
 */
export async function obtenerSeccionesConCategorias(): Promise<SeccionConCategorias[] | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG_CATEGORIAS);

  if (!supabaseConfigurado()) return null;

  const supabase = crearClientePublico();
  const { data, error } = await supabase
    .from("secciones")
    .select(`${COLUMNAS_SECCION}, categorias (${COLUMNAS_CATEGORIA})`)
    .order("orden")
    .order("orden", { referencedTable: "categorias" });

  if (error) {
    console.error("[datos/categorias] Error leyendo secciones:", error.message);
    return [];
  }

  return (data as unknown as FilaSeccionConCategorias[])
    .map((fila) => ({
      ...aSeccion(fila),
      // La RLS ya filtra las inactivas para anon; el filtro es una segunda red.
      categorias: fila.categorias.filter((c) => c.activa).map(aCategoria),
    }))
    .filter((seccion) => seccion.categorias.length > 0);
}

/** Todas las categorías activas en una lista plana, con el slug y nombre de su sección. */
export async function obtenerCategorias(): Promise<CategoriaConSeccion[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG_CATEGORIAS);

  if (!supabaseConfigurado()) return [];

  const supabase = crearClientePublico();
  const { data, error } = await supabase
    .from("categorias")
    .select(`${COLUMNAS_CATEGORIA}, secciones (slug, nombre, orden)`)
    .eq("activa", true)
    .order("orden");

  if (error) {
    console.error("[datos/categorias] Error leyendo categorías:", error.message);
    return [];
  }

  return (data as unknown as (FilaCategoriaConSeccion & { secciones: { orden?: number } })[])
    .map((fila) => ({ fila, seccion: uno(fila.secciones) as { slug: string; nombre: string; orden?: number } | null }))
    .sort((a, b) => (a.seccion?.orden ?? 0) - (b.seccion?.orden ?? 0) || a.fila.orden - b.fila.orden)
    .map(({ fila, seccion }) => aCategoriaConSeccion(fila, seccion));
}

/** Una categoría activa por slug (null si no existe o está oculta). */
export async function obtenerCategoria(slug: string): Promise<CategoriaConSeccion | null> {
  const categorias = await obtenerCategorias();
  return categorias.find((c) => c.slug === slug) ?? null;
}

/** La categoría marcada como portada (su ganador es la foto del inicio). */
export async function obtenerCategoriaPortada(): Promise<CategoriaConSeccion | null> {
  const categorias = await obtenerCategorias();
  return categorias.find((c) => c.es_portada) ?? null;
}

/** Las categorías destacadas en el inicio, en orden. */
export async function obtenerCategoriasDestacadas(): Promise<CategoriaConSeccion[]> {
  const categorias = await obtenerCategorias();
  return categorias.filter((c) => c.destacada);
}
