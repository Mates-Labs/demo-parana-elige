// Validación de una reseña. La usa el servidor (autoridad) y el formulario (para avisar antes de enviar).
// Sin "server-only". STUB de @backend-specialist (Fase 2 · T3): el `developer` es dueño de este archivo y
// puede ajustarlo, pero la base repite los filtros de enlaces, correos y teléfonos (proteger_resena).

import { z } from "zod";
import { ASPECTOS, ASPECTOS_MAX, TEXTO_MAX, TEXTO_MIN } from "@/lib/resenas";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Motivos válidos para denunciar una reseña (los mismos que acepta la tabla reportes). */
export const MOTIVOS_DENUNCIA_RESENA = [
  { valor: "ofensivo", texto: "Es ofensiva o insulta" },
  { valor: "difamatorio", texto: "Acusa o difama sin pruebas" },
  { valor: "falso", texto: "Parece falsa o de alguien sin relación con el lugar" },
  { valor: "datos_personales", texto: "Muestra datos personales" },
  { valor: "spam", texto: "Es publicidad o spam" },
  { valor: "otro", texto: "Otro motivo" },
] as const;
export type MotivoDenunciaResena = (typeof MOTIVOS_DENUNCIA_RESENA)[number]["valor"];

/** Texto limpio: sin caracteres de control, espacios colapsados, a lo sumo una línea en blanco seguida. */
export function limpiarTextoResena(valor: string): string {
  return valor
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Mensaje de error si el texto no se puede publicar; null si está bien.
 * Rechaza enlaces, correos, teléfonos (8 o más dígitos), repeticiones de un mismo carácter y gritos en mayúsculas.
 */
export function problemaDeTextoResena(texto: string): string | null {
  if (/(https?:\/\/|www\.)/i.test(texto) || /\b[a-z0-9-]+\.(com|net|org|ar|app|io|me)\b/i.test(texto)) {
    return "No se pueden incluir enlaces. Contá tu experiencia con tus palabras.";
  }
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(texto)) {
    return "No se pueden incluir correos electrónicos.";
  }
  if (/(?:\d[ .()-]?){8,}/.test(texto)) {
    return "No se pueden incluir teléfonos ni números largos.";
  }
  if (/(.)\1{8,}/u.test(texto)) {
    return "Hay demasiados caracteres repetidos seguidos.";
  }
  const letras = texto.match(/\p{L}/gu) ?? [];
  if (letras.length >= 12) {
    const mayusculas = letras.filter((l) => l !== l.toLowerCase() && l === l.toUpperCase()).length;
    if (mayusculas / letras.length > 0.7) return "Escribilo sin mayúsculas sostenidas, así se lee mejor.";
  }
  return null;
}

/** Texto normalizado para detectar duplicados: sin tildes, en minúscula y solo letras y números. */
export function huellaTextoResena(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim();
}

export const esquemaResena = z.object({
  lugarId: z.string().regex(UUID, "Lugar inválido."),
  recomienda: z.boolean({ error: "Elegí si lo recomendás o no." }),
  texto: z
    .string({ error: "Escribí tu comentario." })
    .max(TEXTO_MAX * 3, `Máximo ${TEXTO_MAX} caracteres.`)
    .transform(limpiarTextoResena)
    .pipe(
      z
        .string()
        .min(TEXTO_MIN, `Contanos un poco más (al menos ${TEXTO_MIN} caracteres).`)
        .max(TEXTO_MAX, `Máximo ${TEXTO_MAX} caracteres.`),
    ),
  aspectos: z
    .array(z.enum(ASPECTOS, { error: "Hay un aspecto inválido." }))
    .max(ASPECTOS_MAX, `Elegí hasta ${ASPECTOS_MAX} aspectos.`)
    .default([])
    .transform((lista) => [...new Set(lista)].sort()),
  /** Honeypot: el formulario lo deja vacío; un robot lo completa. */
  trampa: z.string().max(200).optional(),
});

/** Lo que se envía (antes de limpiar). */
export type DatosResena = z.input<typeof esquemaResena>;
/** Lo que queda después de validar. */
export type ResenaValidada = z.output<typeof esquemaResena>;
