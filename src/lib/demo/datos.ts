// =============================================================================
// DATOS DE DEMOSTRACIÓN
// -----------------------------------------------------------------------------
// Todo lo de este archivo es FICTICIO y sirve solo para mostrar el diseño:
// los lugares llevan "Ejemplo" en el nombre y los votos son inventados.
// Cuando se implemente la Fase 2, estas funciones se reemplazan por lecturas
// reales de Supabase con la misma forma de datos.
// =============================================================================

import type { NombreIconoCategoria } from "@/components/ilustraciones/IconosCategoria";

export type SlugSeccion = "comida" | "paisajes" | "lugares" | "salidas";

export type SeccionDemo = {
  slug: SlugSeccion;
  nombre: string;
  descripcion: string;
};

export type CategoriaDemo = {
  slug: string;
  seccion: SlugSeccion;
  nombre: string;
  /** Para títulos y para compartir: "la mejor milanesa" */
  titulo: string;
  descripcion: string;
  icono: NombreIconoCategoria;
};

export type LugarDemo = {
  slug: string;
  nombre: string;
  barrio: string;
  direccion: string;
  descripcion: string;
  instagram?: string;
  whatsapp?: boolean;
  /** Posición en el mapa ilustrado (viewBox 1000 × 700) */
  mapa: { x: number; y: number };
  /** Ícono que se usa en la foto de ejemplo */
  icono: NombreIconoCategoria;
  /** Cantidad de fotos de ejemplo en la galería */
  fotos: number;
};

export type PuestoRanking = {
  lugar: LugarDemo;
  votos: number;
  posicion: number;
  porcentaje: number;
};

export const TEMPORADA_DEMO = "2027";

export const SECCIONES: SeccionDemo[] = [
  { slug: "comida", nombre: "Comida", descripcion: "Milanesas, pizzas, helados y todo lo rico de la ciudad." },
  { slug: "paisajes", nombre: "Paisajes", descripcion: "Atardeceres y vistas al río que no te podés perder." },
  { slug: "lugares", nombre: "Lugares", descripcion: "Plazas, parques y rincones para pasar la tarde." },
  { slug: "salidas", nombre: "Salidas", descripcion: "Bares y lugares para salir con amigos o en pareja." },
];

export const CATEGORIAS: CategoriaDemo[] = [
  { slug: "milanesa", seccion: "comida", nombre: "Milanesa", titulo: "La mejor milanesa", descripcion: "La que pedirías todos los domingos, con limón y papas fritas.", icono: "milanesa" },
  { slug: "hamburguesa", seccion: "comida", nombre: "Hamburguesa", titulo: "La mejor hamburguesa", descripcion: "Simple, doble o triple: la que vale la pena.", icono: "hamburguesa" },
  { slug: "pizza", seccion: "comida", nombre: "Pizza", titulo: "La mejor pizza", descripcion: "De molde, a la piedra o al corte.", icono: "pizza" },
  { slug: "helado", seccion: "comida", nombre: "Helado", titulo: "El mejor helado", descripcion: "Para la tarde de calor después de la costanera.", icono: "helado" },
  { slug: "lomito", seccion: "comida", nombre: "Lomito", titulo: "El mejor lomito", descripcion: "Completo, en pan casero y bien cargado.", icono: "lomito" },
  { slug: "cafe", seccion: "comida", nombre: "Café", titulo: "El mejor café", descripcion: "Para el desayuno, la merienda o una charla larga.", icono: "cafe" },
  { slug: "mejor-atardecer", seccion: "paisajes", nombre: "Atardecer", titulo: "El mejor atardecer", descripcion: "Donde el sol se esconde más lindo sobre el río.", icono: "atardecer" },
  { slug: "vista-al-rio", seccion: "paisajes", nombre: "Vista al río", titulo: "La mejor vista al río", descripcion: "El balcón ideal para mirar el Paraná.", icono: "rio" },
  { slug: "plazas-y-parques", seccion: "lugares", nombre: "Plazas y parques", titulo: "La mejor plaza o parque", descripcion: "Para el mate, el picnic o salir a correr.", icono: "plaza" },
  { slug: "rincones-escondidos", seccion: "lugares", nombre: "Rincones escondidos", titulo: "El mejor rincón escondido", descripcion: "Esos lugares que pocos conocen y todos deberían.", icono: "rincon" },
  { slug: "bares", seccion: "salidas", nombre: "Bares", titulo: "El mejor bar", descripcion: "Para la previa, la juntada o el after.", icono: "bar" },
  { slug: "lugares-para-una-cita", seccion: "salidas", nombre: "Para una cita", titulo: "El mejor lugar para una cita", descripcion: "Para quedar bien en la primera salida.", icono: "cita" },
];

