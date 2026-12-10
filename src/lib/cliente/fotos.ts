// Fotos en el navegador: se recortan a 4:3 (el marco de la ficha), se achican a
// 1280 px de lado mayor y se comprimen a WebP (JPEG si el navegador no sabe
// codificar WebP) hasta quedar en ~150 KB, ANTES de subir. También se calcula el
// SHA-256 para detectar duplicados. Re-codificar con canvas descarta el EXIF (GPS incluido).
// El servidor vuelve a validar todo: esto es comodidad y ahorro de datos, no seguridad.

import { prepararSubidaFoto, subirFotoLugar } from "@/lib/acciones/participacion";
import { crearClienteNavegador } from "@/lib/supabase/navegador";
import { CALIDAD_WEBP, LADO_MAYOR, PESO_MAX_ORIGINAL, PESO_MAX_SUBIDA, PESO_OBJETIVO, type TipoSubida } from "@/lib/validacion/foto";

/** Relación del marco de la ficha (ancho / alto). */
const PROPORCION = 4 / 3;

export type FotoCargada = { imagen: ImageBitmap | HTMLImageElement; ancho: number; alto: number };

export type FotoLista = {
  archivo: Blob;
  tipo: TipoSubida;
  ancho: number;
  alto: number;
  sha256: string;
};

export class ErrorFoto extends Error {}

function esImagen(archivo: File): boolean {
  if (archivo.type) return archivo.type.startsWith("image/");
  return /\.(jpe?g|png|webp|heic|heif)$/i.test(archivo.name);
}

