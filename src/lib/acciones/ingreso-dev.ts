"use server";

// Ingreso SOLO PARA DESARROLLO: entra con cualquier email sin Google ni mail.
// Crea la cuenta (con email confirmado) en la base LOCAL si no existe y abre la
// sesión. Los emails de ADMIN_EMAILS quedan admin igual que con Google.
// Deshabilitado salvo que se cumpla ingresoDevHabilitado() (ver lib/ingreso-dev.ts).

import { redirect } from "next/navigation";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { ingresoDevHabilitado } from "@/lib/ingreso-dev";
import { sincronizarRol } from "@/lib/admins";
import { rutaSegura } from "@/lib/rutas";
import { fallo, type Fallo } from "@/lib/resultado";

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;

/**
 * Para <form action={...}> con useActionState: campos "email" y "siguiente".
 * Si sale bien redirige a `siguiente`; si no, devuelve un Fallo.
 */
export async function ingresarDev(_previo: Fallo | null, formData: FormData): Promise<Fallo | null> {
  if (!ingresoDevHabilitado()) return fallo("no_autorizado", "El ingreso de desarrollo está deshabilitado.");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const siguiente = rutaSegura(String(formData.get("siguiente") ?? "/"));
  if (!EMAIL.test(email)) return fallo("datos_invalidos", "Escribí un email válido.", { email: "Email inválido." });

  try {
    const admin = crearClienteAdmin();
    // Crear la cuenta si no existe (si ya existe, este paso falla y seguimos).
    const nombre = email.split("@")[0];
    await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name: nombre } });

    const { data: enlace, error: errorEnlace } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = enlace?.properties?.hashed_token;
    if (errorEnlace || !tokenHash) {
      console.error("[ingreso-dev] generateLink:", errorEnlace?.message);
      return fallo("error", "No se pudo generar el ingreso.");
    }

    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
    if (error || !data.user) {
      console.error("[ingreso-dev] verifyOtp:", error?.message);
      return fallo("error", "No se pudo iniciar la sesión.");
    }
    await sincronizarRol(data.user.id);
  } catch (e) {
    console.error("[ingreso-dev] Error:", e instanceof Error ? e.message : e);
    return fallo("error", "No se pudo iniciar la sesión.");
  }

  redirect(siguiente);
}
