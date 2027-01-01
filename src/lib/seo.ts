// Metadatos compartidos para SEO y para compartir en redes: URL del sitio,
// imagen por defecto y el armado de canonical + Open Graph + Twitter por página.
//
// Next.js mezcla los metadatos de cada segmento de forma superficial: si una
// página define `openGraph`, reemplaza entero el del layout. Por eso cada
// página arma el bloque completo con `metadatosPagina`.

import type { Metadata } from "next";

/** Dominio de producción: respaldo cuando NEXT_PUBLIC_SITE_URL falta o está mal escrita. */
const URL_PRODUCCION = "https://paranaelige.com.ar";

/**
 * Valida la URL pública: solo http(s) sin usuario ni contraseña, y devuelve el origen (sin barra final).
 * Con un valor inválido no rompe el build: usa el respaldo y avisa por consola.
 */
export function resolverUrlSitio(valor: string | undefined, produccion: boolean): string {
  const respaldo = produccion ? URL_PRODUCCION : "http://localhost:3000";
  const limpio = valor?.trim();
  if (limpio) {
    try {
      const url = new URL(limpio);
      if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) return url.origin;
    } catch {
      // cae al respaldo
    }
  }
  if (limpio || produccion) {
    console.warn(`[seo] NEXT_PUBLIC_SITE_URL ${limpio ? `inválida ("${limpio}")` : "sin definir"}: se usa ${respaldo}.`);
  }
  return respaldo;
}

/** URL pública del sitio, sin barra final (NEXT_PUBLIC_SITE_URL, ver .env.example). Único lugar donde se lee. */
export const URL_SITIO = resolverUrlSitio(process.env.NEXT_PUBLIC_SITE_URL, process.env.NODE_ENV === "production");

export const NOMBRE_SITIO = "Paraná Elige";

/** Imagen para compartir cuando la página no tiene una propia. */
export const IMAGEN_POR_DEFECTO = {
  url: "/fotos/commons/og-1200x630.jpg",
  alt: "Atardecer sobre el río Paraná desde la costanera",
  ancho: 1200,
  alto: 630,
} as const;

/** Imagen para compartir: URL (absoluta o relativa al sitio), texto alternativo y medidas opcionales. */
export type ImagenSocial = { url: string; alt: string; ancho?: number; alto?: number };

const OG_ANCHO = 1200;
const OG_ALTO = 630;

function absoluta(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${URL_SITIO}${url.startsWith("/") ? url : `/${url}`}`;
}

/** Imagen OG dinámica de una ficha: /api/og/lugar/<slug> (1200x630). Pasala como `imagen` a `metadatosPagina`. */
export function imagenOgLugar(slug: string, nombre: string): ImagenSocial {
  return { url: `/api/og/lugar/${encodeURIComponent(slug)}`, alt: `${nombre} en ${NOMBRE_SITIO}`, ancho: OG_ANCHO, alto: OG_ALTO };
}

/** Imagen OG dinámica de un ranking: /api/og/ranking/<slug> (1200x630). Pasala como `imagen` a `metadatosPagina`. */
export function imagenOgRanking(slug: string, titulo: string): ImagenSocial {
  return { url: `/api/og/ranking/${encodeURIComponent(slug)}`, alt: `${titulo}: ranking en ${NOMBRE_SITIO}`, ancho: OG_ANCHO, alto: OG_ALTO };
}

/** Recorta un texto a `max` caracteres en un límite de palabra, con puntos suspensivos si hizo falta. */
export function recortarTexto(texto: string, max: number): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  const ultimoEspacio = corte.lastIndexOf(" ");
  const base = ultimoEspacio > max * 0.6 ? corte.slice(0, ultimoEspacio) : corte;
  return `${base.replace(/[\s,.;:–-]+$/, "")}…`;
}

type OpcionesPagina = {
  /** Título de la página, sin el sufijo del sitio (lo agrega la plantilla del layout). */
  titulo: string;
  descripcion: string;
  /** Ruta absoluta dentro del sitio, por ejemplo "/lugar/la-zona-parrilla". */
  ruta: string;
  imagen?: ImagenSocial;
  /** true: el título ya es el definitivo (portada), sin plantilla. */
  tituloAbsoluto?: boolean;
};

export function metadatosPagina({ titulo, descripcion, ruta, imagen = IMAGEN_POR_DEFECTO, tituloAbsoluto = false }: OpcionesPagina): Metadata {
  const tituloSocial = tituloAbsoluto ? titulo : `${titulo} · ${NOMBRE_SITIO}`;
  const imagenes = [
    { url: absoluta(imagen.url), alt: imagen.alt, ...(imagen.ancho && imagen.alto ? { width: imagen.ancho, height: imagen.alto } : {}) },
  ];
  return {
    title: tituloAbsoluto ? { absolute: titulo } : titulo,
    description: descripcion,
    alternates: { canonical: ruta },
    openGraph: {
      type: "website",
      locale: "es_AR",
      siteName: NOMBRE_SITIO,
      url: ruta,
      title: tituloSocial,
      description: descripcion,
      images: imagenes,
    },
    twitter: {
      card: "summary_large_image",
      title: tituloSocial,
      description: descripcion,
      images: imagenes,
    },
  };
}
