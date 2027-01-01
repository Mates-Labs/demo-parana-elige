// Crédito de las fotos de la ficha: licencia con enlace a su texto legal y origen.

import type { Foto } from "@/lib/tipos";

/** Texto legal de cada licencia conocida. Una licencia que no está acá se muestra como texto plano. */
const URL_LICENCIA: Record<string, string> = {
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY 2.5 AR": "https://creativecommons.org/licenses/by/2.5/ar/",
};

export function urlLicencia(licencia: string | null): string | null {
  if (!licencia) return null;
  const buscada = licencia.trim().replace(/\s+/g, " ").toUpperCase();
  const clave = Object.keys(URL_LICENCIA).find((k) => k.toUpperCase() === buscada);
  return clave ? URL_LICENCIA[clave] : null;
}

export function esDeCommons(fuenteUrl: string | null): boolean {
  if (!fuenteUrl) return false;
  try {
    return new URL(fuenteUrl).hostname === "commons.wikimedia.org";
  } catch {
    return false;
  }
}

export type CreditoFoto =
  | { tipo: "usuario"; autor: string }
  | { tipo: "libre"; autor: string; fuenteUrl: string | null; licencia: string | null; licenciaUrl: string | null; commons: boolean };

/** null = no hay crédito que mostrar (foto sin autor). */
export function creditoDeFoto(foto: Foto): CreditoFoto | null {
  if (!foto.autor) return null;
  if (foto.deUsuario) return { tipo: "usuario", autor: foto.autor };
  return {
    tipo: "libre",
    autor: foto.autor,
    fuenteUrl: foto.fuenteUrl,
    licencia: foto.licencia,
    licenciaUrl: urlLicencia(foto.licencia),
    commons: esDeCommons(foto.fuenteUrl),
  };
}
