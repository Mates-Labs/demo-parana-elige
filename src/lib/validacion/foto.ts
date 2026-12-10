// Límites y validación de las fotos de usuarios. Compartido entre el navegador
// (que comprime) y el servidor (que vuelve a validar todo).

import { z } from "zod";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lo que se acepta como archivo original: se rechaza todo lo que pese más. */
export const PESO_MAX_ORIGINAL = 12 * 1024 * 1024;
/** Tope de lo que se sube (también es el tope del bucket fotos-pendientes). */
export const PESO_MAX_SUBIDA = 300 * 1024;
/** Objetivo de la compresión en el navegador. */
export const PESO_OBJETIVO = 150 * 1024;
export const LADO_MAYOR = 1280;
export const CALIDAD_WEBP = 0.78;

export const FOTOS_POR_DIA = 3;
export const PENDIENTES_MAX = 20;

export const TIPOS_SUBIDA = { "image/webp": "webp", "image/jpeg": "jpg" } as const;
export type TipoSubida = keyof typeof TIPOS_SUBIDA;

export const esquemaPreparar = z.object({
  lugarId: z.string().regex(UUID),
  tipo: z.enum(["image/webp", "image/jpeg"]),
  pesoBytes: z.number().int().min(1).max(PESO_MAX_SUBIDA),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export const esquemaRegistrar = z.object({
  ruta: z.string().max(200),
  ancho: z.number().int().min(1).max(10000).nullable().optional(),
  alto: z.number().int().min(1).max(10000).nullable().optional(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export const MOTIVOS_DENUNCIA = [
  { valor: "ofensivo", texto: "Es ofensiva o inapropiada" },
  { valor: "datos_personales", texto: "Muestra a una persona o datos personales" },
  { valor: "falso", texto: "No es de este lugar" },
  { valor: "spam", texto: "Es publicidad o spam" },
  { valor: "otro", texto: "Otro motivo" },
] as const;
export type MotivoDenuncia = (typeof MOTIVOS_DENUNCIA)[number]["valor"];
