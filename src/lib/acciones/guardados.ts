"use server";

// Guardados "Quiero ir". Se escribe con el cliente CON SESIÓN: la RLS exige que el lugar esté publicado
// y que cada persona toque solo lo suyo; un trigger frena en 200.

import { refresh } from "next/cache";
import { esUuid, falloBase, usuarioParaAccion } from "@/lib/acciones/comun";
import { consumirCupoDiario } from "@/lib/acciones/limites";
import { exito, fallo, type CodigoErrorComun, type Resultado } from "@/lib/resultado";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const CAMBIOS_POR_DIA = 100;
const CAMBIOS_POR_DIA_IP = 400;
const GUARDADOS_MAX = 200;

/** Guarda (true) o quita (false) un lugar. Idempotente: repetirlo devuelve el mismo resultado. */
export async function alternarGuardado(lugarId: string, guardar: boolean): Promise<Resultado<{ guardado: boolean }, CodigoErrorComun | "limite">> {
  try {
    const usuario = await usuarioParaAccion();
    if ("ok" in usuario) return usuario;
    if (!esUuid(lugarId) || typeof guardar !== "boolean") return fallo("datos_invalidos", "Datos inválidos.");

    const cupo = await consumirCupoDiario("guardar", usuario.id, CAMBIOS_POR_DIA, CAMBIOS_POR_DIA_IP);
    if (cupo === "excedido") return fallo("limite", "Hiciste muchos cambios hoy. Probá de nuevo mañana.");
    if (cupo === "error") return fallo("error", "No pudimos comprobar tus límites de uso. Probá de nuevo en un rato.");

    const supabase = await crearClienteServidor();
    const { error } = guardar
      ? await supabase.from("guardados").insert({ usuario_id: usuario.id, lugar_id: lugarId })
      : await supabase.from("guardados").delete().eq("usuario_id", usuario.id).eq("lugar_id", lugarId);

    // 23505: ya estaba guardado.
    if (error && error.code !== "23505") {
      if (error.code === "PGRST205" || error.code === "42P01") return fallo("sin_configurar", "Los guardados todavía no están disponibles.");
      if (error.code === "P0001" && error.message.includes("limite_guardados")) {
        return fallo("limite", `Podés guardar hasta ${GUARDADOS_MAX} lugares. Quitá alguno para sumar otro.`);
      }
      if (error.code === "42501" || error.code === "23503") return fallo("no_encontrado", "Ese lugar ya no está publicado.");
      return falloBase(error, guardar ? "Guardar lugar" : "Quitar guardado");
    }

    refresh();
    return exito({ guardado: guardar }, guardar ? "Guardado en Quiero ir." : "Quitado de Quiero ir.");
  } catch (e) {
    console.error("[guardados] alternarGuardado:", e instanceof Error ? e.message : e);
    return fallo("error", "No pudimos actualizar tus guardados. Probá de nuevo en un rato.");
  }
}