// Lugares ficticios. Barrios reales de Paraná para dar contexto.
const L = (
  slug: string,
  nombre: string,
  barrio: string,
  icono: NombreIconoCategoria,
  x: number,
  y: number,
  extra: Partial<LugarDemo> = {},
): LugarDemo => ({
  slug,
  nombre,
  barrio,
  icono,
  direccion: `Calle Ejemplo ${100 + ((x + y) % 900)}`,
  descripcion:
    "Lugar ficticio para mostrar el diseño. Acá va la descripción real: qué lo hace especial, qué conviene pedir o a qué hora ir.",
  mapa: { x, y },
  fotos: 4,
  instagram: "ejemplo",
  whatsapp: true,
  ...extra,
});

export const LUGARES: LugarDemo[] = [
  // Milanesa
  L("bodegon-ejemplo", "Bodegón Ejemplo", "Centro", "milanesa", 560, 470),
  L("cantina-ejemplo", "Cantina Ejemplo", "Parque Urquiza", "milanesa", 470, 330),
  L("club-ejemplo", "Club de Barrio Ejemplo", "Bajada Grande", "milanesa", 170, 300),
  L("rotiseria-ejemplo", "Rotisería Ejemplo", "Centro", "milanesa", 640, 520),
  L("comedor-ejemplo", "Comedor Ejemplo", "Puerto Sánchez", "milanesa", 800, 260),
  L("parrilla-ejemplo", "Parrilla Ejemplo", "Centro", "milanesa", 600, 600, { whatsapp: false }),
  L("almacen-ejemplo", "Almacén Ejemplo", "Parque Urquiza", "milanesa", 420, 410, { instagram: undefined }),
  // Hamburguesa
  L("burger-ejemplo", "Burger Ejemplo", "Centro", "hamburguesa", 690, 450),
  L("foodtruck-ejemplo", "Food Truck Ejemplo", "Parque Urquiza", "hamburguesa", 520, 300),
  L("esquina-ejemplo", "La Esquina Ejemplo", "Centro", "hamburguesa", 540, 560),
  // Pizza
  L("pizzeria-ejemplo", "Pizzería Ejemplo", "Centro", "pizza", 600, 500),
  L("horno-ejemplo", "Horno de Barro Ejemplo", "Bajada Grande", "pizza", 220, 360),
  L("al-corte-ejemplo", "Al Corte Ejemplo", "Centro", "pizza", 720, 540),
  // Helado
  L("heladeria-ejemplo", "Heladería Ejemplo", "Parque Urquiza", "helado", 500, 360),
  L("cremas-ejemplo", "Cremas Ejemplo", "Centro", "helado", 650, 480),
  // Lomito
  L("lomiteria-ejemplo", "Lomitería Ejemplo", "Centro", "lomito", 580, 640),
  // Café
  L("cafe-ejemplo", "Café Ejemplo", "Centro", "cafe", 620, 440),
  L("tostadero-ejemplo", "Tostadero Ejemplo", "Parque Urquiza", "cafe", 450, 380),
  // Atardecer / vista al río
  L("mirador-ejemplo", "Mirador Ejemplo", "Parque Urquiza", "atardecer", 430, 240),
  L("barranca-ejemplo", "Barranca Ejemplo", "Bajada Grande", "atardecer", 200, 230),
  L("muelle-ejemplo", "Muelle Ejemplo", "Puerto Sánchez", "rio", 760, 200),
  L("balcon-ejemplo", "Balcón Ejemplo", "Parque Urquiza", "rio", 520, 230),
  // Plazas
  L("plaza-ejemplo", "Plaza Ejemplo", "Centro", "plaza", 610, 520, { instagram: undefined, whatsapp: false }),
  L("parque-ejemplo", "Parque Ejemplo", "Parque Urquiza", "plaza", 480, 280, { instagram: undefined, whatsapp: false }),
  // Bares / cita
  L("bar-ejemplo", "Bar Ejemplo", "Centro", "bar", 670, 500),
  L("cerveceria-ejemplo", "Cervecería Ejemplo", "Puerto Sánchez", "bar", 820, 300),
  L("terraza-ejemplo", "Terraza Ejemplo", "Parque Urquiza", "cita", 540, 260),
];

// Votos ficticios por categoría (orden: lugar → votos).
// "rincones-escondidos" queda vacía a propósito para mostrar el estado vacío.
const VOTOS: Record<string, [string, number][]> = {
  milanesa: [
    ["bodegon-ejemplo", 412],
    ["cantina-ejemplo", 356],
    ["club-ejemplo", 298],
    ["rotiseria-ejemplo", 187],
    ["comedor-ejemplo", 143],
    ["parrilla-ejemplo", 96],
    ["almacen-ejemplo", 54],
  ],
  hamburguesa: [
    ["burger-ejemplo", 288],
    ["foodtruck-ejemplo", 241],
    ["esquina-ejemplo", 130],
  ],
  pizza: [
    ["pizzeria-ejemplo", 319],
    ["horno-ejemplo", 260],
    ["al-corte-ejemplo", 112],
  ],
  helado: [
    ["heladeria-ejemplo", 501],
    ["cremas-ejemplo", 377],
  ],
  lomito: [["lomiteria-ejemplo", 98]],
  cafe: [
    ["cafe-ejemplo", 176],
    ["tostadero-ejemplo", 149],
  ],
  "mejor-atardecer": [
    ["mirador-ejemplo", 634],
    ["barranca-ejemplo", 402],
    ["balcon-ejemplo", 215],
  ],
  "vista-al-rio": [
    ["balcon-ejemplo", 311],
    ["muelle-ejemplo", 287],
    ["mirador-ejemplo", 190],
  ],
  "plazas-y-parques": [
    ["parque-ejemplo", 444],
    ["plaza-ejemplo", 230],
  ],
  "rincones-escondidos": [],
  bares: [
    ["bar-ejemplo", 266],
    ["cerveceria-ejemplo", 254],
  ],
  "lugares-para-una-cita": [
    ["terraza-ejemplo", 203],
    ["tostadero-ejemplo", 121],
    ["bar-ejemplo", 98],
  ],
};

