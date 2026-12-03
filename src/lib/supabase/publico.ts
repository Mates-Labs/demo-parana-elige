// Cliente de Supabase SIN sesión: lee solo lo que es público (lo aprobado y activo).
// Como no toca cookies, se puede usar dentro de "use cache" para que las páginas
// públicas se sirvan rápido aunque entre mucha gente desde un video viral.

import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, exigirConfiguracion } from "./config";

export function crearClientePublico() {
  exigirConfiguracion();
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
