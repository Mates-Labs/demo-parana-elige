// Formatos de fecha y número a la argentina.

/** Fecha corta a la argentina: "3 dic." */
export function fechaCorta(iso: string): string {
  return new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short" });
}

/** Fecha y hora: "3 dic., 21:40" */
export function fechaHora(iso: string): string {
  return new Date(iso).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** "hace 5 min", "hace 2 h", "ayer"… */
export function haceCuanto(iso: string, ahora = Date.now()): string {
  const s = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 1000));
  if (s < 60) return "recién";
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d === 1) return "ayer";
  if (d < 30) return `hace ${d} días`;
  return fechaCorta(iso);
}

/** Número con separador de miles: 1.284 */
export function formatearNumero(n: number) {
  return n.toLocaleString("es-AR");
}

/** "1 voto" / "12 votos" */
export function votosTexto(n: number) {
  return `${formatearNumero(n)} ${n === 1 ? "voto" : "votos"}`;
}

/** Fecha de una reseña, con año: "3 dic 2026". Zona fija para que servidor y navegador coincidan. */
export function fechaResena(iso: string): string {
  return new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Argentina/Cordoba" });
}
