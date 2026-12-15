#!/usr/bin/env node
// Genera supabase/seed_lugares*.sql con los lugares reales de Paraná.
//
// Fuentes (se leen como texto, sin importar el código de la app):
//   - src/lib/simulacion/datos.ts          PUBLICOS, F (fotos libres), VOTOS_PUBLICOS y EXTRA_PUBLICOS (solo las
//                                          CLAVES: en qué rankings compite cada lugar), DEF_SECCIONES
//   - src/lib/simulacion/lugares-google.ts lugares del relevamiento propio y sus ajustes
//   - src/lib/simulacion/tipos-sim.ts      lista de etiquetas permitidas
//   - public/fotos/commons/*.webp          peso y huella SHA-256 de cada foto
//
// Solo pasan DATOS FACTUALES: nombre, slug, dirección, barrio, coordenadas, rubro, etiquetas y la descripción
// escrita para PUBLICOS. NO se importa rating, cantidad de reseñas, place_id, link de Maps ni votos simulados.
//
// Uso:
//   node scripts/generar-seed-lugares.mjs                 escribe supabase/seed_lugares*.sql
//   node scripts/generar-seed-lugares.mjs --actualizar    los INSERT pisan (ON CONFLICT DO UPDATE) lo ya cargado
//   node scripts/generar-seed-lugares.mjs --max-kb=100    tamaño máximo por archivo (default 120)
//
// Cada archivo es idempotente (se puede correr más de una vez) y se pega entero en el SQL Editor de Supabase.

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SIM = join(RAIZ, "src", "lib", "simulacion");
const DESTINO = join(RAIZ, "supabase");
const FOTOS_DIR = join(RAIZ, "public", "fotos", "commons");

const args = process.argv.slice(2);
const ACTUALIZAR = args.includes("--actualizar");
const MAX_BYTES = (Number(args.find((a) => a.startsWith("--max-kb="))?.split("=")[1]) || 120) * 1024;

// ---------------------------------------------------------------------------
// Lectura de literales de TypeScript (arrays/objetos) sin ejecutar el módulo
// ---------------------------------------------------------------------------
function cerrar(texto, inicio) {
  const abre = texto[inicio];
  if (abre !== "[" && abre !== "{") throw new Error(`Se esperaba [ o { en la posición ${inicio}`);
  let nivel = 0;
  for (let i = inicio; i < texto.length; i++) {
    const c = texto[i];
    if (c === '"' || c === "'" || c === "`") {
      for (i++; i < texto.length && texto[i] !== c; i++) if (texto[i] === "\\") i++;
    } else if (c === "/" && texto[i + 1] === "/") {
      while (i < texto.length && texto[i] !== "\n") i++;
    } else if (c === "/" && texto[i + 1] === "*") {
      i = texto.indexOf("*/", i + 2) + 1;
    } else if (c === "[" || c === "{" || c === "(") {
      nivel++;
    } else if (c === "]" || c === "}" || c === ")") {
      nivel--;
      if (nivel === 0) return texto.slice(inicio, i + 1);
    }
  }
  throw new Error("Literal sin cerrar");
}

/** Devuelve el valor de la primera constante encontrada entre `nombres`, o undefined. */
function leerConstante(texto, nombres) {
  for (const nombre of nombres) {
    const m = new RegExp(`(?:export\\s+)?const\\s+${nombre}\\b[^=]*=\\s*`).exec(texto);
    if (!m) continue;
    const literal = cerrar(texto, m.index + m[0].length);
    return vm.runInNewContext(`(${literal})`, Object.create(null), { timeout: 2000 });
  }
  return undefined;
}

function exigir(valor, nombre, archivo) {
  if (valor === undefined) throw new Error(`No encontré "${nombre}" en ${archivo}. ¿Cambió la estructura de la fuente?`);
  return valor;
}

const leer = (nombre) => readFileSync(join(SIM, nombre), "utf8");
const datosTs = leer("datos.ts");
const googleTs = leer("lugares-google.ts");
const tiposTs = leer("tipos-sim.ts");

