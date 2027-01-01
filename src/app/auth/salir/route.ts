// Cerrar sesión. Es POST (desde un <form>) para que no se pueda disparar con un link.

import { redirigirInterno } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function POST() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();

  // 303: después de un POST el navegador hace GET a la página de inicio.
  return redirigirInterno("/", 303);
}
