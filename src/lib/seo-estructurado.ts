// Datos estructurados (schema.org, JSON-LD) del sitio, los rankings y las migas de pan.
// Solo datos propios y reales: nada de calificaciones (aggregateRating) ni reseñas de terceros.
// Sin SearchAction a propósito: la búsqueda es un desplegable sin página de resultados con URL propia
// (un SearchAction exige un urlTemplate navegable; no se inventa uno).

import { NOMBRE_SITIO, URL_SITIO } from "@/lib/seo";

export type Miga = { nombre: string; ruta: string };

/** WebSite + Organization de la portada. */
export function jsonLdSitio(): Record<string, unknown>[] {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${URL_SITIO}/#sitio`,
      url: `${URL_SITIO}/`,
      name: NOMBRE_SITIO,
      inLanguage: "es-AR",
      publisher: { "@id": `${URL_SITIO}/#organizacion` },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${URL_SITIO}/#organizacion`,
      name: NOMBRE_SITIO,
      url: `${URL_SITIO}/`,
      logo: `${URL_SITIO}/icons/icon-512.png`,
      areaServed: { "@type": "AdministrativeArea", name: "Paraná, Entre Ríos, Argentina" },
    },
  ];
}

/** BreadcrumbList: la última miga es la página actual. */
export function jsonLdMigas(migas: Miga[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: migas.map((m, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: m.nombre,
      item: `${URL_SITIO}${m.ruta}`,
    })),
  };
}

/** ItemList: los elementos van en el orden recibido (posición 1, 2, 3...) y cada uno apunta a una URL del sitio. */
export function jsonLdLista(nombre: string, ruta: string, items: Miga[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: nombre,
    url: `${URL_SITIO}${ruta}`,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.nombre,
      url: `${URL_SITIO}${it.ruta}`,
    })),
  };
}