const ETIQUETAS_OK = new Set(exigir(leerConstante(tiposTs, ["ETIQUETAS"]), "ETIQUETAS", "tipos-sim.ts"));
const SECCIONES = exigir(leerConstante(datosTs, ["DEF_SECCIONES"]), "DEF_SECCIONES", "datos.ts");
const PUBLICOS = exigir(leerConstante(datosTs, ["PUBLICOS"]), "PUBLICOS", "datos.ts");
const FOTOS = exigir(leerConstante(datosTs, ["F"]), "F", "datos.ts");
const VOTOS_PUBLICOS = leerConstante(datosTs, ["VOTOS_PUBLICOS"]) ?? {};
const EXTRA_PUBLICOS = leerConstante(datosTs, ["EXTRA_PUBLICOS"]) ?? {};
// El archivo generado cambió de nombre al sacar los datos de Google: se aceptan los dos.
const RELEVADOS = exigir(leerConstante(googleTs, ["LUGARES_RELEVADOS", "LUGARES_GOOGLE"]), "LUGARES_RELEVADOS", "lugares-google.ts");
const AJUSTES = leerConstante(googleTs, ["AJUSTES_RELEVAMIENTO", "ACTUALIZACIONES_GOOGLE"]) ?? {};

const CATEGORIAS = new Set(SECCIONES.flatMap((s) => s.categorias.map((c) => c.slug)));

