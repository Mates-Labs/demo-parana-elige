// Fotos en el navegador: se achican y pasan a WebP antes de subir (≤ 2 MB),
// y se suben directo a Storage con la URL firmada que da el servidor.

import { prepararSubidaFoto } from "@/lib/acciones/participacion";
import { crearClienteNavegador } from "@/lib/supabase/navegador";

const PESO_MAXIMO = 2 * 1024 * 1024;
const TIPOS_ACEPTADOS = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export type FotoComprimida = { archivo: Blob; ancho: number; alto: number; vistaPrevia: string };

async function cargar(archivo: File): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(archivo, { imageOrientation: "from-image" });
    } catch {
      // Algunos formatos (HEIC en Chrome) no se pueden decodificar: probamos con <img>.
    }
  }
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function aBlob(lienzo: HTMLCanvasElement, tipo: string, calidad: number): Promise<Blob | null> {
  return new Promise((ok) => lienzo.toBlob(ok, tipo, calidad));
}

/** Achica a 1920 px de lado mayor y comprime a WebP (o JPG si el navegador no sabe WebP). */
export async function comprimirFoto(archivo: File): Promise<FotoComprimida> {
  if (archivo.type && !TIPOS_ACEPTADOS.includes(archivo.type)) {
    throw new Error("Elegí una foto JPG, PNG o WebP.");
  }
  if (archivo.size > 25 * 1024 * 1024) throw new Error("La foto es muy pesada (más de 25 MB). Probá con otra.");

  let imagen: ImageBitmap | HTMLImageElement;
  try {
    imagen = await cargar(archivo);
  } catch {
    throw new Error("No pudimos leer esa foto. Probá con una JPG o PNG.");
  }
  const anchoOriginal = "naturalWidth" in imagen ? imagen.naturalWidth : imagen.width;
  const altoOriginal = "naturalHeight" in imagen ? imagen.naturalHeight : imagen.height;

  let lado = 1920;
  for (let intento = 0; intento < 4; intento++) {
    const escala = Math.min(1, lado / Math.max(anchoOriginal, altoOriginal));
    const ancho = Math.round(anchoOriginal * escala);
    const alto = Math.round(altoOriginal * escala);
    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext("2d");
    if (!ctx) throw new Error("Tu navegador no pudo procesar la foto.");
    ctx.drawImage(imagen, 0, 0, ancho, alto);
    let blob = await aBlob(lienzo, "image/webp", 0.82);
    if (!blob || blob.type !== "image/webp") blob = await aBlob(lienzo, "image/jpeg", 0.85);
    if (blob && blob.size <= PESO_MAXIMO) {
      if ("close" in imagen) imagen.close();
      return { archivo: blob, ancho, alto, vistaPrevia: URL.createObjectURL(blob) };
    }
    lado = Math.round(lado * 0.75);
  }
  throw new Error("No pudimos achicar la foto a menos de 2 MB. Probá con otra.");
}

export type ResultadoSubida = { ok: true; ruta: string } | { ok: false; codigo: string; mensaje: string };

/** Pide la URL firmada y sube la foto comprimida a fotos-pendientes. */
export async function subirFoto(foto: FotoComprimida): Promise<ResultadoSubida> {
  const tipo = foto.archivo.type === "image/webp" ? "image/webp" : "image/jpeg";
  const preparada = await prepararSubidaFoto(tipo, foto.archivo.size);
  if (!preparada.ok) return { ok: false, codigo: preparada.codigo, mensaje: preparada.mensaje };
  const { bucket, ruta, token } = preparada.datos;
  const { error } = await crearClienteNavegador().storage.from(bucket).uploadToSignedUrl(ruta, token, foto.archivo, { contentType: tipo });
  if (error) return { ok: false, codigo: "error", mensaje: "No se pudo subir la foto. Revisá tu conexión y probá de nuevo." };
  return { ok: true, ruta };
}
