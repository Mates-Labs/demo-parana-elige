// Convierte fotos a .webp liviano para la app.
//   node scripts/procesar-fotos.mjs <entrada> <salida> [anchoMax=1200] [pesoMaxKB=120]
// <entrada> puede ser un archivo o una carpeta con .jpg/.jpeg/.png/.webp.
// Reduce la calidad (82 → 50) hasta que cada archivo pese menos que pesoMaxKB.
// Imprime una línea JSON por foto con el ancho/alto final. Nunca escribe originales.

import { readdir, readFile, writeFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const [entrada, salida, anchoMax = "1200", pesoMaxKB = "120"] = process.argv.slice(2);
if (!entrada || !salida) {
  console.error("Uso: node scripts/procesar-fotos.mjs <entrada> <salida> [anchoMax] [pesoMaxKB]");
  process.exit(1);
}

const archivos = (await stat(entrada)).isDirectory()
  ? (await readdir(entrada)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).map((f) => path.join(entrada, f))
  : [entrada];
await mkdir(salida, { recursive: true });

for (const archivo of archivos) {
  const base = path.basename(archivo).replace(/\.[^.]+$/, "");
  const origen = await readFile(archivo); // se lee entero: así se puede sobrescribir el mismo archivo
  let calidad = 82;
  let ancho = Number(anchoMax);
  let resultado;
  for (;;) {
    resultado = await sharp(origen)
      .rotate()
      .resize({ width: ancho, withoutEnlargement: true })
      .webp({ quality: calidad, effort: 5 })
      .toBuffer({ resolveWithObject: true });
    if (resultado.data.length <= Number(pesoMaxKB) * 1024) break;
    // Primero baja la calidad hasta 60; si no alcanza, achica el ancho 8% y vuelve a empezar.
    if (calidad > 60) calidad -= 4;
    else if (ancho > 640) {
      ancho = Math.round(ancho * 0.92);
      calidad = 76;
    } else break;
  }
  await writeFile(path.join(salida, `${base}.webp`), resultado.data);
  console.log(JSON.stringify({ slug: base, ancho: resultado.info.width, alto: resultado.info.height, kb: Math.round(resultado.data.length / 1024), calidad }));
}
