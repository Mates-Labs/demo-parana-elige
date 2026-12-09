// Tarea diaria (Vercel Cron, ver vercel.json). Protegida con CRON_SECRET:
// Vercel envía "Authorization: Bearer <CRON_SECRET>" solo, si la variable está definida en el proyecto.
// Hace una consulta liviana con la clave secreta: mantiene activo el proyecto de Supabase (el plan
// gratis se pausa tras una semana sin actividad) y deja el resultado a la vista en los logs del cron.

import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { connection } from "next/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";

const SIN_CACHE = { "Cache-Control": "no-store" } as const;

function tokenValido(recibido: string | null, esperado: string): boolean {
  if (!recibido) return false;
  const a = Buffer.from(recibido);
  const b = Buffer.from(`Bearer ${esperado}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  await connection();

  const secreto = process.env.CRON_SECRET;
  if (!secreto) {
    // Sin secreto no se puede autenticar a nadie: se rechaza todo (nunca queda abierto).
    console.error("[api/cron/diario] Falta CRON_SECRET en las variables de entorno.");
    return Response.json({ ok: false, error: "CRON_SECRET no está configurado." }, { status: 500, headers: SIN_CACHE });
  }
  if (!tokenValido(request.headers.get("authorization"), secreto)) {
    return Response.json({ ok: false, error: "No autorizado." }, { status: 401, headers: SIN_CACHE });
  }

  try {
    const { error } = await crearClienteAdmin().from("temporadas").select("id").limit(1);
    if (error) {
      console.error("[api/cron/diario] La base respondió con error:", error.message);
      return Response.json({ ok: false, db: "error" }, { status: 500, headers: SIN_CACHE });
    }
    return Response.json({ ok: true, db: "up" }, { headers: SIN_CACHE });
  } catch (e) {
    // Incluye la falta de SUPABASE_SECRET_KEY: así el cron aparece en rojo en Vercel.
    console.error("[api/cron/diario] No se pudo consultar la base:", e instanceof Error ? e.message : e);
    return Response.json({ ok: false, db: "error" }, { status: 500, headers: SIN_CACHE });
  }
}
