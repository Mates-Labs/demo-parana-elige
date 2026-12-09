// Color y glifo de cada sección en el mapa (sin Leaflet: lo usa también la leyenda).

export type SeccionPin = { slug: string; nombre: string; color: string; glifo: string };

/** Color y glifo (trazo 24x24) por sección. Los colores salen de la paleta del sitio. */
export const SECCIONES_PIN: SeccionPin[] = [
  { slug: "comidas", nombre: "Comidas", color: "#a8480f", glifo: "M7 3v6a2 2 0 0 0 4 0V3M9 11v10M17 3c-2.5 1.5-3 5-1.5 8H17v10" },
  { slug: "paisajes", nombre: "Paisajes", color: "#2f6b45", glifo: "M12 7a4 4 0 0 1 4 4H8a4 4 0 0 1 4-4ZM3 15h18M6 19h12M12 3v1.5" },
  { slug: "lugares", nombre: "Lugares", color: "#24324b", glifo: "M12 3 7 11h3l-4 6h12l-4-6h3L12 3ZM12 17v4" },
  { slug: "salidas", nombre: "Salidas", color: "#8a5a00", glifo: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" },
];
const SECCION_POR_DEFECTO: SeccionPin = { slug: "", nombre: "Lugar", color: "#131e30", glifo: "" };

export function seccionPin(slug: string | null): SeccionPin {
  return SECCIONES_PIN.find((s) => s.slug === slug) ?? SECCION_POR_DEFECTO;
}

