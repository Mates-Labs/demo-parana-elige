// Chequeo liviano de existencia para el proxy: sirve para devolver un 404 real
// (con Cache Components la página ya empezó a enviarse con 200 cuando corre notFound()).
// Memoriza el resultado un minuto por slug; si Supabase falla, deja pasar (la página decide).

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseConfigurado } from "./config";

const VIGENCIA_MS = 60_000;
const MAX_ENTRADAS = 500;
const memoria = new Map<string, { existe: boolean; vence: number }>();

const CONSULTAS = {
  ranking: (slug: string) => `categorias?select=id&activa=eq.true&slug=eq.${encodeURIComponent(slug)}&limit=1`,
  lugar: (slug: string) => `lugares?select=id&estado=eq.aprobado&slug=eq.${encodeURIComponent(slug)}&limit=1`,
};

export async function existeSlug(tipo: keyof typeof CONSULTAS, slug: string): Promise<boolean> {
  if (!supabaseConfigurado() || slug.length > 120) return true;
  const clave = `${tipo}:${slug}`;
  const ahora = Date.now();
  const guardado = memoria.get(clave);
  if (guardado && guardado.vence > ahora) return guardado.existe;

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${CONSULTAS[tipo](slug)}`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` },
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!res.ok) return true;
    const filas = (await res.json()) as unknown[];
    const existe = filas.length > 0;
    if (memoria.size >= MAX_ENTRADAS) memoria.clear();
    memoria.set(clave, { existe, vence: ahora + VIGENCIA_MS });
    return existe;
  } catch {
    return true;
  }
}
