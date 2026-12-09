"use server";

// Acciones de la cuenta propia. Se escribe con el cliente CON SESIÓN: la RLS limita
// cada perfil a su dueño y el trigger impide tocar rol y baneo.

import { crearClienteServidor } from "@/lib/supabase/servidor";
import { usuarioParaAccion } from "@/lib/acciones/comun";
import { exito, fallo, type Resultado } from "@/lib/resultado";
import { VERSION_TERMINOS } from "@/lib/terminos";

/** Registra la aceptación de los Términos vigentes y la confirmación de mayoría de edad. */
export async function aceptarTerminos(datos: { version: string; mayorDe18: boolean }): Promise<Resultado<null>> {
  try {
    const usuario = await usuarioParaAccion({ exigirConsentimiento: false });
    if ("ok" in usuario) return usuario;

    if (datos?.mayorDe18 !== true || datos?.version !== VERSION_TERMINOS) {
      return fallo("datos_invalidos", "Tenés que aceptar los Términos y confirmar que tenés 18 años o más.");
    }

    const ahora = new Date().toISOString();
    const supabase = await crearClienteServidor();
    const { error } = await supabase
      .from("perfiles")
      .update({ terminos_aceptados_en: ahora, terminos_version: VERSION_TERMINOS, mayor_18_confirmado_en: ahora })
      .eq("id", usuario.id);
    if (error) {
      console.error("[cuenta] No se pudo registrar la aceptación:", error.code, error.message);
      return fallo("error", "No pudimos guardar tu aceptación. Probá de nuevo en un rato.");
    }
    return exito(null, "Listo, ya podés participar.");
  } catch (e) {
    console.error("[cuenta] aceptarTerminos:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos guardar tu aceptación. Probá de nuevo en un rato.");
  }
}
