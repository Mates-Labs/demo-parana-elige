// Cliente de Supabase con la clave SECRETA: se saltea la RLS.
// Solo para el servidor y solo para tareas puntuales:
//   • emitir_voto() desde /api/votar
//   • mover fotos aprobadas entre buckets
// Nunca lo importes desde un Client Component ("server-only" lo impide).

import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, exigirConfiguracion } from "./config";

export function crearClienteAdmin() {
  exigirConfiguracion();
  const claveSecreta = process.env.SUPABASE_SECRET_KEY;
  if (!claveSecreta) {
    throw new Error("Falta SUPABASE_SECRET_KEY en las variables de entorno (ver README).");
  }

  return createClient(SUPABASE_URL, claveSecreta, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
