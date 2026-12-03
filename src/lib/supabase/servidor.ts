// Cliente de Supabase con la sesión de la persona, para Server Components,
// Server Actions y Route Handlers. Respeta la RLS.
//
// Ojo con Cache Components: como lee cookies(), cualquier componente que lo use
// tiene que estar dentro de un <Suspense>, y NO se puede usar dentro de "use cache".
// Para datos públicos cacheables usá crearClientePublico() (./publico.ts).

import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, exigirConfiguracion } from "./config";

export async function crearClienteServidor() {
  exigirConfiguracion();
  const almacen = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return almacen.getAll();
      },
      setAll(cookiesNuevas) {
        try {
          cookiesNuevas.forEach(({ name, value, options }) =>
            almacen.set(name, value, options),
          );
        } catch {
          // En un Server Component no se pueden escribir cookies.
          // No pasa nada: el proxy (src/proxy.ts) ya refresca la sesión en cada pedido.
        }
      },
    },
  });
}
