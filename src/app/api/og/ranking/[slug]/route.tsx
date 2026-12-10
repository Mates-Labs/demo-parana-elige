// GET /api/og/ranking/[slug] — imagen Open Graph 1200x630 (PNG) de un ranking.
// Sin fotos, sin escribir en Storage: se genera al vuelo y la CDN la guarda (s-maxage).
// Datos: obtenerRanking() (ya cacheado). Slug inexistente => 404 JSON.

import { ImageResponse } from "next/og";
import { obtenerRanking } from "@/lib/datos/ranking";
import { cargarFuentesOg } from "@/lib/og/fuentes";
import { plantillaOgRanking } from "@/lib/og/plantillas";
import { CACHE_OG_RANKING, respuestaOgError, SLUG_VALIDO } from "@/app/api/og/_comun";

const TAMANO = { width: 1200, height: 630 } as const;
const MAX_ITEMS = 5;

export async function GET(_request: Request, contexto: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await contexto.params;
    if (!SLUG_VALIDO.test(slug) || slug.length > 80) return respuestaOgError(404, "no_encontrado", "No existe ese ranking.");

    const ranking = await obtenerRanking(slug);
    if (!ranking) return respuestaOgError(404, "no_encontrado", "No existe ese ranking.");

    const items = ranking.puestos
      .filter((p) => p.votos > 0)
      .slice(0, MAX_ITEMS)
      .map((p) => ({ puesto: p.posicion, nombre: p.lugar.nombre, porcentaje: p.porcentaje }));
    const subtitulo =
      ranking.totalVotos > 0
        ? `${new Intl.NumberFormat("es-AR").format(ranking.totalVotos)} ${ranking.totalVotos === 1 ? "voto" : "votos"}`
        : "Votá el tuyo en Paraná Elige";

    const fonts = await cargarFuentesOg();
    return new ImageResponse(plantillaOgRanking({ titulo: ranking.categoria.titulo, subtitulo, items }), {
      ...TAMANO,
      fonts: fonts.length > 0 ? fonts : undefined,
      headers: { "Cache-Control": CACHE_OG_RANKING },
    });
  } catch (e) {
    console.error("[api/og/ranking] Falla inesperada:", e instanceof Error ? e.message : e);
    return respuestaOgError(500, "error_interno", "No se pudo generar la imagen.");
  }
}
