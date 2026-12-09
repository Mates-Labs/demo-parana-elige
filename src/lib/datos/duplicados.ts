// Lugares aprobados en versión mínima (nombre y ubicación) para detectar
// duplicados al proponer. Cacheado: se renueva cada tanto o al aprobar un lugar.

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { TAG_LUGARES } from "@/lib/datos/lugares";
import type { LugarConocido } from "@/lib/duplicados";

const TAMANIO_PAGINA = 1000;
const MAX_PAGINAS = 20;

export async function obtenerLugaresConocidos(): Promise<LugarConocido[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_LUGARES);

  if (!supabaseConfigurado()) return [];
  const supabase = crearClientePublico();
  const salida: LugarConocido[] = [];
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const { data, error } = await supabase
      .from("lugares")
      .select("slug, nombre, barrio, lat, lng")
      .eq("estado", "aprobado")
      .order("slug")
      .range(pagina * TAMANIO_PAGINA, (pagina + 1) * TAMANIO_PAGINA - 1);
    if (error) {
      console.error("[datos/duplicados] Error leyendo lugares:", error.message);
      return salida;
    }
    const filas = (data ?? []) as LugarConocido[];
    salida.push(...filas);
    if (filas.length < TAMANIO_PAGINA) break;
  }
  return salida;
}
