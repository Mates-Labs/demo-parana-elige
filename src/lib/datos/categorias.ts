// Lecturas públicas de secciones y categorías.
// Usan "use cache": se sirven desde caché y se renuevan solas cada pocos minutos
// (o al instante con revalidateTag("categorias") cuando un admin edita algo).

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";
import type { Categoria, SeccionConCategorias } from "@/lib/tipos";

/**
 * Secciones con sus categorías activas, ordenadas.
 * Devuelve null si Supabase no está configurado todavía.
 */
export async function obtenerSeccionesConCategorias(): Promise<SeccionConCategorias[] | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("categorias");

  if (!supabaseConfigurado()) return null;

  const supabase = crearClientePublico();
  const { data, error } = await supabase
    .from("secciones")
    .select(
      "id, slug, nombre, emoji, orden, categorias (id, seccion_id, slug, nombre, titulo, descripcion, emoji, activa, destacada, es_portada, orden)",
    )
    .order("orden")
    .order("orden", { referencedTable: "categorias" });

  if (error) {
    console.error("[datos/categorias] Error leyendo secciones:", error.message);
    return [];
  }

  // La RLS ya filtra las categorías inactivas; las secciones vacías no se muestran.
  return (data as SeccionConCategorias[])
    .map((seccion) => ({
      ...seccion,
      categorias: (seccion.categorias as Categoria[]).filter((c) => c.activa),
    }))
    .filter((seccion) => seccion.categorias.length > 0);
}
