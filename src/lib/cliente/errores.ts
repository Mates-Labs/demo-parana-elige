// Reporte de errores del navegador hacia POST /api/errores. Sin datos personales: solo mensaje,
// ruta (pathname, sin query ni hash) y el digest que da Next. Nunca lanza ni reintenta.

const MAX_MENSAJE = 300;
const MAX_RUTA = 200;
const MAX_DIGEST = 40;
const MAX_POR_CARGA = 5;
const ENDPOINT = "/api/errores";

const enviados = new Set<string>();

export type ErrorReportado = {
  mensaje: string;
  ruta?: string;
  digest?: string;
};

/** Envía el error una sola vez por huella y como máximo MAX_POR_CARGA veces por carga de página. */
export function reportarError({ mensaje, ruta, digest }: ErrorReportado): void {
  try {
    if (typeof window === "undefined" || enviados.size >= MAX_POR_CARGA) return;
    const texto = (mensaje || "").trim().slice(0, MAX_MENSAJE) || "Error sin mensaje";
    const destino = (ruta ?? window.location.pathname).slice(0, MAX_RUTA) || "/";
    const huella = `${texto}|${destino}`;
    if (enviados.has(huella)) return;
    enviados.add(huella);

    const cuerpo: { origen: "cliente"; mensaje: string; ruta: string; digest?: string } = {
      origen: "cliente",
      mensaje: texto,
      ruta: destino,
    };
    if (digest) cuerpo.digest = digest.slice(0, MAX_DIGEST);
    const json = JSON.stringify(cuerpo);

    const blob = new Blob([json], { type: "application/json" });
    if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon(ENDPOINT, blob)) return;
    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
      keepalive: true,
      credentials: "omit",
    }).catch(() => undefined);
  } catch {
    // Reportar es lo último que debe romper la página.
  }
}
