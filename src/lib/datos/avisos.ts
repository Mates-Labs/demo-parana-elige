// Preferencia de avisos de la persona logueada. Depende de cookies: va dentro de <Suspense>.

import "server-only";
import { obtenerUsuarioActual } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** null = sin sesión o los avisos todavía no existen en la base (no mostrar el interruptor). */
export async function obtenerMisAvisos(): Promise<{ activos: boolean } | null> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return null;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("perfiles").select("avisos_correo").eq("id", usuario.id).maybeSingle();
  if (error) {
    if (error.code !== "42703") console.error("[datos/avisos]:", error.code, error.message);
    return null;
  }
  return data ? { activos: (data as { avisos_correo: boolean }).avisos_correo } : null;
}
