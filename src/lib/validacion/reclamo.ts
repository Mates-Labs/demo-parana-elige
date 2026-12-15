// Validación de reclamos de un lugar y de ediciones del responsable verificado.
// Sin "server-only": la usan el servidor (autoridad) y los formularios.
// Los formatos son iguales o más estrictos que los de validar_solicitud() en la base (migración 16).

import { z } from "zod";
import type { HorarioTramo } from "@/lib/tipos";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const RELACIONES_RECLAMO = [
  { valor: "duenio", texto: "Soy el dueño o la dueña" },
  { valor: "encargado", texto: "Soy encargado o encargada" },
  { valor: "empleado", texto: "Trabajo en el lugar" },
  { valor: "otro", texto: "Otra relación" },
] as const;
export type RelacionReclamo = (typeof RELACIONES_RECLAMO)[number]["valor"];

export const MENSAJE_MIN = 10;
export const MENSAJE_MAX = 1000;
export const CONTACTO_MIN = 5;
export const CONTACTO_MAX = 120;
export const PRUEBA_MAX = 500;
export const MAX_TRAMOS = 14;
export const HORARIO_NOTA_MAX = 200;
/** Índice = `dia` de HorarioTramo (0 = domingo). */
export const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"] as const;

function limpiar(valor: string): string {
  return valor
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TELEFONO = /^\+?[0-9 ()-]{6,20}$/;
const DIGITOS_TELEFONO_MIN = 8;
const DIGITOS_TELEFONO_MAX = 15;

/** Teléfono argentino razonable: formato de la base y entre 8 y 15 cifras (con o sin código de área y país). */
function esTelefono(valor: string): boolean {
  const cifras = valor.replace(/\D/g, "").length;
  return TELEFONO.test(valor) && cifras >= DIGITOS_TELEFONO_MIN && cifras <= DIGITOS_TELEFONO_MAX;
}

export const esquemaReclamo = z.object({
  lugarId: z.string().regex(UUID, "Lugar inválido."),
  relacion: z.enum(["duenio", "encargado", "empleado", "otro"], { error: "Elegí tu relación con el lugar." }),
  mensaje: z
    .string({ error: "Contanos cómo podemos confirmarlo." })
    .max(MENSAJE_MAX * 2)
    .transform(limpiar)
    .pipe(
      z
        .string()
        .min(MENSAJE_MIN, `Contanos un poco más (al menos ${MENSAJE_MIN} caracteres).`)
        .max(MENSAJE_MAX, `Máximo ${MENSAJE_MAX} caracteres.`),
    ),
  contacto: z
    .string({ error: "Dejanos un teléfono o un correo." })
    .max(CONTACTO_MAX * 2)
    .transform(limpiar)
    .pipe(
      z
        .string()
        .min(CONTACTO_MIN, "Dejanos un teléfono o un correo para verificarte.")
        .max(CONTACTO_MAX, `Máximo ${CONTACTO_MAX} caracteres.`)
        .refine((v) => EMAIL.test(v) || esTelefono(v), "Escribí un teléfono con característica (ej: 343 4567890) o un correo válido."),
    ),
  prueba: z
    .string()
    .max(PRUEBA_MAX * 2)
    .optional()
    .transform((v) => {
      const t = v ? limpiar(v) : "";
      return t === "" ? undefined : t;
    })
    .pipe(z.string().max(PRUEBA_MAX, `Máximo ${PRUEBA_MAX} caracteres.`).optional()),
  /** Honeypot: el formulario lo deja vacío; un robot lo completa. */
  trampa: z.string().max(200).optional(),
});

export type DatosReclamo = z.input<typeof esquemaReclamo>;
export type ReclamoValidado = z.output<typeof esquemaReclamo>;

// ---------------------------------------------------------------------------
// Edición del responsable verificado
// ---------------------------------------------------------------------------
const HORA = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

const esquemaTramo = z
  .object({
    dia: z.number({ error: "Elegí el día." }).int("Elegí el día.").min(0, "Elegí el día.").max(6, "Elegí el día."),
    abre: z.string({ error: "Completá la hora de apertura." }).regex(HORA, "Hora de apertura inválida (HH:MM, ej: 09:00)."),
    cierra: z.string({ error: "Completá la hora de cierre." }).regex(HORA, "Hora de cierre inválida (HH:MM, ej: 13:00)."),
  }, { error: "Hay un horario con datos que no corresponden." })
  .strict()
  .refine((t) => t.abre !== t.cierra, "La hora de apertura y la de cierre no pueden ser iguales.");

const MINUTOS_DIA = 24 * 60;
const MINUTOS_SEMANA = 7 * MINUTOS_DIA;

function aMinutos(hora: string): number {
  return Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
}

/**
 * Mensaje si dos tramos se pisan (o están repetidos); null si no. Un tramo con `cierra` < `abre` pasa la
 * medianoche y sigue al día siguiente (el del sábado, al domingo). Dos tramos que solo se tocan no se pisan.
 */
export function problemaDeHorarios(tramos: readonly { dia: number; abre: string; cierra: string }[]): string | null {
  const rangos = tramos.map((t) => {
    const inicio = t.dia * MINUTOS_DIA + aMinutos(t.abre);
    const duracion = (aMinutos(t.cierra) - aMinutos(t.abre) + MINUTOS_DIA) % MINUTOS_DIA;
    return { dia: t.dia, inicio, fin: inicio + duracion };
  });
  for (let i = 0; i < rangos.length; i++) {
    for (let j = i + 1; j < rangos.length; j++) {
      const a = rangos[i];
      const b = rangos[j];
      // Se compara también corriendo una semana, por los tramos que cruzan de sábado a domingo.
      const sePisan = [-MINUTOS_SEMANA, 0, MINUTOS_SEMANA].some((d) => a.inicio < b.fin + d && b.inicio + d < a.fin);
      if (sePisan) return `Hay horarios que se pisan el ${DIAS_SEMANA[b.dia]}. Revisá las horas de apertura y cierre.`;
    }
  }
  return null;
}

/** "@usuario", "usuario" o un link de Instagram → "usuario". */
function usuarioInstagram(crudo: string): string {
  const t = limpiar(crudo).replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "");
  return t.split(/[/?#]/)[0] ?? "";
}

function normalizarWeb(crudo: string): string | null {
  const t = limpiar(crudo);
  const conEsquema = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const url = new URL(conEsquema);
    if (!url.hostname.includes(".")) return null;
    const final = url.toString();
    return url.protocol === "https:" && !url.username && !url.password && final.length <= 200 ? final : null;
  } catch {
    return null;
  }
}

/**
 * Cambios que puede pedir el responsable verificado. Todos opcionales; una clave presente reemplaza
 * el valor actual. Teléfono, WhatsApp, Instagram y web no se pueden vaciar desde acá (solo un admin).
 * `horario_nota` vacío lo borra y `horarios: []` borra todos los tramos.
 */
export const esquemaCambiosDueno = z
  .object({
    telefono: z
      .string()
      .max(40, "Teléfono demasiado largo.")
      .transform(limpiar)
      .pipe(z.string().refine(esTelefono, "Teléfono inválido. Usá solo números, espacios y guiones, con característica (ej: 343 4567890)."))
      .optional(),
    whatsapp: z
      .string()
      .max(40, "Número de WhatsApp demasiado largo.")
      .refine((v) => /^[0-9 ()+.-]*$/.test(v), "En WhatsApp poné solo el número, no un link.")
      .transform((v) => v.replace(/[^0-9]/g, ""))
      .pipe(z.string().regex(/^[0-9]{8,15}$/, "Número inválido (con código de país, ej: 5493434000000)."))
      .optional(),
    instagram: z
      .string()
      .max(120, "Usuario de Instagram demasiado largo.")
      .transform(usuarioInstagram)
      .pipe(z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "Usuario de Instagram inválido."))
      .optional(),
    web: z
      .string()
      .max(300, "La web es demasiado larga.")
      .transform((v, ctx) => {
        const url = normalizarWeb(v);
        if (!url) ctx.addIssue({ code: "custom", message: "La web tiene que ser un link válido, por ejemplo https://ejemplo.com." });
        return url ?? "";
      })
      .optional(),
    horario_nota: z.string().max(HORARIO_NOTA_MAX * 2).transform(limpiar).pipe(z.string().max(HORARIO_NOTA_MAX, `Máximo ${HORARIO_NOTA_MAX} caracteres.`)).optional(),
    horarios: z
      .array(esquemaTramo, { error: "Los horarios no son válidos." })
      .max(MAX_TRAMOS, `Máximo ${MAX_TRAMOS} tramos de horario.`)
      .superRefine((tramos, ctx) => {
        const problema = problemaDeHorarios(tramos);
        if (problema) ctx.addIssue({ code: "custom", message: problema });
      })
      .optional(),
  }, { error: "Desde acá solo se pueden cambiar teléfono, WhatsApp, Instagram, web y horarios." })
  .strict();

export type CambiosDuenoEntrada = z.input<typeof esquemaCambiosDueno>;
export type CambiosDueno = z.output<typeof esquemaCambiosDueno>;

/** Tramos ordenados (día, apertura, cierre) y sin repetidos, para comparar y guardar. No valida solapes. */
export function normalizarHorarios(tramos: HorarioTramo[]): HorarioTramo[] {
  const vistos = new Set<string>();
  const salida: HorarioTramo[] = [];
  for (const t of [...tramos].sort((a, b) => a.dia - b.dia || a.abre.localeCompare(b.abre) || a.cierra.localeCompare(b.cierra))) {
    const clave = `${t.dia}|${t.abre}|${t.cierra}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    salida.push(t);
  }
  return salida;
}
