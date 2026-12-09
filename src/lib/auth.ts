// Capa de acceso a la sesión (Data Access Layer).
// Toda verificación de "quién es" y "qué puede hacer" pasa por acá.

import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { consentimientoVigente } from "@/lib/terminos";
import { esEmailAdmin, listaAdminsConfigurada, sincronizarRol } from "@/lib/admins";

export type UsuarioActual = {
  id: string;
  nombre: string;
  email: string;
  avatarUrl: string | null;
  esAdmin: boolean;
  /** Aceptó los Términos vigentes y confirmó ser mayor de 18. */
  consentimiento: boolean;
  /** Cuenta suspendida: no puede votar ni participar. */
  baneado: boolean;
};

/**
 * Devuelve la persona logueada o null.
 * React.cache evita repetir la consulta si varios componentes la piden en el mismo render.
 * Como lee cookies, los componentes que la usan van dentro de <Suspense>.
 *
 * Además mantiene el rol al día con ADMIN_EMAILS: si el email está (o dejó de
 * estar) en la lista y el rol de la base no coincide, lo corrige en el momento.
 * En el caso normal (coincide) no escribe nada.
 */
export const obtenerUsuarioActual = cache(async (): Promise<UsuarioActual | null> => {
  if (!supabaseConfigurado()) return null;

  // Sin try/catch alrededor de cookies(): en el prerender esa promesa se rechaza a
  // propósito (es la señal de "esto es dinámico") y no hay que tragársela.
  // Las llamadas a Supabase no lanzan: devuelven { error }.
  {
    const supabase = await crearClienteServidor();
    // getClaims() valida la firma del JWT (no confía ciegamente en la cookie).
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (!claims?.sub) return null;

    const { data: perfil } = await supabase
      .from("perfiles")
      .select("nombre, avatar_url, rol, terminos_aceptados_en, terminos_version, mayor_18_confirmado_en, baneado_en")
      .eq("id", claims.sub)
      .maybeSingle();

    const email = typeof claims.email === "string" ? claims.email : "";
    let rol: string | undefined = perfil?.rol;

    if (listaAdminsConfigurada()) {
      const debeSerAdmin = esEmailAdmin(email);
      if (!perfil || debeSerAdmin !== (rol === "admin")) {
        rol = (await sincronizarRol(claims.sub)) ?? rol;
      }
      // Con lista configurada, ser admin exige estar en la lista Y tener el rol en la base.
      rol = debeSerAdmin && rol === "admin" ? "admin" : "usuario";
    }

    return {
      id: claims.sub,
      nombre: perfil?.nombre || email.split("@")[0] || "Vecino/a",
      email,
      avatarUrl: perfil?.avatar_url ?? null,
      esAdmin: rol === "admin",
      consentimiento: perfil ? consentimientoVigente(perfil) : false,
      baneado: Boolean(perfil?.baneado_en),
    };
  }
});

/** Exige sesión iniciada; si no hay, manda a /ingresar y vuelve a `siguiente`. (Para páginas.) */
export async function requerirUsuario(siguiente = "/"): Promise<UsuarioActual> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) {
    redirect(`/ingresar?siguiente=${encodeURIComponent(siguiente)}`);
  }
  return usuario;
}

/** Exige rol admin. A quien no lo es le mostramos un 404 (no revelamos que existe el panel). (Para páginas.) */
export async function requerirAdmin(): Promise<UsuarioActual> {
  const usuario = await requerirUsuario("/admin");
  if (!usuario.esAdmin) {
    notFound();
  }
  return usuario;
}
