// Vuelta del login con Google.
// Supabase redirige acá con un "code" que cambiamos por la sesión (flujo PKCE)
// y después mandamos a la persona a donde estaba.

import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { rutaSegura } from "@/lib/rutas";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const codigo = searchParams.get("code");
  const siguiente = rutaSegura(searchParams.get("siguiente"));

  if (codigo) {
    const supabase = await crearClienteServidor();
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    if (!error) {
      return NextResponse.redirect(new URL(siguiente, origin));
    }
    console.error("[auth/callback] No se pudo iniciar sesión:", error.message);
  }

  const destino = new URL("/ingresar", origin);
  destino.searchParams.set("error", "1");
  destino.searchParams.set("siguiente", siguiente);
  return NextResponse.redirect(destino);
}
