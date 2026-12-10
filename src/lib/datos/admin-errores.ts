// Lecturas del panel admin para los errores de la app (NO cacheadas, con la sesión del admin:
// la RLS de errores_app vuelve a chequear es_admin()). Devuelven null si quien llama no es admin
// o si la consulta falla (la página muestra un error). Usarlas dentro de <Suspense> bajo /admin.

import "server-only";
import { clienteAdmin } from "@/lib/datos/admin";

export type ErrorAdmin = {
  id: number;
  origen: "cliente" | "servidor";
  mensaje: string;
  ruta: string;
  digest: string | null;
  veces: number;
  primeraEn: string;
  ultimaEn: string;
  visto: boolean;
};

export type FiltroErrores = "nuevos" | "todos";

/** Errores agrupados por (huella, día), los más recientes primero. Máximo 200. */
export async function obtenerErroresAdmin(filtro: FiltroErrores = "nuevos"): Promise<ErrorAdmin[] | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  let consulta = supabase
    .from("errores_app")
    .select("id, origen, mensaje, ruta, digest, veces, primera_en, ultima_en, visto_en")
    .order("ultima_en", { ascending: false })
    .limit(200);
  if (filtro === "nuevos") consulta = consulta.is("visto_en", null);
  const { data, error } = await consulta;
  if (error) {
    console.error("[datos/admin] errores:", error.message);
    return null;
  }
  type Fila = {
    id: number;
    origen: "cliente" | "servidor";
    mensaje: string;
    ruta: string;
    digest: string | null;
    veces: number;
    primera_en: string;
    ultima_en: string;
    visto_en: string | null;
  };
  return ((data ?? []) as Fila[]).map((f) => ({
    id: f.id,
    origen: f.origen,
    mensaje: f.mensaje,
    ruta: f.ruta,
    digest: f.digest,
    veces: f.veces,
    primeraEn: f.primera_en,
    ultimaEn: f.ultima_en,
    visto: f.visto_en !== null,
  }));
}

/** Cantidad de errores sin revisar de las últimas 24 h (mismo criterio que el resumen). null si no es admin o falla. */
export async function contarErroresNuevos(): Promise<number | null> {
  const supabase = await clienteAdmin();
  if (!supabase) return null;
  const { count, error } = await supabase
    .from("errores_app")
    .select("id", { count: "exact", head: true })
    .is("visto_en", null)
    .gt("ultima_en", new Date(Date.now() - 24 * 3_600_000).toISOString());
  if (error) {
    console.error("[datos/admin] contar errores:", error.message);
    return null;
  }
  return count ?? 0;
}
