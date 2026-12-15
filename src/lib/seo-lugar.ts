// Datos estructurados (schema.org, JSON-LD) de la ficha de un lugar.
// Solo datos propios: nada de calificaciones, reseñas ni contenido de Google.

import { NOMBRE_SITIO, recortarTexto, URL_SITIO } from "@/lib/seo";
import type { HorarioTramo, LugarDetalle } from "@/lib/tipos";

type TipoSchema =
  | "Restaurant"
  | "CafeOrCoffeeShop"
  | "BarOrPub"
  | "Bakery"
  | "IceCreamShop"
  | "TouristAttraction"
  | "PerformingArtsTheater"
  | "MovieTheater"
  | "LocalBusiness";

// Cada regla se prueba contra el rubro y los slugs de los rankings donde compite el lugar.
const REGLAS: { patron: RegExp; tipo: TipoSchema }[] = [
  { patron: /helader/, tipo: "IceCreamShop" },
  { patron: /panader|confiter|pasteler/, tipo: "Bakery" },
  { patron: /cafeter|cafe\b|café|casa de te|casa de té/, tipo: "CafeOrCoffeeShop" },
  { patron: /\bbar\b|bares|cervecer|pub\b|tragos/, tipo: "BarOrPub" },
  { patron: /teatro/, tipo: "PerformingArtsTheater" },
  { patron: /\bcine\b/, tipo: "MovieTheater" },
  { patron: /parrill|restaur|pizzer|hamburgues|rotiser|bodeg|comidas|sandwich|empanad|cocina/, tipo: "Restaurant" },
  { patron: /plaza|parque|mirador|costanera|atardecer|playa|rio-y|río|patrimonio|museo|paseo|balneario/, tipo: "TouristAttraction" },
];

/** Tipo de schema.org según el rubro y las categorías del lugar. */
export function tipoSchemaLugar(lugar: Pick<LugarDetalle, "rubro" | "rankings">): TipoSchema {
  const pistas = [lugar.rubro ?? "", ...lugar.rankings.map((r) => r.categoria.slug)].join(" ").toLowerCase();
  for (const regla of REGLAS) if (regla.patron.test(pistas)) return regla.tipo;
  return "LocalBusiness";
}

function absoluta(url: string): string {
  return url.startsWith("/") ? `${URL_SITIO}${url}` : url;
}

/** Índice = `dia` de HorarioTramo (0 = domingo). */
const DIAS_SCHEMA = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Un OpeningHoursSpecification por cada par apertura/cierre, con todos los días que lo comparten. */
function horariosSchema(horarios: HorarioTramo[]): Record<string, unknown>[] {
  const porRango = new Map<string, { abre: string; cierra: string; dias: string[] }>();
  for (const { dia, abre, cierra } of horarios) {
    const clave = `${abre}-${cierra}`;
    const grupo = porRango.get(clave) ?? { abre, cierra, dias: [] };
    grupo.dias.push(`https://schema.org/${DIAS_SCHEMA[dia]}`);
    porRango.set(clave, grupo);
  }
  return [...porRango.values()].map(({ abre, cierra, dias }) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: dias,
    opens: abre,
    closes: cierra,
  }));
}

/**
 * Objeto JSON-LD de la ficha. A propósito SIN `aggregateRating` ni `review`: las reseñas son
 * "lo recomiendo / no lo recomiendo", no estrellas. Los horarios salen solo si hay tramos cargados
 * (un `closes` menor que `opens` indica que cierra pasada la medianoche).
 */
