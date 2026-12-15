// Archivos de Storage de una cuenta que se da de baja (solo servidor, con la clave secreta).
// Corre ANTES de eliminar_datos_usuario(). Se puede repetir: lo ya movido o borrado no se vuelve a tocar.

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BUCKET_FOTOS, BUCKET_FOTOS_PENDIENTES } from "@/lib/datos/mapeos";

const PAGINA = 100;
/** Tope de vueltas por carpeta (100 archivos cada una): evita un bucle si Storage no borra. */
const MAX_VUELTAS = 50;

type FilaFoto = {
  id: string;
  ruta: string;
  estado: string;
  origen: string;
  lugares: { estado: string; propuesto_por: string | null } | { estado: string; propuesto_por: string | null }[] | null;
};

/** ¿La ruta es un archivo del Storage? (las de /public o de otro dominio no se tocan). */
const enStorage = (ruta: string) => !ruta.startsWith("/") && !ruta.startsWith("https://");

/** Mismo criterio que eliminar_datos_usuario(): qué fotos siguen publicadas después de la baja. */
function seConserva(f: FilaFoto, usuarioId: string, conservarAprobadas: boolean): boolean {
  const lugar = Array.isArray(f.lugares) ? f.lugares[0] : f.lugares;
  if (!lugar || (lugar.estado === "pendiente" && lugar.propuesto_por === usuarioId)) return false;
  return f.origen === "admin" || f.origen === "licencia_libre" || (conservarAprobadas && f.estado === "aprobado");
}

/**
 * La ruta original empieza con el id de la persona y es visible en la URL pública: las fotos que
 * quedan se copian a "anonimas/<id de la foto>" antes de borrar su carpeta.
 */
async function anonimizarRuta(admin: SupabaseClient, foto: FilaFoto): Promise<void> {
  const extension = foto.ruta.slice(foto.ruta.lastIndexOf(".") + 1).toLowerCase();
  const destino = `anonimas/${foto.id}.${/^(webp|jpg|jpeg|png)$/.test(extension) ? extension : "webp"}`;
  const { error: errorCopia } = await admin.storage.from(BUCKET_FOTOS).copy(foto.ruta, destino);
  if (errorCopia && !/exists|duplicate/i.test(errorCopia.message)) {
    // El archivo ya no está: la fila no sirve y no puede frenar la baja.
    if (/not.?found/i.test(errorCopia.message)) {
      const { error } = await admin.from("fotos").delete().eq("id", foto.id);
      if (error) throw new Error(`No se pudo borrar la foto sin archivo: ${error.message}`);
      return;
    }
    throw new Error(`No se pudo copiar una foto: ${errorCopia.message}`);
  }
  const { error } = await admin.from("fotos").update({ ruta: destino }).eq("id", foto.id);
  if (error) throw new Error(`No se pudo actualizar una foto: ${error.message}`);
}

/** Borra todos los archivos de la carpeta "{usuario}/" de un bucket (incluye subidas nunca registradas). */
async function vaciarCarpeta(admin: SupabaseClient, bucket: string, usuarioId: string): Promise<number> {
  let borrados = 0;
  for (let vuelta = 0; vuelta < MAX_VUELTAS; vuelta++) {
    const { data, error } = await admin.storage.from(bucket).list(usuarioId, { limit: PAGINA });
    if (error) throw new Error(`No se pudo listar ${bucket}: ${error.message}`);
    if (!data || data.length === 0) return borrados;
    const { data: quitados, error: errorBorrar } = await admin.storage.from(bucket).remove(data.map((o) => `${usuarioId}/${o.name}`));
    if (errorBorrar) throw new Error(`No se pudieron borrar archivos de ${bucket}: ${errorBorrar.message}`);
    if (!quitados || quitados.length === 0) break;
    borrados += quitados.length;
  }
  throw new Error(`Quedaron archivos sin borrar en ${bucket}.`);
}

export async function borrarArchivosDeCuenta(admin: SupabaseClient, usuarioId: string, conservarAprobadas: boolean): Promise<number> {
  const filas: FilaFoto[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await admin
      .from("fotos")
      .select("id, ruta, estado, origen, lugares (estado, propuesto_por)")
      .eq("subida_por", usuarioId)
      .order("id")
      .range(desde, desde + PAGINA - 1);
    if (error) throw new Error(`No se pudieron leer las fotos: ${error.message}`);
    filas.push(...((data ?? []) as unknown as FilaFoto[]));
    if ((data ?? []).length < PAGINA) break;
  }

  const sueltas: string[] = [];
  for (const f of filas) {
    if (!enStorage(f.ruta)) continue;
    const propia = f.ruta.startsWith(`${usuarioId}/`);
    if (seConserva(f, usuarioId, conservarAprobadas)) {
      if (propia) await anonimizarRuta(admin, f);
    } else if (!propia) {
      // Fuera de su carpeta (p. ej. anonimizada en un intento anterior y ahora no se conserva).
      sueltas.push(f.ruta);
    }
  }

  let borrados = 0;
  if (sueltas.length > 0) {
    for (const bucket of [BUCKET_FOTOS, BUCKET_FOTOS_PENDIENTES]) {
      const { data, error } = await admin.storage.from(bucket).remove(sueltas);
      if (error) throw new Error(`No se pudieron borrar fotos de ${bucket}: ${error.message}`);
      borrados += data?.length ?? 0;
    }
  }
  borrados += await vaciarCarpeta(admin, BUCKET_FOTOS_PENDIENTES, usuarioId);
  borrados += await vaciarCarpeta(admin, BUCKET_FOTOS, usuarioId);
  return borrados;
}
