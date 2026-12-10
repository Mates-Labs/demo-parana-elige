"use client";

import { Analytics, type BeforeSend } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

const RUTAS_PRIVADAS = /^\/(?:admin|mi-cuenta|ingresar|auth)(?:\/|$)/;

/** Descarta eventos de rutas privadas y deja el resto con la URL sin query ni hash. */
function filtrar<T extends { url: string }>(evento: T): T | null {
  try {
    const url = new URL(evento.url, window.location.origin);
    if (RUTAS_PRIVADAS.test(url.pathname)) return null;
    return { ...evento, url: `${url.origin}${url.pathname}` };
  } catch {
    return null;
  }
}

/** Analítica sin cookies (Vercel). Cliente porque beforeSend es una función. */
export function MedicionWeb() {
  return (
    <>
      <Analytics beforeSend={filtrar as BeforeSend} />
      <SpeedInsights beforeSend={filtrar} />
    </>
  );
}
