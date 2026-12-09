// MODO SIMULACIÓN · Tipos de las definiciones de datos. Módulo aparte para que
// `datos.ts` y los datos generados (`lugares-google.ts`) lo compartan sin ciclos.

/** Etiquetas de contexto (chips) que ayudan a decidir sin leer. */
export const ETIQUETAS = [
  "Ideal en pareja",
  "Con amigos",
  "Con chicos",
  "Al aire libre",
  "Precio accesible",
  "Abre tarde",
  "Vista al río",
  "Acepta mascotas",
] as const;
export type Etiqueta = (typeof ETIQUETAS)[number];

/** Definición mínima de un lugar de la simulación. */
export type DefLugar = {
  slug: string;
  nombre: string;
  barrio: string;
  /** null: no hay nada real que decir (la ficha no muestra el bloque). */
  descripcion: string | null;
  /** Rubro corto en español ("Hamburguesería", "Patio de comidas"). Solo en los relevados en Google. */
  rubro?: string | null;
  etiquetas: Etiqueta[];
  direccion?: string;
  /** Coordenadas: dan el pin del mapa y el link "Cómo llegar". */
  lat?: number;
  lng?: number;
  /** Valoración en Google Maps (1 decimal) al FECHA_CONSULTA_GOOGLE. */
  rating?: number;
  /** Cantidad de reseñas en Google Maps al FECHA_CONSULTA_GOOGLE. */
  resenas?: number;
  /** Link a la ficha del lugar en Google Maps. */
  maps?: string;
};

/** Lugar relevado en Google Maps, con la categoría (ranking) donde compite. */
export type DefLugarGoogle = DefLugar & { categoria: string };

/** Datos de Google Maps que se suman a un lugar que ya existía en la simulación. */
export type ActualizacionGoogle = {
  rating?: number;
  resenas?: number;
  maps: string;
  /** Solo si el lugar existente no tenía dirección. */
  direccion?: string;
  /** Ranking nuevo al que se suma, si el rubro de Google lo justifica. */
  categoria?: string;
};
