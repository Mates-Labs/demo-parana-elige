// Usuarios de prueba y sesiones, sin tocar la aplicación: no existe ninguna puerta de ingreso especial en el
// código de producción. Se crea la cuenta con la clave secreta de la base LOCAL, se inicia sesión con
// signInWithPassword y, para el navegador, se arman las mismas cookies que escribe @supabase/ssr.

import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { exigirHostLocal, type EntornoLocal } from "./base-local";
import { VERSION_TERMINOS } from "../../src/lib/terminos";

export type UsuarioPrueba = { id: string; correo: string; clave: string };

type OpcionesUsuario = {
  /** Acepta los Términos y confirma +18 (necesario para votar). Por defecto sí. */
  consentimiento?: boolean;
  rol?: "usuario" | "admin";
  /** Antigüedad simulada de la cuenta (para los controles de "cuenta nueva"). Por defecto: recién creada. */
  antiguedadHoras?: number;
};

const SIN_PERSISTENCIA = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } } as const;

export function clienteServicio(entorno: EntornoLocal): SupabaseClient {
  exigirHostLocal(entorno.url, "SUPABASE_LOCAL_URL");
  return createClient(entorno.url, entorno.secretKey, SIN_PERSISTENCIA);
}

export function clienteAnonimo(entorno: EntornoLocal): SupabaseClient {
  exigirHostLocal(entorno.url, "SUPABASE_LOCAL_URL");
  return createClient(entorno.url, entorno.publishableKey, SIN_PERSISTENCIA);
}

/** Crea una cuenta confirmada con perfil (lo crea el trigger de auth.users). */
export async function crearUsuarioPrueba(entorno: EntornoLocal, opciones: OpcionesUsuario = {}): Promise<UsuarioPrueba> {
  const servicio = clienteServicio(entorno);
  const correo = `prueba-${randomUUID()}@parana-elige.test`;
  const clave = `Clave-${randomUUID()}`;
  const { data, error } = await servicio.auth.admin.createUser({
    email: correo,
    password: clave,
    email_confirm: true,
    user_metadata: { full_name: "Usuario de Prueba" },
  });
  if (error || !data.user) throw new Error(`No se pudo crear el usuario de prueba: ${error?.message ?? "sin datos"}`);
  const id = data.user.id;

  const ahora = new Date().toISOString();
  const cambios: Record<string, unknown> = {};
  if (opciones.consentimiento !== false) {
    cambios.terminos_aceptados_en = ahora;
    cambios.terminos_version = VERSION_TERMINOS;
    cambios.mayor_18_confirmado_en = ahora;
  }
  if (opciones.rol === "admin") cambios.rol = "admin";
  if (opciones.antiguedadHoras !== undefined) {
    cambios.creado_en = new Date(Date.now() - opciones.antiguedadHoras * 3_600_000).toISOString();
  }
  if (Object.keys(cambios).length > 0) {
    const { error: errorPerfil } = await servicio.from("perfiles").update(cambios).eq("id", id);
    if (errorPerfil) throw new Error(`No se pudo preparar el perfil de prueba: ${errorPerfil.message}`);
  }
  return { id, correo, clave };
}

export async function eliminarUsuarioPrueba(entorno: EntornoLocal, id: string): Promise<void> {
  await clienteServicio(entorno).auth.admin.deleteUser(id);
}

/** Cliente con la sesión de la persona (rol "authenticated"): lo que vería la web con su cookie. */
export async function clienteConSesion(entorno: EntornoLocal, usuario: UsuarioPrueba): Promise<SupabaseClient> {
  const cliente = clienteAnonimo(entorno);
  const { error } = await cliente.auth.signInWithPassword({ email: usuario.correo, password: usuario.clave });
  if (error) throw new Error(`No se pudo iniciar sesión con el usuario de prueba: ${error.message}`);
  return cliente;
}

export type CookiePlaywright = { name: string; value: string; url: string };

/**
 * Cookies de sesión para `context.addCookies()`. Se generan con @supabase/ssr y un almacén en memoria, así que
 * el nombre (sb-<host>-auth-token), el formato y el troceado son exactamente los que lee la web.
 */
export async function cookiesDeSesion(entorno: EntornoLocal, usuario: UsuarioPrueba, urlApp: string): Promise<CookiePlaywright[]> {
  exigirHostLocal(entorno.url, "SUPABASE_LOCAL_URL");
  exigirHostLocal(urlApp, "la URL de la aplicación");
  const almacen = new Map<string, string>();
  const cliente = createServerClient(entorno.url, entorno.publishableKey, {
    cookies: {
      getAll: () => [...almacen].map(([name, value]) => ({ name, value })),
      setAll: (nuevas) => {
        for (const { name, value } of nuevas) {
          if (value) almacen.set(name, value);
          else almacen.delete(name);
        }
      },
    },
  });
  const { error } = await cliente.auth.signInWithPassword({ email: usuario.correo, password: usuario.clave });
  if (error) throw new Error(`No se pudo iniciar sesión con el usuario de prueba: ${error.message}`);
  return [...almacen].map(([name, value]) => ({ name, value, url: urlApp }));
}
