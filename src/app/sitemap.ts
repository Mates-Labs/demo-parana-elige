// sitemap.xml dinámico: portada, categorías, rankings, fichas de lugares aprobados,
// mapa y páginas legales. Si Supabase falla, las lecturas devuelven [] y quedan
// solo las rutas estáticas (el build y el sitio no se rompen).
//
// Un sitemap admite 50 000 URLs. Con las fichas actuales (cientos) sobra; si alguna vez
// se acerca, hay que pasar a generateSitemaps (ver docs de Next) y listar cada
// /sitemap/[id].xml en robots.ts. Mientras tanto se corta en el tope y se avisa en el log.

import type { MetadataRoute } from "next";
import { obtenerCategoriasParaSitemap, obtenerLugaresParaSitemap } from "@/lib/datos/sitemap";
import { URL_SITIO } from "@/lib/seo";

const MAX_URLS = 50_000;

// Última revisión de contenido de las páginas estáticas: actualizar al cambiar su texto.
const FECHA_RUTAS_FIJAS = new Date("2026-12-01");

const RUTAS_FIJAS: { ruta: string; prioridad: number; frecuencia: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]> }[] = [
  { ruta: "/", prioridad: 1, frecuencia: "daily" },
  { ruta: "/categorias", prioridad: 0.8, frecuencia: "weekly" },
  { ruta: "/mapa", prioridad: 0.6, frecuencia: "weekly" },
  { ruta: "/sobre", prioridad: 0.4, frecuencia: "monthly" },
  { ruta: "/bases-del-ranking", prioridad: 0.4, frecuencia: "monthly" },
  { ruta: "/terminos", prioridad: 0.3, frecuencia: "yearly" },
  { ruta: "/privacidad", prioridad: 0.3, frecuencia: "yearly" },
  { ruta: "/cookies", prioridad: 0.3, frecuencia: "yearly" },
  { ruta: "/contacto", prioridad: 0.3, frecuencia: "yearly" },
];

function fecha(valor: string | null): Date | undefined {
  if (!valor) return undefined;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fijas: MetadataRoute.Sitemap = RUTAS_FIJAS.map((r) => ({
    url: `${URL_SITIO}${r.ruta}`,
    lastModified: FECHA_RUTAS_FIJAS,
    changeFrequency: r.frecuencia,
    priority: r.prioridad,
  }));

  const [categorias, lugares] = await Promise.all([obtenerCategoriasParaSitemap(), obtenerLugaresParaSitemap()]);

  const rankings: MetadataRoute.Sitemap = categorias.map((c) => ({
    url: `${URL_SITIO}/ranking/${c.slug}`,
    lastModified: fecha(c.modificado),
    changeFrequency: "daily",
    priority: 0.9,
  }));
  const fichas: MetadataRoute.Sitemap = lugares.map((l) => ({
    url: `${URL_SITIO}/lugar/${l.slug}`,
    lastModified: fecha(l.modificado),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const todas = [...fijas, ...rankings, ...fichas];
  if (todas.length > MAX_URLS) {
    console.warn(`[sitemap] ${todas.length} URLs superan el máximo de ${MAX_URLS}: hay que pasar a generateSitemaps.`);
    return todas.slice(0, MAX_URLS);
  }
  return todas;
}
