// Texto y HTML de cada aviso. Módulo puro: recibe la URL del sitio y el enlace de baja.
// Los asuntos son fijos (nunca llevan contenido de usuarios).

import type { FilaAviso, TipoAviso } from "@/lib/correo/tipos";

type Plantilla = { asunto: string; frase: (nombre: string) => string; boton: string; ruta: (slug: string) => string };

const ficha = (slug: string) => (slug ? `/lugar/${slug}` : "/mi-cuenta");
const cuenta = () => "/mi-cuenta";

const PLANTILLAS: Record<TipoAviso, Plantilla> = {
  lugar_aprobado: {
    asunto: "Tu lugar ya está publicado en Paraná Elige",
    frase: (n) => `Aprobamos ${n}, el lugar que propusiste. Ya se puede votar.`,
    boton: "Ver la ficha",
    ruta: ficha,
  },
  lugar_rechazado: {
    asunto: "Revisamos el lugar que propusiste",
    frase: (n) => `Revisamos ${n}, el lugar que propusiste, y no lo vamos a publicar.`,
    boton: "Ver mi cuenta",
    ruta: cuenta,
  },
  foto_aprobada: {
    asunto: "Tu foto ya está publicada en Paraná Elige",
    frase: (n) => `Aprobamos tu foto de ${n}. Ya se ve en su ficha.`,
    boton: "Ver la ficha",
    ruta: ficha,
  },
  foto_rechazada: {
    asunto: "Revisamos la foto que subiste",
    frase: (n) => `Revisamos tu foto de ${n} y no la vamos a publicar.`,
    boton: "Ver mi cuenta",
    ruta: cuenta,
  },
  reclamo_aprobado: {
    asunto: "Aprobamos tu reclamo en Paraná Elige",
    frase: (n) => `Confirmamos que sos responsable de ${n}. Ya podés proponer cambios en su ficha.`,
    boton: "Administrar el lugar",
    ruta: (slug) => (slug ? `/mi-cuenta/lugares/${slug}` : "/mi-cuenta"),
  },
  reclamo_rechazado: {
    asunto: "Revisamos tu reclamo en Paraná Elige",
    frase: (n) => `Revisamos tu reclamo de ${n} y no pudimos aprobarlo.`,
    boton: "Ver mi cuenta",
    ruta: cuenta,
  },
};

export function esTipoAviso(tipo: string): tipo is TipoAviso {
  return Object.hasOwn(PLANTILLAS, tipo);
}

const escapar = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const limpiar = (v: unknown, maximo: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001F\u007F\u2028\u2029]+/g, " ").trim().slice(0, maximo) : "";

export type ContenidoCorreo = { asunto: string; texto: string; html: string };

export function armarCorreo(aviso: Pick<FilaAviso, "tipo" | "datos">, sitio: string, bajaUrl: string): ContenidoCorreo {
  const p = PLANTILLAS[aviso.tipo];
  const nombre = limpiar(aviso.datos?.nombre, 80) || "tu lugar";
  const slugCrudo = limpiar(aviso.datos?.slug, 100);
  const slug = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slugCrudo) ? slugCrudo : "";
  const motivo = limpiar(aviso.datos?.motivo, 300);
  const url = `${sitio}${p.ruta(slug)}`;
  const frase = p.frase(nombre);
  const pie = "Te escribimos porque enviaste algo a Paraná Elige. No mandamos publicidad.";

  const texto = [
    "Hola,",
    "",
    frase,
    ...(motivo ? ["", `Motivo: ${motivo}`] : []),
    "",
    `${p.boton}: ${url}`,
    "",
    pie,
    `Para no recibir más avisos: ${bajaUrl}`,
  ].join("\n");

  const html = `<!doctype html><html lang="es-AR"><body style="margin:0;padding:24px 12px;background:#faf6f0;color:#131e30;font-family:Helvetica,Arial,sans-serif">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #eadfd0;border-radius:16px;padding:28px 24px">
<p style="margin:0 0 20px;font-size:18px;font-weight:700">Paraná Elige</p>
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${escapar(frase)}</p>
${motivo ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#565d6e">Motivo: ${escapar(motivo)}</p>\n` : ""}<p style="margin:24px 0"><a href="${escapar(url)}" style="display:inline-block;background:#b9430c;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px">${escapar(p.boton)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#565d6e">${escapar(pie)} <a href="${escapar(bajaUrl)}" style="color:#b9430c">No recibir más avisos</a></p>
</div></body></html>`;

  return { asunto: p.asunto, texto, html };
}
