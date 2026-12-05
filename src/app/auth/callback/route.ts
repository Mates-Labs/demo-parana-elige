// Vuelta del login con Google.
// Supabase redirige acá con un "code" que cambiamos por la sesión (flujo PKCE),
// sincronizamos el rol con ADMIN_EMAILS y mandamos a la persona a donde estaba.

import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { sincronizarRol } from "@/lib/admins";
import { rutaSegura } from "@/lib/rutas";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const codigo = searchParams.get("code");
  const siguiente = rutaSegura(searchParams.get("siguiente"));

  if (codigo) {
    try {
      const supabase = await crearClienteServidor();
      const { data, error } = await supabase.auth.exchangeCodeForSession(codigo);
      if (!error && data.user) {
        // Admin si el email (confirmado) está en ADMIN_EMAILS; si dejó de estar, vuelve a usuario.
        await sincronizarRol(data.user.id);
        return NextResponse.redirect(new URL(siguiente, origin));
      }
      console.error("[auth/callback] No se pudo iniciar sesión:", error?.message);
    } catch (e) {
      console.error("[auth/callback] Error:", e instanceof Error ? e.message : e);
    }
  }

  const destino = new URL("/ingresar", origin);
  destino.searchParams.set("error", "1");
  destino.searchParams.set("siguiente", siguiente);
  return NextResponse.redirect(destino);
}
