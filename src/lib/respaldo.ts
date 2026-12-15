// Respaldo lógico de las tablas críticas (solo servidor). Lo usa /api/cron/respaldo.
// El archivo guarda su propio orden de restauración y las claves de conflicto de
// cada tabla, así scripts/restaurar-respaldo.mjs no depende de esta lista.

import "server-only";
import { gzipSync } from "node:zlib";
import type { SupabaseClient } from "@supabase/supabase-js";

export const BUCKET_RESPALDOS = "respaldos";
export const ARCHIVO_ACTUAL = "respaldo-actual.json.gz";
export const ARCHIVO_PREVIO = "respaldo-previo.json.gz";
/** Si el respaldo nuevo pesa menos que esta fracción del actual, se lo considera sospechoso. */
export const FRACCION_MINIMA = 0.5;

const PAGINA = 1000;

type DefTabla = {
  nombre: string;
  /** Columnas de la clave primaria (sirven para ordenar la paginación y para el upsert al restaurar). */
  clave: string[];
  /** Columnas a exportar; "*" = todas. Nunca incluir secretos ni hashes de IP. */
  columnas: string;
  /** Columnas de una migración que puede no estar aplicada: si faltan, se exporta sin ellas. */
  columnasNuevas?: string;
  /** Tabla de una migración que puede no estar aplicada: si no existe, queda vacía. */
  opcional?: boolean;
};

// Orden de dependencias (de padres a hijos): es el orden en que se restaura.
// No se exportan: votos_historial y resenas_internas (llevan hashes de IP), limites_tasa, alertas_votos
// y clics_lugar (se regeneran), ajustes_cupones (el interruptor), valoraciones_lugar (la recalcula un trigger), avisos_correo (cola de 30 días).
export const TABLAS: DefTabla[] = [
  { nombre: "secciones", clave: ["id"], columnas: "*" },
  { nombre: "categorias", clave: ["id"], columnas: "*" },
  { nombre: "temporadas", clave: ["id"], columnas: "*" },
  {
    nombre: "perfiles",
    clave: ["id"],
    // Lista explícita: si algún día se agrega una columna sensible, no entra sola.
    columnas: "id, nombre, avatar_url, rol, creado_en, terminos_aceptados_en, terminos_version, mayor_18_confirmado_en, baneado_en, baneado_motivo",
    // Sin esto, restaurar volvería a activar los avisos de quien los apagó.
    columnasNuevas: "avisos_correo",
  },
  // Lotes de anulación de votos (migración 21). Sin alerta_id: las alertas no se respaldan y la FK fallaría al restaurar.
  {
    nombre: "anulaciones_votos",
    clave: ["id"],
    columnas: "id, motivo, cantidad, creado_por, creado_en, revertida_por, revertida_en",
    opcional: true,
  },
  { nombre: "lugares", clave: ["id"], columnas: "*" },
  { nombre: "lugar_categorias", clave: ["lugar_id", "categoria_id"], columnas: "*" },
  { nombre: "horarios_lugar", clave: ["id"], columnas: "*" },
  { nombre: "lugar_responsables", clave: ["lugar_id", "usuario_id"], columnas: "*" },
  { nombre: "guardados", clave: ["usuario_id", "lugar_id"], columnas: "*", opcional: true },
  // Cupones (migración 22). Los ajustes (el interruptor cupones_activos) NO se respaldan: restaurar nunca los enciende.
  { nombre: "cupones", clave: ["id"], columnas: "*", opcional: true },
  {
    nombre: "cupon_codigos",
    clave: ["id"],
    // Sin "huella" (hash del correo): como los hashes de IP, no se respalda. Restaurar no reinicia los códigos entregados.
    columnas: "id, cupon_id, usuario_id, voto_id, codigo, estado, creado_en, usado_en, usado_por",
    opcional: true,
  },
  { nombre: "fotos", clave: ["id"], columnas: "*" },
  { nombre: "votos", clave: ["id"], columnas: "id, usuario_id, temporada_id, categoria_id, lugar_id, anulado, anulado_motivo, creado_en, actualizado_en",
    // Migración 21: estado de la anulación (si falta, se exporta sin estas columnas).
    columnasNuevas: "anulado_en, anulacion_id",
  },
  { nombre: "conteo_votos", clave: ["temporada_id", "categoria_id", "lugar_id"], columnas: "*" },
  { nombre: "resenas", clave: ["id"], columnas: "*" },
  { nombre: "reportes", clave: ["id"], columnas: "*" },
  {
    nombre: "solicitudes_lugar",
    clave: ["id"],
    // Lista explícita: sin "contacto" (teléfono o correo del reclamo; se anula a los 30 días de resolver).
    columnas: "id, lugar_id, usuario_id, tipo, relacion, mensaje, prueba, cambios, estado, nota_admin, resuelto_por, resuelto_en, creado_en",
  },
  { nombre: "auditoria", clave: ["id"], columnas: "*" },
  { nombre: "ajustes_antifraude", clave: ["id"], columnas: "*" },
  { nombre: "ajustes_resenas", clave: ["id"], columnas: "*" },
];

