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
