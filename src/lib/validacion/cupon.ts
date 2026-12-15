// Validación de un cupón (lo carga un admin) y de los datos del canje.
// Sin "server-only": la usan el servidor (autoridad) y el formulario del panel.
// La base repite estos topes (checks de la tabla cupones y validar_cupon, migración 22).

import { z } from "zod";
import {
  CUPON_CONDICIONES_MAX,
  CUPON_CONDICIONES_MIN,
  CUPON_PEDIDO_MAX,
  CUPON_PEDIDO_MIN,
  CUPON_TITULO_MAX,
  CUPON_TITULO_MIN,
  TOPE_MAXIMO_CUPON,
} from "@/lib/cupones";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B\u2060\uFEFF\u00AD]/g;

/** Texto limpio: sin caracteres de control ni invisibles, espacios colapsados, a lo sumo una línea en blanco seguida. */
export function limpiarTextoCupon(valor: string): string {
  return valor
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

type Rotulos = { falta: string; min: string; max: string };

const texto = (min: number, max: number, r: Rotulos) =>
  z
    .string({ error: r.falta })
    .transform(limpiarTextoCupon)
    .pipe(z.string().min(min, `${r.min} ${min} caracteres.`).max(max, `${r.max} ${max} caracteres.`));

const fecha = (nombre: string) =>
  z.iso.datetime({ offset: true, error: `La fecha de ${nombre} no es válida.` }).transform((v) => new Date(v).toISOString());

/** Alta o edición de un cupón. Sin `id` se crea (queda en borrador). */
export const esquemaCupon = z
  .object({
    id: z.string().regex(UUID, "Cupón inválido.").nullish(),
    lugarId: z.string({ error: "Elegí el lugar." }).regex(UUID, "Elegí el lugar."),
    titulo: texto(CUPON_TITULO_MIN, CUPON_TITULO_MAX, {
      falta: "Completá el título.",
      min: "El título debe tener al menos",
      max: "El título admite hasta",
    }),
    condiciones: texto(CUPON_CONDICIONES_MIN, CUPON_CONDICIONES_MAX, {
      falta: "Completá las condiciones.",
      min: "Las condiciones deben tener al menos",
      max: "Las condiciones admiten hasta",
    }),
    desde: fecha("inicio de la entrega"),
    hasta: fecha("fin de la entrega"),
    canjeHasta: fecha("fin del canje"),
    tope: z
      .number({ error: "El tope tiene que ser un número." })
      .int("El tope tiene que ser un número entero.")
      .min(1, "El tope mínimo es 1.")
      .max(TOPE_MAXIMO_CUPON, `El tope máximo es ${TOPE_MAXIMO_CUPON}.`),
    pedidoPor: texto(CUPON_PEDIDO_MIN, CUPON_PEDIDO_MAX, {
      falta: "Completá quién pidió el beneficio.",
      min: "Quién pidió el beneficio debe tener al menos",
      max: "Quién pidió el beneficio admite hasta",
    }),
  })
  .superRefine((v, ctx) => {
    const desde = Date.parse(v.desde);
    const hasta = Date.parse(v.hasta);
    const canje = Date.parse(v.canjeHasta);
    if (!(desde < hasta)) ctx.addIssue({ code: "custom", path: ["hasta"], message: "La entrega tiene que terminar después de empezar." });
    else if (!(hasta <= canje)) ctx.addIssue({ code: "custom", path: ["canjeHasta"], message: "El canje no puede terminar antes que la entrega." });
    else if (canje > hasta + 366 * 86_400_000) ctx.addIssue({ code: "custom", path: ["canjeHasta"], message: "El canje puede extenderse hasta un año después de la entrega." });
  });

export type DatosCupon = z.input<typeof esquemaCupon>;
export type CuponValidado = z.output<typeof esquemaCupon>;

export const esquemaCambioEstado = z.object({
  id: z.string().regex(UUID),
  estado: z.enum(["activo", "pausado", "finalizado"]),
});

/** Motivo de una anulación: 5 a 300 caracteres. */
export const MOTIVO_ANULACION_MIN = 5;
export const MOTIVO_ANULACION_MAX = 300;
export const MAX_VOTOS_POR_ANULACION = 500;

export const esquemaAnulacion = z.object({
  alertaId: z.string().regex(UUID, "Alerta inválida."),
  votoIds: z
    .array(z.string().regex(UUID))
    .min(1, "Elegí al menos un voto.")
    .max(MAX_VOTOS_POR_ANULACION, `Podés anular hasta ${MAX_VOTOS_POR_ANULACION} votos por vez.`)
    .transform((ids) => [...new Set(ids.map((i) => i.toLowerCase()))]),
  motivo: texto(MOTIVO_ANULACION_MIN, MOTIVO_ANULACION_MAX, {
    falta: "Completá el motivo.",
    min: "El motivo debe tener al menos",
    max: "El motivo admite hasta",
  }),
});
