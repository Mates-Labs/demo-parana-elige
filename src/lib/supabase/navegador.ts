// Cliente de Supabase para Client Components (corre en el navegador).
// Usa la sesión guardada en cookies, así que respeta la RLS de la persona logueada.

import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, exigirConfiguracion } from "./config";

export function crearClienteNavegador() {
  exigirConfiguracion();
  return createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}
