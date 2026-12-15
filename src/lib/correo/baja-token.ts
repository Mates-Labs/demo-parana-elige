// Enlace de baja sin sesión: t = HMAC-SHA256(secreto, "baja:" + usuarioId). Módulo puro de Node.
// No vence a propósito: un correo viejo tiene que seguir permitiendo darse de baja.

import { createHmac, timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function firmarBaja(usuarioId: string, secreto: string): string {
  return createHmac("sha256", secreto).update(`baja:${usuarioId}`).digest("hex");
}

export function bajaValida(usuarioId: unknown, token: unknown, secreto: string): boolean {
  if (!secreto || typeof usuarioId !== "string" || typeof token !== "string") return false;
  if (!UUID.test(usuarioId) || !/^[0-9a-f]{64}$/.test(token)) return false;
  return timingSafeEqual(Buffer.from(token, "hex"), Buffer.from(firmarBaja(usuarioId, secreto), "hex"));
}
