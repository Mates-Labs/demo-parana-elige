// Búsqueda global: llama al RPC public.buscar() (migración 14) con la clave pública.
// No se cachea acá: la respuesta HTTP la cachea la CDN (Cache-Control en /api/buscar).
// No se registra qué se busca (ni en logs ni en la base).

import "server-only";
import { z } from "zod";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";
import type { ResultadoBusqueda } from "@/lib/tipos";

const Lugar = z.object({
  tipo: z.literal("lugar"),
  slug: z.string(),
  nombre: z.string(),
  barrio: z.string().nullable(),
  rubro: z.string().nullable(),
  detalle: z.string().nullable(),
  categoria: z.object({ slug: z.string(), nombre: z.string() }).nullable(),
});
const Categoria = z.object({
  tipo: z.literal("categoria"),
  slug: z.string(),
  nombre: z.string(),
  seccion: z.string(),
  detalle: z.string().nullable(),
});
const Respuesta = z.object({ lugares: z.array(Lugar).max(8), categorias: z.array(Categoria).max(4) });

/**
 * Busca lugares y categorías. Devuelve null si no se puede buscar (base sin configurar,
 * migración sin aplicar, error de la base o respuesta inesperada); el detalle queda en el log
 * del servidor y nunca se expone. `consulta` ya debe venir validada (2..60 caracteres).
 */
export async function buscarGlobal(consulta: string): Promise<ResultadoBusqueda | null> {
  if (!supabaseConfigurado()) return null;
  try {
    const { data, error } = await crearClientePublico().rpc("buscar", { p_q: consulta, p_limite: 8 });
    if (error) {
      console.error("[datos/busqueda] buscar():", error.code, error.message);
      return null;
    }
    const parseado = Respuesta.safeParse(data);
    if (!parseado.success) {
      console.error("[datos/busqueda] Respuesta con forma inesperada.");
      return null;
    }
    return parseado.data;
  } catch (e) {
    console.error("[datos/busqueda] No se pudo buscar:", e instanceof Error ? e.message : e);
    return null;
  }
}
