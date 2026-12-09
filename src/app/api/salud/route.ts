// Chequeo de salud: 200 { ok: true } si la base responde. Lo usan monitores y el keep-alive.
// Consulta liviana con la clave pública (sin sesión): lee la temporada activa, que es pública.

import { connection } from "next/server";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/supabase/config";

const SIN_CACHE = { "Cache-Control": "no-store" } as const;

export async function GET() {
  // Fuerza ejecución en cada pedido (con Cache Components, un GET sin datos dinámicos se prerenderiza en el build).
  await connection();

  if (!supabaseConfigurado()) {
    return Response.json({ ok: false, error: "Supabase no está configurado en este entorno." }, { status: 503, headers: SIN_CACHE });
  }
  try {
    const { error } = await crearClientePublico().from("temporadas").select("id").limit(1);
    if (error) {
      console.error("[api/salud] La base respondió con error:", error.message);
      return Response.json({ ok: false, error: "La base de datos respondió con un error." }, { status: 503, headers: SIN_CACHE });
    }
    return Response.json({ ok: true }, { headers: SIN_CACHE });
  } catch (e) {
    console.error("[api/salud] No se pudo consultar la base:", e instanceof Error ? e.message : e);
    return Response.json({ ok: false, error: "No se pudo consultar la base de datos." }, { status: 503, headers: SIN_CACHE });
  }
}
