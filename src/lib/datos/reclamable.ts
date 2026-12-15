// ¿Se puede reclamar este lugar ("¿Es tu lugar?")? Regla única: solo comercios, nunca espacios públicos.
// La base la repite en lugar_es_reclamable() (migración 20261210000450): si cambia acá, cambia allá.

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { crearClienteAdmin } from "@/lib/supabase/admin";

const CATEGORIAS_COMERCIALES = new Set([
  "restaurantes",
  "parrillas",
  "pizzerias",
  "hamburgueserias",
  "rotiserias",
  "cafeterias",
  "panaderias",
  "heladerias",
  "bares",
  "teatro-y-cine",
]);
const CATEGORIAS_PUBLICAS = new Set(["plazas-y-parques", "rio-y-playas", "miradores"]);
/** Espacios municipales que igual figuran en una categoría comercial. */
const LUGARES_PUBLICOS = new Set(["teatro-3-de-febrero"]);

/** `categorias`: slugs de TODAS las categorías aprobadas del lugar, activas o no. */
export function esReclamable(slug: string, categorias: string[]): boolean {
  return (
    !LUGARES_PUBLICOS.has(slug) &&
    categorias.some((c) => CATEGORIAS_COMERCIALES.has(c)) &&
    !categorias.some((c) => CATEGORIAS_PUBLICAS.has(c))
  );
}

/**
 * Lee las categorías aprobadas del lugar y aplica la regla. null = no se pudo leer.
 * La RLS oculta las categorías inactivas: se leen con la clave secreta. Sin ella se usa `publico`
 * y, si alguna categoría queda oculta, el lugar se trata como no reclamable (ante la duda, no).
 */
export async function leerReclamable(publico: SupabaseClient, lugarId: string, slug: string): Promise<boolean | null> {
  const supabase = process.env.SUPABASE_SECRET_KEY ? crearClienteAdmin() : publico;
  const { data, error } = await supabase
    .from("lugar_categorias")
    .select("categorias (slug)")
    .eq("lugar_id", lugarId)
    .eq("estado", "aprobado");
  if (error) {
    console.error("[datos/reclamable] Error leyendo categorías:", error.message);
    return null;
  }

  const filas = data as unknown as { categorias: { slug: string } | null }[];
  const slugs = filas.flatMap((f) => (f.categorias ? [f.categorias.slug] : []));
  return slugs.length === filas.length && esReclamable(slug, slugs);
}
