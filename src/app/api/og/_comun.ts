// Utilidades compartidas por /api/og/*. Solo servidor.

import "server-only";

/** Mismo formato que un slug de la base (lo que no coincide no puede existir). */
export const SLUG_VALIDO = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const CACHE_OG_RANKING = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";
export const CACHE_OG_LUGAR = "public, max-age=0, s-maxage=86400, stale-while-revalidate=86400";

export function respuestaOgError(status: 404 | 500, code: string, message: string): Response {
  return Response.json(
    { error: { code, message } },
    // El 404 se cachea poco para que un lugar recién aprobado no quede "inexistente" en la CDN.
    { status, headers: { "Cache-Control": status === 404 ? "public, max-age=0, s-maxage=60" : "no-store" } },
  );
}
