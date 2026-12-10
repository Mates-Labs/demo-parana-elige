// Datos del titular del sitio y de los documentos legales: fuente única para
// /terminos, /privacidad, /cookies, /bases-del-ranking y /contacto.
// Sin "server-only": lo usan páginas y componentes.
//
// Completar `cuit`, `domicilio` y `email` ANTES del lanzamiento comercial.
// Mientras sean null, las páginas muestran el aviso de datos pendientes.

import { VERSION_TERMINOS } from "@/lib/terminos";

type DatosLegales = {
  titular: string;
  cuit: string | null;
  domicilio: string | null;
  email: string | null;
  /** Fecha de la última actualización de los textos, legible. */
  actualizado: string;
  /** Fecha de la última actualización, ISO (para <time>). */
  actualizadoISO: string;
  /** Versión de los Términos que se acepta al votar. */
  version: string;
};

export const LEGAL: DatosLegales = {
  titular: "Litoral Labs",
  cuit: null,
  domicilio: null,
  email: null,
  actualizado: "10 de diciembre de 2026",
  actualizadoISO: "2026-12-10",
  version: VERSION_TERMINOS,
};

export const SITIO = "Paraná Elige";

/** ¿Están cargados todos los datos de registro del titular? */
export function datosTitularCompletos(): boolean {
  return Boolean(LEGAL.cuit && LEGAL.domicilio && LEGAL.email);
}

export const AVISO_TITULAR_PENDIENTE = `Titular: ${LEGAL.titular} (datos de registro a completar antes del lanzamiento)`;

/** Plazos de la Ley 25.326 (decreto 1558/01) para responder a los derechos. */
export const PLAZOS_ARCO = { acceso: "10 días corridos", rectificacionSupresion: "5 días hábiles" } as const;

/** Leyenda que la AAIP exige incluir en las políticas de privacidad. */
export const LEYENDA_AAIP =
  "La Agencia de Acceso a la Información Pública, en su carácter de Órgano de Control de la Ley N° 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.";
