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
