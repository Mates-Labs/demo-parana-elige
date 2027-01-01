// Control de mismo origen para endpoints que reciben POST del navegador.

import { URL_SITIO } from "@/lib/seo";

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Hosts públicos propios: el de URL_SITIO (con y sin www) y, en previews de Vercel, los del despliegue. */
function hostsPublicos(): string[] {
  const host = new URL(URL_SITIO).host;
  const hosts = [host, host.startsWith("www.") ? host.slice(4) : `www.${host}`];
  if (process.env.VERCEL_ENV === "preview") hosts.push(process.env.VERCEL_URL ?? "", process.env.VERCEL_BRANCH_URL ?? "");
  return hosts.filter(Boolean);
}

/**
 * Sin Origin se acepta (no es un navegador cruzado). Con Origin, tiene que ser la URL pública o,
 * en un server local (desarrollo o pruebas), el mismo host local al que llegó el pedido.
 * No se usa request.nextUrl.host: detrás del proxy es el host interno (0.0.0.0:3000).
 */
export function origenPermitido(origen: string | null, hostDelPedido: string | null): boolean {
  if (!origen) return true;
  try {
    const url = new URL(origen);
    if (hostsPublicos().includes(url.host)) return true;
    return LOCAL.has(url.hostname) && url.host === hostDelPedido;
  } catch {
    return false;
  }
}
