// Variables de entorno públicas de Supabase.
// Las NEXT_PUBLIC_* se incrustan en el build, así que sirven en servidor y navegador.

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** ¿Están cargadas las variables de Supabase? Permite que la web arranque sin ellas. */
export function supabaseConfigurado(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

/** Lanza un error claro si falta configurar Supabase. */
export function exigirConfiguracion(): void {
  if (!supabaseConfigurado()) {
    throw new Error(
      "Falta configurar Supabase: completá NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local (ver README).",
    );
  }
}
