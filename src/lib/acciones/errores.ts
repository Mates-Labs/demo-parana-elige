// Registro de errores de la app (solo servidor). Lo usan POST /api/errores (errores de navegador)
// e instrumentation.ts (errores de servidor). Sin PII: nunca usuario, IP, cookies ni user-agent;
// el mensaje se sanea (emails, UUID, tokens y números largos) y la ruta se guarda sin query y
// con los segmentos dinámicos reemplazados. La base vuelve a sanear (registrar_error).

import "server-only";
import { createHash } from "node:crypto";
import { crearClienteAdmin } from "@/lib/supabase/admin";

export type OrigenError = "cliente" | "servidor";

export const MAX_MENSAJE = 300;
export const MAX_RUTA = 200;
export const MAX_DIGEST = 40;

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const UUID = /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g;
const TOKEN = /[A-Za-z0-9_-]{32,}/g;
const NUMERO_LARGO = /[0-9]{5,}/g;
const CONTROL = /[\u0000-\u001F\u007F]/g;

/** Mensaje sin datos personales ni secretos, de una sola línea y de hasta 300 caracteres. */
export function sanearMensaje(valor: unknown): string {
  const texto = typeof valor === "string" ? valor : "";
  const limpio = texto
    .replace(CONTROL, " ")
    .replace(EMAIL, "<email>")
    .replace(UUID, "<id>")
    .replace(TOKEN, "<token>")
    .replace(NUMERO_LARGO, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_MENSAJE);
  return limpio || "(sin mensaje)";
}

/** Ruta sin query ni fragmento y con segmentos dinámicos genéricos: "/lugar/cafe-x?y=1" → "/lugar/:slug". */
export function normalizarRuta(valor: unknown): string {
  const texto = typeof valor === "string" ? valor : "";
  // Si llega una URL completa, se queda solo con el path.
  const sinOrigen = texto.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, "");
  const path = sinOrigen.split("#")[0].split("?")[0].replace(CONTROL, "").trim();
  if (!path.startsWith("/")) return "/";
  const partes = path
    .split("/")
    .map((parte, i, todas) => {
      if (parte === "") return parte;
      if (i === 2 && (todas[1] === "lugar" || todas[1] === "ranking")) return ":slug";
      return parte.replace(UUID, ":id").replace(NUMERO_LARGO, ":n").replace(TOKEN, ":token");
    });
  return (partes.join("/") || "/").slice(0, MAX_RUTA);
}

export function sanearDigest(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const limpio = valor.replace(/[^A-Za-z0-9_-]/g, "").slice(0, MAX_DIGEST);
  return limpio || null;
}

/** sha256 hex de origen | ruta normalizada | mensaje sin dígitos. La calcula el servidor, nunca el cliente. */
export function huellaError(origen: OrigenError, ruta: string, mensaje: string): string {
  return createHash("sha256").update(`${origen}|${ruta}|${mensaje.replace(/\d+/g, "")}`).digest("hex");
}

/**
 * Guarda un error con la clave secreta (registrar_error). Nunca lanza.
 * Devuelve true si se guardó o sumó, false si se descartó o falló.
 */
export async function registrarErrorApp(datos: {
  origen: OrigenError;
  mensaje: unknown;
  ruta: unknown;
  digest?: unknown;
}): Promise<boolean> {
  try {
    const mensaje = sanearMensaje(datos.mensaje);
    const ruta = normalizarRuta(datos.ruta);
    const { data, error } = await crearClienteAdmin().rpc("registrar_error", {
      p_huella: huellaError(datos.origen, ruta, mensaje),
      p_origen: datos.origen,
      p_mensaje: mensaje,
      p_ruta: ruta,
      p_digest: sanearDigest(datos.digest),
    });
    if (error) {
      console.error("[errores] registrar_error:", error.code, error.message);
      return false;
    }
    return data === true;
  } catch (e) {
    console.error("[errores] No se pudo registrar el error:", e instanceof Error ? e.message : e);
    return false;
  }
}
