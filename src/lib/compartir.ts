// Compartir enlaces: hoja nativa (Web Share API) cuando existe, WhatsApp y copiar enlace.
// Sin dependencias, sin UTM ni parámetros de seguimiento, sin medir quién comparte.

import { URL_SITIO } from "@/lib/seo";

export type DatosCompartir = { titulo: string; texto: string; url: string };

export type ResultadoCompartir = "compartido" | "cancelado" | "no_disponible" | "error";

/** URL absoluta del sitio para una ruta interna, sin query ni hash. */
export function urlCanonica(ruta: string): string {
  const limpia = ruta.split(/[?#]/)[0] ?? "";
  return `${URL_SITIO}${limpia.startsWith("/") ? limpia : `/${limpia}`}`;
}

export function textoCompartirRanking({ categoria, top }: { categoria: string; top: string[] }): string {
  const nombres = top.slice(0, 3);
  if (nombres.length === 0) return `Elegí lo mejor de ${categoria} en Paraná.`;
  if (nombres.length === 1) return `El favorito de ${categoria} en Paraná es ${nombres[0]}. Votá el tuyo en Paraná Elige.`;
  const lista = nombres.map((n, i) => `${i + 1}. ${n}`).join(", ");
  return `Top ${nombres.length} de ${categoria} en Paraná: ${lista}. Votá el tuyo en Paraná Elige.`;
}

export function textoCompartirLugar({ nombre, posicion, categoria }: { nombre: string; posicion?: number | null; categoria?: string | null }): string {
  if (posicion && categoria) return `${nombre} es el n.º ${posicion} de ${categoria} en Paraná.`;
  if (categoria) return `${nombre} compite en ${categoria} en Paraná.`;
  return `Mirá ${nombre} en Paraná Elige.`;
}

export function urlWhatsApp(texto: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`.trim())}`;
}

/** Hoja nativa disponible: navigator.share existe y el dispositivo es táctil (en escritorio se prefiere el menú). */
export function esWebShareDisponible(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
}

/**
 * Abre la hoja nativa. "cancelado" = la persona la cerró (no es un error, no se avisa).
 * "no_disponible" = hay que mostrar el menú de respaldo (WhatsApp / copiar enlace).
 */
export async function compartir(datos: DatosCompartir): Promise<ResultadoCompartir> {
  if (!esWebShareDisponible()) return "no_disponible";
  try {
    await navigator.share({ title: datos.titulo, text: datos.texto, url: datos.url });
    return "compartido";
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return "cancelado";
    return "error";
  }
}

/** Copia al portapapeles; si no hay Clipboard API (o falla) usa execCommand. Devuelve false si no pudo. */
export async function copiarEnlace(url: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      // permisos denegados o contexto inseguro: se prueba el respaldo
    }
  }
  if (typeof document === "undefined") return false;
  const campo = document.createElement("textarea");
  campo.value = url;
  campo.setAttribute("readonly", "");
  campo.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
  document.body.appendChild(campo);
  campo.select();
  campo.setSelectionRange(0, url.length);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(campo);
  }
}
