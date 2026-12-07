// MODO SIMULACIÓN · Datos de prueba con la misma forma que la base real.
//
// Lugares públicos (Pasear) son REALES de Paraná, con fotos libres de Wikimedia
// Commons (créditos abajo, los mismos de supabase/seed.sql). Restaurantes, bares,
// cafeterías y heladerías tienen NOMBRES FICTICIOS: no son negocios reales.
// Los votos son inventados pero verosímiles.

import type { CategoriaConSeccion, Foto, Lugar, Seccion } from "@/lib/tipos";

/** Etiquetas de contexto (chips) que ayudan a decidir sin leer. */
export const ETIQUETAS = [
  "Ideal en pareja",
  "Con amigos",
  "Con chicos",
  "Al aire libre",
  "Precio accesible",
  "Abre tarde",
  "Vista al río",
  "Acepta mascotas",
] as const;
export type Etiqueta = (typeof ETIQUETAS)[number];

/** Lugar simulado: el `Lugar` real + su foto de portada + etiquetas. */
export type LugarSim = Lugar & { foto: Foto | null; etiquetas: Etiqueta[] };

// ---------------------------------------------------------------------------
// Secciones y categorías
// ---------------------------------------------------------------------------
type DefSeccion = { slug: string; nombre: string; categorias: { slug: string; nombre: string; titulo: string }[] };

const DEF_SECCIONES: DefSeccion[] = [
  {
    slug: "comidas",
    nombre: "Comidas",
    categorias: [
      { slug: "restaurantes", nombre: "Restaurantes y bodegones", titulo: "El mejor lugar para comer en Paraná" },
      { slug: "pizzerias", nombre: "Pizzerías", titulo: "La mejor pizzería de Paraná" },
      { slug: "parrillas", nombre: "Parrillas", titulo: "La mejor parrilla de Paraná" },
      { slug: "cafeterias", nombre: "Cafeterías", titulo: "La mejor cafetería de Paraná" },
      { slug: "heladerias", nombre: "Heladerías", titulo: "La mejor heladería de Paraná" },
    ],
  },
  {
    slug: "paisajes",
    nombre: "Paisajes",
    categorias: [
      { slug: "atardeceres", nombre: "Atardeceres", titulo: "El mejor lugar para ver el atardecer" },
      { slug: "rio-y-playas", nombre: "Río y playas", titulo: "El mejor lugar para estar en el río" },
      { slug: "miradores", nombre: "Miradores", titulo: "El mejor mirador de Paraná" },
    ],
  },
  {
    slug: "lugares",
    nombre: "Lugares",
    categorias: [
      { slug: "plazas-y-parques", nombre: "Plazas y parques", titulo: "La mejor plaza o parque de Paraná" },
      { slug: "para-las-visitas", nombre: "Para llevar visitas", titulo: "Adónde llevar a alguien que viene de afuera" },
      { slug: "patrimonio", nombre: "Historia y cultura", titulo: "El lugar con más historia de Paraná" },
    ],
  },
  {
    slug: "salidas",
    nombre: "Salidas",
    categorias: [
      { slug: "bares", nombre: "Bares", titulo: "El mejor bar de Paraná" },
      { slug: "cervecerias", nombre: "Cervecerías", titulo: "La mejor cervecería de Paraná" },
      { slug: "para-una-cita", nombre: "Para una cita", titulo: "El mejor lugar para una primera cita" },
    ],
  },
];

export const SECCIONES_SIM: (Seccion & { categorias: CategoriaConSeccion[] })[] = DEF_SECCIONES.map((s, i) => {
  const seccion: Seccion = {
    id: `sec-${s.slug}`,
    slug: s.slug,
    nombre: s.nombre,
    emoji: null,
    orden: i + 1,
    descripcion: null,
    imagen: null,
  };
  return {
    ...seccion,
    categorias: s.categorias.map((c, j) => ({
      id: `cat-${c.slug}`,
      seccion_id: seccion.id,
      slug: c.slug,
      nombre: c.nombre,
      titulo: c.titulo,
      descripcion: null,
      emoji: null,
      activa: true,
      destacada: j === 0,
      es_portada: i === 0 && j === 0,
      orden: j + 1,
      imagen: null,
      seccion_slug: s.slug,
      seccion_nombre: s.nombre,
    })),
  };
});