export type ArchivoRespaldo = {
  version: 1;
  creado_en: string;
  orden: string[];
  tablas: Record<string, { clave: string[]; filas: Record<string, unknown>[] }>;
};

export type ResultadoExportacion = {
  buffer: Buffer;
  /** Filas exportadas por tabla. */
  filas: Record<string, number>;
  totalFilas: number;
};

async function exportarTabla(admin: SupabaseClient, def: DefTabla): Promise<Record<string, unknown>[]> {
  const filas: Record<string, unknown>[] = [];
  let columnas = def.columnasNuevas ? `${def.columnas}, ${def.columnasNuevas}` : def.columnas;
  for (let desde = 0; ; desde += PAGINA) {
    let consulta = admin.from(def.nombre).select(columnas);
    for (const c of def.clave) consulta = consulta.order(c, { ascending: true });
    const { data, error } = await consulta.range(desde, desde + PAGINA - 1);
    if (error) {
      // 42703: falta la columna nueva. Se repite la misma página sin ella.
      if (error.code === "42703" && columnas !== def.columnas) {
        columnas = def.columnas;
        desde -= PAGINA;
        continue;
      }
      if (def.opcional && (error.code === "PGRST205" || error.code === "42P01")) return [];
      throw new Error(`No se pudo leer ${def.nombre}: ${error.message}`);
    }
    const pagina = (data ?? []) as unknown as Record<string, unknown>[];
    filas.push(...pagina);
    if (pagina.length < PAGINA) break;
  }
  return filas;
}

/** Lee las tablas críticas (de a 1000 filas) y arma un único JSON comprimido con gzip. */
export async function exportarRespaldo(admin: SupabaseClient): Promise<ResultadoExportacion> {
  const archivo: ArchivoRespaldo = { version: 1, creado_en: new Date().toISOString(), orden: TABLAS.map((t) => t.nombre), tablas: {} };
  const filas: Record<string, number> = {};
  let totalFilas = 0;
  for (const def of TABLAS) {
    const datos = await exportarTabla(admin, def);
    archivo.tablas[def.nombre] = { clave: def.clave, filas: datos };
    filas[def.nombre] = datos.length;
    totalFilas += datos.length;
  }
  return { buffer: gzipSync(Buffer.from(JSON.stringify(archivo), "utf8"), { level: 9 }), filas, totalFilas };
}

/** Peso en bytes de un archivo del bucket, o null si no existe. */
export async function pesoArchivo(admin: SupabaseClient, nombre: string): Promise<number | null> {
  const { data, error } = await admin.storage.from(BUCKET_RESPALDOS).list("", { search: nombre, limit: 10 });
  if (error) throw new Error(`No se pudo consultar el bucket de respaldos: ${error.message}`);
  const objeto = data?.find((o) => o.name === nombre);
  const peso = (objeto?.metadata as { size?: number } | null | undefined)?.size;
  return objeto ? Number(peso ?? 0) : null;
}

export async function subirArchivo(admin: SupabaseClient, nombre: string, contenido: Buffer): Promise<void> {
  const { error } = await admin.storage.from(BUCKET_RESPALDOS).upload(nombre, contenido, { contentType: "application/gzip", upsert: true, cacheControl: "0" });
  if (error) throw new Error(`No se pudo subir ${nombre}: ${error.message}`);
}
