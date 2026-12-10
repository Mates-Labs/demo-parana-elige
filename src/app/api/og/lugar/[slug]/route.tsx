// GET /api/og/lugar/[slug] — imagen Open Graph 1200x630 (PNG) de la ficha de un lugar.
// Sin fotos, sin escribir en Storage. Datos: obtenerLugar() (ya cacheado). Slug inexistente => 404 JSON.

import { ImageResponse } from "next/og";
import { obtenerLugar } from "@/lib/datos/lugares";
import { cargarFuentesOg } from "@/lib/og/fuentes";
import { plantillaOgLugar } from "@/lib/og/plantillas";
import { CACHE_OG_LUGAR, respuestaOgError, SLUG_VALIDO } from "@/app/api/og/_comun";

const TAMANO = { width: 1200, height: 630 } as const;

export async function GET(_request: Request, contexto: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await contexto.params;
    if (!SLUG_VALIDO.test(slug) || slug.length > 80) return respuestaOgError(404, "no_encontrado", "No existe ese lugar.");

    const lugar = await obtenerLugar(slug);
    if (!lugar) return respuestaOgError(404, "no_encontrado", "No existe ese lugar.");

    // Mejor puesto con votos; si no hay votos, la primera categoría donde compite (sin puesto).
    const conVotos = lugar.rankings.filter((r) => r.votos > 0).sort((a, b) => a.posicion - b.posicion)[0];
    const principal = conVotos ?? lugar.rankings[0] ?? null;

    const fonts = await cargarFuentesOg();
    return new ImageResponse(
      plantillaOgLugar({
        nombre: lugar.nombre,
        categoria: principal?.categoria.nombre ?? null,
        barrio: lugar.barrio,
        posicion: conVotos?.posicion ?? null,
      }),
      { ...TAMANO, fonts: fonts.length > 0 ? fonts : undefined, headers: { "Cache-Control": CACHE_OG_LUGAR } },
    );
  } catch (e) {
    console.error("[api/og/lugar] Falla inesperada:", e instanceof Error ? e.message : e);
    return respuestaOgError(500, "error_interno", "No se pudo generar la imagen.");
  }
}
