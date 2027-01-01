// Fotos de secciones y categorías (Wikimedia Commons), con autor y licencia para el crédito.
// Se usan en la portada, en categorías y rankings y como foto ilustrativa de los lugares
// que todavía no tienen foto propia. Los .webp salen de scripts/procesar-fotos.mjs.

export type FotoPortadaDatos = {
  /** Nombre del archivo en public/fotos/commons/, sin extensión. */
  archivo: string;
  /** Qué se ve; se usa en el crédito y como texto alternativo. */
  descripcion: string;
  autor: string;
  licencia: string;
  fuente: string;
  /** object-position para los recortes. */
  encuadre?: string;
};

const commons = (titulo: string) => `https://commons.wikimedia.org/wiki/File:${titulo}`;

const FOTOS = {
  atardecerCostanera: {
    archivo: "hero-atardecer-costanera",
    descripcion: "Atardecer sobre el río Paraná desde la costanera",
    autor: "emiliokuffer",
    licencia: "CC BY-SA 2.0",
    fuente: commons("Paran%C3%A1,_Entre_R%C3%ADos,_Argentina_(6252544599).jpg"),
    encuadre: "35% 60%",
  },
  hamburguesa: {
    archivo: "portada-hamburguesa",
    descripcion: "Hamburguesa con papas fritas",
    autor: "Horacio Cambeiro",
    licencia: "CC BY-SA 3.0",
    fuente: commons("Homemade_hamburger_with_french_fries_in_Argentina.jpg"),
    encuadre: "30% 55%",
  },
  pizza: {
    archivo: "portada-pizza",
    descripcion: "Porciones de pizza con albahaca",
    autor: "Shisma",
    licencia: "CC BY 4.0",
    fuente: commons("Margherita_pizza_on_plate.jpg"),
  },
  capuchino: {
    archivo: "portada-capuchino",
    descripcion: "Taza de capuchino",
    autor: "Peachyeung316",
    licencia: "CC BY-SA 4.0",
    fuente: commons("Classical_Cappuccino_in_Savour_Cafe.jpg"),
  },
  milanesa: {
    archivo: "portada-milanesa",
    descripcion: "Milanesa con limón y papas fritas",
    autor: "Ben Tavener",
    licencia: "CC BY 2.0",
    fuente: commons("Milanesa_plated_with_lemon_slices_and_french_fries_(in_Buenos_Aires,_Argentina).jpg"),
    encuadre: "55% 60%",
  },
  medialunas: {
    archivo: "portada-medialunas",
    descripcion: "Medialunas",
    autor: "David",
    licencia: "CC BY 2.0",
    fuente: commons("Medialunas_argentinas.jpg"),
  },
  helado: {
    archivo: "portada-helado",
    descripcion: "Tres cucuruchos de helado",
    autor: "AlphaLemur",
    licencia: "CC BY-SA 4.0",
    fuente: commons("Ice_cream_in_cones.jpg"),
  },
  asado: {
    archivo: "portada-asado",
    descripcion: "Asado de costilla y chorizos",
    autor: "Horacio Cambeiro",
    licencia: "CC BY-SA 4.0",
    fuente: commons("Corte_de_asado_de_costilla_y_chorizo_argentino.jpg"),
  },
  empanadas: {
    archivo: "portada-empanadas",
    descripcion: "Empanadas",
    autor: "stu_spivack",
    licencia: "CC BY-SA 2.0",
    fuente: commons("Empanada_-_Stu_Spivack.jpg"),
    encuadre: "65% 55%",
  },
  atardecerRio: {
    archivo: "atardecer-rio",
    descripcion: "Atardecer sobre el río Paraná",
    autor: "Argenz",
    licencia: "CC BY-SA 4.0",
    fuente: commons("Parana_atardecer.JPG"),
  },
  plaza: {
    archivo: "plaza-1-de-mayo",
    descripcion: "Plaza 1° de Mayo y la Catedral",
    autor: "Agustingagliardone",
    licencia: "CC BY-SA 3.0",
    fuente: commons("Catedral_de_Paran%C3%A1,_Entre_Rios.JPG"),
    encuadre: "50% 35%",
  },
  teatro: {
    archivo: "teatro-3-de-febrero-sala",
    descripcion: "Sala del Teatro 3 de Febrero",
    autor: "Mauriciocaminos",
    licencia: "CC BY-SA 3.0",
    fuente: commons("Teatro_3_de_Febrero_-_Parana_Entre_Rios_Argentina_-_Foto_22.jpg"),
    encuadre: "50% 45%",
  },
  playa: {
    archivo: "playa-sombrillas",
    descripcion: "Playa sobre el río Paraná",
    autor: "ANDY ABIR ALAN",
    licencia: "CC BY-SA 3.0",
    fuente: commons("Veranito_-_panoramio.jpg"),
  },
  mirador: {
    archivo: "barranca-parque-urquiza",
    descripcion: "Baranda de la Costanera Alta con el río y las islas",
    autor: "ANDY ABIR ALAN",
    licencia: "CC BY-SA 3.0",
    fuente: commons("Parana,_Entre_Rios,_Argentina_-_panoramio_(90).jpg"),
  },
  costanera: {
    archivo: "costanera-baja",
    descripcion: "Paseo de la Costanera Baja junto al río",
    autor: "Marcos Combet",
    licencia: "CC BY-SA 4.0",
    fuente: commons("Costanera_de_Parana_(Entre_R%C3%ADos)_001.jpg"),
  },
  plazaNoche: {
    archivo: "plaza-1-de-mayo-noche",
    descripcion: "Plaza 1° de Mayo de noche",
    autor: "ANDY ABIR ALAN",
    licencia: "CC BY-SA 3.0",
    fuente: commons("FIESTA_-_panoramio_(1).jpg"),
  },
  museo: {
    archivo: "museo-historico-leguizamon",
    descripcion: "Museo Histórico Martiniano Leguizamón",
    autor: "Lourdesvarela",
    licencia: "CC BY-SA 4.0",
    fuente: commons("Museo_Historico_Martiniano_Leguizamon.jpg"),
  },
  muelle: {
    archivo: "costanera-muelle-atardecer",
    descripcion: "Muelle de la costanera al atardecer",
    autor: "Claudeo3000",
    licencia: "CC BY-SA 4.0",
    fuente: commons("Costanera_de_Parana.jpg"),
  },
} satisfies Record<string, FotoPortadaDatos>;

