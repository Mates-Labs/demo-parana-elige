// Refresca la sesión de Supabase en cada pedido (lo llama src/proxy.ts).
// Los tokens de acceso vencen cada ~1 hora: acá se renuevan y se reescriben las cookies.

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseConfigurado } from "./config";

type ResultadoSesion = {
  respuesta: NextResponse;
  usuarioId: string | null;
};

export async function actualizarSesion(request: NextRequest): Promise<ResultadoSesion> {
  let respuesta = NextResponse.next({ request });

  // Sin Supabase configurado o sin cookies de sesión no hay nada que refrescar.
  // Así las visitas anónimas (la mayoría) no hacen ningún llamado extra.
  const tieneSesion = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!supabaseConfigurado() || !tieneSesion) {
    return { respuesta, usuarioId: null };
  }

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesNuevas, encabezados) {
        cookiesNuevas.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        cookiesNuevas.forEach(({ name, value, options }) =>
          respuesta.cookies.set(name, value, options),
        );
        // Evita que una CDN cachee una respuesta con la sesión de otra persona.
        Object.entries(encabezados).forEach(([clave, valor]) =>
          respuesta.headers.set(clave, valor),
        );
      },
    },
  });

  // Importante: no meter código entre createServerClient y getClaims().
  const { data } = await supabase.auth.getClaims();
  const usuarioId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;

  return { respuesta, usuarioId };
}
