// Versión vigente de los Términos. Sin "server-only": la comparan el servidor y el navegador.
// Cuando cambien los Términos reales, subir esta versión: a todas las personas se
// les vuelve a pedir la aceptación antes de votar. (Máx. 20 caracteres: es el límite de la columna.)
export const VERSION_TERMINOS = "2026-12-borrador";

/** ¿El perfil aceptó la versión vigente y confirmó ser mayor de 18? */
export function consentimientoVigente(perfil: {
  terminos_aceptados_en: string | null;
  terminos_version: string | null;
  mayor_18_confirmado_en: string | null;
}): boolean {
  return Boolean(perfil.terminos_aceptados_en && perfil.mayor_18_confirmado_en && perfil.terminos_version === VERSION_TERMINOS);
}
