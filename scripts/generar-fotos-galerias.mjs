#!/usr/bin/env node
// Genera la migración de galerías de fotos libres y la tabla de créditos.
//
// Fuente de verdad: scripts/data/fotos-galerias.json (una entrada por foto: lugar, archivo, texto alternativo,
// título del archivo en Wikimedia Commons, autor, licencia y URL de la página del archivo).
// Los .webp salen de scripts/procesar-fotos.mjs y viven en public/fotos/commons/.
//
// Uso:  node scripts/generar-fotos-galerias.mjs
// Escribe: supabase/migrations/20261221000100_fotos_galerias.sql y docs/fotos-creditos.md
//
// La migración es idempotente (inserta solo lo que falta, por lugar + ruta) y no toca las fotos de portada.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FOTOS_DIR = join(RAIZ, "public", "fotos", "commons");
const MIGRACION = join(RAIZ, "supabase", "migrations", "20261221000100_fotos_galerias.sql");
const DOC = join(RAIZ, "docs", "fotos-creditos.md");

const MAX_FOTO_BYTES = 250 * 1024;
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
const LICENCIAS_OK = /^(CC BY(-SA)? \d\.\d( [a-z]{2})?|CC0.*|Public domain)$/;

const entradas = JSON.parse(readFileSync(join(RAIZ, "scripts", "data", "fotos-galerias.json"), "utf8"));
const errores = [];
const filas = [];
let total = 0;

for (const e of entradas) {
  const ruta = join(FOTOS_DIR, `${e.archivo}.webp`);
  if (!existsSync(ruta)) {
    errores.push(`${e.archivo}: no existe public/fotos/commons/${e.archivo}.webp`);
    continue;
  }
  const bytes = readFileSync(ruta);
  const peso = statSync(ruta).size;
  total += peso;
  if (peso > MAX_FOTO_BYTES) errores.push(`${e.archivo}: pesa ${Math.round(peso / 1024)} KB (máximo 250)`);
  if (e.alt.length > 200 || e.autor.length > 120 || e.licencia.length > 60) errores.push(`${e.archivo}: alt/autor/licencia exceden los límites de la tabla`);
  if (!LICENCIAS_OK.test(e.licencia) || /NC|ND/.test(e.licencia)) errores.push(`${e.archivo}: licencia no permitida "${e.licencia}"`);
  if (!e.fuente.startsWith("https://commons.wikimedia.org/wiki/File:")) errores.push(`${e.archivo}: la fuente no es una página de archivo de Commons`);
  filas.push({ ...e, peso, sha256: createHash("sha256").update(bytes).digest("hex") });
}
if (total > MAX_TOTAL_BYTES) errores.push(`Total ${(total / 1048576).toFixed(1)} MB (máximo 25)`);
const huellas = new Set();
for (const f of filas) {
  const clave = `${f.slug}|${f.sha256}`;
  if (huellas.has(clave)) errores.push(`${f.archivo}: imagen repetida en el mismo lugar`);
  huellas.add(clave);
}
if (errores.length) {
  console.error("No se generó nada. Problemas:\n- " + errores.join("\n- "));
  process.exit(1);
}

const q = (v) => `'${String(v).replaceAll("'", "''")}'`;
const valores = filas
  .map(
    (f) =>
      `  (${q(f.slug)}, ${q(`/fotos/commons/${f.archivo}.webp`)}, ${f.ancho}, ${f.alto}, ${f.peso}, ${q(f.alt)}, ${q(f.autor)}, ${q(f.licencia)}, ${q(f.fuente)}, ${q(f.sha256)}, ${f.orden})`,
  )
  .join(",\n");

const lugares = [...new Set(filas.map((f) => f.slug))];

const sql = `-- =============================================================================
-- Paraná Elige · Migración 23: galerías de fotos libres (Wikimedia Commons)
-- -----------------------------------------------------------------------------
-- ARCHIVO GENERADO por scripts/generar-fotos-galerias.mjs. No editar a mano.
-- Suma ${filas.length} fotos de licencia libre (CC BY, CC BY-SA, CC0 o dominio público) a ${lugares.length} lugares
-- que ya tienen foto de portada. Cada una con autor, licencia y enlace a la página del archivo.
-- Los archivos .webp están en public/fotos/commons/ (van con el deploy, no en Storage).
--
-- Requiere las migraciones 1 a 22 y haber cargado supabase/seed_lugares*.sql (los lugares y sus portadas).
-- Si algún lugar todavía no existe, esa foto se omite en silencio: volver a correr este archivo después.
-- Idempotente: inserta solo lo que falta (por lugar + ruta). Las portadas no se tocan (es_portada = false).
-- Las fotos nuevas se ordenan después de la portada, en el orden de la lista (creado_en + orden segundos).
-- =============================================================================

insert into public.fotos
  (lugar_id, ruta, ancho, alto, peso_bytes, texto_alt, estado, es_portada, origen, autor, licencia, fuente_url, sha256, creado_en)
select l.id, v.ruta, v.ancho, v.alto, v.peso, v.alt, 'aprobado'::public.estado_moderacion, false, 'licencia_libre',
       v.autor, v.licencia, v.fuente, v.sha256, now() + v.orden * interval '1 second'
from (values
${valores}
) as v(slug, ruta, ancho, alto, peso, alt, autor, licencia, fuente, sha256, orden)
join public.lugares l on l.slug = v.slug
where not exists (
  select 1 from public.fotos f where f.lugar_id = l.id and f.ruta = v.ruta
)
on conflict do nothing;

-- Control: tiene que dar al menos ${filas.length} en galeria_libre (más, si ya había otras fotos libres cargadas) y 0 en sin_credito.
select
  (select count(*) from public.fotos where origen = 'licencia_libre' and not es_portada) as galeria_libre,
  (select count(*) from public.fotos where origen = 'licencia_libre' and (autor is null or licencia is null or fuente_url is null)) as sin_credito;
`;
writeFileSync(MIGRACION, sql, "utf8");

