// Genera los íconos de la marca a partir de public/icons/marca.svg (pin con corona; el mismo vector que MarcaLogo).
//   node scripts/generar-iconos.mjs
// Salida en public/icons: icon-192.png, icon-512.png, icon-maskable-512.png (logo dentro de la zona
// segura del 58 %) y apple-touch-icon.png (180), con fondo crema de la marca (#faf6f0).
// Salida en src/app: favicon.ico (16/32/48, transparente) e icon.png (512, transparente).
// Usa `sharp`, que ya trae Next.js (la misma que usa scripts/procesar-fotos.mjs); no suma dependencias.

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const CREMA = "#faf6f0";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");
const marca = await readFile(path.join(dir, "marca.svg"));

// El logo mide 320x482 (viewBox de marca.svg): se acota por el alto para que quepa entero.
async function icono(lado, proporcion, nombre) {
  const alto = Math.round(lado * proporcion);
  const logo = await sharp(marca, { density: 600 }).resize({ height: alto }).png().toBuffer();
  const png = await sharp({ create: { width: lado, height: lado, channels: 4, background: CREMA } })
    .composite([{ input: logo, gravity: "center" }])
    .png({ compressionLevel: 9, palette: true })
    .toBuffer();
  await writeFile(path.join(dir, nombre), png);
  console.log(`${nombre} ${lado}x${lado} ${(png.length / 1024).toFixed(1)} KB`);
}

await icono(192, 0.72, "icon-192.png");
await icono(512, 0.72, "icon-512.png");
await icono(512, 0.58, "icon-maskable-512.png");
await icono(180, 0.72, "apple-touch-icon.png");

// Favicon: pin con corona sobre transparente, ocupando casi todo el alto del cuadrado.
const app = path.join(dir, "..", "..", "src", "app");
async function transparente(lado) {
  const alto = Math.round(lado * 0.94);
  const logo = await sharp(marca, { density: 600 }).resize({ height: alto }).png().toBuffer();
  return sharp({ create: { width: lado, height: lado, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: logo, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// ICO con imágenes PNG embebidas (válido desde Vista; lo leen todos los navegadores actuales).
const lados = [16, 32, 48];
const pngs = await Promise.all(lados.map(transparente));
const cabecera = Buffer.alloc(6 + 16 * lados.length);
cabecera.writeUInt16LE(1, 2);
cabecera.writeUInt16LE(lados.length, 4);
let offset = cabecera.length;
lados.forEach((l, i) => {
  const e = 6 + 16 * i;
  cabecera.writeUInt8(l, e);
  cabecera.writeUInt8(l, e + 1);
  cabecera.writeUInt16LE(1, e + 4);
  cabecera.writeUInt16LE(32, e + 6);
  cabecera.writeUInt32LE(pngs[i].length, e + 8);
  cabecera.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
await writeFile(path.join(app, "favicon.ico"), Buffer.concat([cabecera, ...pngs]));
console.log(`favicon.ico ${lados.join("/")} ${(offset / 1024).toFixed(1)} KB`);
await writeFile(path.join(app, "icon.png"), await transparente(512));
console.log("icon.png 512x512");
