// Límites de uso por día sobre consumir_limite() (tabla limites_tasa).
// consumir_limite solo la puede ejecutar la clave secreta: se llama desde el
// servidor DESPUÉS de verificar la sesión. Si no se puede comprobar el límite
// se rechaza el pedido (nunca queda abierto).

import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { hashIpActual } from "@/lib/acciones/comun";

export type EstadoLimite = "ok" | "excedido" | "error";

async function consumir(clave: string, maximo: number, ventana: string): Promise<EstadoLimite> {
  try {
    const { data, error } = await crearClienteAdmin().rpc("consumir_limite", { p_clave: clave, p_maximo: maximo, p_ventana: ventana });
    if (error) {
      console.error("[limites] consumir_limite:", error.code, error.message);
      return "error";
    }
    return data === true ? "ok" : "excedido";
  } catch (e) {
    console.error("[limites] No se pudo consultar el límite:", e instanceof Error ? e.message : e);
    return "error";
  }
}

/** Consume un cupo de una clave cualquiera (p. ej. "errores:ip:<hash>") en la ventana indicada (intervalo de Postgres). */
export async function consumirLimite(clave: string, maximo: number, ventana: string): Promise<EstadoLimite> {
  return consumir(clave, maximo, ventana);
}

/**
 * Consume un cupo diario por persona y por IP (hash). Con IP compartida
 * (datos móviles, wifi de facultades) el tope por IP es mucho más alto.
 */
export async function consumirCupoDiario(
  accion: string,
  usuarioId: string,
  maximoUsuario: number,
  maximoIp: number,
): Promise<EstadoLimite> {
  const porUsuario = await consumir(`${accion}:usuario:${usuarioId}`, maximoUsuario, "1 day");
  if (porUsuario !== "ok") return porUsuario;
  const ip = await hashIpActual();
  if (!ip) return "ok";
  return consumir(`${accion}:ip:${ip}`, maximoIp, "1 day");
}

/**
 * Devuelve un cupo diario consumido cuando la falla fue del servidor (Storage, base),
 * nunca cuando la persona hizo algo mal: así no se abre un hueco para evadir el tope.
 * Usa la misma ventana fija de 1 día (UTC) que consumir_limite(); es de mejor esfuerzo.
 */
export async function devolverCupoDiario(accion: string, usuarioId: string): Promise<void> {
  try {
    const admin = crearClienteAdmin();
    const inicio = new Date(Math.floor(Date.now() / 86_400_000) * 86_400_000).toISOString();
    const ip = await hashIpActual();
    for (const clave of [`${accion}:usuario:${usuarioId}`, ...(ip ? [`${accion}:ip:${ip}`] : [])]) {
      const { data } = await admin.from("limites_tasa").select("contador").eq("clave", clave).eq("ventana_inicio", inicio).maybeSingle();
      const contador = (data as { contador: number } | null)?.contador ?? 0;
      if (contador > 0) {
        await admin.from("limites_tasa").update({ contador: contador - 1 }).eq("clave", clave).eq("ventana_inicio", inicio).eq("contador", contador);
      }
    }
  } catch (e) {
    console.error("[limites] No se pudo devolver el cupo:", e instanceof Error ? e.message : e);
  }
}
