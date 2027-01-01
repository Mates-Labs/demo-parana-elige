// Utilidades de rutas.

/**
 * Devuelve una ruta interna segura para redirigir después del login.
 * Evita "open redirects": solo acepta rutas que empiezan con "/" y no con "//"
 * ni "/\" (que el navegador interpretaría como otro dominio).
 */
export function rutaSegura(valor: string | null | undefined, porDefecto = "/"): string {
  if (!valor || !valor.startsWith("/") || valor.startsWith("//") || valor.startsWith("/\\")) {
    return porDefecto;
  }
  return valor;
}

/**
 * Redirección dentro del propio sitio con Location relativa: el navegador la resuelve contra la URL
 * pública que usó. No depende de request.nextUrl.origin (detrás del proxy de Hostinger es
 * https://0.0.0.0:3000) ni de cabeceras del cliente.
 */
export function redirigirInterno(ruta: string, status: 303 | 307 = 307): Response {
  const base = "http://interno.invalid";
  const url = new URL(rutaSegura(ruta), base);
  // Normalizada, una ruta como "/.//otro.com" queda "//otro.com" (otro dominio): se descarta.
  const propia = url.origin === base && !url.pathname.startsWith("//");
  const destino = propia ? `${url.pathname}${url.search}${url.hash}` : "/";
  return new Response(null, { status, headers: { Location: destino, "Cache-Control": "no-store" } });
}
