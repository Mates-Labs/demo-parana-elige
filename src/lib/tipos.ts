// Tipos del dominio, con los mismos nombres que las tablas de Supabase.
// (Si más adelante generan los tipos con `supabase gen types`, pueden reemplazarlos.)

export type EstadoModeracion = "pendiente" | "aprobado" | "rechazado";
export type EstadoAlerta = "abierta" | "revisada" | "descartada";

/** Crédito de una imagen de licencia libre (Wikimedia Commons, etc.). */
export type CreditoImagen = {
  autor: string | null;
  licencia: string | null;
  fuenteUrl: string | null;
};

/** Imagen de portada de una sección o categoría. `url` puede ser "/ruta/local" o "https://...". */
export type ImagenPortada = CreditoImagen & { url: string };

export type Seccion = {
  id: string;
  slug: string;
  nombre: string;
  emoji: string | null;
  orden: number;
  descripcion: string | null;
  imagen: ImagenPortada | null;
};

export type Categoria = {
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
  imagen: ImagenPortada | null;
};

export type SeccionConCategorias = Seccion & { categorias: Categoria[] };

/** Categoría con el slug de su sección (para listados planos y filtros). */
export type CategoriaConSeccion = Categoria & { seccion_slug: string; seccion_nombre: string };

export type Temporada = {
  id: string;
  slug: string;
  nombre: string;
  inicia_en: string | null;
  termina_en: string | null;
  activa: boolean;
};

/** Temporada activa + si en este momento se puede votar. */
export type TemporadaActual = Temporada & { abierta: boolean };

/** Campos de Google Maps compartidos por `Lugar` y `LugarResumen`. */
export type DatosGoogle = {
  ratingGoogle: number | null;
  resenasGoogle: number | null;
  mapsUrl: string | null;
};

export type Lugar = {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  direccion: string | null;
  barrio: string | null;
  lat: number | null;
  lng: number | null;
  whatsapp: string | null;
  instagram: string | null;
  estado: EstadoModeracion;
  es_ejemplo: boolean;
  /** Valoración promedio en Google Maps (1 decimal, 1 a 5). null = sin dato. */
  ratingGoogle: number | null;
  /** Cantidad de reseñas en Google Maps (entero). null = sin dato. */
  resenasGoogle: number | null;
  /** Link a la ficha del lugar en Google Maps. null = sin dato. */
  mapsUrl: string | null;
  /** Rubro corto según Google Maps, en español natural. null = sin dato. */
  rubroGoogle: string | null;
};

/** Foto pública (bucket "fotos"). `url` ya es la URL pública lista para <Image>. */
export type Foto = CreditoImagen & {
  id: string;
  url: string;
  ancho: number | null;
  alto: number | null;
  textoAlt: string | null;
  esPortada: boolean;
};

/** Lugar resumido para tarjetas, rankings y mapa. */
export type LugarResumen = {
  id: string;
  slug: string;
  nombre: string;
  barrio: string | null;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  es_ejemplo: boolean;
  /** Valoración promedio en Google Maps (1 decimal, 1 a 5). null = sin dato. */
  ratingGoogle: number | null;
  /** Cantidad de reseñas en Google Maps (entero). null = sin dato. */
  resenasGoogle: number | null;
  /** Link a la ficha del lugar en Google Maps. null = sin dato. */
  mapsUrl: string | null;
  /** Foto de portada aprobada (o la primera aprobada). null = usar ilustración / foto de ejemplo. */
  foto: Foto | null;
};

export type PuestoRanking = {
  lugar: LugarResumen;
  votos: number;
  /** Puesto con empates (rank): dos lugares con los mismos votos comparten puesto. */
  posicion: number;
  /** Porcentaje entero sobre el total de la categoría (0 si no hay votos). */
  porcentaje: number;
};

export type RankingCategoria = {
  categoria: CategoriaConSeccion;
  temporada: TemporadaActual | null;
  puestos: PuestoRanking[];
  totalVotos: number;
};

/** En qué rankings participa un lugar y en qué puesto. */
export type RankingDeLugar = {
  categoria: CategoriaConSeccion;
  posicion: number;
  votos: number;
  porcentaje: number;
  /** Cantidad de lugares en ese ranking. */
  total: number;
};

export type LugarDetalle = Lugar & {
  fotos: Foto[];
  rankings: RankingDeLugar[];
};

/** Punto del mapa: un lugar aprobado con coordenadas y sus categorías. */
export type LugarMapa = LugarResumen & {
  lat: number;
  lng: number;
  categorias: { slug: string; nombre: string; seccion_slug: string }[];
  /** Mejor puesto que tiene en cualquier ranking de la temporada activa (null si no compite). */
  mejorPosicion: number | null;
};
