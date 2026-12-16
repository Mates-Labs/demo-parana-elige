// Compartir después de votar: imagen para historias (1080x1920), texto y enlace.
// Sin "server-only": lo usan el navegador y el servidor. Nada de datos de la persona:
// solo el slug del lugar, el de la categoría y el origen genérico "historia".

import { URL_SITIO } from "@/lib/seo";

/** El puesto solo se muestra cuando significa algo. */
export const PUESTO_HISTORIA = { minimoVotosLugar: 3, minimoVotosCategoria: 10, puestoMaximo: 10 } as const;

export const TAMANO_HISTORIA = { width: 1080, height: 1920 } as const;

/** URL relativa (mismo origen) del PNG para la historia. */
export function urlImagenHistoria(lugarSlug: string, categoriaSlug: string): string {
  return `/api/historia/${encodeURIComponent(lugarSlug)}?categoria=${encodeURIComponent(categoriaSlug)}`;
}

/** Nombre sugerido al descargar o compartir el archivo. */
export function nombreArchivoHistoria(lugarSlug: string): string {
  return `parana-elige-${lugarSlug}.png`;
}

export function textoCompartirVoto({ nombre, categoria }: { nombre: string; categoria: string }): string {
  return `Voté por ${nombre} · ${categoria} en Paraná. Votá el tuyo:`;
}

/** Enlace al ranking donde votar, marcado con el origen (sin datos personales). */
export function urlCompartirVoto(categoriaSlug: string): string {
  return `${URL_SITIO}/ranking/${encodeURIComponent(categoriaSlug)}?utm_source=historia`;
}