// ---------------------------------------------------------------------------
// Armado y validación (mismos límites que las columnas de la tabla "lugares")
// ---------------------------------------------------------------------------
const errores = [];
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const texto = (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

/** @type {Map<string, {slug:string,nombre:string,descripcion:string|null,direccion:string|null,barrio:string|null,lat:number|null,lng:number|null,rubro:string|null,etiquetas:string[],origen:string,categorias:Set<string>}>} */
const lugares = new Map();

function agregar(d, origen) {
  if (lugares.has(d.slug)) {
    errores.push(`Slug repetido: ${d.slug}`);
    return;
  }
  const ajuste = AJUSTES[d.slug] ?? {};
  lugares.set(d.slug, {
    slug: d.slug,
    nombre: texto(d.nombre),
    descripcion: texto(d.descripcion),
    direccion: texto(ajuste.direccion) ?? texto(d.direccion),
    barrio: texto(d.barrio),
    lat: typeof d.lat === "number" ? d.lat : null,
    lng: typeof d.lng === "number" ? d.lng : null,
    rubro: texto(d.rubro),
    etiquetas: [...new Set(d.etiquetas ?? [])],
    origen,
    categorias: new Set(),
  });
}

for (const d of PUBLICOS) agregar(d, "osm");
for (const d of RELEVADOS) agregar(d, "relevamiento");

function sumarCategoria(slugLugar, categoria, fuente) {
  const l = lugares.get(slugLugar);
  if (!l) return errores.push(`${fuente}: el lugar "${slugLugar}" no existe`);
  if (!CATEGORIAS.has(categoria)) return errores.push(`${fuente}: la categoría "${categoria}" (lugar ${slugLugar}) no existe en DEF_SECCIONES`);
  l.categorias.add(categoria);
}

for (const [cat, entradas] of Object.entries({ ...VOTOS_PUBLICOS })) for (const [slug] of entradas) sumarCategoria(slug, cat, "VOTOS_PUBLICOS");
for (const [cat, entradas] of Object.entries(EXTRA_PUBLICOS)) for (const [slug] of entradas) sumarCategoria(slug, cat, "EXTRA_PUBLICOS");
for (const d of RELEVADOS) if (d.categoria) sumarCategoria(d.slug, d.categoria, "relevados");
for (const [slug, a] of Object.entries(AJUSTES)) if (a.categoria) sumarCategoria(slug, a.categoria, "ajustes");

for (const l of lugares.values()) {
  const donde = `lugar "${l.slug}"`;
  if (!SLUG.test(l.slug)) errores.push(`${donde}: slug inválido`);
  if (!l.nombre || l.nombre.length < 2 || l.nombre.length > 80) errores.push(`${donde}: nombre fuera de 2-80 caracteres`);
  if (l.descripcion && l.descripcion.length > 1000) errores.push(`${donde}: descripción > 1000`);
  if (l.direccion && l.direccion.length > 150) errores.push(`${donde}: dirección > 150`);
  if (l.barrio && l.barrio.length > 60) errores.push(`${donde}: barrio > 60`);
  if (l.rubro && l.rubro.length > 60) errores.push(`${donde}: rubro > 60`);
  if ((l.lat === null) !== (l.lng === null)) errores.push(`${donde}: lat y lng van juntas`);
  if (l.lat !== null && (Math.abs(l.lat) > 90 || Math.abs(l.lng) > 180)) errores.push(`${donde}: coordenadas fuera de rango`);
  for (const e of l.etiquetas) if (!ETIQUETAS_OK.has(e)) errores.push(`${donde}: etiqueta desconocida "${e}"`);
  if (l.etiquetas.length > 8) errores.push(`${donde}: más de 8 etiquetas`);
  if (l.categorias.size === 0) errores.push(`${donde}: no está en ninguna categoría`);
}

// Fotos de licencia libre (Wikimedia Commons): clave de F = slug del lugar.
const fotos = [];
for (const [slug, f] of Object.entries(FOTOS)) {
  const [archivo, ancho, alto, alt, autor, licencia, fuente] = f;
  if (!lugares.has(slug)) {
    errores.push(`Foto "${archivo}": el lugar "${slug}" no existe`);
    continue;
  }
  const ruta = join(FOTOS_DIR, `${archivo}.webp`);
  if (!existsSync(ruta)) {
    errores.push(`Foto "${archivo}": no existe public/fotos/commons/${archivo}.webp`);
    continue;
  }
  const bytes = readFileSync(ruta);
  if (alt.length > 200 || autor.length > 120 || licencia.length > 60 || !fuente.startsWith("https://")) {
    errores.push(`Foto "${archivo}": autor/licencia/alt/fuente fuera de los límites de la tabla`);
  }
  fotos.push({
    slug,
    ruta: `/fotos/commons/${archivo}.webp`,
    ancho,
    alto,
    peso: statSync(ruta).size,
    alt,
    autor,
    licencia,
    fuente,
    portada: true,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
}

// Galerías: fotos extra (no portada) de lugares que ya tienen portada. Fuente: scripts/data/fotos-galerias.json
// (la misma que usa scripts/generar-fotos-galerias.mjs para la migración 21).
const ARCHIVO_GALERIAS = join(RAIZ, "scripts", "data", "fotos-galerias.json");
if (existsSync(ARCHIVO_GALERIAS)) {
  for (const g of JSON.parse(readFileSync(ARCHIVO_GALERIAS, "utf8"))) {
    const ruta = join(FOTOS_DIR, `${g.archivo}.webp`);
    if (!lugares.has(g.slug)) {
      errores.push(`Galería "${g.archivo}": el lugar "${g.slug}" no existe`);
      continue;
    }
    if (!existsSync(ruta)) {
      errores.push(`Galería "${g.archivo}": no existe public/fotos/commons/${g.archivo}.webp`);
      continue;
    }
    if (g.alt.length > 200 || g.autor.length > 120 || g.licencia.length > 60 || !g.fuente.startsWith("https://")) {
      errores.push(`Galería "${g.archivo}": autor/licencia/alt/fuente fuera de los límites de la tabla`);
    }
    fotos.push({
      slug: g.slug,
      ruta: `/fotos/commons/${g.archivo}.webp`,
      ancho: g.ancho,
      alto: g.alto,
      peso: statSync(ruta).size,
      alt: g.alt,
      autor: g.autor,
      licencia: g.licencia,
      fuente: g.fuente,
      portada: false,
      sha256: createHash("sha256").update(readFileSync(ruta)).digest("hex"),
    });
  }
}

if (errores.length) {
  console.error("No se generó nada. Problemas:\n- " + errores.join("\n- "));
  process.exit(1);
}

// ---------------------------------------------------------------------------
// SQL
// ---------------------------------------------------------------------------
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replaceAll("'", "''")}'`);
const n = (v) => (v === null ? "null" : String(v));
const arr = (a) => (a.length ? `array[${a.map(q).join(", ")}]::text[]` : "'{}'::text[]");

const lista = [...lugares.values()];

function sqlLugares(trozo) {
  const filas = trozo
    .map(
      (l) =>
        `  (${q(l.slug)}, ${q(l.nombre)}, ${q(l.descripcion)}, ${q(l.direccion)}, ${q(l.barrio)}, ${n(l.lat)}, ${n(l.lng)}, ${q(l.rubro)}, ${arr(l.etiquetas)}, ${q(l.origen)})`,
    )
    .join(",\n");
  const alConflicto = ACTUALIZAR
    ? `on conflict (slug) do update set
  nombre = excluded.nombre, descripcion = excluded.descripcion, direccion = excluded.direccion,
  barrio = excluded.barrio, lat = excluded.lat, lng = excluded.lng, rubro = excluded.rubro,
  etiquetas = excluded.etiquetas, origen = excluded.origen
  where public.lugares.origen in ('relevamiento', 'osm');`
    : "on conflict (slug) do nothing;";
  return `insert into public.lugares
  (slug, nombre, descripcion, direccion, barrio, lat, lng, rubro, etiquetas, origen, estado, es_ejemplo)
select v.slug, v.nombre, v.descripcion, v.direccion, v.barrio, v.lat::double precision, v.lng::double precision, v.rubro, v.etiquetas,
       v.origen::public.origen_lugar, 'aprobado'::public.estado_moderacion, false
from (values
${filas}
) as v(slug, nombre, descripcion, direccion, barrio, lat, lng, rubro, etiquetas, origen)
${alConflicto}
`;
}

function sqlCategorias(trozo) {
  const filas = trozo.map(([l, c]) => `  (${q(l)}, ${q(c)})`).join(",\n");
  return `insert into public.lugar_categorias (lugar_id, categoria_id, estado)
select l.id, c.id, 'aprobado'::public.estado_moderacion
from (values
${filas}
) as v(lugar, categoria)
join public.lugares l on l.slug = v.lugar
join public.categorias c on c.slug = v.categoria
on conflict do nothing;
`;
}

function sqlFotos(trozo) {
  const filas = trozo
    .map(
      (f) =>
        `  (${q(f.slug)}, ${q(f.ruta)}, ${f.ancho}, ${f.alto}, ${f.peso}, ${q(f.alt)}, ${q(f.autor)}, ${q(f.licencia)}, ${q(f.fuente)}, ${q(f.sha256)}, ${f.portada})`,
    )
    .join(",\n");
  return `insert into public.fotos
  (lugar_id, ruta, ancho, alto, peso_bytes, texto_alt, estado, es_portada, origen, autor, licencia, fuente_url, sha256)
select l.id, v.ruta, v.ancho, v.alto, v.peso, v.alt, 'aprobado'::public.estado_moderacion, v.portada, 'licencia_libre',
       v.autor, v.licencia, v.fuente, v.sha256
from (values
${filas}
) as v(slug, ruta, ancho, alto, peso, alt, autor, licencia, fuente, sha256, portada)
join public.lugares l on l.slug = v.slug
on conflict do nothing;
`;
}

function porTrozos(items, tam) {
  const salida = [];
  for (let i = 0; i < items.length; i += tam) salida.push(items.slice(i, i + tam));
  return salida;
}

const pares = lista.flatMap((l) => [...l.categorias].sort().map((c) => [l.slug, c]));

/** Sentencias en el orden en que deben correr: lugares, categorías, fotos. */
const sentencias = [
  ...porTrozos(lista, 75).map(sqlLugares),
  ...porTrozos(pares, 200).map(sqlCategorias),
  ...porTrozos(fotos, 40).map(sqlFotos),
];

const verificacion = `-- Control: tienen que dar los totales del encabezado de seed_lugares (lugares, con categoría, fotos).
select
  (select count(*) from public.lugares where estado = 'aprobado' and origen in ('relevamiento', 'osm')) as lugares,
  (select count(distinct lugar_id) from public.lugar_categorias where estado = 'aprobado') as lugares_con_categoria,
  (select count(*) from public.lugar_categorias where estado = 'aprobado') as pertenencias,
  (select count(*) from public.fotos where origen = 'licencia_libre') as fotos_libres;
`;

// Reparto en archivos de a lo sumo MAX_BYTES (cada sentencia entera en un solo archivo).
const cabeza = (i, total) => `-- =============================================================================
-- Paraná Elige · Lugares reales de Paraná (archivo ${i} de ${total})
-- -----------------------------------------------------------------------------
-- ARCHIVO GENERADO por scripts/generar-seed-lugares.mjs. No editar a mano.
-- Totales: ${lista.length} lugares (${lista.filter((l) => l.origen === "osm").length} osm + ${lista.filter((l) => l.origen === "relevamiento").length} relevamiento), ${pares.length} pertenencias a categorías, ${fotos.length} fotos libres.
-- Solo datos factuales (nombre, dirección, barrio, coordenadas, rubro, etiquetas y, en
-- los de origen osm, la descripción propia). Sin valoraciones, reseñas, votos ni datos
-- de Google. Los lugares nacen aprobados y con 0 votos reales.
-- Requiere haber corrido antes las migraciones y supabase/seed.sql.
-- Idempotente: ${ACTUALIZAR ? "ON CONFLICT DO UPDATE sobre lugares de origen relevamiento/osm" : "ON CONFLICT DO NOTHING (no pisa lo que edite un admin)"}.
-- Fotos: ruta que empieza con "/" = archivo local de public/ (Wikimedia Commons, con autor y licencia).
-- =============================================================================

`;

const archivos = [[]];
let peso = 0;
for (const s of sentencias) {
  const bytes = Buffer.byteLength(s) + 1;
  if (peso + bytes > MAX_BYTES && archivos.at(-1).length) {
    archivos.push([]);
    peso = 0;
  }
  archivos.at(-1).push(s);
  peso += bytes;
}
archivos.at(-1).push(verificacion);

// Borra los seed_lugares*.sql viejos para no dejar archivos sueltos de otra corrida.
for (const f of readdirSync(DESTINO)) if (/^seed_lugares(_\d+)?\.sql$/.test(f)) unlinkSync(join(DESTINO, f));

const escritos = archivos.map((sentenciasDelArchivo, i) => {
  const nombre = archivos.length === 1 ? "seed_lugares.sql" : `seed_lugares_${i + 1}.sql`;
  const contenido = cabeza(i + 1, archivos.length) + sentenciasDelArchivo.join("\n");
  writeFileSync(join(DESTINO, nombre), contenido, "utf8");
  return { nombre, kb: (Buffer.byteLength(contenido) / 1024).toFixed(1) };
});

// ---------------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------------
const porCategoria = {};
for (const [, c] of pares) porCategoria[c] = (porCategoria[c] ?? 0) + 1;
console.log(`Lugares: ${lista.length} (osm ${lista.filter((l) => l.origen === "osm").length}, relevamiento ${lista.filter((l) => l.origen === "relevamiento").length})`);
console.log(`Con categoría: ${lista.filter((l) => l.categorias.size > 0).length} | pertenencias: ${pares.length} | fotos libres: ${fotos.length}`);
console.log("Por categoría:", Object.entries(porCategoria).sort((a, b) => b[1] - a[1]).map(([c, k]) => `${c}=${k}`).join(", "));
console.log("Archivos:", escritos.map((e) => `${e.nombre} (${e.kb} KB)`).join(", "));