// ---------------------------------------------------------------------------
// Fotos libres (Wikimedia Commons)
// ---------------------------------------------------------------------------
type DefFoto = [ruta: string, ancho: number, alto: number, alt: string, autor: string, licencia: string, fuente: string];

const F: Record<string, DefFoto> = {
  "costanera-alta": ["barranca-parque-urquiza", 1600, 899, "Baranda de la Costanera Alta con el río y las islas de fondo", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(90).jpg"],
  "costanera-baja": ["costanera-baja", 1600, 1200, "Paseo de la Costanera Baja junto al río Paraná", "Marcos Combet", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Costanera_de_Parana_(Entre_R%C3%ADos)_001.jpg"],
  "parque-urquiza": ["arboleda-parque-urquiza", 1600, 911, "Arboleda y césped del Parque Urquiza en primavera", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Parque_Urquiza_-_panoramio.jpg"],
  "rosedal-parque-urquiza": ["lapacho-parque-urquiza", 1600, 1200, "Lapacho en flor entre los senderos del Parque Urquiza", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(703).jpg"],
  "mirador-bajada-grande": ["bajada-grande", 1600, 899, "Árboles y arena frente al río en Bajada Grande", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Bajada_grande_-_panoramio.jpg"],
  "tunel-subfluvial": ["entrada-tunel-subfluvial", 1600, 1067, "Acceso al Túnel Subfluvial del lado de Paraná", "Consejo General de Educación de Entre Ríos", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Aprender_(Entre_R%C3%ADos)_-_Tunel_subfluvial_(22).jpg"],
  "catedral-de-parana": ["catedral-frente", 1600, 1060, "Fachada blanca de la Catedral de Paraná con sus dos torres", "Alcirita", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Catedral_de_Paran%C3%A1,_Entre_R%C3%ADos,_Argentina..JPG"],
  "plaza-1-de-mayo": ["plaza-1-de-mayo", 1600, 1199, "Monumento a San Martín en la Plaza 1° de Mayo, con la Catedral detrás", "Agustingagliardone", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Catedral_de_Paran%C3%A1,_Entre_Rios.JPG"],
  "anfiteatro-hector-santangelo": ["anfiteatro-gradas", 1600, 899, "Gradas de piedra del anfiteatro del Parque Urquiza", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(376).jpg"],
  "puerto-sanchez": ["atardecer-rio", 1600, 1067, "Atardecer sobre el río Paraná", "Argenz", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Parana_atardecer.JPG"],
  "mirador-puerto-nuevo": ["costanera-muelle-atardecer", 1600, 1067, "Muelle de la costanera al atardecer", "Claudeo3000", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Costanera_de_Parana.jpg"],
  "playa-municipal": ["islas-desde-parque-urquiza", 1600, 600, "Las islas del Paraná vistas desde el Parque Urquiza", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Panorama_islas_desde_Parque_Urquiza_-_panoramio.jpg"],
};

function foto(slug: string): Foto | null {
  const f = F[slug];
  if (!f) return null;
  const [ruta, ancho, alto, alt, autor, licencia, fuente] = f;
  return {
    id: `foto-${slug}`,
    url: `/fotos/commons/${ruta}.webp`,
    ancho,
    alto,
    textoAlt: alt,
    esPortada: true,
    autor,
    licencia,
    fuenteUrl: fuente,
  };
}

// ---------------------------------------------------------------------------
// Lugares
// ---------------------------------------------------------------------------
type DefLugar = {
  slug: string;
  nombre: string;
  barrio: string;
  descripcion: string;
  etiquetas: Etiqueta[];
  direccion?: string;
  /** Solo los lugares públicos reales tienen coordenadas (para "Cómo llegar"). */
  lat?: number;
  lng?: number;
};

const PUBLICOS: DefLugar[] = [
  { slug: "costanera-alta", nombre: "Costanera Alta", barrio: "Costanera", direccion: "Sobre la barranca del Parque Urquiza", lat: -31.7172393, lng: -60.5374932, descripcion: "El paseo sobre la barranca, con la vista más abierta al río y a las islas.", etiquetas: ["Vista al río", "Al aire libre"] },
  { slug: "costanera-baja", nombre: "Costanera Baja", barrio: "Costanera", direccion: "Al pie del Parque Urquiza", lat: -31.720516, lng: -60.5240824, descripcion: "La costanera a la altura del agua: para caminar, andar en bici o tomar mate viendo pasar los barcos.", etiquetas: ["Al aire libre", "Acepta mascotas"] },
  { slug: "parque-urquiza", nombre: "Parque Urquiza", barrio: "Parque Urquiza", lat: -31.7192848, lng: -60.5323456, descripcion: "El parque grande de la ciudad, sobre las barrancas: senderos, escalinatas, miradores y mucha sombra.", etiquetas: ["Con chicos", "Al aire libre"] },
  { slug: "rosedal-parque-urquiza", nombre: "Rosedal del Parque Urquiza", barrio: "Parque Urquiza", lat: -31.7184993, lng: -60.5350991, descripcion: "El jardín de rosas del parque. Uno de los rincones más fotografiados de Paraná.", etiquetas: ["Ideal en pareja", "Al aire libre"] },
  { slug: "puerto-sanchez", nombre: "Puerto Sánchez", barrio: "Puerto Sánchez", lat: -31.7170748, lng: -60.5122645, descripcion: "El barrio de pescadores junto al río, con sus botes, su costanera y atardeceres bien paranaenses.", etiquetas: ["Vista al río", "Con amigos"] },
  { slug: "mirador-bajada-grande", nombre: "Mirador de Bajada Grande", barrio: "Bajada Grande", direccion: "Av. José Manuel de Estrada", lat: -31.7088807, lng: -60.5724593, descripcion: "Mirador al oeste de la ciudad, con vista al río y a las islas. Menos gente que en la costanera.", etiquetas: ["Vista al río", "Ideal en pareja"] },
  { slug: "balneario-thompson", nombre: "Balneario Thompson", barrio: "Puerto Sánchez", lat: -31.7141385, lng: -60.5087115, descripcion: "Playa sobre el Paraná, en una zona protegida. Para las tardes de verano.", etiquetas: ["Con amigos", "Al aire libre"] },
  { slug: "playa-municipal", nombre: "Playa Municipal", barrio: "Parque Urquiza", lat: -31.7162838, lng: -60.5354502, descripcion: "La playa al pie del Parque Urquiza, a pasos de la costanera.", etiquetas: ["Con chicos", "Vista al río"] },
  { slug: "mirador-puerto-nuevo", nombre: "Mirador de Puerto Nuevo", barrio: "Costanera", direccion: "Gregoria Matorras de San Martín", lat: -31.7202733, lng: -60.523392, descripcion: "Mirador sobre el río en Puerto Nuevo, junto a la Costanera Baja.", etiquetas: ["Vista al río", "Ideal en pareja"] },
  { slug: "tunel-subfluvial", nombre: "Túnel Subfluvial", barrio: "Puerto Sánchez", lat: -31.7019358, lng: -60.50373, descripcion: "Une Paraná con Santa Fe por debajo del río desde 1969. Cruzarlo es un clásico.", etiquetas: ["Con chicos"] },
  { slug: "catedral-de-parana", nombre: "Catedral de Paraná", barrio: "Centro", direccion: "Monte Caseros y Urquiza", lat: -31.7333209, lng: -60.5286035, descripcion: "La Catedral Metropolitana, frente a la Plaza 1° de Mayo, en el centro histórico.", etiquetas: ["Precio accesible"] },
  { slug: "plaza-1-de-mayo", nombre: "Plaza 1° de Mayo", barrio: "Centro", lat: -31.7330143, lng: -60.5297813, descripcion: "La plaza principal, con el monumento a San Martín, entre la Catedral y el Palacio Municipal.", etiquetas: ["Al aire libre", "Con chicos"] },
  { slug: "plaza-alvear", nombre: "Plaza Alvear", barrio: "Centro", lat: -31.7278274, lng: -60.5291208, descripcion: "Plaza arbolada del centro, rodeada de edificios históricos y museos.", etiquetas: ["Al aire libre", "Acepta mascotas"] },
  { slug: "anfiteatro-hector-santangelo", nombre: "Anfiteatro Héctor Santángelo", barrio: "Parque Urquiza", lat: -31.719501, lng: -60.5323801, descripcion: "El anfiteatro del parque, con el río de fondo. Recitales y festivales en verano.", etiquetas: ["Con amigos", "Al aire libre"] },
  { slug: "parque-gazzano", nombre: "Parque Gazzano", barrio: "Paraná Sur", lat: -31.7676368, lng: -60.5011804, descripcion: "Parque al sur de la ciudad, con lugar de sobra para un picnic.", etiquetas: ["Con chicos", "Acepta mascotas"] },
];

// Nombres ficticios: cualquier parecido con un negocio real es casualidad.
const FICTICIOS: DefLugar[] = [
  // Milanesa
  { slug: "bodegon-dona-irma", nombre: "Bodegón Doña Irma", barrio: "Centro", descripcion: "Milanesa napolitana que no entra en el plato, con papas fritas caseras.", etiquetas: ["Precio accesible", "Con amigos"] },
  { slug: "el-tano-cocina", nombre: "El Tano Cocina", barrio: "San Agustín", descripcion: "Cocina de barrio con milanesa de ternera y menú del día.", etiquetas: ["Precio accesible", "Con chicos"] },
  { slug: "la-barranca-bodegon", nombre: "La Barranca", barrio: "Parque Urquiza", descripcion: "Bodegón a media cuadra del parque. Milanesa a caballo y vermú.", etiquetas: ["Con amigos", "Abre tarde"] },
  { slug: "lo-de-chiche", nombre: "Lo de Chiche", barrio: "Barrio Parque", descripcion: "Milanesas para llevar y para comer ahí, al paso.", etiquetas: ["Precio accesible"] },
  { slug: "club-los-arenales", nombre: "Cantina Los Arenales", barrio: "Los Arenales", descripcion: "La cantina del club del barrio: milanesa grande para compartir.", etiquetas: ["Con chicos", "Precio accesible"] },
  { slug: "almacen-urquiza", nombre: "Almacén Urquiza", barrio: "Centro", descripcion: "Almacén con mesas. Milanesa de cerdo con puré.", etiquetas: ["Ideal en pareja"] },
  { slug: "el-patio-de-mirta", nombre: "El Patio de Mirta", barrio: "Puerto Sánchez", descripcion: "Patio con parra, milanesa de pescado de río los viernes.", etiquetas: ["Al aire libre", "Con amigos"] },
  // Pizza
  { slug: "horno-pietro", nombre: "Horno Pietro", barrio: "Centro", descripcion: "Pizza a la piedra, masa fina. Muzza con aceitunas verdes.", etiquetas: ["Con amigos", "Abre tarde"] },
  { slug: "la-muzza-de-san-agustin", nombre: "La Muzza de San Agustín", barrio: "San Agustín", descripcion: "Pizza al molde de las de antes, con mucho queso.", etiquetas: ["Precio accesible", "Con chicos"] },
  { slug: "piedra-libre", nombre: "Piedra Libre Pizzas", barrio: "Barrio Parque", descripcion: "Pizzas al horno de barro y fainá los fines de semana.", etiquetas: ["Con amigos"] },
  { slug: "don-cosme", nombre: "Don Cosme Pizzería", barrio: "Centro", descripcion: "Pizzería de mostrador: porción y moscato de parado.", etiquetas: ["Precio accesible", "Abre tarde"] },
  { slug: "napoli-del-litoral", nombre: "Nápoli del Litoral", barrio: "Costanera", descripcion: "Pizza napolitana de bordes inflados, con vista a la costanera.", etiquetas: ["Ideal en pareja", "Vista al río"] },
  { slug: "la-esquina-de-bajada", nombre: "La Esquina de Bajada", barrio: "Bajada Grande", descripcion: "Pizza a la parrilla en el patio del fondo.", etiquetas: ["Al aire libre", "Con amigos"] },
  // Lomito
  { slug: "lomiteria-el-tunel", nombre: "Lomitería El Túnel", barrio: "Puerto Sánchez", descripcion: "Lomito completo en pan casero, abierto hasta la madrugada.", etiquetas: ["Abre tarde", "Con amigos"] },
  { slug: "carrito-la-costa", nombre: "Carrito La Costa", barrio: "Costanera", descripcion: "Carrito de la costanera: lomito, choripán y gaseosa bien fría.", etiquetas: ["Al aire libre", "Precio accesible"] },
  { slug: "el-lomo-de-oro", nombre: "El Lomo de Oro", barrio: "Centro", descripcion: "Lomito al plato o en sándwich, con papas rústicas.", etiquetas: ["Con amigos"] },
  { slug: "sandwicheria-ruben", nombre: "Sandwichería Rubén", barrio: "San Agustín", descripcion: "El lomito de siempre, a buen precio.", etiquetas: ["Precio accesible"] },
  { slug: "parador-bajada", nombre: "Parador Bajada", barrio: "Bajada Grande", descripcion: "Parador frente al río con lomitos y licuados.", etiquetas: ["Vista al río", "Al aire libre"] },
  { slug: "lomitos-don-pocho", nombre: "Lomitos Don Pocho", barrio: "Los Arenales", descripcion: "Lomito con huevo y jamón, para llevar.", etiquetas: ["Abre tarde", "Precio accesible"] },
  // Parrilla
  { slug: "parrilla-los-ceibos", nombre: "Parrilla Los Ceibos", barrio: "Costanera", descripcion: "Parrilla libre con vista al río y mesas afuera.", etiquetas: ["Vista al río", "Con amigos"] },
  { slug: "el-fogon-entrerriano", nombre: "El Fogón Entrerriano", barrio: "Centro", descripcion: "Asado al asador y achuras. Reservá los domingos.", etiquetas: ["Con chicos"] },
  { slug: "rancho-el-espinillo", nombre: "Rancho El Espinillo", barrio: "Barrio Parque", descripcion: "Parrilla de barrio con vacío, mollejas y ensalada mixta.", etiquetas: ["Precio accesible", "Con amigos"] },
  { slug: "la-tranquera", nombre: "La Tranquera", barrio: "Los Arenales", descripcion: "Parrilla con patio y juegos para los chicos.", etiquetas: ["Con chicos", "Al aire libre"] },
  { slug: "brasas-del-puerto", nombre: "Brasas del Puerto", barrio: "Puerto Sánchez", descripcion: "Pescado de río a la parrilla: surubí y boga.", etiquetas: ["Vista al río", "Ideal en pareja"] },
  { slug: "asador-san-agustin", nombre: "Asador San Agustín", barrio: "San Agustín", descripcion: "Cordero al asador los fines de semana.", etiquetas: ["Con amigos"] },
  // Bares
  { slug: "bar-nandubay", nombre: "Bar Ñandubay", barrio: "Centro", descripcion: "Bar de esquina con vermú, picadas y música baja.", etiquetas: ["Con amigos", "Abre tarde"] },
  { slug: "patio-sauce", nombre: "Patio Sauce", barrio: "Parque Urquiza", descripcion: "Patio grande bajo un sauce, tragos y bandas en vivo los jueves.", etiquetas: ["Al aire libre", "Con amigos"] },
  { slug: "la-ochava", nombre: "La Ochava", barrio: "Centro", descripcion: "Barra chica, buenos tragos de autor.", etiquetas: ["Ideal en pareja", "Abre tarde"] },
  { slug: "bar-el-camalote", nombre: "El Camalote", barrio: "Costanera", descripcion: "Bar frente al río para la previa del atardecer.", etiquetas: ["Vista al río", "Con amigos"] },
  { slug: "club-de-la-esquina", nombre: "Club de la Esquina", barrio: "Barrio Parque", descripcion: "Bar de barrio con mesas de pool y fútbol en la tele.", etiquetas: ["Precio accesible", "Con amigos"] },
  { slug: "bar-mirasol", nombre: "Mirasol", barrio: "Bajada Grande", descripcion: "Terraza con vista a las islas y música tranqui.", etiquetas: ["Vista al río", "Ideal en pareja"] },
  // Cervecerías
  { slug: "cerveceria-surubi", nombre: "Cervecería Surubí", barrio: "Puerto Sánchez", descripcion: "Cerveza artesanal hecha en el barrio, ocho canillas.", etiquetas: ["Con amigos", "Abre tarde"] },
  { slug: "lupulo-litoral", nombre: "Lúpulo Litoral", barrio: "Centro", descripcion: "Cervecería con happy hour largo y papas con cheddar.", etiquetas: ["Precio accesible", "Con amigos"] },
  { slug: "la-birra-del-parque", nombre: "La Birra del Parque", barrio: "Parque Urquiza", descripcion: "Vereda ancha y cerveza tirada a una cuadra del parque.", etiquetas: ["Al aire libre", "Acepta mascotas"] },
  { slug: "fabrica-arenales", nombre: "Fábrica Arenales", barrio: "Los Arenales", descripcion: "Fábrica con barra: probás la cerveza al lado de los tanques.", etiquetas: ["Con amigos"] },
  { slug: "barril-sur", nombre: "Barril Sur", barrio: "San Agustín", descripcion: "Cervecería de barrio con patio y pizzas.", etiquetas: ["Precio accesible", "Al aire libre"] },
  { slug: "canilla-costera", nombre: "Canilla Costera", barrio: "Costanera", descripcion: "Cerveza fría mirando el río, con mesas sobre la barranca.", etiquetas: ["Vista al río", "Abre tarde"] },
  // Cafeterías
  { slug: "cafe-barranca", nombre: "Café Barranca", barrio: "Parque Urquiza", descripcion: "Café de especialidad con ventanal al parque.", etiquetas: ["Ideal en pareja"] },
  { slug: "molienda", nombre: "Molienda", barrio: "Centro", descripcion: "Tostadores propios y medialunas de manteca recién hechas.", etiquetas: ["Precio accesible"] },
  { slug: "la-medialuna-de-oro", nombre: "La Medialuna de Oro", barrio: "Centro", descripcion: "Confitería clásica: café con leche y tres medialunas.", etiquetas: ["Precio accesible", "Con chicos"] },
  { slug: "cafe-del-puerto", nombre: "Café del Puerto", barrio: "Puerto Sánchez", descripcion: "Café chiquito con mesas en la vereda, cerca del agua.", etiquetas: ["Al aire libre", "Acepta mascotas"] },
  { slug: "lapacho-cafe", nombre: "Lapacho Café", barrio: "Barrio Parque", descripcion: "Café con patio y wifi que anda. Buen lugar para trabajar.", etiquetas: ["Al aire libre"] },
  { slug: "tostado-sur", nombre: "Tostado Sur", barrio: "San Agustín", descripcion: "Desayunos y meriendas abundantes, tostados de jamón y queso.", etiquetas: ["Con chicos", "Precio accesible"] },
  { slug: "almendra", nombre: "Almendra", barrio: "Costanera", descripcion: "Pastelería y café frente al río. La torta de ricota se termina temprano.", etiquetas: ["Vista al río", "Ideal en pareja"] },
  // Heladerías
  { slug: "helados-sauce", nombre: "Helados Sauce", barrio: "Centro", descripcion: "Helado artesanal. Dulce de leche granizado, el clásico.", etiquetas: ["Con chicos", "Abre tarde"] },
  { slug: "polar-del-rio", nombre: "Polar del Río", barrio: "Costanera", descripcion: "Para el cucurucho de la vuelta por la costanera.", etiquetas: ["Vista al río", "Con chicos"] },
  { slug: "la-cremeria", nombre: "La Cremería", barrio: "Barrio Parque", descripcion: "Sabores de estación: mburucuyá, pomelo y miel.", etiquetas: ["Ideal en pareja"] },
  { slug: "nieve-entrerriana", nombre: "Nieve Entrerriana", barrio: "San Agustín", descripcion: "Kilo a buen precio y delivery en el barrio.", etiquetas: ["Precio accesible", "Con chicos"] },
  { slug: "helados-bajada", nombre: "Helados Bajada", barrio: "Bajada Grande", descripcion: "Heladería de barrio, abierta hasta tarde en verano.", etiquetas: ["Abre tarde"] },
  { slug: "gelato-urquiza", nombre: "Gelato Urquiza", barrio: "Parque Urquiza", descripcion: "Gelato italiano a la salida del parque.", etiquetas: ["Al aire libre", "Ideal en pareja"] },
  { slug: "el-cucurucho", nombre: "El Cucurucho", barrio: "Los Arenales", descripcion: "Helado y paletas para los chicos del barrio.", etiquetas: ["Con chicos", "Precio accesible"] },
];

function crearLugar(d: DefLugar, ficticio: boolean): LugarSim {
  return {
    id: `lug-${d.slug}`,
    slug: d.slug,
    nombre: d.nombre,
    descripcion: d.descripcion,
    direccion: d.direccion ?? null,
    barrio: d.barrio,
    lat: d.lat ?? null,
    lng: d.lng ?? null,
    whatsapp: null,
    instagram: null,
    estado: "aprobado",
    es_ejemplo: ficticio,
    foto: foto(d.slug),
    etiquetas: d.etiquetas,
  };
}

export const LUGARES_SIM: LugarSim[] = [
  ...PUBLICOS.map((d) => crearLugar(d, false)),
  ...FICTICIOS.map((d) => crearLugar(d, true)),
];

// ---------------------------------------------------------------------------
// Votos: [lugar, votos totales, votos de los últimos 7 días]
// ---------------------------------------------------------------------------
type Entrada = [lugar: string, votos: number, semana: number];

export const VOTOS_SIM: Record<string, Entrada[]> = {
  restaurantes: [["bodegon-dona-irma", 412, 21], ["la-barranca-bodegon", 389, 46], ["el-tano-cocina", 301, 12], ["lomiteria-el-tunel", 298, 25], ["carrito-la-costa", 263, 41], ["club-los-arenales", 244, 33], ["lo-de-chiche", 198, 9], ["el-lomo-de-oro", 190, 6], ["lomitos-don-pocho", 171, 19], ["el-patio-de-mirta", 151, 27], ["sandwicheria-ruben", 120, 3], ["almacen-urquiza", 97, 4], ["parador-bajada", 76, 15]],
  pizzerias: [["horno-pietro", 356, 18], ["la-muzza-de-san-agustin", 341, 52], ["don-cosme", 277, 7], ["napoli-del-litoral", 230, 39], ["piedra-libre", 164, 11], ["la-esquina-de-bajada", 88, 14]],
  parrillas: [["parrilla-los-ceibos", 334, 14], ["el-fogon-entrerriano", 318, 31], ["brasas-del-puerto", 215, 44], ["rancho-el-espinillo", 187, 8], ["la-tranquera", 142, 12], ["asador-san-agustin", 93, 5]],
  cafeterias: [["molienda", 368, 22], ["cafe-barranca", 352, 45], ["la-medialuna-de-oro", 296, 9], ["almendra", 241, 34], ["lapacho-cafe", 188, 16], ["cafe-del-puerto", 132, 7], ["tostado-sur", 104, 12]],
  heladerias: [["helados-sauce", 445, 31], ["polar-del-rio", 410, 58], ["gelato-urquiza", 302, 24], ["la-cremeria", 247, 13], ["nieve-entrerriana", 199, 8], ["helados-bajada", 131, 10], ["el-cucurucho", 87, 6]],
  atardeceres: [["costanera-alta", 621, 38], ["mirador-bajada-grande", 498, 57], ["puerto-sanchez", 402, 22], ["costanera-baja", 377, 16], ["mirador-puerto-nuevo", 254, 29], ["parque-urquiza", 199, 6], ["balneario-thompson", 131, 11]],
  "rio-y-playas": [["balneario-thompson", 455, 48], ["costanera-baja", 430, 17], ["playa-municipal", 318, 21], ["puerto-sanchez", 260, 12], ["mirador-bajada-grande", 149, 19], ["mirador-puerto-nuevo", 84, 3]],
  miradores: [["mirador-bajada-grande", 512, 41], ["costanera-alta", 468, 22], ["mirador-puerto-nuevo", 301, 35], ["parque-urquiza", 214, 9], ["puerto-sanchez", 158, 14]],
  "plazas-y-parques": [["parque-urquiza", 702, 24], ["rosedal-parque-urquiza", 388, 36], ["plaza-1-de-mayo", 265, 9], ["parque-gazzano", 211, 31], ["plaza-alvear", 176, 5], ["anfiteatro-hector-santangelo", 102, 8]],
  "para-las-visitas": [["parque-urquiza", 512, 18], ["tunel-subfluvial", 437, 40], ["costanera-alta", 402, 15], ["catedral-de-parana", 266, 12], ["puerto-sanchez", 198, 9], ["rosedal-parque-urquiza", 150, 22], ["anfiteatro-hector-santangelo", 91, 4]],
  patrimonio: [["catedral-de-parana", 389, 17], ["plaza-1-de-mayo", 342, 26], ["tunel-subfluvial", 301, 33], ["anfiteatro-hector-santangelo", 176, 8], ["plaza-alvear", 142, 11]],
  bares: [["bar-nandubay", 287, 15], ["patio-sauce", 274, 49], ["la-ochava", 210, 12], ["bar-el-camalote", 195, 23], ["club-de-la-esquina", 133, 6], ["bar-mirasol", 101, 18]],
  cervecerias: [["cerveceria-surubi", 342, 28], ["lupulo-litoral", 301, 11], ["canilla-costera", 255, 43], ["la-birra-del-parque", 204, 17], ["fabrica-arenales", 166, 9], ["barril-sur", 98, 7]],
  "para-una-cita": [["mirador-bajada-grande", 233, 26], ["la-ochava", 219, 14], ["almendra", 180, 30], ["napoli-del-litoral", 162, 8], ["rosedal-parque-urquiza", 140, 19], ["bar-mirasol", 121, 12], ["brasas-del-puerto", 77, 5]],
};

/** Persona simulada para el ingreso con Google de prueba. */
export const PERSONA_SIM = {
  id: "usuario-prueba",
  nombre: "Lucía Ferreyra",
  email: "lucia@ejemplo.com",
} as const;
