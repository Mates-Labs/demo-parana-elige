// Temporada activa (pública, cacheada).

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";
import type { Temporada, TemporadaActual } from "@/lib/tipos";

export const TAG_TEMPORADA = "temporada";

export function estaAbierta(t: Temporada, ahora = new Date()): boolean {
  if (!t.activa) return false;
  if (t.inicia_en && new Date(t.inicia_en) > ahora) return false;
  if (t.termina_en && new Date(t.termina_en) <= ahora) return false;
  return true;
}

/**
 * La temporada activa (o null si no hay ninguna).
 * `abierta` es orientativo (puede tener unos minutos de caché): el servidor
 * vuelve a chequear al votar.
 */
export async function obtenerTemporadaActual(): Promise<TemporadaActual | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_TEMPORADA);

  if (!supabaseConfigurado()) return null;

  const { data, error } = await crearClientePublico()
    .from("temporadas")
    .select("id, slug, nombre, inicia_en, termina_en, activa")
    .eq("activa", true)
    .maybeSingle();

  if (error) {
    console.error("[datos/temporada] Error leyendo la temporada:", error.message);
    return null;
  }
  if (!data) return null;

  const temporada = data as Temporada;
  return { ...temporada, abierta: estaAbierta(temporada) };
}
