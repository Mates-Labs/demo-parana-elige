// Importa los lugares relevados en Google Maps a la simulación.
//   node scripts/importar-google.mjs <lugares.json>
//
// Lee el JSON del relevamiento (nombre, categoriaGoogle, categoria, direccion,
// lat, lng, rating, resenas, maps, barrio) y genera
// src/lib/simulacion/lugares-google.ts con:
//   - LUGARES_GOOGLE: los lugares nuevos (DefLugarGoogle[]).
//   - ACTUALIZACIONES_GOOGLE: rating/reseñas/link para lugares que ya estaban
//     en PUBLICOS (src/lib/simulacion/datos.ts), así no se duplican.
// Las descripciones salen SOLO de datos reales: rubro de Google, barrio y dirección.
// Imprime un resumen (fusionados, descartados, sin rating) por stderr.

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATOS_TS = path.join(RAIZ, "src/lib/simulacion/datos.ts");
const SALIDA_TS = path.join(RAIZ, "src/lib/simulacion/lugares-google.ts");

const [entrada] = process.argv.slice(2);
if (!entrada) {
  console.error("Uso: node scripts/importar-google.mjs <lugares.json>");
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Correcciones puntuales (solo limpieza de lo que vino de Maps, nada inventado)
// ---------------------------------------------------------------------------

/** Nombres con texto de SEO o símbolos sueltos → nombre del local. */
const NOMBRES = {
  "Pilarmisu, Tiramisú, lemon pie, tortas con amor en Paraná Entre Ríos": "Pilarmisu",
  "El Club de la Milanesa - Paraná": "El Club de la Milanesa",
  "Heladería Cantabria - Paraná": "Heladería Cantabria",
  "Cima - Paraná": "Cima",
  "Empanadas XL (Pizzas y empanadas) Paraná": "Empanadas XL",
  "AlToque (Comidas Caseras)": "AlToque",
  "Lo_del_ PIPAS": "Lo del Pipas",
};

/** Direcciones desordenadas → la parte que identifica el local; null = no usable. */
const DIRECCIONES = {
  "La Bianca - Fábrica de Pastas": null, // lista varias sucursales juntas
  "El Rey": "Manuel Belgrano 673",
  "Mega Pizza": "Av. Francisco Ramírez 2006",
  Gianduia: "Av. Laurencena 597",
  "La Vera Napoli": "Gral. Pascual Echagüe 807",
  "La Avicola": "Av. de las Américas 4109",
  "Live Rock Pizza & Resto": "25 de Mayo 1001",
  "Rio Resto Bar (Paraná)": "Pres. Dr. Raúl R. Alfonsín 275",
  "Justo Restaurant": "Alameda de la Federación 698",
  "Tocci's Trattoria": "San Juan 500",
  "John's Burgers Paraná": "San Juan 769",
  "Don Terranova Pastas Caseras": "Av. Jorge Newbery 7 y Av. Francisco Ramírez",
  "Cangre Burguer": "General Mosconi 544",
  "Comedor Guri Costero": "El Pescador 26",
  "El Portal": "Av. Almafuerte 4195",
  "La Natividad Comedor de Pescado": null,
  Pollería: null,
  "ROTISERIA CATALINA": null,
  "Roti los 2 hermanos": null,
  "Todo Casero Pizzas Y Minutas": null,
};

/** Entradas que no se cargan, con el motivo (se reporta). */
const DESCARTES = {
  Comedores: "misma dirección que La Zona Parrilla (Santiago del Estero 360), sin nombre propio",
  Pizzeria: "sin nombre propio ni valoración",
  Pollería: "sin nombre propio ni dirección",
  "Bajada grande": "el nombre es el del barrio, sin valoración",
};

/** Rankings nuevos: un lugar existente que cae en uno de estos se suma ahí. */
const CATEGORIAS_NUEVAS = new Set(["parrillas", "pizzerias", "hamburgueserias", "rotiserias"]);

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

const sinAcentos = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");

function slugificar(t) {
  return sinAcentos(t)
    .toLowerCase()
    .replace(/&/g, " y ")
    .replace(/['´’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const GENERICAS = new Set([
  "comedor", "restaurante", "restaurant", "resto", "resto-bar", "restobar", "bar", "cafe", "cafeteria",
  "heladeria", "panaderia", "confiteria", "parrilla", "pizzeria", "cerveceria", "y", "la", "el", "los",
  "las", "de", "del", "parana", "pna", "sucursal", "suc", "club", "social",
]);

/** Núcleo del nombre para comparar: sin acentos, sin paréntesis ni palabras genéricas. */
function nucleo(nombre) {
  return sinAcentos(nombre)
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((p) => p && !GENERICAS.has(p))
    .join(" ");
}

function metros(a, b) {
  const R = 6371000;
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function limpiarNombre(n) {
  if (NOMBRES[n]) return NOMBRES[n];
  return n
    .split(" | ")[0]
    .replace(/["“”]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^Rotiseria\b/, "Rotisería");
}

function limpiarDireccion(nombreOriginal, d) {
  if (Object.prototype.hasOwnProperty.call(DIRECCIONES, nombreOriginal)) return DIRECCIONES[nombreOriginal];
  if (!d) return null;
  let t = d.trim();
  t = t.replace(/^[A-Z]{3}, /, ""); // fragmento de plus code ("FED, ")
  t = t.replace(/^&, /, "").replace(/ & /g, " y ");
  t = t.replace(/^(.+?) y, (.+)$/, "$1 y $2"); // "Diamante y, Ernesto Bavio"
  t = t.replace(/^(.+?), (.+?) (y|Y|&)$/, "$1 y $2"); // "Corrientes, Victoria y"
  t = t.replace(/\s+Loc\.? ?\d+$/i, "");
  t = t.replace(/^Av, /, "");
  t = t.replace(/\s+/g, " ").trim();
  if (!/[a-záéíóúñ]{3,}/i.test(t)) return null; // "3100", "C. T"
  return t;
}

function limpiarBarrio(b) {
  if (!b) return "Paraná";
  const t = b.replace(/^Barrio\s+/i, "").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Hash FNV-1a de 32 bits: elige plantilla sin azar. */
function hash(t) {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function rubro(categoriaGoogle) {
  const t = categoriaGoogle.trim();
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

/** Descripción corta: solo rubro de Google, barrio y dirección. */
function describir({ slug, categoriaGoogle, barrio, direccion }) {
  const r = rubro(categoriaGoogle);
  const h = hash(slug);
  const enCiudad = barrio === "Paraná";
  const esEsquina = direccion && / y /.test(direccion);
  const donde = direccion ? `${esEsquina ? "en" : "sobre"} ${direccion}` : null;
  if (enCiudad) return donde ? `${r} en Paraná, ${donde}.` : `${r} en Paraná.`;
  // "Centro" se nombra con artículo: "en el Centro", no "en Centro".
  const en = barrio === "Centro" ? "en el Centro" : `en ${barrio}`;
  const del = barrio === "Centro" ? "del Centro" : `del barrio ${barrio}`;
  const plantillas = donde
    ? [`${r} ${en}, ${donde}.`, `${r} ${del}, ${donde}.`, `${r} ${donde}, ${en}.`]
    : [`${r} ${en}.`, `${r} ${del}.`];
  return plantillas[h % plantillas.length];
}

// ---------------------------------------------------------------------------
// Lugares existentes (PUBLICOS de datos.ts)
// ---------------------------------------------------------------------------

async function leerExistentes() {
  const fuente = await readFile(DATOS_TS, "utf8");
  const bloque = fuente.match(/const PUBLICOS: DefLugar\[\] = \[([\s\S]*?)\n\];/);
  if (!bloque) throw new Error("No encontré PUBLICOS en datos.ts");
  const campo = (linea, nombre) => linea.match(new RegExp(`${nombre}: "((?:[^"\\\\]|\\\\.)*)"`))?.[1];
  const numero = (linea, nombre) => {
    const m = linea.match(new RegExp(`${nombre}: (-?[\\d.]+)`));
    return m ? Number(m[1]) : undefined;
  };
  return bloque[1]
    .split("\n")
    .filter((l) => l.includes("slug:"))
    .map((l) => ({
      slug: campo(l, "slug"),
      nombre: campo(l, "nombre"),
      direccion: campo(l, "direccion") ?? "",
      lat: numero(l, "lat"),
      lng: numero(l, "lng"),
    }));
}

function buscarExistente(g, existentes) {
  const ng = nucleo(g.nombre);
  let mejor = null;
  for (const e of existentes) {
    if (e.lat === undefined || e.lng === undefined) continue;
    const d = metros(g, e);
    const ne = nucleo(e.nombre);
    const igual = ng && ng === ne;
    const contiene = ng && ne && ne.length >= 3 && (` ${ng} `.includes(` ${ne} `) || ` ${ne} `.includes(` ${ng} `));
    const comparten = ng.split(" ").some((p) => p.length >= 4 && ne.split(" ").includes(p));
    const coincide = (igual && d < 600) || (contiene && d < 60) || (comparten && d < 40);
    if (coincide && (!mejor || d < mejor.distancia)) mejor = { existente: e, distancia: d };
  }
  return mejor;
}

// ---------------------------------------------------------------------------
// Proceso
// ---------------------------------------------------------------------------

const crudos = JSON.parse(await readFile(entrada, "utf8"));
const existentes = await leerExistentes();
const usados = new Set(existentes.map((e) => e.slug));

const descartados = [];
const fusionados = [];
const actualizaciones = {};
const candidatos = [];

for (const c of crudos) {
  if (DESCARTES[c.nombre]) {
    descartados.push(`${c.nombre}: ${DESCARTES[c.nombre]}`);
    continue;
  }
  if (typeof c.lat !== "number" || typeof c.lng !== "number") {
    descartados.push(`${c.nombre}: sin coordenadas`);
    continue;
  }
  const nombre = limpiarNombre(c.nombre);
  const direccion = limpiarDireccion(c.nombre, c.direccion);
  const rating = typeof c.rating === "number" ? Math.round(c.rating * 10) / 10 : undefined;
  const resenas = Number.isInteger(c.resenas) ? c.resenas : undefined;
  const g = { ...c, nombre, direccion, rating, resenas, barrio: limpiarBarrio(c.barrio) };

  const match = buscarExistente(g, existentes);
  if (match) {
    const e = match.existente;
    if (actualizaciones[e.slug]) {
      // Otra ficha parecida al mismo lugar: si no es la misma, entra como nueva.
      candidatos.push(g);
      continue;
    }
    const act = { maps: c.maps };
    if (rating !== undefined) act.rating = rating;
    if (resenas !== undefined) act.resenas = resenas;
    if (direccion && !/\d/.test(e.direccion) && /\d/.test(direccion)) act.direccion = direccion;
    if (CATEGORIAS_NUEVAS.has(c.categoria)) act.categoria = c.categoria;
    actualizaciones[e.slug] = act;
    fusionados.push(`${c.nombre} → ${e.slug} (${Math.round(match.distancia)} m)`);
    continue;
  }
  candidatos.push(g);
}

// Duplicados dentro del relevamiento: mismo núcleo de nombre a menos de 80 m.
const nuevos = [];
for (const g of candidatos) {
  const gemelo = nuevos.find((n) => nucleo(n.nombre).replace(/\s/g, "") === nucleo(g.nombre).replace(/\s/g, "") && metros(n, g) < 80);
  if (gemelo) {
    const quedaG = (g.resenas ?? 0) > (gemelo.resenas ?? 0);
    const [queda, sale] = quedaG ? [g, gemelo] : [gemelo, g];
    descartados.push(`${sale.nombre} (${sale.direccion ?? "sin dirección"}): duplicado de ${queda.nombre} a ${Math.round(metros(g, gemelo))} m`);
    if (quedaG) nuevos[nuevos.indexOf(gemelo)] = g;
    continue;
  }
  nuevos.push(g);
}

// Nombres repetidos (cadenas): se distinguen por la calle, como "Cremolatti (25 de Mayo)".
const repeticiones = new Map();
for (const g of nuevos) repeticiones.set(g.nombre, (repeticiones.get(g.nombre) ?? 0) + 1);
for (const g of nuevos) {
  if (repeticiones.get(g.nombre) > 1 && g.direccion) g.nombre = `${g.nombre} (${g.direccion.replace(/\s+\d+.*$/, "")})`;
}

const lugares = nuevos.map((g) => {
  let slug = slugificar(g.nombre);
  if (usados.has(slug)) slug = `${slug}-${slugificar(g.barrio)}`;
  for (let i = 2; usados.has(slug); i++) slug = `${slugificar(g.nombre)}-${i}`;
  usados.add(slug);
  const def = {
    slug,
    nombre: g.nombre,
    barrio: g.barrio,
    descripcion: describir({ slug, categoriaGoogle: g.categoriaGoogle, barrio: g.barrio, direccion: g.direccion }),
    etiquetas: [],
    ...(g.direccion ? { direccion: g.direccion } : {}),
    lat: g.lat,
    lng: g.lng,
    ...(g.rating !== undefined ? { rating: g.rating } : {}),
    ...(g.resenas !== undefined ? { resenas: g.resenas } : {}),
    maps: g.maps,
    categoria: g.categoria,
  };
  return def;
});

// ---------------------------------------------------------------------------
// Salida
// ---------------------------------------------------------------------------

const J = (v) => JSON.stringify(v);
function lineaLugar(l) {
  const partes = [
    `slug: ${J(l.slug)}`,
    `nombre: ${J(l.nombre)}`,
    `barrio: ${J(l.barrio)}`,
    ...(l.direccion ? [`direccion: ${J(l.direccion)}`] : []),
    `lat: ${l.lat}`,
    `lng: ${l.lng}`,
    ...(l.rating !== undefined ? [`rating: ${l.rating}`] : []),
    ...(l.resenas !== undefined ? [`resenas: ${l.resenas}`] : []),
    `maps: ${J(l.maps)}`,
    `categoria: ${J(l.categoria)}`,
    `descripcion: ${J(l.descripcion)}`,
    `etiquetas: []`,
  ];
  return `  { ${partes.join(", ")} },`;
}

function lineaActualizacion([slug, a]) {
  const partes = [
    ...(a.rating !== undefined ? [`rating: ${a.rating}`] : []),
    ...(a.resenas !== undefined ? [`resenas: ${a.resenas}`] : []),
    `maps: ${J(a.maps)}`,
    ...(a.direccion ? [`direccion: ${J(a.direccion)}`] : []),
    ...(a.categoria ? [`categoria: ${J(a.categoria)}`] : []),
  ];
  return `  ${J(slug)}: { ${partes.join(", ")} },`;
}

const salida = `// ARCHIVO GENERADO por scripts/importar-google.mjs. No editar a mano:
// corregir el script (o el relevamiento) y volver a correrlo.
//
// Lugares de Paraná relevados en Google Maps el 07/12/2026 (FECHA_CONSULTA_GOOGLE).
// Las descripciones usan solo el rubro de Google, el barrio (OpenStreetMap) y la
// dirección. No tienen foto libre: se muestra la ilustración de su categoría.

import type { ActualizacionGoogle, DefLugarGoogle } from "./tipos-sim";

/** Lugares nuevos, cada uno con el ranking donde compite. */
export const LUGARES_GOOGLE: DefLugarGoogle[] = [
${lugares.map(lineaLugar).join("\n")}
];

/** Datos de Google Maps para lugares que ya estaban en PUBLICOS (por slug). */
export const ACTUALIZACIONES_GOOGLE: Record<string, ActualizacionGoogle> = {
${Object.entries(actualizaciones).map(lineaActualizacion).join("\n")}
};
`;

await writeFile(SALIDA_TS, salida, "utf8");

const porCategoria = {};
for (const l of lugares) porCategoria[l.categoria] = (porCategoria[l.categoria] ?? 0) + 1;
console.error(JSON.stringify({
  entrada: crudos.length,
  nuevos: lugares.length,
  porCategoria,
  fusionados,
  descartados,
  sinRating: lugares.filter((l) => l.rating === undefined).map((l) => l.nombre),
}, null, 2));