/** Decodifica el archivo (con la orientación del EXIF aplicada). Rechaza lo que no sea una imagen o pese de más. */
export async function cargarFoto(archivo: File): Promise<FotoCargada> {
  if (!esImagen(archivo)) throw new ErrorFoto("Elegí una foto (JPG, PNG o WebP).");
  if (archivo.size > PESO_MAX_ORIGINAL) throw new ErrorFoto("La foto es muy pesada (más de 12 MB). Probá con otra.");
  if (archivo.size === 0) throw new ErrorFoto("El archivo está vacío.");

  if ("createImageBitmap" in window) {
    try {
      const imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
      return { imagen, ancho: imagen.width, alto: imagen.height };
    } catch {
      // Formato que createImageBitmap no decodifica: probamos con <img>.
    }
  }
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { imagen: img, ancho: img.naturalWidth, alto: img.naturalHeight };
  } catch {
    throw new ErrorFoto("No pudimos leer esa foto. Probá con una JPG o PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function liberarFoto(foto: FotoCargada): void {
  if ("close" in foto.imagen) foto.imagen.close();
}

/** Zona de la foto original que queda: centrada en el eje que sobra, desplazable con `foco` (0 a 1). */
function zonaRecorte(foto: FotoCargada, foco: number): { x: number; y: number; ancho: number; alto: number } {
  const proporcionOriginal = foto.ancho / foto.alto;
  let ancho = foto.ancho;
  let alto = foto.alto;
  if (proporcionOriginal > PROPORCION) ancho = Math.round(foto.alto * PROPORCION);
  else alto = Math.round(foto.ancho / PROPORCION);
  const f = Math.min(1, Math.max(0, foco));
  return { x: Math.round((foto.ancho - ancho) * f), y: Math.round((foto.alto - alto) * f), ancho, alto };
}

/** ¿Se recorta algo? (y en qué sentido, para ofrecer el control de encuadre) */
export function ejeDeRecorte(foto: FotoCargada): "horizontal" | "vertical" | null {
  const p = foto.ancho / foto.alto;
  if (Math.abs(p - PROPORCION) < 0.01) return null;
  return p > PROPORCION ? "horizontal" : "vertical";
}

/** Dibuja el recorte, ya achicado, sobre un lienzo. */
export function dibujarRecorte(foto: FotoCargada, foco: number, lienzo: HTMLCanvasElement, ladoMayor: number): void {
  const z = zonaRecorte(foto, foco);
  const escala = Math.min(1, ladoMayor / Math.max(z.ancho, z.alto));
  lienzo.width = Math.max(1, Math.round(z.ancho * escala));
  lienzo.height = Math.max(1, Math.round(z.alto * escala));
  const ctx = lienzo.getContext("2d");
  if (!ctx) throw new ErrorFoto("Tu navegador no pudo procesar la foto.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(foto.imagen, z.x, z.y, z.ancho, z.alto, 0, 0, lienzo.width, lienzo.height);
}

function aBlob(lienzo: HTMLCanvasElement, tipo: string, calidad: number): Promise<Blob | null> {
  return new Promise((ok) => lienzo.toBlob(ok, tipo, calidad));
}

async function sha256Hex(blob: Blob): Promise<string> {
  const huella = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(huella), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Recorta, achica y comprime. Prueba bajar la calidad y después el tamaño hasta
 * llegar al objetivo (~150 KB); si ni así entra en el tope de 300 KB, avisa.
 */
export async function prepararFoto(foto: FotoCargada, foco: number): Promise<FotoLista> {
  const lienzo = document.createElement("canvas");
  let lado = LADO_MAYOR;
  let mejor: { blob: Blob; ancho: number; alto: number } | null = null;

  for (let ronda = 0; ronda < 4; ronda++) {
    dibujarRecorte(foto, foco, lienzo, lado);
    for (const calidad of [CALIDAD_WEBP, 0.7, 0.62, 0.54]) {
      let blob = await aBlob(lienzo, "image/webp", calidad);
      // Safari no codifica WebP: devuelve PNG. En ese caso se usa JPEG.
      if (!blob || blob.type !== "image/webp") blob = await aBlob(lienzo, "image/jpeg", calidad);
      if (!blob) throw new ErrorFoto("Tu navegador no pudo procesar la foto.");
      if (!mejor || blob.size < mejor.blob.size) mejor = { blob, ancho: lienzo.width, alto: lienzo.height };
      if (blob.size <= PESO_OBJETIVO) {
        return await armar(blob, lienzo.width, lienzo.height);
      }
    }
    lado = Math.round(lado * 0.85);
  }
  if (mejor && mejor.blob.size <= PESO_MAX_SUBIDA) return armar(mejor.blob, mejor.ancho, mejor.alto);
  throw new ErrorFoto("No pudimos achicar la foto lo suficiente. Probá con otra.");
}

async function armar(blob: Blob, ancho: number, alto: number): Promise<FotoLista> {
  const tipo: TipoSubida = blob.type === "image/webp" ? "image/webp" : "image/jpeg";
  return { archivo: blob, tipo, ancho, alto, sha256: await sha256Hex(blob) };
}

export type ResultadoSubida = { ok: true } | { ok: false; codigo: string; mensaje: string };

/** Pide la URL firmada (el servidor aplica los límites), sube el archivo y registra la foto como pendiente. */
export async function subirFoto(lugarId: string, foto: FotoLista): Promise<ResultadoSubida> {
  const preparada = await prepararSubidaFoto({ lugarId, tipo: foto.tipo, pesoBytes: foto.archivo.size, sha256: foto.sha256 });
  if (!preparada.ok) return { ok: false, codigo: preparada.codigo, mensaje: preparada.mensaje };
  const { bucket, ruta, token } = preparada.datos;

  const { error } = await crearClienteNavegador().storage.from(bucket).uploadToSignedUrl(ruta, token, foto.archivo, { contentType: foto.tipo });
  if (error) return { ok: false, codigo: "error", mensaje: "No se pudo subir la foto. Revisá tu conexión y probá de nuevo." };

  const registrada = await subirFotoLugar(lugarId, { ruta, ancho: foto.ancho, alto: foto.alto, sha256: foto.sha256 });
  if (!registrada.ok) return { ok: false, codigo: registrada.codigo, mensaje: registrada.mensaje };
  return { ok: true };
}
