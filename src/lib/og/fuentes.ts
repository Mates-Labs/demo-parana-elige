// Fuente de las imágenes OG: Plus Jakarta Sans ExtraBold (la de los títulos de la marca),
// subset latin (incluye tildes, ñ, ¿ ¡ y la puntuación del español), licencia OFL 1.1
// (ver src/assets/og/OFL-plus-jakarta-sans.txt). Se lee una sola vez por instancia.
// Contrato fijo (lo usan /api/og/*): devuelve la opción `fonts` de ImageResponse.

import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

export type FuenteOg = { name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 700 | 800; style: "normal" | "italic" };

const ARCHIVO = path.join(process.cwd(), "src", "assets", "og", "plus-jakarta-sans-latin-800-normal.woff");

let enCache: Promise<FuenteOg[]> | null = null;

async function leerFuente(): Promise<FuenteOg[]> {
  try {
    const buffer = await readFile(ARCHIVO);
    const data = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
    return [{ name: "Plus Jakarta Sans", data, weight: 800, style: "normal" }];
  } catch (e) {
    // Sin la fuente la imagen sale con la tipografía por defecto en vez de fallar.
    console.error("[og/fuentes] No se pudo leer la fuente:", e instanceof Error ? e.message : e);
    return [];
  }
}

export function cargarFuentesOg(): Promise<FuenteOg[]> {
  if (!enCache) {
    enCache = leerFuente().then((f) => {
      if (f.length === 0) enCache = null; // reintenta en el próximo pedido
      return f;
    });
  }
  return enCache;
}
