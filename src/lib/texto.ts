// Utilidades de texto compartidas por servidor y navegador.

/** Texto sin acentos y en minúscula, para comparar búsquedas. */
export function normalizar(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

/** "Pedro Rouge" → "Pedro R." (crédito de las fotos: nunca el nombre completo). */
export function abreviarNombre(nombre: string): string {
  const partes = nombre.replace(/\s+/g, " ").trim().slice(0, 120).split(" ").filter(Boolean);
  if (partes.length === 0 || nombre.includes("@")) return "Vecino/a";
  if (partes.length === 1) return partes[0];
  return `${partes[0]} ${partes[partes.length - 1][0].toUpperCase()}.`;
}
