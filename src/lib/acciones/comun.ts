// Utilidades compartidas por las Server Actions (solo servidor).

import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { obtenerUsuarioActual, type UsuarioActual } from "@/lib/auth";
import { supabaseConfigurado } from "@/lib/supabase/config";
export { abreviarNombre } from "@/lib/texto";
import { fallo, type CodigoErrorComun, type Fallo } from "@/lib/resultado";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function esUuid(valor: unknown): valor is string {
  return typeof valor === "string" && UUID.test(valor);
}

/**
 * Sesión para acciones: devuelve el usuario o un Fallo listo para retornar.
 * Por defecto exige además que haya aceptado los Términos vigentes y confirmado
 * ser mayor de 18 (`sin_consentimiento`) y que la cuenta no esté suspendida (`baneado`).
 * Solo `aceptarTerminos` pasa `exigirConsentimiento: false`.
 */
export async function usuarioParaAccion(
  opciones: { exigirConsentimiento?: boolean } = {},
): Promise<UsuarioActual | Fallo<"sin_sesion" | "sin_configurar" | "sin_consentimiento" | "baneado">> {
  if (!supabaseConfigurado()) return fallo("sin_configurar", "La web todavía no está conectada a la base de datos.");
  const usuario = await obtenerUsuarioActual();
  if (!usuario) return fallo("sin_sesion", "Iniciá sesión para continuar.");
  if (usuario.baneado) return fallo("baneado", "Tu cuenta está suspendida y no puede participar. Si creés que es un error, escribinos.");
  if ((opciones.exigirConsentimiento ?? true) && !usuario.consentimiento) {
    return fallo("sin_consentimiento", "Antes de seguir, aceptá los Términos y confirmá que tenés 18 años o más.");
  }
  return usuario;
}

/** Igual que usuarioParaAccion, pero además exige rol admin. */
export async function adminParaAccion(): Promise<
  UsuarioActual | Fallo<"sin_sesion" | "sin_configurar" | "sin_consentimiento" | "baneado" | "no_autorizado">
> {
  // Un admin no necesita haber aceptado los Términos para moderar.
  const usuario = await usuarioParaAccion({ exigirConsentimiento: false });
  if ("ok" in usuario) return usuario;
  if (!usuario.esAdmin) return fallo("no_autorizado", "No tenés permiso para hacer esto.");
  return usuario;
}

/**
 * Hash SHA-256 de la IP del pedido con la sal secreta IP_HASH_SALT.
 * Devuelve null si no hay sal o no se puede leer la IP (el voto igual se acepta,
 * pero sin control por IP; se loguea un aviso).
 */
export async function hashIpActual(): Promise<string | null> {
  const sal = process.env.IP_HASH_SALT;
  if (!sal) {
    console.warn("[acciones] Falta IP_HASH_SALT: el voto se guarda sin hash de IP.");
    return null;
  }
  const h = await headers();
  // Vercel / proxies: la primera IP de x-forwarded-for es la del cliente.
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip")?.trim() ||
    h.get("cf-connecting-ip")?.trim() ||
    "";
  if (!ip) return null;
  return createHash("sha256").update(`${ip}${sal}`).digest("hex");
}

/** Texto limpio: recorta, colapsa espacios y saca caracteres de control. */
export function limpiarTexto(valor: unknown, maximo: number): string {
  if (typeof valor !== "string") return "";
  return valor
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, maximo);
}

/** Texto opcional: null si queda vacío. */
export function textoOpcional(valor: unknown, maximo: number): string | null {
  const t = limpiarTexto(valor, maximo);
  return t.length > 0 ? t : null;
}

/** slug a partir de un nombre: "Café del Puerto" → "cafe-del-puerto". */
export function slugificar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ñ/g, "n")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Sufijo corto al azar para hacer único un slug. */
export function sufijoAzar(): string {
  return crypto.randomUUID().slice(0, 6);
}

/** Traduce un error de Postgres/PostgREST a un Fallo amable (sin filtrar detalles internos). */
export function falloBase(error: { code?: string; message?: string } | null, contexto: string): Fallo<CodigoErrorComun> {
  console.error(`[acciones] ${contexto}:`, error?.code, error?.message);
  if (error?.code === "42501") return fallo("no_autorizado", "No tenés permiso para hacer esto.");
  if (error?.code === "P0001" && error.message?.includes("pendientes")) {
    return fallo("limite", "Tenés demasiadas propuestas pendientes. Esperá a que las revisemos.");
  }
  if (error?.code === "P0001" && error.message?.includes("por día")) {
    // El texto lo escribe nuestro trigger (migración 10) y ya es apto para mostrar.
    return fallo("limite", error.message);
  }
  if (error?.code === "23505") return fallo("datos_invalidos", "Eso ya existe.");
  if (error?.code === "23514" || error?.code === "22P02") return fallo("datos_invalidos", "Hay datos con un formato inválido.");
  return fallo("error", "Algo salió mal. Probá de nuevo en un rato.");
}

/**
 * ¿Es una falla de infraestructura (red, base caída, Storage) y no algo atribuible a la persona?
 * Solo en ese caso se puede devolver un cupo diario. Son de la persona: 22xxx/23xxx (datos o restricciones),
 * 42501 (permisos) y P0001 (topes de nuestros triggers).
 */
export function esErrorDeInfraestructura(error: { code?: string } | null): boolean {
  const codigo = error?.code ?? "";
  return !(codigo.startsWith("22") || codigo.startsWith("23") || codigo === "42501" || codigo === "P0001");
}