/** Foto grande de la portada. */
export const FOTO_HERO: FotoPortadaDatos = FOTOS.atardecerCostanera;

/** Slug de sección o categoría → foto. */
const POR_SLUG: Record<string, FotoPortadaDatos> = {
  comidas: FOTOS.hamburguesa,
  paisajes: FOTOS.atardecerRio,
  lugares: FOTOS.plaza,
  salidas: FOTOS.teatro,
  restaurantes: FOTOS.milanesa,
  parrillas: FOTOS.asado,
  pizzerias: FOTOS.pizza,
  hamburgueserias: FOTOS.hamburguesa,
  rotiserias: FOTOS.empanadas,
  cafeterias: FOTOS.capuchino,
  panaderias: FOTOS.medialunas,
  heladerias: FOTOS.helado,
  atardeceres: FOTOS.atardecerRio,
  "rio-y-playas": FOTOS.playa,
  miradores: FOTOS.mirador,
  "plazas-y-parques": FOTOS.plaza,
  "para-las-visitas": FOTOS.costanera,
  patrimonio: FOTOS.museo,
  bares: FOTOS.plazaNoche,
  "teatro-y-cine": FOTOS.teatro,
  "para-una-cita": FOTOS.muelle,
};

/** `seccion` es el respaldo de una categoría que todavía no tiene foto asignada. */
export function fotoDePortada(slug: string, seccion?: string): FotoPortadaDatos {
  return POR_SLUG[slug] ?? (seccion ? POR_SLUG[seccion] : undefined) ?? FOTOS.costanera;
}

/**
 * Fotos que se ven en la portada y van al crédito del pie: la grande, las de las secciones
 * y las ilustrativas de los lugares sin foto propia. La de un lugar con foto propia que
 * falla al cargar se acredita en su tarjeta.
 */
export function fotosAcreditadas(
  secciones: string[],
  lugares: { lugar: { foto?: { url?: string | null } | null }; categoria: { slug: string } }[],
): FotoPortadaDatos[] {
  const ilustrativas = lugares.filter((i) => !i.lugar.foto?.url).map((i) => fotoDePortada(i.categoria.slug));
  return [...new Set([FOTO_HERO, ...secciones.map((s) => fotoDePortada(s)), ...ilustrativas])];
}

export const rutaFotoPortada = (foto: FotoPortadaDatos) => `/fotos/commons/${foto.archivo}.webp`;
