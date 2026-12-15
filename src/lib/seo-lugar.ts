// Datos estructurados (schema.org, JSON-LD) de la ficha de un lugar.
// Solo datos propios: nada de calificaciones, reseñas ni contenido de Google.

import { URL_SITIO } from "@/lib/seo";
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

/** Serializa para un <script type="application/ld+json">: escapa "<" para que ningún texto cierre la etiqueta. */
export function serializarJsonLd(datos: Record<string, unknown>): string {
  return JSON.stringify(datos).replace(/</g, "\u003c").replace(/\u2028/g, "\u2028").replace(/\u2029/g, "\u2029");
}
