// Vuelta del login con Google.
// Supabase redirige acá con un "code" que cambiamos por la sesión (flujo PKCE),
// sincronizamos el rol con ADMIN_EMAILS y mandamos a la persona a donde estaba.

import type { NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { sincronizarRol } from "@/lib/admins";
import { redirigirInterno, rutaSegura } from "@/lib/rutas";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const codigo = searchParams.get("code");
  const siguiente = rutaSegura(searchParams.get("siguiente"));

  if (codigo) {
    try {
      const supabase = await crearClienteServidor();
      const { data, error } = await supabase.auth.exchangeCodeForSession(codigo);
      if (!error && data.user) {
        // Admin si el email (confirmado) está en ADMIN_EMAILS; si dejó de estar, vuelve a usuario.
        await sincronizarRol(data.user.id);
        return redirigirInterno(siguiente);
      }
      console.error("[auth/callback] No se pudo iniciar sesión:", error?.message);
    } catch (e) {
      console.error("[auth/callback] Error:", e instanceof Error ? e.message : e);
    }
  }

  return redirigirInterno(`/ingresar?${new URLSearchParams({ error: "1", siguiente })}`);
}
