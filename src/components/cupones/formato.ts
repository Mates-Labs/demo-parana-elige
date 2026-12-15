// Formato de fechas de los beneficios. Zona fija (Paraná): servidor y navegador muestran lo mismo.

const ZONA = "America/Argentina/Cordoba";

/** "3 de diciembre de 2026" */
export function fechaLarga(iso: string): string {
  if (Number.isNaN(new Date(iso).getTime())) return "sin definir";
  return new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: ZONA });
}

/** "3 dic 2026, 21:40" */
export function fechaConHora(iso: string): string {
  return new Date(iso).toLocaleString("es-AR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: ZONA });
}

/** Para <input type="datetime-local"> en la hora de Paraná (UTC-3, sin horario de verano). */
export function aInputLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() - 3 * 3_600_000);
  return d.toISOString().slice(0, 16);
}

/** Valor de datetime-local (hora de Paraná) a ISO UTC. "" si está vacío o no es válido. */
export function deInputLocal(valor: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) return "";
  const d = new Date(`${valor}:00-03:00`);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}
