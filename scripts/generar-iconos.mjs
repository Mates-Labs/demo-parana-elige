// Genera los íconos de la PWA a partir de public/icons/marca.svg (mismos trazos y colores que MarcaLogo).
//   node scripts/generar-iconos.mjs
// Salida en public/icons: icon-192.png, icon-512.png, icon-maskable-512.png (logo al 60 % central,
// zona segura) y apple-touch-icon.png (180). Fondo crema de la marca (#faf6f0).
// Usa `sharp`, que ya trae Next.js (la misma que usa scripts/procesar-fotos.mjs); no suma dependencias.

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const CREMA = "#faf6f0";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");
const marca = await readFile(path.join(dir, "marca.svg"));

// El logo mide 44x52: se acota por el alto para que quepa entero en la proporción pedida.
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
