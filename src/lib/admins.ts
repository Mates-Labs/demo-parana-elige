// Admins por email (variable de servidor ADMIN_EMAILS, separada por comas).
//
// Regla:
//   • Si ADMIN_EMAILS tiene al menos un email, ES la fuente de verdad:
//       email confirmado en la lista  → rol 'admin'
//       admin cuyo email ya no está   → vuelve a 'usuario'
//   • Si ADMIN_EMAILS está vacía o no existe, no se toca nada (el rol queda como
//     esté en la base; se puede asignar a mano con SQL, ver README).
// La escritura usa el cliente admin del servidor: el trigger perfiles_proteger_rol
// sigue impidiendo que un cliente (navegador) se auto-asigne admin.

import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";

function normalizar(email: string): string {
  return email.trim().toLowerCase();
}

/** Lista de emails admin (en minúsculas). Vacía si la variable no está cargada. */
export function emailsAdmin(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map(normalizar)
    .filter((e) => e.length > 3 && e.includes("@"));
}

/** ¿La lista de admins está configurada? */
export function listaAdminsConfigurada(): boolean {
  return emailsAdmin().length > 0;
}

export function esEmailAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  return emailsAdmin().includes(normalizar(email));
}

/**
 * Sincroniza el rol de una cuenta con ADMIN_EMAILS. Devuelve el rol final, o
 * null si no se pudo sincronizar (sin lista, sin clave secreta o error).
 * Solo confía en emails CONFIRMADOS (lee la cuenta con la clave secreta).
 */
export async function sincronizarRol(usuarioId: string): Promise<"admin" | "usuario" | null> {
  if (!listaAdminsConfigurada() || !process.env.SUPABASE_SECRET_KEY) return null;

  try {
    const admin = crearClienteAdmin();
    const { data, error } = await admin.auth.admin.getUserById(usuarioId);
    if (error || !data.user) {
      console.error("[admins] No se pudo leer la cuenta:", error?.message);
      return null;
    }
    const usuario = data.user;
    const debeSerAdmin = Boolean(usuario.email_confirmed_at) && esEmailAdmin(usuario.email);
    const rol = debeSerAdmin ? "admin" : "usuario";

    const { data: perfil, error: errorPerfil } = await admin
      .from("perfiles")
      .select("rol")
      .eq("id", usuarioId)
      .maybeSingle();
    if (errorPerfil) {
      console.error("[admins] No se pudo leer el perfil:", errorPerfil.message);
      return null;
    }

    if (!perfil) {
      // El trigger al_crear_usuario debería haberlo creado; por las dudas lo creamos.
      const meta = usuario.user_metadata ?? {};
      const { error: errorInsert } = await admin.from("perfiles").insert({
        id: usuarioId,
        nombre: (meta.full_name as string | undefined) ?? (meta.name as string | undefined) ?? null,
        avatar_url: (meta.avatar_url as string | undefined) ?? (meta.picture as string | undefined) ?? null,
        rol,
      });
      if (errorInsert) {
        console.error("[admins] No se pudo crear el perfil:", errorInsert.message);
        return null;
      }
      return rol;
    }

    if (perfil.rol !== rol) {
      const { error: errorUpdate } = await admin.from("perfiles").update({ rol }).eq("id", usuarioId);
      if (errorUpdate) {
        console.error("[admins] No se pudo actualizar el rol:", errorUpdate.message);
        return null;
      }
    }
    return rol;
  } catch (e) {
    console.error("[admins] Error sincronizando el rol:", e instanceof Error ? e.message : e);
    return null;
  }
}
