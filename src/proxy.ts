// Proxy (en Next.js 16 reemplaza a "middleware"): corre antes de cada pedido.
// 1. Refresca la sesión de Supabase.
// 2. Chequeo rápido: si alguien entra a /admin sin sesión, lo manda a /ingresar.
//    El control real del rol admin se hace en el layout de /admin (lib/auth.ts).

import { NextResponse, type NextRequest } from "next/server";
import { actualizarSesion } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { respuesta, usuarioId } = await actualizarSesion(request);

  if (request.nextUrl.pathname.startsWith("/admin") && !usuarioId) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/ingresar";
    destino.search = `?siguiente=${encodeURIComponent(request.nextUrl.pathname)}`;

    const redireccion = NextResponse.redirect(destino);
    // Conservar las cookies que se hayan refrescado.
    respuesta.cookies.getAll().forEach((cookie) => redireccion.cookies.set(cookie));
    return redireccion;
  }

  return respuesta;
}

export const config = {
  // Todo menos archivos estáticos, imágenes, las imágenes para compartir y los chequeos (salud, cron).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/og|api/salud|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
