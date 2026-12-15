// Restaura el respaldo semanal (bucket privado "respaldos") con upserts, en orden de dependencias.
//
//   node --env-file=.env.local scripts/restaurar-respaldo.mjs                 simulación (por defecto)
//   node --env-file=.env.local scripts/restaurar-respaldo.mjs --aplicar       escribe en la base
//
// Las cuentas eliminadas (baja autogestionada) NO se restauran: se detectan por la auditoría (del
// respaldo y de la base actual) y porque su acceso ya no existe en Auth.
//
// Opciones:
//   --previo             usa respaldo-previo.json.gz en vez de respaldo-actual.json.gz
//   --archivo <ruta>     usa un .json.gz local (por ejemplo, uno copiado afuera) en vez de descargarlo
//   --tablas a,b,c       restaura solo esas tablas (respeta el orden del archivo)
//   --omitir-sin-auth    continúa aunque la mayoría de los perfiles no tenga cuenta en Auth
//
// Variables (del entorno, nunca en el código): NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY.
// Sin --aplicar NO se escribe nada: solo se lee el archivo y se compara con lo que hay en la base.
// Los upserts pisan las filas con la misma clave por el valor del respaldo y no borran nada.

import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";
import { ACCIONES_BAJA, filtrarCuentasEliminadas, idsEliminadosEnAuditoria } from "./filtrar-cuentas-eliminadas.mjs";

const args = process.argv.slice(2);
const aplicar = args.includes("--aplicar");
const usarPrevio = args.includes("--previo");
const valorDe = (nombre) => {
  const i = args.indexOf(nombre);
  return i >= 0 ? args[i + 1] : undefined;
};
const archivoLocal = valorDe("--archivo");
const soloTablas = valorDe("--tablas")?.split(",").map((t) => t.trim()).filter(Boolean);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const clave = process.env.SUPABASE_SECRET_KEY;
if (!url || !clave) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY en el entorno (usá --env-file=.env.local).");
  process.exit(1);
}
const admin = createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });

const nombreArchivo = usarPrevio ? "respaldo-previo.json.gz" : "respaldo-actual.json.gz";
let comprimido;
if (archivoLocal) {
  comprimido = await readFile(archivoLocal);
} else {
  const { data, error } = await admin.storage.from("respaldos").download(nombreArchivo);
  if (error || !data) {
    console.error(`No se pudo descargar ${nombreArchivo}: ${error?.message ?? "sin datos"}`);
    process.exit(1);
  }
  comprimido = Buffer.from(await data.arrayBuffer());
}

const respaldo = JSON.parse(gunzipSync(comprimido).toString("utf8"));
if (respaldo.version !== 1 || !Array.isArray(respaldo.orden) || typeof respaldo.tablas !== "object") {
  console.error("El archivo no tiene el formato esperado (version 1).");
  process.exit(1);
}

console.log(`Respaldo del ${respaldo.creado_en} (${(comprimido.length / 1024).toFixed(1)} KB comprimido).`);
console.log(aplicar ? "MODO APLICAR: se va a escribir en la base." : "SIMULACIÓN (--dry-run): no se escribe nada. Agregá --aplicar para restaurar.");
console.log("");

// Cuentas eliminadas: auditoría del respaldo + auditoría actual + perfiles cuyo acceso ya no existe.
// Si no se puede comprobar, se detiene: es preferible no restaurar a revivir datos borrados.
async function cuentasEliminadas() {
  const ids = idsEliminadosEnAuditoria(respaldo.tablas.auditoria?.filas);

  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await admin.from("auditoria").select("accion, entidad_id").in("accion", ACCIONES_BAJA).order("id").range(desde, desde + 999);
    if (error) throw new Error(`No se pudo leer la auditoría: ${error.message}`);
    for (const id of idsEliminadosEnAuditoria(data)) ids.add(id);
    if (data.length < 1000) break;
  }

  const enAuth = new Set();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`No se pudieron listar las cuentas de Auth: ${error.message}`);
    for (const u of data.users) enAuth.add(u.id);
    if (data.users.length < 1000) break;
  }
  const perfiles = respaldo.tablas.perfiles?.filas ?? [];
  const sinAuth = perfiles.filter((p) => !enAuth.has(p.id) && !ids.has(p.id));
  if (perfiles.length > 1 && sinAuth.length > perfiles.length / 2 && !args.includes("--omitir-sin-auth")) {
    throw new Error(
      `${sinAuth.length} de ${perfiles.length} perfiles no tienen cuenta en Auth. ¿Es otro proyecto? Creá primero las cuentas o repetí con --omitir-sin-auth.`,
    );
  }
  for (const p of sinAuth) ids.add(p.id);
  return ids;
}

let tablas;
try {
  const ids = await cuentasEliminadas();
  const filtrado = filtrarCuentasEliminadas(respaldo.tablas, ids);
  tablas = filtrado.tablas;
  console.log(`Cuentas eliminadas que se omiten: ${ids.size}.`);
  for (const [nombre, n] of Object.entries(filtrado.omitidas)) console.log(`  ${nombre}: ${n} filas fuera del respaldo`);
  console.log("");
} catch (e) {
  console.error(e?.message ?? e);
  process.exit(1);
}

const TAMANIO_LOTE = 500;
let hayErrores = false;

for (const tabla of respaldo.orden) {
  if (soloTablas && !soloTablas.includes(tabla)) continue;
  const def = tablas[tabla];
  if (!def) continue;
  const filas = def.filas;

  const { count, error: errorConteo } = await admin.from(tabla).select("*", { count: "exact", head: true });
  const enBase = errorConteo ? "?" : count;
  console.log(`${tabla.padEnd(20)} respaldo: ${String(filas.length).padStart(6)} filas · en la base ahora: ${enBase}`);
  if (!aplicar || filas.length === 0) continue;

  try {
    if (tabla === "auditoria") {
      // "id" es una identidad GENERATED ALWAYS: no se puede upsertar. Solo se repone si la tabla está vacía.
      if (count !== 0) {
        console.log("  → auditoria no está vacía: se omite (no hay forma de upsertar sin duplicar).");
        continue;
      }
      for (let i = 0; i < filas.length; i += TAMANIO_LOTE) {
        const lote = filas.slice(i, i + TAMANIO_LOTE).map((f) => Object.fromEntries(Object.entries(f).filter(([k]) => k !== "id")));
        const { error } = await admin.from(tabla).insert(lote);
        if (error) throw error;
      }
    } else {
      for (let i = 0; i < filas.length; i += TAMANIO_LOTE) {
        const { error } = await admin.from(tabla).upsert(filas.slice(i, i + TAMANIO_LOTE), { onConflict: def.clave.join(",") });
        if (error) throw error;
      }
    }
    console.log(`  → ${filas.length} filas restauradas.`);
  } catch (e) {
    hayErrores = true;
    console.error(`  → ERROR en ${tabla}: ${e?.message ?? e}`);
    console.error("    Se detiene acá para no restaurar tablas hijas sobre padres que faltan.");
    break;
  }
}

console.log("");
if (!aplicar) console.log("Simulación terminada. Revisá los números y, si están bien, repetí con --aplicar.");
else console.log(hayErrores ? "Terminó con errores (ver arriba)." : "Restauración terminada.");
if (aplicar) {
  console.log("Restaurar puede haber encolado avisos por correo. Antes de que corra el cron, en el SQL Editor:");
  console.log("  delete from public.avisos_correo where estado = 'pendiente';");
}
process.exit(hayErrores ? 1 : 0);
