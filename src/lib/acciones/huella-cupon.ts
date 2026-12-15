// Huella de una persona para los cupones: HMAC-SHA256(IP_HASH_SALT, "cupon:" + correo normalizado), en hexadecimal.
// Solo servidor. Permite dar un único beneficio por persona aunque borre la cuenta o cambie el voto, sin
// guardar el correo. Sin IP_HASH_SALT no hay huella y los cupones no se entregan.

import "server-only";
import { createHmac } from "node:crypto";
import { normalizarCorreo } from "@/lib/cupones";

export function huellaCupon(correo: string): string | null {
  const sal = process.env.IP_HASH_SALT;
  if (!sal) return null;
  const normalizado = normalizarCorreo(correo);
  if (!normalizado) return null;
  return createHmac("sha256", sal).update(`cupon:${normalizado}`).digest("hex");
}
