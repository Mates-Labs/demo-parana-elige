// Funciones puras de cupones. Sin "server-only": las usan el servidor y los Client Components.
// La huella con el correo (HMAC) está aparte, en acciones/huella-cupon.ts, porque necesita node:crypto.

import type { EstadoCodigoCupon } from "@/lib/tipos";

/** 8 caracteres de 32 símbolos = 40 bits. Sin 0, O, 1 ni I (no se confunden al dictarlos). Igual que cupon_codigo_nuevo(). */
export const ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const LARGO_CODIGO = 8;
export const PREFIJO_CODIGO = "PE";
export const TOPE_MAXIMO_CUPON = 500;
export const CUPON_TITULO_MIN = 5;
export const CUPON_TITULO_MAX = 80;
export const CUPON_CONDICIONES_MIN = 20;
export const CUPON_CONDICIONES_MAX = 1000;
export const CUPON_PEDIDO_MIN = 3;
export const CUPON_PEDIDO_MAX = 200;
/** Máximo de códigos por persona y ventana (los valores reales están en ajustes_cupones; esto es solo para mostrar). */
export const CUPONES_POR_SEMANA = 3;
export const CUENTA_MIN_HORAS_CUPON = 24;

const FORMATO_CODIGO = new RegExp(`^[${ALFABETO_CODIGO}]{${LARGO_CODIGO}}$`);

/** "ABCDEFGH" → "PE-ABCD-EFGH". Si no tiene el formato esperado devuelve el texto tal cual. */
export function formatearCodigo(codigo: string): string {
  if (!FORMATO_CODIGO.test(codigo)) return codigo;
  return `${PREFIJO_CODIGO}-${codigo.slice(0, 4)}-${codigo.slice(4)}`;
}

/**
 * Lo que escribe la persona ("pe-abcd efgh", "ABCD-EFGH"…) → 8 caracteres en mayúscula, o null si no puede
 * ser un código nuestro (largo, caracteres ambiguos). Nunca consulta la base: filtra lo evidentemente inválido.
 */
export function normalizarCodigo(entrada: unknown): string | null {
  if (typeof entrada !== "string" || entrada.length > 40) return null;
  let t = entrada.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (t.length === LARGO_CODIGO + PREFIJO_CODIGO.length && t.startsWith(PREFIJO_CODIGO)) t = t.slice(PREFIJO_CODIGO.length);
  return FORMATO_CODIGO.test(t) ? t : null;
}

/**
 * Correo en su forma canónica para calcular la huella: minúsculas, sin espacios; en Gmail se ignoran los puntos
 * y el "+etiqueta" (son la misma cuenta). Devuelve null si no parece un correo.
 */
export function normalizarCorreo(correo: unknown): string | null {
  if (typeof correo !== "string") return null;
  const limpio = correo.trim().toLowerCase();
  const partes = limpio.split("@");
  if (partes.length !== 2) return null;
  let [local, dominio] = partes;
  if (!local || !dominio || !dominio.includes(".") || /\s/.test(limpio)) return null;
  if (dominio === "gmail.com" || dominio === "googlemail.com") {
    local = local.split("+")[0].replace(/\./g, "");
    dominio = "gmail.com";
    if (!local) return null;
  }
  return `${local}@${dominio}`;
}

/** Estado que se le muestra a la persona: un código vigente cuya fecha de canje pasó figura como "vencido". */
export function estadoVisibleCodigo(
  estado: Exclude<EstadoCodigoCupon, "vencido">,
  canjeHasta: string | Date,
  ahora: Date = new Date(),
): EstadoCodigoCupon {
  if (estado === "vigente" && ahora.getTime() > new Date(canjeHasta).getTime()) return "vencido";
  return estado;
}

/** ¿Se está entregando hoy? (mismo criterio que la vista cupones_publicos, menos el interruptor general). */
export function cuponSeEntrega(
  c: { desde: string; hasta: string; restantes: number },
  ahora: Date = new Date(),
): boolean {
  return c.restantes > 0 && ahora.getTime() >= new Date(c.desde).getTime() && ahora.getTime() < new Date(c.hasta).getTime();
}
