// Validación de una propuesta de lugar. La usa el servidor (autoridad) y el
// formulario (para avisar antes de enviar): un solo esquema, sin "server-only".

import { z } from "zod";

/** Paraná y alrededores (para no aceptar coordenadas de otro lado del mundo). */
export const LIMITES_MAPA = { latMin: -31.95, latMax: -31.55, lngMin: -60.8, lngMax: -60.3 } as const;

export const MAX_CATEGORIAS = 3;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Texto limpio: sin caracteres de control, espacios colapsados y recortado. */
export function limpiar(valor: string): string {
  return valor
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

const texto = (max: number) => z.string().max(max * 2).transform((v) => limpiar(v).slice(0, max));

/** Campo opcional: vacío = ausente. Los espacios solos cuentan como vacío (se recorta antes de decidir). */
const opcional = <T extends z.ZodType<string>>(esquema: T) =>
  z.preprocess((v) => (typeof v === "string" ? v.trim() : v), z.union([z.literal(""), z.null(), z.undefined(), esquema])).transform((v) => (v === "" || v == null ? undefined : v));

/** "@usuario", "usuario" o un link de Instagram → "usuario". */
function usuarioInstagram(crudo: string): string {
  const t = limpiar(crudo).replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "");
  return t.split(/[/?#]/)[0] ?? "";
}

/** Agrega https:// si falta y exige una URL http(s) válida. */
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

const numeroFinito = z.number().refine(Number.isFinite, "Número inválido.");

export const esquemaPropuesta = z
  .object({
    nombre: texto(80).pipe(z.string().min(2, "Escribí el nombre del lugar.")),
    categoriaIds: z
      .array(z.string().regex(UUID, "Hay una categoría inválida."))
      .min(1, "Elegí al menos una categoría.")
      .max(MAX_CATEGORIAS, `Elegí hasta ${MAX_CATEGORIAS} categorías.`)
      .transform((ids) => [...new Set(ids)]),
    barrio: texto(60).pipe(z.string().min(2, "Contanos en qué zona queda.")),
    direccion: opcional(texto(150)),
    lat: z.union([numeroFinito, z.null(), z.undefined()]).transform((v) => v ?? undefined),
    lng: z.union([numeroFinito, z.null(), z.undefined()]).transform((v) => v ?? undefined),
    descripcion: opcional(texto(1000).pipe(z.string().min(20, "Contanos un poco más (al menos 20 caracteres)."))),
    telefono: opcional(
      texto(20).pipe(z.string().regex(/^\+?[0-9 ()-]{6,20}$/, "Teléfono inválido. Usá solo números, espacios y guiones.")),
    ),
    web: opcional(
      texto(200).transform((v, ctx) => {
        const url = normalizarWeb(v);
        if (!url) ctx.addIssue({ code: "custom", message: "La web tiene que ser un link válido, por ejemplo https://ejemplo.com." });
        return url ?? "";
      }),
    ),
    instagram: opcional(
      texto(80).transform((v, ctx) => {
        const usuario = usuarioInstagram(v);
        if (!/^[A-Za-z0-9._]{1,30}$/.test(usuario)) ctx.addIssue({ code: "custom", message: "Usuario de Instagram inválido." });
        return usuario;
      }),
    ),
    whatsapp: opcional(
      texto(25).transform((v, ctx) => {
        const digitos = v.replace(/[^0-9]/g, "");
        if (!/^[0-9]{8,15}$/.test(digitos)) ctx.addIssue({ code: "custom", message: "Número inválido (con código de país, ej: 5493434000000)." });
        return digitos;
      }),
    ),
    horarioNota: opcional(texto(200)),
    /** La persona vio los lugares parecidos y confirma que el suyo es otro. */
    confirmarDuplicado: z.boolean().optional(),
    /** Honeypot: el formulario lo deja vacío; un robot lo completa. */
    trampa: z.string().max(200).optional(),
  })
  .superRefine((d, ctx) => {
    const hayLat = d.lat !== undefined;
    const hayLng = d.lng !== undefined;
    if (hayLat !== hayLng) {
      ctx.addIssue({ code: "custom", path: ["ubicacion"], message: "Marcá la ubicación en el mapa de nuevo." });
    } else if (hayLat && hayLng) {
      const { latMin, latMax, lngMin, lngMax } = LIMITES_MAPA;
      if (d.lat! < latMin || d.lat! > latMax || d.lng! < lngMin || d.lng! > lngMax) {
        ctx.addIssue({ code: "custom", path: ["ubicacion"], message: "La ubicación tiene que estar en Paraná." });
      }
    }
    if (!hayLat && !d.direccion) {
      ctx.addIssue({
        code: "custom",
        path: ["ubicacion"],
        message: "Marcá el lugar en el mapa o escribí la dirección.",
      });
    }
  });

/** Lo que se envía (antes de limpiar). */
export type DatosPropuesta = z.input<typeof esquemaPropuesta>;
/** Lo que queda después de validar. */
export type PropuestaValidada = z.output<typeof esquemaPropuesta>;

/** Errores de zod → un mensaje por campo (el primero de cada uno). */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const issue of error.issues) {
    const clave = String(issue.path[0] ?? "general");
    if (!(clave in campos)) campos[clave] = issue.message;
  }
  return campos;
}
