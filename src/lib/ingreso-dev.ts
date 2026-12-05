// ¿Está habilitado el ingreso de DESARROLLO (sin Google)?
// Tienen que cumplirse las tres condiciones a la vez:
//   1. HABILITAR_INGRESO_DEV=true
//   2. NODE_ENV distinto de "production" (o sea: `npm run dev`, nunca `next start` ni Vercel)
//   3. Supabase apunta a una base LOCAL (127.0.0.1 / localhost)
// Así es imposible que quede activo en producción aunque alguien copie la variable.

import "server-only";
import { SUPABASE_URL } from "@/lib/supabase/config";

export function ingresoDevHabilitado(): boolean {
  if (process.env.HABILITAR_INGRESO_DEV !== "true") return false;
  if (process.env.NODE_ENV === "production") return false;
  try {
    const host = new URL(SUPABASE_URL).hostname;
    return host === "127.0.0.1" || host === "localhost" || host === "[::1]";
  } catch {
    return false;
  }
}
