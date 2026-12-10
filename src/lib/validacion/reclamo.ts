// Validación de reclamos de un lugar y de ediciones del responsable verificado.
// Sin "server-only": la usan el servidor (autoridad) y los formularios. STUB de @backend-specialist
// (Fase 2 · T3): el `developer` es dueño de este archivo y puede ajustarlo conservando los nombres.
// Los formatos repiten los de validar_solicitud() en la base (migración 16).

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

function limpiar(valor: string): string {
  return valor
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TELEFONO = /^\+?[0-9 ()-]{6,20}$/;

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
        .refine((v) => EMAIL.test(v) || TELEFONO.test(v), "Escribí un teléfono (solo números) o un correo válido."),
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
    dia: z.number().int().min(0).max(6),
    abre: z.string().regex(HORA, "Hora inválida (HH:MM)."),
    cierra: z.string().regex(HORA, "Hora inválida (HH:MM)."),
  })
  .strict()
  .refine((t) => t.abre !== t.cierra, "La hora de apertura y la de cierre no pueden ser iguales.");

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
    if ((url.protocol !== "https:" && url.protocol !== "http:") || !url.hostname.includes(".")) return null;
    const final = url.toString();
    return final.length <= 200 ? final : null;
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
    telefono: z.string().max(40).transform(limpiar).pipe(z.string().regex(TELEFONO, "Teléfono inválido. Usá solo números, espacios y guiones.")).optional(),
    whatsapp: z
      .string()
      .max(40)
      .transform((v) => v.replace(/[^0-9]/g, ""))
      .pipe(z.string().regex(/^[0-9]{8,15}$/, "Número inválido (con código de país, ej: 5493434000000)."))
      .optional(),
    instagram: z
      .string()
      .max(120)
      .transform(usuarioInstagram)
      .pipe(z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "Usuario de Instagram inválido."))
      .optional(),
    web: z
      .string()
      .max(300)
      .transform((v, ctx) => {
        const url = normalizarWeb(v);
        if (!url) ctx.addIssue({ code: "custom", message: "La web tiene que ser un link válido, por ejemplo https://ejemplo.com." });
        return url ?? "";
      })
      .optional(),
    horario_nota: z.string().max(HORARIO_NOTA_MAX * 2).transform(limpiar).pipe(z.string().max(HORARIO_NOTA_MAX, `Máximo ${HORARIO_NOTA_MAX} caracteres.`)).optional(),
    horarios: z.array(esquemaTramo).max(MAX_TRAMOS, `Máximo ${MAX_TRAMOS} tramos de horario.`).optional(),
  })
  .strict();

export type CambiosDuenoEntrada = z.input<typeof esquemaCambiosDueno>;
export type CambiosDueno = z.output<typeof esquemaCambiosDueno>;

/** Tramos ordenados y sin repetidos (para comparar y guardar). */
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
