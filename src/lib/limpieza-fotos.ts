// Limpieza de archivos huérfanos de fotos-pendientes (solo servidor).
// Un archivo queda huérfano si alguien lo subió y nunca llegó a registrarlo
// (cerró la pestaña, falló la red): ocupa espacio y no lo ve nadie. Se borran los
// que tienen más de 3 días y no figuran en la tabla fotos.

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "fotos-pendientes";
const EDAD_MINIMA_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_CARPETAS = 200;
const MAX_BORRADOS = 500;

type Objeto = { name: string; created_at?: string | null; metadata?: { size?: number } | null };

export async function limpiarFotosHuerfanas(admin: SupabaseClient): Promise<{ revisados: number; borrados: number; bytes: number }> {
  const limite = Date.now() - EDAD_MINIMA_MS;
  const { data: raiz, error } = await admin.storage.from(BUCKET).list("", { limit: MAX_CARPETAS });
  if (error) throw new Error(`No se pudo listar ${BUCKET}: ${error.message}`);

  let revisados = 0;
  let bytes = 0;
  const huerfanas: string[] = [];

  for (const carpeta of (raiz ?? []) as Objeto[]) {
    if (huerfanas.length >= MAX_BORRADOS) break;
    const { data: archivos, error: errorCarpeta } = await admin.storage.from(BUCKET).list(carpeta.name, { limit: 1000 });
    if (errorCarpeta) throw new Error(`No se pudo listar ${carpeta.name}: ${errorCarpeta.message}`);
    const viejos = ((archivos ?? []) as Objeto[]).filter((o) => o.metadata?.size !== undefined && o.created_at && new Date(o.created_at).getTime() < limite);
    revisados += viejos.length;
    if (viejos.length === 0) continue;

    const rutas = viejos.map((o) => `${carpeta.name}/${o.name}`);
    const { data: registradas, error: errorFilas } = await admin.from("fotos").select("ruta").in("ruta", rutas);
    if (errorFilas) throw new Error(`No se pudo leer fotos: ${errorFilas.message}`);
    const conFila = new Set(((registradas ?? []) as { ruta: string }[]).map((f) => f.ruta));
    for (const o of viejos) {
      const ruta = `${carpeta.name}/${o.name}`;
      if (!conFila.has(ruta) && huerfanas.length < MAX_BORRADOS) {
        huerfanas.push(ruta);
        bytes += Number(o.metadata?.size ?? 0);
      }
    }
  }

  if (huerfanas.length > 0) {
    const { error: errorBorrar } = await admin.storage.from(BUCKET).remove(huerfanas);
    if (errorBorrar) throw new Error(`No se pudieron borrar los huérfanos: ${errorBorrar.message}`);
  }
  return { revisados, borrados: huerfanas.length, bytes };
}
