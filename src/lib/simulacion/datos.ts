// MODO SIMULACIÓN · Datos con la misma forma que la base real.
//
// Los LUGARES son reales de Paraná, Entre Ríos. PUBLICOS son los cargados a mano
// con datos de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL): nombre,
// dirección, coordenadas y descripciones apoyadas solo en lo que dice OSM. Los
// del relevamiento propio están en `lugares-google.ts` (generado por
// scripts/importar-google.mjs): los nuevos van en LUGARES_RELEVADOS y los que ya
// estaban acá reciben dirección o ranking extra desde AJUSTES_RELEVAMIENTO. El
// link "Cómo llegar" usa las coordenadas. Las fotos son libres de Wikimedia Commons, con autor y
// licencia; los lugares sin foto muestran la ilustración de su categoría. Los
// VOTOS son de demostración, no de gente real.

import type { CategoriaConSeccion, Foto, Lugar, Seccion } from "@/lib/tipos";
import { AJUSTES_RELEVAMIENTO, LUGARES_RELEVADOS } from "./lugares-google";
import type { DefLugar, Etiqueta } from "./tipos-sim";

export { ETIQUETAS, type DefLugar, type DefLugarRelevado, type Etiqueta } from "./tipos-sim";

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
      { slug: "restaurantes", nombre: "Restaurantes", titulo: "El mejor lugar para comer en Paraná" },
      { slug: "parrillas", nombre: "Parrillas", titulo: "La mejor parrilla de Paraná" },
      { slug: "pizzerias", nombre: "Pizzerías", titulo: "La mejor pizzería de Paraná" },
      { slug: "hamburgueserias", nombre: "Hamburgueserías y lomiterías", titulo: "La mejor hamburguesa o lomito de Paraná" },
      { slug: "rotiserias", nombre: "Rotiserías y para llevar", titulo: "La mejor rotisería de Paraná" },
      { slug: "cafeterias", nombre: "Cafeterías", titulo: "La mejor cafetería de Paraná" },
      { slug: "panaderias", nombre: "Panaderías y confiterías", titulo: "La mejor panadería o confitería de Paraná" },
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
      { slug: "patrimonio", nombre: "Historia y museos", titulo: "El lugar con más historia de Paraná" },
    ],
  },
  {
    slug: "salidas",
    nombre: "Salidas",
    categorias: [
      { slug: "bares", nombre: "Bares y cervecerías", titulo: "El mejor bar de Paraná" },
      { slug: "teatro-y-cine", nombre: "Teatro y cine", titulo: "El mejor lugar para ir a ver un espectáculo" },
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
  "costanera-alta": ["barranca-parque-urquiza", 1200, 674, "Baranda de la Costanera Alta con el río y las islas de fondo", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(90).jpg"],
  "costanera-baja": ["costanera-baja", 1200, 900, "Paseo de la Costanera Baja junto al río Paraná", "Marcos Combet", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Costanera_de_Parana_(Entre_R%C3%ADos)_001.jpg"],
  "parque-urquiza": ["arboleda-parque-urquiza", 1200, 683, "Arboleda y césped del Parque Urquiza en primavera", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Parque_Urquiza_-_panoramio.jpg"],
  "rosedal-parque-urquiza": ["lapacho-parque-urquiza", 1200, 674, "Lapacho en flor entre los senderos del Parque Urquiza", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(703).jpg"],
  "mirador-bajada-grande": ["bajada-grande", 1200, 674, "Árboles y arena frente al río en Bajada Grande", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Bajada_grande_-_panoramio.jpg"],
  "tunel-subfluvial": ["entrada-tunel-subfluvial", 1200, 800, "Acceso al Túnel Subfluvial del lado de Paraná", "Consejo General de Educación de Entre Ríos", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Aprender_(Entre_R%C3%ADos)_-_Tunel_subfluvial_(22).jpg"],
  "catedral-de-parana": ["catedral-frente", 1200, 795, "Fachada blanca de la Catedral de Paraná con sus dos torres", "Alcirita", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Catedral_de_Paran%C3%A1,_Entre_R%C3%ADos,_Argentina..JPG"],
  "plaza-1-de-mayo": ["plaza-1-de-mayo", 1200, 899, "Monumento a San Martín en la Plaza 1° de Mayo, con la Catedral detrás", "Agustingagliardone", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Catedral_de_Paran%C3%A1,_Entre_Rios.JPG"],
  "anfiteatro-hector-santangelo": ["anfiteatro-gradas", 1200, 674, "Gradas de piedra del anfiteatro del Parque Urquiza", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Parana,_Entre_Rios,_Argentina_-_panoramio_(376).jpg"],
  "puerto-sanchez": ["atardecer-rio", 1200, 900, "Atardecer sobre el río Paraná", "Argenz", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Parana_atardecer.JPG"],
  "mirador-puerto-nuevo": ["costanera-muelle-atardecer", 1200, 674, "Muelle de la costanera al atardecer", "Claudeo3000", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Costanera_de_Parana.jpg"],
  "playa-municipal": ["islas-desde-parque-urquiza", 1200, 608, "Las islas del Paraná vistas desde el Parque Urquiza", "ANDY ABIR ALAN", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Panorama_islas_desde_Parque_Urquiza_-_panoramio.jpg"],
  "teatro-3-de-febrero": ["teatro-3-de-febrero", 1200, 900, "Fachada del Teatro 3 de Febrero, en el centro de Paraná", "Lutetios", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Teatro_%223_de_Febrero%22_de_Paran%C3%A1-b.JPG"],
  "casa-de-gobierno": ["casa-de-gobierno", 1104, 828, "Casa de Gobierno de Entre Ríos, con su torre del reloj", "Mauriciocaminos", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Asa_de_Gobierno_de_Entre_Rios_-_Foto_01.jpg"],
  "museo-historico-leguizamon": ["museo-historico-leguizamon", 1200, 900, "Edificio moderno del Museo Histórico de Entre Ríos Martiniano Leguizamón", "Lourdesvarela", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Museo_Historico_Martiniano_Leguizamon.jpg"],
  "museo-de-la-ciudad": ["museo-de-la-ciudad", 1200, 900, "Frente del Museo de la Ciudad, sobre calle Buenos Aires", "Belgrano", "Public domain", "https://commons.wikimedia.org/wiki/File:Museo_de_la_ciudad_de_Paran%C3%A1.JPG"],
  "museo-bellas-artes": ["museo-bellas-artes", 1104, 828, "Fachada rosada del Museo Provincial de Bellas Artes", "Mauricio V. Genta", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Provincial_Museum_of_Fine_Arts_%22Dr._Pedro_E._Mart%C3%ADnez%22.jpg"],
  "plaza-carbo": ["plaza-carbo", 935, 701, "Fuente y arboleda de la Plaza Carbó", "Marcos Combet", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Plaza_Carb%C3%B3_-_Paran%C3%A1_(Entre_R%C3%ADos)_001.jpg"],
  "plaza-alvear": ["plaza-alvear", 935, 701, "Plaza Alvear con las torres de la Iglesia San Miguel de fondo", "Kakashi1", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Iglesia_San_Miguel_desde_Plaza_Alvear_-_Paran%C3%A1.jpg"],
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
  { slug: "guri-costero", nombre: "Gurí Costero", barrio: "Puerto Sánchez", direccion: "Pescador del Paraná 26", lat: -31.716886, lng: -60.512439, descripcion: "Restaurante de pescado en Puerto Sánchez, a metros del agua. Pescado de río y fish and chips en barrio de pescadores.", etiquetas: ["Vista al río", "Con amigos"] },
  { slug: "el-remanso", nombre: "El Remanso", barrio: "Parque Urquiza", direccion: "Avenida Laurencena", lat: -31.717747, lng: -60.531923, descripcion: "Comedor sobre la costanera, frente al club Rowing. Cocina internacional con el río de fondo.", etiquetas: ["Vista al río", "Con amigos"] },
  { slug: "buena-vista-social-club", nombre: "Buena Vista Social Club", barrio: "Carlos Pellegrini", direccion: "San Martín", lat: -31.732778, lng: -60.530526, descripcion: "Restaurante de cocina regional sobre calle San Martín, en pleno centro.", etiquetas: ["Con amigos", "Ideal en pareja"] },
  { slug: "lola-valentina", nombre: "Lola Valentina", barrio: "Parque Urquiza", direccion: "Bartolomé Mitre", lat: -31.721078, lng: -60.530139, descripcion: "Restaurante en el barrio Parque Urquiza, sobre Bartolomé Mitre.", etiquetas: ["Ideal en pareja"] },
  { slug: "nicanor", nombre: "Nicanor", barrio: "San José de Puerto Nuevo", direccion: "Martín Miguel de Güemes", lat: -31.72029, lng: -60.52014, descripcion: "Pizzería-restaurante en Puerto Nuevo. Para la pizza de la vuelta del río.", etiquetas: ["Con amigos", "Precio accesible"] },
  { slug: "el-portal", nombre: "El Portal", barrio: "Las Rosas", direccion: "Avenida Almafuerte 4200", lat: -31.761028, lng: -60.46319, descripcion: "Parrilla sobre Almafuerte. Abre al mediodía (11:30 a 15:30) y a la noche (20 a 24), con mesas grandes para ir en familia.", etiquetas: ["Con chicos", "Con amigos"] },
  { slug: "rio-restaurante", nombre: "Río", barrio: "San José de Puerto Nuevo", direccion: "Presidente Ricardo Alfonsín", lat: -31.718695, lng: -60.5186, descripcion: "Restaurante en Puerto Nuevo, sobre la avenida Ricardo Alfonsín, cerca de la costanera.", etiquetas: ["Vista al río"] },
  { slug: "lapan", nombre: "Lapan", barrio: "Leandro N. Alem", direccion: "San Lorenzo 9", lat: -31.723657, lng: -60.526432, descripcion: "Cafetería sobre San Lorenzo, abierta de martes a domingo desde las 8 hasta la medianoche. Mesas afuera y para llevar.", etiquetas: ["Al aire libre", "Abre tarde"] },
  { slug: "rio-nuevo-cafe-bar", nombre: "Río Nuevo Café Bar", barrio: "Saenz Peña", direccion: "Yrigoyen 473", lat: -31.740965, lng: -60.52688, descripcion: "Café y bar sobre Yrigoyen. Abre de miércoles a domingo desde las 17 hasta la 1.", etiquetas: ["Abre tarde", "Con amigos"] },
  { slug: "flora-cafe", nombre: "FLORA café", barrio: "Leandro N. Alem", direccion: "Corrientes 258", lat: -31.729847, lng: -60.52732, descripcion: "Café sobre calle Corrientes, abierto de miércoles a lunes de 9 a 20:30.", etiquetas: ["Ideal en pareja"] },
  { slug: "la-espiga-de-oro", nombre: "La Espiga de Oro", barrio: "Centro", direccion: "Laprida 301", lat: -31.727598, lng: -60.532769, descripcion: "Panadería en el centro, sobre Laprida. Tiene teléfono y redes para pedir.", etiquetas: ["Precio accesible"] },
  { slug: "la-margarita-confiteria", nombre: "La Margarita Confitería", barrio: "Centro Oeste", direccion: "Gualeguaychú 437", lat: -31.738036, lng: -60.526352, descripcion: "Panadería y confitería sobre Gualeguaychú. Para la merienda o las facturas de la mañana.", etiquetas: ["Precio accesible", "Con chicos"] },
  { slug: "los-3-indios", nombre: "Panadería y Confitería Los 3 Indios", barrio: "Saenz Peña", direccion: "Manuel Belgrano 365", lat: -31.7383, lng: -60.52841, descripcion: "Panadería y confitería sobre Belgrano, en barrio Sáenz Peña.", etiquetas: ["Precio accesible"] },
  { slug: "la-internacional", nombre: "La Internacional", barrio: "33 Orientales", direccion: "Perú 348", lat: -31.732278, lng: -60.535798, descripcion: "Panadería sobre calle Perú, en el barrio 33 Orientales.", etiquetas: ["Precio accesible"] },
  { slug: "cremolatti-25-de-mayo", nombre: "Cremolatti (25 de Mayo)", barrio: "María Auxiliadora", direccion: "25 de Mayo 501", lat: -31.735588, lng: -60.524105, descripcion: "Heladería sobre 25 de Mayo 501, en barrio María Auxiliadora.", etiquetas: ["Con chicos", "Abre tarde"] },
  { slug: "cremolatti-alameda", nombre: "Cremolatti (Alameda de la Federación)", barrio: "Parque Urquiza", direccion: "Alameda de la Federación 687", lat: -31.71974, lng: -60.536524, descripcion: "Heladería sobre la Alameda de la Federación, a metros del Parque Urquiza.", etiquetas: ["Con chicos", "Al aire libre"] },
  { slug: "dantes", nombre: "Dantes", barrio: "Leandro N. Alem", direccion: "Mariano Moreno 82", lat: -31.723191, lng: -60.524585, descripcion: "Heladería artesanal sobre Mariano Moreno. Acepta efectivo y Visa, y tiene para llevar.", etiquetas: ["Con chicos", "Abre tarde"] },
  { slug: "grido-zanni", nombre: "Grido (Av. Zanni)", barrio: "La Buena Fe", direccion: "Avenida Zanni", lat: -31.774009, lng: -60.50114, descripcion: "Heladería de la cadena Grido sobre avenida Zanni, en la zona sur.", etiquetas: ["Precio accesible", "Con chicos"] },
  { slug: "grido-almafuerte", nombre: "Grido (Almafuerte)", barrio: "Ciudad de Paraná", direccion: "Almafuerte", lat: -31.751451, lng: -60.502368, descripcion: "Heladería de la cadena Grido sobre Almafuerte.", etiquetas: ["Precio accesible", "Con chicos"] },
  { slug: "bar-la-copa", nombre: "Bar La Copa", barrio: "Carlos Pellegrini", direccion: "9 de Julio", lat: -31.734952, lng: -60.528465, descripcion: "Bar de esquina sobre 9 de Julio, en el centro.", etiquetas: ["Con amigos", "Precio accesible"] },
  { slug: "bar-maipu", nombre: "Bar Maipú", barrio: "Saenz Peña", direccion: "Maipú", lat: -31.745372, lng: -60.526409, descripcion: "Bar sobre calle Maipú, en barrio Sáenz Peña.", etiquetas: ["Con amigos", "Precio accesible"] },
  { slug: "penon-del-aguila", nombre: "Peñón del Águila", barrio: "Parque Urquiza", direccion: "Buenos Aires", lat: -31.727123, lng: -60.529679, descripcion: "Bar sobre calle Buenos Aires, en el barrio Parque Urquiza.", etiquetas: ["Con amigos", "Abre tarde"] },
  { slug: "plaza-gambrinus", nombre: "Plaza Gambrinus", barrio: "Parque Urquiza", direccion: "Avenida Laurencena", lat: -31.719266, lng: -60.526879, descripcion: "Cervecería con elaboración propia y mesas al aire libre, sobre la avenida Laurencena.", etiquetas: ["Al aire libre", "Con amigos"] },
  { slug: "cine-rex", nombre: "Cine Rex", barrio: "Carlos Pellegrini", direccion: "Monte Caseros", lat: -31.735629, lng: -60.530696, descripcion: "Cine sobre calle Monte Caseros, en el centro.", etiquetas: ["Precio accesible", "Con amigos"] },
  { slug: "cine-circulo", nombre: "Cine Círculo", barrio: "María Auxiliadora", direccion: "Andrés Pazos", lat: -31.733285, lng: -60.524729, descripcion: "Cine sobre Andrés Pazos, en barrio María Auxiliadora.", etiquetas: ["Precio accesible"] },
  { slug: "teatro-3-de-febrero", nombre: "Teatro 3 de Febrero", barrio: "Centro", direccion: "25 de Junio 60", lat: -31.731058, lng: -60.530416, descripcion: "El teatro municipal, sobre 25 de Junio 60. Uno de los edificios más lindos del centro: espectáculos todo el año.", etiquetas: ["Ideal en pareja", "Con amigos"] },
  { slug: "casa-de-gobierno", nombre: "Casa de Gobierno", barrio: "Parque Urquiza", direccion: "México", lat: -31.726738, lng: -60.531443, descripcion: "Sede del gobierno de Entre Ríos, en el barrio Parque Urquiza. Se destaca por su torre del reloj.", etiquetas: ["Al aire libre"] },
  { slug: "museo-historico-leguizamon", nombre: "Museo Histórico Martiniano Leguizamón", barrio: "Centro", direccion: "Buenos Aires", lat: -31.728453, lng: -60.529987, descripcion: "El museo histórico de la provincia, sobre calle Buenos Aires. Tiene acceso para sillas de ruedas.", etiquetas: ["Con chicos", "Precio accesible"] },
  { slug: "museo-de-la-ciudad", nombre: "Museo de la Ciudad", barrio: "Centro", direccion: "Buenos Aires 226", lat: -31.729581, lng: -60.530354, descripcion: "Museo sobre Buenos Aires 226 que cuenta la historia de Paraná.", etiquetas: ["Con chicos", "Precio accesible"] },
  { slug: "museo-bellas-artes", nombre: "Museo Provincial de Bellas Artes Dr. Pedro E. Martínez", barrio: "Parque Urquiza", direccion: "Buenos Aires 355", lat: -31.727514, lng: -60.529994, descripcion: "Museo de arte provincial, en una casona rosada sobre Buenos Aires 355.", etiquetas: ["Ideal en pareja", "Precio accesible"] },
  { slug: "museo-del-mate", nombre: "Museo del Mate", barrio: "Centro", direccion: "25 de Junio", lat: -31.731022, lng: -60.530573, descripcion: "Museo dedicado al mate, sobre 25 de Junio, en Bajada Grande.", etiquetas: ["Con chicos", "Precio accesible"] },
  { slug: "museo-de-ciencias-naturales", nombre: "Museo de Ciencias Naturales", barrio: "Parque Urquiza", direccion: "Carlos Gardel", lat: -31.72712, lng: -60.52885, descripcion: "Museo en el barrio Parque Urquiza, sobre calle Carlos Gardel.", etiquetas: ["Con chicos"] },
  { slug: "puerto-ciencia", nombre: "Puerto Ciencia (Museo Interactivo de Ciencias)", barrio: "Paraná", direccion: "Boulevard Racedo 450", lat: -31.745457, lng: -60.52944, descripcion: "Museo interactivo de ciencias sobre Boulevard Racedo 450, con acceso para sillas de ruedas.", etiquetas: ["Con chicos"] },
  { slug: "monumento-a-urquiza", nombre: "Monumento al General Urquiza", barrio: "Parque Urquiza", direccion: "Avenida Alameda de la Federación", lat: -31.717958, lng: -60.537924, descripcion: "La estatua de Urquiza (1920), obra de Agustín Querol y Mariano Benlliure, sobre la Alameda de la Federación.", etiquetas: ["Al aire libre"] },
  { slug: "mercado-provincial-de-artesanias", nombre: "Mercado Provincial de Artesanías", barrio: "Centro", direccion: "Urquiza", lat: -31.731256, lng: -60.533246, descripcion: "Mercado de artesanías sobre calle Urquiza, en el centro.", etiquetas: ["Precio accesible", "Con amigos"] },
  { slug: "plaza-saenz-pena", nombre: "Plaza Sáenz Peña", barrio: "Paraná", direccion: "", lat: -31.740122, lng: -60.527434, descripcion: "Plaza del barrio Sáenz Peña, para el mate de la tarde.", etiquetas: ["Al aire libre", "Acepta mascotas"] },
  { slug: "plaza-carbo", nombre: "Plaza Carbó", barrio: "Paraná", direccion: "", lat: -31.725517, lng: -60.531424, descripcion: "Plaza arbolada con fuente, en el barrio Parque Urquiza, junto a la Casa de Gobierno.", etiquetas: ["Al aire libre", "Acepta mascotas"] },
];

function crearLugar(d: DefLugar): LugarSim {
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
    es_ejemplo: false,
    rubro: d.rubro ?? null,
    foto: foto(d.slug),
    etiquetas: d.etiquetas,
  };
}

/** Suma a un lugar existente los ajustes del relevamiento (si los hay). */
function conAjustes(d: DefLugar): DefLugar {
  const a = AJUSTES_RELEVAMIENTO[d.slug];
  if (!a?.direccion) return d;
  return { ...d, direccion: a.direccion };
}

export const LUGARES_SIM: LugarSim[] = [
  ...PUBLICOS.map((d) => crearLugar(conAjustes(d))),
  ...LUGARES_RELEVADOS.map((d) => crearLugar(d)),
];

// ---------------------------------------------------------------------------
// Votos: [lugar, votos totales, votos de los últimos 7 días]
// ---------------------------------------------------------------------------
type Entrada = [lugar: string, votos: number, semana: number];

/** Votos cargados a mano para los lugares de PUBLICOS. */
const VOTOS_PUBLICOS: Record<string, Entrada[]> = {
  restaurantes: [["guri-costero", 412, 31], ["el-portal", 389, 22], ["el-remanso", 341, 28], ["buena-vista-social-club", 287, 12], ["nicanor", 231, 17], ["lola-valentina", 176, 9], ["rio-restaurante", 98, 6]],
  cafeterias: [["lapan", 368, 22], ["flora-cafe", 302, 31], ["rio-nuevo-cafe-bar", 244, 14]],
  panaderias: [["la-margarita-confiteria", 301, 14], ["los-3-indios", 266, 19], ["la-espiga-de-oro", 218, 8], ["la-internacional", 142, 5]],
  heladerias: [["dantes", 445, 31], ["cremolatti-alameda", 410, 58], ["cremolatti-25-de-mayo", 302, 24], ["grido-zanni", 188, 8], ["grido-almafuerte", 131, 10]],
  atardeceres: [["costanera-alta", 621, 38], ["mirador-bajada-grande", 498, 57], ["puerto-sanchez", 402, 22], ["costanera-baja", 377, 16], ["mirador-puerto-nuevo", 254, 29], ["parque-urquiza", 199, 6], ["balneario-thompson", 131, 11]],
  "rio-y-playas": [["balneario-thompson", 455, 48], ["costanera-baja", 430, 17], ["playa-municipal", 318, 21], ["puerto-sanchez", 260, 12], ["mirador-bajada-grande", 149, 19], ["mirador-puerto-nuevo", 84, 3]],
  miradores: [["mirador-bajada-grande", 512, 41], ["costanera-alta", 468, 22], ["mirador-puerto-nuevo", 301, 35], ["parque-urquiza", 214, 9], ["puerto-sanchez", 158, 14]],
  "plazas-y-parques": [["parque-urquiza", 702, 24], ["rosedal-parque-urquiza", 388, 36], ["plaza-1-de-mayo", 265, 9], ["parque-gazzano", 211, 31], ["plaza-alvear", 176, 5], ["plaza-carbo", 140, 7], ["anfiteatro-hector-santangelo", 102, 8], ["plaza-saenz-pena", 88, 4]],
  "para-las-visitas": [["parque-urquiza", 512, 18], ["tunel-subfluvial", 437, 40], ["costanera-alta", 402, 15], ["catedral-de-parana", 266, 12], ["teatro-3-de-febrero", 231, 20], ["casa-de-gobierno", 170, 9], ["puerto-sanchez", 148, 9], ["rosedal-parque-urquiza", 120, 22]],
  patrimonio: [["catedral-de-parana", 389, 17], ["teatro-3-de-febrero", 342, 26], ["museo-historico-leguizamon", 301, 33], ["casa-de-gobierno", 276, 12], ["museo-bellas-artes", 241, 14], ["museo-de-la-ciudad", 198, 8], ["monumento-a-urquiza", 160, 6], ["tunel-subfluvial", 150, 11], ["museo-del-mate", 132, 10], ["museo-de-ciencias-naturales", 101, 5], ["puerto-ciencia", 94, 7], ["mercado-provincial-de-artesanias", 76, 4]],
  bares: [["plaza-gambrinus", 287, 15], ["penon-del-aguila", 241, 49], ["rio-nuevo-cafe-bar", 210, 12], ["bar-la-copa", 160, 23], ["bar-maipu", 105, 6]],
  "teatro-y-cine": [["teatro-3-de-febrero", 402, 30], ["anfiteatro-hector-santangelo", 331, 41], ["cine-rex", 190, 14], ["cine-circulo", 120, 7]],
  "para-una-cita": [["mirador-bajada-grande", 233, 26], ["rosedal-parque-urquiza", 219, 19], ["costanera-alta", 190, 14], ["teatro-3-de-febrero", 162, 8], ["buena-vista-social-club", 140, 12], ["guri-costero", 121, 12], ["flora-cafe", 77, 5]],
};

/** Hash FNV-1a de 32 bits pasado a [0, 1): "ruido" fijo por lugar, sin azar. */
function ruido(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 0x100000000;
}

/** Centro de la ciudad (Plaza 1° de Mayo), referencia para la centralidad. */
const CENTRO = { lat: -31.7333, lng: -60.5297 };
/** Barrios donde se concentra la oferta: salen levemente favorecidos. */
const BARRIOS_CENTRALES = new Set(["Centro", "Parque Urquiza"]);

/** Distancia aproximada al centro en km (equirectangular, sobra para Paraná). */
function kmAlCentro(lat: number, lng: number): number {
  const dLat = (lat - CENTRO.lat) * 111.2;
  const dLng = (lng - CENTRO.lng) * 111.2 * Math.cos((CENTRO.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

/**
 * Votos de demostración para un lugar del relevamiento. No depende de datos de
 * terceros: mezcla la centralidad (cerca del centro y en barrios céntricos hay
 * más movimiento) con un ruido fijo por slug, así el orden es verosímil y estable.
 */
export function votosDeDemostracion(d: DefLugar): Entrada {
  const centralidad = d.lat !== undefined && d.lng !== undefined ? 1 / (1 + kmAlCentro(d.lat, d.lng) / 2.5) : 0.3;
  const barrio = BARRIOS_CENTRALES.has(d.barrio) ? 0.12 : 0;
  const peso = Math.min(1, 0.4 * centralidad + barrio + 0.5 * ruido(d.slug));
  const votos = Math.max(4, Math.round(8 + 112 * Math.pow(peso, 1.6)));
  const semana = Math.max(1, Math.round(votos * (0.03 + 0.06 * ruido(`${d.slug}:semana`))));
  return [d.slug, votos, semana];
}

/** Rankings nuevos a los que se suma un lugar de PUBLICOS que el relevamiento no ubique ahí. */
const EXTRA_PUBLICOS: Record<string, Entrada[]> = {
  // Nicanor figura en OSM como pizzería-restaurante: compite también entre las pizzerías.
  pizzerias: [["nicanor", 148, 9]],
};

function armarVotos(): Record<string, Entrada[]> {
  const votos: Record<string, Entrada[]> = {};
  const sumar = (categoria: string, e: Entrada) => {
    const lista = (votos[categoria] ??= []);
    if (!lista.some(([slug]) => slug === e[0])) lista.push(e);
  };
  for (const [categoria, entradas] of Object.entries(VOTOS_PUBLICOS)) entradas.forEach((e) => sumar(categoria, e));
  for (const [categoria, entradas] of Object.entries(EXTRA_PUBLICOS)) entradas.forEach((e) => sumar(categoria, e));
  const publicos = new Map(PUBLICOS.map((d) => [d.slug, d]));
  for (const [slug, a] of Object.entries(AJUSTES_RELEVAMIENTO)) {
    const d = publicos.get(slug);
    if (a.categoria && d) sumar(a.categoria, votosDeDemostracion(d));
  }
  for (const d of LUGARES_RELEVADOS) sumar(d.categoria, votosDeDemostracion(d));
  return votos;
}

/** Votos de demostración por categoría (PUBLICOS a mano + relevamiento propio, calculados). */
export const VOTOS_SIM: Record<string, Entrada[]> = armarVotos();

/** Persona simulada para el ingreso con Google de prueba. */
export const PERSONA_SIM = {
  id: "usuario-prueba",
  nombre: "Lucía Ferreyra",
  email: "lucia@ejemplo.com",
} as const;
