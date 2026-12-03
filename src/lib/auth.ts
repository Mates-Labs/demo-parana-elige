// Capa de acceso a la sesión (Data Access Layer).
// Toda verificación de "quién es" y "qué puede hacer" pasa por acá.

import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";

export type UsuarioActual = {
  id: string;
  nombre: string;
  avatarUrl: string | null;
  esAdmin: boolean;
};

/**
 * Devuelve la persona logueada o null.
 * React.cache evita repetir la consulta si varios componentes la piden en el mismo render.
 * Como lee cookies, los componentes que la usan van dentro de <Suspense>.
 */
export const obtenerUsuarioActual = cache(async (): Promise<UsuarioActual | null> => {
  if (!supabaseConfigurado()) return null;

  const supabase = await crearClienteServidor();
  // getClaims() valida la firma del JWT (no confía ciegamente en la cookie).
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("nombre, avatar_url, rol")
    .eq("id", claims.sub)
    .maybeSingle();

  const email = typeof claims.email === "string" ? claims.email : "";

  return {
    id: claims.sub,
    nombre: perfil?.nombre || email.split("@")[0] || "Vecino/a",
    avatarUrl: perfil?.avatar_url ?? null,
    esAdmin: perfil?.rol === "admin",
  };
});

/** Exige sesión iniciada; si no hay, manda a /ingresar y vuelve a `siguiente`. */
export async function requerirUsuario(siguiente = "/"): Promise<UsuarioActual> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) {
    redirect(`/ingresar?siguiente=${encodeURIComponent(siguiente)}`);
  }
  return usuario;
}

/** Exige rol admin. A quien no lo es le mostramos un 404 (no revelamos que existe el panel). */
export async function requerirAdmin(): Promise<UsuarioActual> {
  const usuario = await requerirUsuario("/admin");
  if (!usuario.esAdmin) {
    notFound();
  }
  return usuario;
}
