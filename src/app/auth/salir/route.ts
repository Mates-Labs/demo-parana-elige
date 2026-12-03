// Cerrar sesión. Es POST (desde un <form>) para que no se pueda disparar con un link.

import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function POST(request: NextRequest) {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();

  // 303: después de un POST el navegador hace GET a la página de inicio.
  return NextResponse.redirect(new URL("/", request.nextUrl.origin), { status: 303 });
}
