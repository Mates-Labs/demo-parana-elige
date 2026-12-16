// Foto de un lugar para la imagen de historias: elige una que se pueda redistribuir,
// arma su crédito y la convierte a JPEG (Satori no lee WebP).

import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { SUPABASE_URL } from "@/lib/supabase/config";
import type { Foto } from "@/lib/tipos";

const PESO_MAXIMO = 8 * 1024 * 1024;
const CARPETA_FOTOS = path.join(process.cwd(), "public", "fotos");

export type FotoElegida = { foto: Foto; credito: string | null };

/**
 * Las fotos subidas por personas quedan afuera: la licencia de los Términos cubre el sitio y las
 * vistas previas de links, no una imagen para publicar en otra red. Una foto de licencia libre sin
 * autor o sin licencia tampoco se usa (no se podría acreditar).
 */
export function elegirFotoHistoria(fotos: Foto[]): FotoElegida | null {
  for (const foto of fotos) {
    if (foto.deUsuario) continue;
    const libre = Boolean(foto.fuenteUrl || foto.licencia);
    if (!libre) return { foto, credito: foto.autor ? `Foto: ${foto.autor}` : null };
    if (!foto.autor || !foto.licencia) continue;
    const licencia = /^public domain$/i.test(foto.licencia) ? "Dominio público" : foto.licencia;
    const commons = foto.fuenteUrl?.startsWith("https://commons.wikimedia.org/") ? " · Wikimedia Commons" : "";
    return { foto, credito: `Foto: ${foto.autor} · ${licencia}${commons} (recortada)` };
  }
  return null;
}

/** Solo archivos de public/fotos, el Storage propio o Wikimedia Commons (nada de URL arbitrarias). */
async function leerOrigen(url: string): Promise<Buffer | null> {
  if (url.startsWith("/fotos/")) {
    const archivo = path.join(CARPETA_FOTOS, url.slice("/fotos/".length));
    if (!archivo.startsWith(CARPETA_FOTOS + path.sep)) return null;
    return readFile(archivo);
  }
  const destino = new URL(url);
  const propio = SUPABASE_URL ? new URL(SUPABASE_URL) : null;
  const delStorage = propio !== null && destino.origin === propio.origin && destino.pathname.startsWith("/storage/v1/object/public/");
  const deCommons = destino.origin === "https://upload.wikimedia.org";
  if (!delStorage && !deCommons) return null;

  const respuesta = await fetch(destino, { redirect: "error", signal: AbortSignal.timeout(5000), cache: "no-store" });
  if (!respuesta.ok || Number(respuesta.headers.get("content-length") ?? 0) > PESO_MAXIMO) return null;
  const datos = Buffer.from(await respuesta.arrayBuffer());
  return datos.byteLength > PESO_MAXIMO ? null : datos;
}

/** data: URI JPEG recortado a la medida pedida, o null si no se pudo (la imagen sale sin foto). */
export async function cargarFotoHistoria(url: string, ancho: number, alto: number): Promise<string | null> {
  try {
    const origen = await leerOrigen(url);
    if (!origen) return null;
    const jpeg = await sharp(origen).rotate().resize(ancho, alto, { fit: "cover", position: "centre" }).jpeg({ quality: 84 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch (e) {
    console.error("[og/foto-historia] No se pudo preparar la foto:", e instanceof Error ? e.message : e);
    return null;
  }
}
