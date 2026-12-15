// Validación de una reseña. La usa el servidor (autoridad) y el formulario (para avisar antes de enviar).
// Sin "server-only". La base repite los filtros de enlaces, correos y teléfonos (proteger_resena,
// migración 15): los de acá tienen que ser iguales o más estrictos, nunca más laxos.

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

/** Caracteres invisibles (ancho cero, BOM): sirven para esquivar los filtros y no aportan texto. */
const INVISIBLES = /[\u200B\u2060\uFEFF\u00AD]/g;

/** Texto limpio: sin caracteres de control ni invisibles, espacios colapsados, a lo sumo una línea en blanco seguida. */
export function limpiarTextoResena(valor: string): string {
  return valor
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(INVISIBLES, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Los tres primeros repiten las expresiones de proteger_resena().
const ENLACE = /(https?:\/\/|www\.|\bwa\.me\b)/i;
const CORREO = /[^\s@]+@[^\s@]+\.[^\s@]+/;
// Más estricto que la base: admite dos separadores entre cifras, como en "(343) 456-7890".
const TELEFONO = /(?:\d[ .()-]{0,2}){8,}/;
// Además: dominios escritos sin "http" ("milocal.com.ar"). La terminación va en minúsculas a propósito,
// para no confundir un punto sin espacio ("Excelente.Como siempre") con un enlace.
const DOMINIO = /[\p{L}\d-]{2,}\.(?:com|net|org|io|app|ly)(?![\p{L}\d])/u;
const REPETIDO = /(.)\1{8,}/u;
/** Desde cuántas letras se mira el uso de mayúsculas (un "MUY BUENO" corto no molesta). */
const LETRAS_PARA_MAYUSCULAS = 25;
const PROPORCION_MAYUSCULAS = 0.7;

/**
 * Mensaje de error si el texto no se puede publicar; null si está bien.
 * Rechaza enlaces, correos, teléfonos (8 o más dígitos), repeticiones de un mismo carácter (9 o más) y
 * textos largos casi enteros en mayúsculas. Los mensajes dicen qué corregir.
 */
export function problemaDeTextoResena(texto: string): string | null {
  // NFKC: dígitos y letras "de ancho completo" cuentan como los comunes.
  const t = texto.normalize("NFKC");
  if (CORREO.test(t)) {
    return "Sacá el correo electrónico: las reseñas no pueden incluir datos de contacto.";
  }
  if (ENLACE.test(t) || DOMINIO.test(t)) {
    return "Sacá el enlace o la dirección web y contá tu experiencia con tus palabras.";
  }
  if (TELEFONO.test(t)) {
    return "Sacá el teléfono o el número largo (8 o más cifras seguidas). Las fechas, mejor con palabras.";
  }
  if (REPETIDO.test(t)) {
    return "Hay demasiados caracteres iguales seguidos. Acortá la repetición.";
  }
  const letras = t.match(/\p{L}/gu) ?? [];
  if (letras.length >= LETRAS_PARA_MAYUSCULAS) {
    const mayusculas = letras.filter((l) => l !== l.toLowerCase() && l === l.toUpperCase()).length;
    if (mayusculas / letras.length > PROPORCION_MAYUSCULAS) return "Escribilo sin mayúsculas sostenidas, así se lee mejor.";
  }
  return null;
}

/** Texto normalizado para detectar duplicados: en minúscula, sin tildes, solo letras y números, un espacio. */
export function huellaTextoResena(texto: string): string {
  return texto
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export const esquemaResena = z.object({
  lugarId: z.string({ error: "Lugar inválido." }).regex(UUID, "Lugar inválido."),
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
    .array(z.enum(ASPECTOS, { error: "Hay un aspecto inválido." }), { error: "Hay un aspecto inválido." })
    .max(ASPECTOS.length * 2, `Elegí hasta ${ASPECTOS_MAX} aspectos.`)
    .default([])
    .transform((lista) => [...new Set(lista)].sort())
    .pipe(z.array(z.enum(ASPECTOS)).max(ASPECTOS_MAX, `Elegí hasta ${ASPECTOS_MAX} aspectos.`)),
  /** Honeypot: el formulario lo deja vacío; un robot lo completa. */
  trampa: z.string().max(200).optional(),
});

/** Lo que se envía (antes de limpiar). */
export type DatosResena = z.input<typeof esquemaResena>;
/** Lo que queda después de validar. */
export type ResenaValidada = z.output<typeof esquemaResena>;
