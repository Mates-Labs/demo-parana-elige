// GET /api/indice-busqueda — índice plano (lugar x categoría) para el buscador "en otras categorías"
// del ranking. Antes viajaba dentro de cada página de ranking (~80 KB en el payload); ahora se pide
// una sola vez, cuando la persona empieza a escribir. Pública y común a todos: se cachea en la CDN.

import { connection } from "next/server";
import { obtenerIndiceBusqueda } from "@/lib/datos/lugares";

export async function GET() {
  // Fuerza ejecución por pedido (con Cache Components un GET sin datos dinámicos se prerenderiza);
  // la lectura de fondo sigue cacheada con sus etiquetas.
  await connection();
  try {
    const indice = await obtenerIndiceBusqueda();
    return Response.json(indice, { headers: { "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600" } });
  } catch (e) {
    console.error("[api/indice-busqueda] Falla inesperada:", e instanceof Error ? e.message : e);
    return Response.json({ error: { code: "error_interno", message: "Algo salió mal. Probá de nuevo." } }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
