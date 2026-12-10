"use server";

// Server Actions de /admin/errores. Cada una exige admin (adminParaAccion), escribe con el cliente
// CON SESIÓN del admin (la RLS de errores_app vuelve a chequear es_admin(); solo se puede cambiar
// visto_en), audita y devuelve un Resultado tipado sin lanzar.

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { adminParaAccion, falloBase } from "@/lib/acciones/comun";
import { auditar } from "@/lib/acciones/auditoria";
import { exito, fallo, type Resultado } from "@/lib/resultado";

const MAX_IDS = 200;

/** Marca como vistos los errores indicados (o todos los nuevos con "todos"). */
export async function marcarErroresVistos(ids: number[] | "todos"): Promise<Resultado<null>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;

    const supabase = await crearClienteServidor();
    const ahora = new Date().toISOString();
    let consulta = supabase.from("errores_app").update({ visto_en: ahora }).is("visto_en", null);
    if (ids !== "todos") {
      if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_IDS || !ids.every((i) => Number.isSafeInteger(i) && i > 0)) {
        return fallo("datos_invalidos", "Datos inválidos.");
      }
      consulta = consulta.in("id", ids);
    }
    const { data, error } = await consulta.select("id");
    if (error) return falloBase(error, "marcarErroresVistos");

    await auditar(admin.id, "errores.marcar_vistos", "errores_app", null, { cantidad: data?.length ?? 0, todos: ids === "todos" });
    revalidatePath("/admin/errores");
    revalidatePath("/admin");
    return exito(null, "Errores marcados como vistos.");
  } catch (e) {
    console.error("[admin-errores] marcarErroresVistos:", e instanceof Error ? e.message : e);
    return fallo("error", "Algo salió mal. Probá de nuevo.");
  }
}

/** Borra los errores ya vistos. */
export async function borrarErroresVistos(): Promise<Resultado<{ borrados: number }>> {
  try {
    const admin = await adminParaAccion();
    if ("ok" in admin) return admin;

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.from("errores_app").delete().not("visto_en", "is", null).select("id");
    if (error) return falloBase(error, "borrarErroresVistos");

    const borrados = data?.length ?? 0;
    await auditar(admin.id, "errores.borrar_vistos", "errores_app", null, { borrados });
    revalidatePath("/admin/errores");
    revalidatePath("/admin");
    return exito({ borrados }, borrados === 0 ? "No había errores vistos para borrar." : `Se borraron ${borrados} errores vistos.`);
  } catch (e) {
    console.error("[admin-errores] borrarErroresVistos:", e instanceof Error ? e.message : e);
    return fallo("error", "Algo salió mal. Probá de nuevo.");
  }
}