// ---------------------------------------------------------------------------
// Consultas (misma forma que tendrán las reales)
// ---------------------------------------------------------------------------

export function obtenerCategoria(slug: string): CategoriaDemo | undefined {
  return CATEGORIAS.find((c) => c.slug === slug);
}

export function obtenerLugar(slug: string): LugarDemo | undefined {
  return LUGARES.find((l) => l.slug === slug);
}

export function obtenerSeccion(slug: SlugSeccion): SeccionDemo {
  return SECCIONES.find((s) => s.slug === slug)!;
}

export function categoriasDeSeccion(slug: SlugSeccion): CategoriaDemo[] {
  return CATEGORIAS.filter((c) => c.seccion === slug);
}

export function obtenerRanking(slugCategoria: string): PuestoRanking[] {
  const filas = VOTOS[slugCategoria] ?? [];
  const total = filas.reduce((suma, [, v]) => suma + v, 0) || 1;
  const ordenadas = [...filas].sort((a, b) => b[1] - a[1]);
  return ordenadas.map(([slug, votos], i) => ({
    lugar: obtenerLugar(slug)!,
    votos,
    posicion: i + 1,
    porcentaje: Math.round((votos / total) * 100),
  }));
}

export function totalVotos(slugCategoria: string): number {
  return (VOTOS[slugCategoria] ?? []).reduce((suma, [, v]) => suma + v, 0);
}

export function totalVotosTemporada(): number {
  return Object.keys(VOTOS).reduce((suma, slug) => suma + totalVotos(slug), 0);
}

/** Rankings en los que participa un lugar, con su puesto. */
export function rankingsDeLugar(slugLugar: string) {
  return CATEGORIAS.flatMap((categoria) => {
    const puesto = obtenerRanking(categoria.slug).find((p) => p.lugar.slug === slugLugar);
    return puesto ? [{ categoria, ...puesto, total: obtenerRanking(categoria.slug).length }] : [];
  });
}

/** Categoría principal de un lugar (la primera donde compite). */
export function categoriaPrincipal(slugLugar: string): CategoriaDemo | undefined {
  return rankingsDeLugar(slugLugar)[0]?.categoria;
}

/** Los ganadores de cada categoría, para "Los favoritos de Paraná". */
export function favoritos(cantidad = 5) {
  const elegidas = ["milanesa", "mejor-atardecer", "helado", "plazas-y-parques", "bares", "pizza"];
  return elegidas.slice(0, cantidad).map((slug) => {
    const categoria = obtenerCategoria(slug)!;
    const [primero] = obtenerRanking(slug);
    return { categoria, ...primero };
  });
}

/** Persona de ejemplo para el panel de usuario. */
export const PERSONA_DEMO = {
  nombre: "Persona de ejemplo",
  desde: "marzo de 2027",
  votos: [
    { categoria: "milanesa", lugar: "bodegon-ejemplo", fecha: "12 de abril" },
    { categoria: "mejor-atardecer", lugar: "mirador-ejemplo", fecha: "12 de abril" },
    { categoria: "helado", lugar: "cremas-ejemplo", fecha: "3 de abril" },
    { categoria: "bares", lugar: "cerveceria-ejemplo", fecha: "28 de marzo" },
    { categoria: "plazas-y-parques", lugar: "parque-ejemplo", fecha: "20 de marzo" },
  ],
  propuestas: [
    { nombre: "Kiosco Ejemplo", categoria: "rincones-escondidos", estado: "pendiente" as const, fecha: "14 de abril" },
    { nombre: "Terraza Ejemplo", categoria: "lugares-para-una-cita", estado: "aprobado" as const, fecha: "2 de abril" },
    { nombre: "Puesto Ejemplo", categoria: "lomito", estado: "rechazado" as const, fecha: "25 de marzo", motivo: "Ya estaba cargado con otro nombre." },
  ],
  fotos: [
    { lugar: "mirador-ejemplo", estado: "aprobado" as const },
    { lugar: "bodegon-ejemplo", estado: "pendiente" as const },
    { lugar: "parque-ejemplo", estado: "aprobado" as const },
    { lugar: "heladeria-ejemplo", estado: "rechazado" as const },
  ],
};