const kb = (b) => `${Math.round(b / 1024)} KB`;
const celda = (s) => String(s).replaceAll("|", "\\|");
const tabla = filas
  .map(
    (f) =>
      `| ${f.slug} | \`${f.archivo}.webp\` | ${celda(f.titulo)} | ${celda(f.autor)} | ${f.licencia} | [página](${f.fuente}) | ${kb(f.peso)} |`,
  )
  .join("\n");
const resumen = (() => {
  const por = {};
  for (const f of filas) por[f.slug] = (por[f.slug] ?? 0) + 1;
  return Object.entries(por).map(([s, n]) => `${s} (${n})`).join(", ");
})();

const doc = `# Créditos de las fotos de galería (Wikimedia Commons)

Generado por \`scripts/generar-fotos-galerias.mjs\` desde \`scripts/data/fotos-galerias.json\`. No editar a mano.
La migración que las carga es \`supabase/migrations/20261221000100_fotos_galerias.sql\`.

- Fotos nuevas: ${filas.length} en ${lugares.length} lugares. Peso total: ${(total / 1048576).toFixed(1)} MB (máximo por foto: ${kb(Math.max(...filas.map((f) => f.peso)))}).
- Todas con licencia CC BY, CC BY-SA, CC0 o dominio público. Ninguna NC/ND. Ninguna de Google Maps ni de Instagram.
- Las fotos se muestran reducidas, recortadas y convertidas a WebP; mantienen su licencia.
- Cada foto se identificó por el título/descripción/categoría del archivo en Commons o por su coordenada (menos de 60 m del lugar), y se miró la imagen antes de aceptarla.
- Por lugar: ${resumen}.

| Lugar (slug) | Archivo | Título en Commons | Autor | Licencia | Origen | Tamaño |
| --- | --- | --- | --- | --- | --- | --- |
${tabla}

## Notas de identificación

- \`costanera-alta-baranda-maceta\`: el archivo está a 65 m de la coordenada del lugar (el resto, a menos de 60 m); se aceptó porque muestra la misma baranda de la portada.
- \`rosedal-condor-columna\`: el rosedal no tiene fotos propias en Commons; se usó la Columna del Libertador (cóndor de bronce) que queda a pocos metros de la coordenada del lugar, en el mismo sector del Parque Urquiza.
- \`costanera-baja-*\`: son fotos tituladas "Costanera de Paraná" (Commons no distingue entre costanera alta y baja).
- \`plaza-alvear-*\`, \`catedral-*\`, \`anfiteatro-*\`: varias son verticales (el visor las recorta al centro en 4:3).
- Las fotos de la Casa de Gobierno de la Secretaría de Comunicación de Entre Ríos son CC BY 2.5 ar (atribución, sin NC/ND).

## Lugares que quedaron con menos de 3 fotos nuevas

No hay lugares sin ninguna candidata válida, pero estos tienen pocas (Commons no tiene más fotos identificables de ellos con licencia libre):

- \`rosedal-parque-urquiza\`: 1 (ver nota).
- \`museo-bellas-artes\`: 1. Se sacaron las vistas desde la plaza y del monumento por no mostrar el museo con claridad.
- \`museo-historico-leguizamon\`: 1. Las demás candidatas eran de otro tema (trabajos en cuero, una silla, una muestra de la comunidad eslovena) o la Catedral.
- \`museo-de-la-ciudad\`: 1. Las demás eran de la Biblioteca Popular de Paraná (edificio vecino, no el museo).
- \`plaza-carbo\`: 1 (la otra foto de Commons ya es la portada).

## Descartadas

- Fotos "panoramio" genéricas sin nombre y a más de 60 m del lugar.
- Archivos con licencias NC/ND (ninguno apareció) o sin licencia clara.
- Fotos del mismo archivo que la portada actual del lugar, y la misma foto de la Catedral que ya es portada de \`plaza-1-de-mayo\`.
`;
mkdirSync(dirname(DOC), { recursive: true });
writeFileSync(DOC, doc, "utf8");
console.log(`${filas.length} fotos, ${lugares.length} lugares, ${(total / 1048576).toFixed(2)} MB`);
