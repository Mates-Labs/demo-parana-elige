"use server";

// Preferencia de avisos por correo. Vale también para cuentas suspendidas o sin consentimiento vigente:
// darse de baja de un correo siempre se puede. La RLS limita a la propia fila.

import { refresh } from "next/cache";
import { exito, fallo, type Resultado } from "@/lib/resultado";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function cambiarAvisosCorreo(activo: boolean): Promise<Resultado<{ activos: boolean }>> {
  try {
    if (!supabaseConfigurado()) return fallo("sin_configurar", "La web todavía no está conectada a la base de datos.");
    if (typeof activo !== "boolean") return fallo("datos_invalidos", "Datos inválidos.");

    const supabase = await crearClienteServidor();
    const { data: sesion } = await supabase.auth.getUser();
    const usuario = sesion?.user;
    if (!usuario) return fallo("sin_sesion", "Iniciá sesión para continuar.");

    const { data, error } = await supabase.from("perfiles").update({ avisos_correo: activo }).eq("id", usuario.id).select("id");
    if (error) {
      console.error("[avisos] cambiarAvisosCorreo:", error.code, error.message);
      // Falta la migración 20.
      if (error.code === "PGRST204" || error.code === "42703") return fallo("sin_configurar", "Los avisos por correo todavía no están disponibles.");
      return fallo("error", "No pudimos guardar el cambio. Probá de nuevo.");
    }
    if (!data?.length) return fallo("no_encontrado", "No encontramos tu perfil.");

    refresh();
    return exito({ activos: activo }, activo ? "Avisos por correo activados." : "Avisos por correo desactivados.");
  } catch (e) {
    console.error("[avisos] cambiarAvisosCorreo:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos guardar el cambio. Probá de nuevo.");
  }
}