export function jsonLdLugar(lugar: LugarDetalle): Record<string, unknown> {
  const tipo = tipoSchemaLugar(lugar);
  const sameAs: string[] = [];
  if (lugar.web && /^https?:\/\//.test(lugar.web)) sameAs.push(lugar.web);
  if (lugar.instagram) sameAs.push(`https://www.instagram.com/${lugar.instagram}/`);

  const direccion: Record<string, unknown> = {
    "@type": "PostalAddress",
    addressLocality: "Paraná",
    addressRegion: "Entre Ríos",
    addressCountry: "AR",
  };
  if (lugar.direccion) direccion.streetAddress = lugar.direccion;

  const datos: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": tipo,
    "@id": `${URL_SITIO}/lugar/${lugar.slug}#lugar`,
    name: lugar.nombre,
    url: `${URL_SITIO}/lugar/${lugar.slug}`,
    address: direccion,
  };
  if (lugar.descripcion) datos.description = lugar.descripcion;
  if (lugar.lat !== null && lugar.lng !== null) {
    datos.geo = { "@type": "GeoCoordinates", latitude: lugar.lat, longitude: lugar.lng };
  }
  if (lugar.telefono && tipo !== "TouristAttraction") datos.telephone = lugar.telefono;
  if (sameAs.length > 0) datos.sameAs = sameAs;
  if (lugar.horarios.length > 0) datos.openingHoursSpecification = horariosSchema(lugar.horarios);
  const foto = lugar.fotos[0];
  if (foto) datos.image = absoluta(foto.url);
  return datos;
}

/** Serializa para un <script type="application/ld+json">: escapa "<" (y los separadores de línea Unicode) para que ningún texto cierre la etiqueta. */
export function serializarJsonLd(datos: Record<string, unknown> | Record<string, unknown>[]): string {
  return JSON.stringify(datos).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

// --- Título y descripción de la ficha (SEO on-page) ---------------------------------------------

const TITULO_MIN = 30;
const TITULO_MAX = 60;
const DESCRIPCION_MIN = 70;
const DESCRIPCION_MAX = 160;

/**
 * Título de la ficha SIN el sufijo del sitio (la plantilla del layout lo agrega): el más informativo
 * que entre en 30 a 60 caracteres con el sufijo. Solo usa datos propios (nombre, categoría, zona).
 */
export function tituloFicha(lugar: Pick<LugarDetalle, "nombre" | "barrio" | "rankings">): string {
  const sufijo = ` · ${NOMBRE_SITIO}`.length;
  const categoria = lugar.rankings[0]?.categoria.nombre ?? null;
  const zona = lugar.barrio && lugar.barrio !== "Paraná" ? `${lugar.barrio}, Paraná` : null;
  const variantes = [
    categoria ? `${lugar.nombre} · ${categoria} en Paraná` : null,
    zona ? `${lugar.nombre} en ${zona}` : null,
    `${lugar.nombre} en Paraná`,
  ].filter((v): v is string => v !== null);
  const cabe = variantes.find((v) => v.length + sufijo >= TITULO_MIN && v.length + sufijo <= TITULO_MAX);
  return cabe ?? variantes.find((v) => v.length + sufijo <= TITULO_MAX) ?? lugar.nombre;
}

/** Descripción de la ficha de 70 a 160 caracteres: la propia del lugar, completada con datos reales si es corta. */
export function descripcionFicha(lugar: Pick<LugarDetalle, "nombre" | "barrio" | "descripcion" | "rankings">): string {
  const donde = lugar.barrio && lugar.barrio !== "Paraná" ? `${lugar.barrio}, Paraná` : "Paraná";
  const cierre = lugar.rankings.length > 0 ? ` Mirá su puesto en el ranking y votalo en ${NOMBRE_SITIO}.` : ` Mirá en qué rankings compite y votalo en ${NOMBRE_SITIO}.`;
  const propia = lugar.descripcion?.replace(/\s+/g, " ").trim() ?? "";
  const base = propia ? (/[.!?…]$/.test(propia) ? propia : `${propia}.`) : `${lugar.nombre}, en ${donde}.`;
  const completa = base.length >= DESCRIPCION_MIN ? base : `${base}${cierre}`;
  return recortarTexto(completa, DESCRIPCION_MAX);
}
