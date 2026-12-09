// Utilidades de texto compartidas por servidor y navegador.

/** Texto sin acentos y en minúscula, para comparar búsquedas. */
export function normalizar(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}
