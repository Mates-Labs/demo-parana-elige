// Filas tal como vienen de Supabase y funciones para pasarlas a los tipos del dominio.
// Sin "server-only": no tiene secretos y lo pueden usar lecturas y acciones.

import { compactar } from "@/lib/horarios";
import { SUPABASE_URL } from "@/lib/supabase/config";
import type {
  Categoria,
  CategoriaConSeccion,
  Foto,
  ImagenPortada,
  LugarResumen,
  Seccion,
} from "@/lib/tipos";

export const BUCKET_FOTOS = "fotos";
export const BUCKET_FOTOS_PENDIENTES = "fotos-pendientes";

/** URL pública de una foto aprobada (bucket público "fotos"). */
export function urlFotoPublica(ruta: string): string {
  // Fotos de licencia libre que viven en public/ (ruta "/fotos/commons/...") o en otro dominio.
  if (ruta.startsWith("/") || ruta.startsWith("https://")) return ruta;
  const base = SUPABASE_URL.replace(/\/$/, "");
  const rutaCodificada = ruta.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/${BUCKET_FOTOS}/${rutaCodificada}`;
}

// ---------------------------------------------------------------------------
// Columnas que se piden en cada select (una sola fuente de verdad)
// ---------------------------------------------------------------------------
export const COLUMNAS_IMAGEN = "imagen_url, imagen_autor, imagen_licencia, imagen_fuente_url";
export const COLUMNAS_SECCION = `id, slug, nombre, emoji, orden, descripcion, ${COLUMNAS_IMAGEN}`;
export const COLUMNAS_CATEGORIA = `id, seccion_id, slug, nombre, titulo, descripcion, emoji, activa, destacada, es_portada, orden, ${COLUMNAS_IMAGEN}`;
export const COLUMNAS_FOTO = "id, ruta, ancho, alto, texto_alt, es_portada, autor, licencia, fuente_url, origen, estado, creado_en";
export const COLUMNAS_LUGAR_RESUMEN = "id, slug, nombre, barrio, direccion, lat, lng, es_ejemplo";
/** Relación a pedir junto a COLUMNAS_LUGAR_RESUMEN cuando el resumen necesita "Abierto ahora". */
export const COLUMNAS_HORARIOS = "horarios_lugar (dia, abre, cierra)";

// ---------------------------------------------------------------------------
// Tipos de fila
// ---------------------------------------------------------------------------
type FilaImagen = {
  imagen_url: string | null;
  imagen_autor: string | null;
  imagen_licencia: string | null;
  imagen_fuente_url: string | null;
};

export type FilaSeccion = FilaImagen & {
  id: string;
  slug: string;
  nombre: string;
  emoji: string | null;
  orden: number;
  descripcion: string | null;
};

export type FilaCategoria = FilaImagen & {
  id: string;
  seccion_id: string;
  slug: string;
  nombre: string;
  titulo: string;
  descripcion: string | null;
  emoji: string | null;
  activa: boolean;
  destacada: boolean;
  es_portada: boolean;
  orden: number;
};

export type FilaFoto = {
  id: string;
  ruta: string;
  ancho: number | null;
  alto: number | null;
  texto_alt: string | null;
  es_portada: boolean;
  autor: string | null;
  licencia: string | null;
  fuente_url: string | null;
  origen: string;
  estado: string;
  creado_en: string;
};

export type FilaLugarResumen = {
  id: string;
  slug: string;
  nombre: string;
  barrio: string | null;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  es_ejemplo: boolean;
  horarios_lugar?: { dia: number; abre: string; cierra: string }[] | null;
};

// ---------------------------------------------------------------------------
// Mapeos
// ---------------------------------------------------------------------------
export function aImagen(fila: FilaImagen): ImagenPortada | null {
  if (!fila.imagen_url) return null;
  return {
    url: fila.imagen_url,
    autor: fila.imagen_autor,
    licencia: fila.imagen_licencia,
    fuenteUrl: fila.imagen_fuente_url,
  };
}

export function aSeccion(fila: FilaSeccion): Seccion {
  return {
    id: fila.id,
    slug: fila.slug,
    nombre: fila.nombre,
    emoji: fila.emoji,
    orden: fila.orden,
    descripcion: fila.descripcion,
    imagen: aImagen(fila),
  };
}

export function aCategoria(fila: FilaCategoria): Categoria {
  return {
    id: fila.id,
    seccion_id: fila.seccion_id,
    slug: fila.slug,
    nombre: fila.nombre,
    titulo: fila.titulo,
    descripcion: fila.descripcion,
    emoji: fila.emoji,
    activa: fila.activa,
    destacada: fila.destacada,
    es_portada: fila.es_portada,
    orden: fila.orden,
    imagen: aImagen(fila),
  };
}

export function aCategoriaConSeccion(
  fila: FilaCategoria,
  seccion: { slug: string; nombre: string } | null,
): CategoriaConSeccion {
  return {
    ...aCategoria(fila),
    seccion_slug: seccion?.slug ?? "",
    seccion_nombre: seccion?.nombre ?? "",
  };
}

export function aFoto(fila: FilaFoto): Foto {
  return {
    id: fila.id,
    url: urlFotoPublica(fila.ruta),
    ancho: fila.ancho,
    alto: fila.alto,
    textoAlt: fila.texto_alt,
    esPortada: fila.es_portada,
    autor: fila.autor,
    licencia: fila.licencia,
    fuenteUrl: fila.fuente_url,
    deUsuario: fila.origen === "usuario",
  };
}

/** Elige la foto de portada (o la más vieja aprobada) de una lista de filas. */
export function elegirPortada(fotos: FilaFoto[] | null | undefined): Foto | null {
  const aprobadas = (fotos ?? []).filter((f) => f.estado === "aprobado");
  if (aprobadas.length === 0) return null;
  const portada =
    aprobadas.find((f) => f.es_portada) ??
    [...aprobadas].sort((a, b) => a.creado_en.localeCompare(b.creado_en))[0];
  return aFoto(portada);
}

export function aLugarResumen(fila: FilaLugarResumen, fotos?: FilaFoto[] | null): LugarResumen {
  return {
    id: fila.id,
    slug: fila.slug,
    nombre: fila.nombre,
    barrio: fila.barrio,
    direccion: fila.direccion,
    lat: fila.lat,
    lng: fila.lng,
    es_ejemplo: fila.es_ejemplo,
    foto: elegirPortada(fotos),
    horarios: compactar(fila.horarios_lugar ?? []),
  };
}

/** Supabase devuelve una relación "a uno" como objeto o como array según el caso. */
export function uno<T>(valor: T | T[] | null | undefined): T | null {
  if (Array.isArray(valor)) return valor[0] ?? null;
  return valor ?? null;
}

export function porcentaje(votos: number, total: number): number {
  return total > 0 ? Math.round((votos / total) * 100) : 0;
}
