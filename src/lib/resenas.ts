// Reseñas por recomendación: constantes y tipos puros (sin "server-only": los usan servidor y navegador).

export const ASPECTOS = ["atencion", "precio", "ambiente", "calidad", "limpieza", "rapidez"] as const;
export type Aspecto = (typeof ASPECTOS)[number];

/** Texto para mostrar de cada aspecto. */
export const ETIQUETA_ASPECTO: Record<Aspecto, string> = {
  atencion: "Atención",
  precio: "Precio",
  ambiente: "Ambiente",
  calidad: "Calidad",
  limpieza: "Limpieza",
  rapidez: "Rapidez",
};

export function esAspecto(valor: unknown): valor is Aspecto {
  return typeof valor === "string" && (ASPECTOS as readonly string[]).includes(valor);
}

/** Con menos reseñas publicadas que esto no se muestra el porcentaje, solo la cantidad. */
export const UMBRAL_RESUMEN = 5;
export const TEXTO_MIN = 10;
export const TEXTO_MAX = 500;
export const ASPECTOS_MAX = 3;
/** Reseñas por página en la ficha y en GET /api/resenas. */
export const RESENAS_POR_PAGINA = 10;
export const RESENAS_POR_PAGINA_MAX = 20;

export type EstadoResena = "pendiente" | "publicada" | "rechazada" | "oculta";

/** Reseña publicada, lista para mostrar. `autor` ya viene abreviado ("Pedro R."). */
export type ResenaPublica = {
  id: string;
  recomienda: boolean;
  texto: string;
  aspectos: Aspecto[];
  autor: string;
  creadoEn: string;
};

/** `porcentaje` es null si hay menos de UMBRAL_RESUMEN reseñas (no se muestra). */
export type ResumenResenas = {
  cantidad: number;
  recomiendan: number;
  porcentaje: number | null;
  /** Hasta 3 aspectos más mencionados en reseñas publicadas, de mayor a menor. */
  aspectosTop: { aspecto: Aspecto; cantidad: number }[];
};

/** La reseña de la persona logueada sobre un lugar, en cualquier estado. */
export type MiResena = {
  id: string;
  recomienda: boolean;
  texto: string;
  aspectos: Aspecto[];
  estado: EstadoResena;
  motivoRechazo: string | null;
  actualizadaEn: string;
};

/** null si hay menos de UMBRAL_RESUMEN reseñas. */
export function porcentajeRecomienda(recomiendan: number, cantidad: number): number | null {
  return cantidad >= UMBRAL_RESUMEN ? Math.round((recomiendan / cantidad) * 100) : null;
}

/** Línea de resumen lista para mostrar: "87 % lo recomienda · 14 reseñas", "3 reseñas" o "Todavía no hay reseñas". */
export function textoResumenResenas({ cantidad, porcentaje }: Pick<ResumenResenas, "cantidad" | "porcentaje">): string {
  if (cantidad <= 0) return "Todavía no hay reseñas";
  const total = cantidad === 1 ? "1 reseña" : `${cantidad} reseñas`;
  return porcentaje === null ? total : `${porcentaje} % lo recomienda · ${total}`;
}
