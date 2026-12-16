// GUARDA DE SEGURIDAD de las pruebas que escriben datos (integración y e2e con sesión).
//
// Estas pruebas crean usuarios, votos y cupones con la clave secreta de Supabase. Por eso SOLO pueden correr
// contra una base LOCAL (la que levanta `supabase start`, en 127.0.0.1 o localhost). Si alguna dirección
// apunta a otro lado, se aborta con un error antes de abrir ninguna conexión: nunca se llega a escribir.
//
// Las variables llevan prefijo propio (SUPABASE_LOCAL_*) a propósito: así un .env.local con las claves reales
// de la web no puede colarse en las pruebas por accidente. En CI las completa `supabase status -o env`.
//   SUPABASE_LOCAL_URL                 http://127.0.0.1:54321
//   SUPABASE_LOCAL_PUBLISHABLE_KEY     clave publicable (o anon) de la base local
//   SUPABASE_LOCAL_SECRET_KEY          clave secreta (o service_role) de la base local
//   SUPABASE_LOCAL_DB_URL              postgresql://postgres:postgres@127.0.0.1:54322/postgres

const HOSTS_LOCALES: ReadonlySet<string> = new Set(["127.0.0.1", "localhost"]);

export type EntornoLocal = {
  url: string;
  publishableKey: string;
  secretKey: string;
  dbUrl: string;
};

/** Lanza un error si la dirección no es de esta máquina. Se compara el host ya interpretado (no el texto). */
export function exigirHostLocal(valor: string, rotulo: string): void {
  let host: string;
  try {
    host = new URL(valor).hostname;
  } catch {
    throw new Error(`[base-local] ${rotulo} no es una URL válida. Se aborta: estas pruebas escriben datos.`);
  }
  if (!HOSTS_LOCALES.has(host)) {
    throw new Error(
      `[base-local] ${rotulo} apunta a "${host}", que no es 127.0.0.1 ni localhost. Se aborta: estas pruebas escriben datos y solo corren contra Supabase local (supabase start).`,
    );
  }
}

/**
 * Lee el entorno local. Devuelve null si no está configurado (las pruebas se saltean con un aviso claro).
 * Si está configurado pero alguna dirección no es local, lanza error: nunca se sigue en silencio.
 */
export function cargarEntornoLocal(env: Record<string, string | undefined> = process.env): EntornoLocal | null {
  const url = env.SUPABASE_LOCAL_URL;
  const publishableKey = env.SUPABASE_LOCAL_PUBLISHABLE_KEY;
  const secretKey = env.SUPABASE_LOCAL_SECRET_KEY;
  const dbUrl = env.SUPABASE_LOCAL_DB_URL;
  if (!url && !publishableKey && !secretKey && !dbUrl) return null;

  const faltan = [
    ["SUPABASE_LOCAL_URL", url],
    ["SUPABASE_LOCAL_PUBLISHABLE_KEY", publishableKey],
    ["SUPABASE_LOCAL_SECRET_KEY", secretKey],
    ["SUPABASE_LOCAL_DB_URL", dbUrl],
  ]
    .filter(([, v]) => !v)
    .map(([n]) => n);
  if (faltan.length > 0) {
    throw new Error(`[base-local] Configuración incompleta: faltan ${faltan.join(", ")}. Ver tests/apoyo/base-local.ts.`);
  }

  exigirHostLocal(url as string, "SUPABASE_LOCAL_URL");
  exigirHostLocal(dbUrl as string, "SUPABASE_LOCAL_DB_URL");
  return { url: url as string, publishableKey: publishableKey as string, secretKey: secretKey as string, dbUrl: dbUrl as string };
}

/** Texto para el nombre de un `describe.skipIf`: dice por qué no corre y cómo habilitarlo. */
export const MOTIVO_SIN_BASE =
  "requiere Supabase local: `supabase start` y variables SUPABASE_LOCAL_* (ver tests/apoyo/base-local.ts)";
