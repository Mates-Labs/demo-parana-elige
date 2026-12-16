// Proxy (en Next.js 16 reemplaza a "middleware"): corre antes de cada pedido.
// 1. Refresca la sesión de Supabase.
// 2. Chequeo rápido: si alguien entra a /admin sin sesión, lo manda a /ingresar.
//    El control real del rol admin se hace en el layout de /admin (lib/auth.ts).

import { NextResponse, type NextRequest } from "next/server";
import { existeSlug } from "@/lib/supabase/existe";
import { actualizarSesion } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // 404 real para rankings y fichas que no existen (la página ya sale con 200 al hacer streaming).
  const ruta = /^\/(ranking|lugar)\/([^/]+)\/?$/.exec(request.nextUrl.pathname);
  if (ruta) {
    let slug = ruta[2];
    try {
      slug = decodeURIComponent(slug);
    } catch {
      // slug mal codificado: no existe
    }
    if (!(await existeSlug(ruta[1] as "ranking" | "lugar", slug))) {
      const destino = request.nextUrl.clone();
      destino.pathname = "/no-encontrado-404";
      destino.search = "";
      return NextResponse.rewrite(destino, { status: 404 });
    }
  }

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
  // Todo menos archivos estáticos, imágenes, PWA (service worker, offline, manifest, íconos) y los
  // endpoints que no necesitan refrescar la sesión (og, historia, salud, cron, buscar, errores, reseñas, avisos).
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|sw\\.js|offline\\.html|manifest\\.webmanifest|manifest\\.json|manifest$|icons/|api/(?:og|salud|cron|buscar|errores|resenas|avisos|historia)(?:/|$)|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
