// Datos del sitemap: slugs con fecha de última modificación de lugares aprobados
// y de categorías activas. Cacheado una hora: no es urgente que aparezca al instante.

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { TAG_CATEGORIAS } from "@/lib/datos/categorias";
import { TAG_LUGARES } from "@/lib/datos/lugares";

export type EntradaSlug = { slug: string; modificado: string | null };

/** PostgREST devuelve como máximo 1000 filas por pedido: se pagina con range. */
const TAMANIO_PAGINA = 1000;
/** Tope duro de páginas (50 000 lugares = el máximo de un sitemap). */
const MAX_PAGINAS = 50;

/** Lugares aprobados con su última modificación. Si Supabase falla devuelve []. */
export async function obtenerLugaresParaSitemap(): Promise<EntradaSlug[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG_LUGARES);

  if (!supabaseConfigurado()) return [];
  const supabase = crearClientePublico();
  const salida: EntradaSlug[] = [];
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const { data, error } = await supabase
      .from("lugares")
      .select("slug, actualizado_en")
      .eq("estado", "aprobado")
      .order("slug")
      .range(pagina * TAMANIO_PAGINA, (pagina + 1) * TAMANIO_PAGINA - 1);
    if (error) {
      console.error("[datos/sitemap] Error leyendo lugares:", error.message);
      return salida;
    }
    const filas = (data ?? []) as { slug: string; actualizado_en: string | null }[];
    salida.push(...filas.map((f) => ({ slug: f.slug, modificado: f.actualizado_en })));
    if (filas.length < TAMANIO_PAGINA) break;
  }
  return salida;
}

/** Categorías activas (sus rankings públicos). */
export async function obtenerCategoriasParaSitemap(): Promise<EntradaSlug[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAG_CATEGORIAS);

  if (!supabaseConfigurado()) return [];
  const { data, error } = await crearClientePublico().from("categorias").select("slug, actualizado_en").eq("activa", true).order("orden");
  if (error) {
    console.error("[datos/sitemap] Error leyendo categorías:", error.message);
    return [];
  }
  return (data as { slug: string; actualizado_en: string | null }[]).map((f) => ({ slug: f.slug, modificado: f.actualizado_en }));
}
