// Tarea diaria (Vercel Cron, ver vercel.json). Protegida con CRON_SECRET:
// Vercel envía "Authorization: Bearer <CRON_SECRET>" solo, si la variable está definida en el proyecto.
// Con la clave secreta: (1) consulta liviana que mantiene activo el proyecto de Supabase (el plan
// gratis se pausa tras una semana sin actividad) y (2) aplica la retención de datos (aplicar_retencion:
// IP a 90 días, auditoría, reportes, errores a 14 días; lo que promete /privacidad §6). Responde con los
// conteos y deja el resultado a la vista en los logs del cron. (3) Envía los avisos por correo que
// quedaron en la cola (hasta 30, de a uno; apagado sin proveedor).

import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { connection } from "next/server";
import { despacharAvisos } from "@/lib/correo/despachar";
import { crearClienteAdmin } from "@/lib/supabase/admin";

export const maxDuration = 60;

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
    const admin = crearClienteAdmin();
    const { error } = await admin.from("temporadas").select("id").limit(1);
    if (error) {
      console.error("[api/cron/diario] La base respondió con error:", error.message);
      return Response.json({ ok: false, db: "error" }, { status: 500, headers: SIN_CACHE });
    }

    // Retención: si falla se informa (cron en rojo), pero el ping ya cumplió su función.
    const { data: retencion, error: errorRetencion } = await admin.rpc("aplicar_retencion");
    if (errorRetencion) {
      console.error("[api/cron/diario] aplicar_retencion falló:", errorRetencion.code, errorRetencion.message);
      return Response.json({ ok: false, db: "up", retencion: "error" }, { status: 500, headers: SIN_CACHE });
    }
    console.log("[api/cron/diario] retención aplicada:", JSON.stringify(retencion));

    // Nunca lanza: un problema de correo no pone el cron en rojo.
    const avisos = await despacharAvisos(30);

    // Aviso en el log si hay muchos errores sin revisar (no depende de la migración 13: es opcional).
    const { count } = await admin
      .from("errores_app")
      .select("id", { count: "exact", head: true })
      .is("visto_en", null)
      .gt("ultima_en", new Date(Date.now() - 24 * 3_600_000).toISOString());
    if ((count ?? 0) > 20) console.error(`[api/cron/diario] Hay ${count} errores nuevos sin revisar en /admin/errores.`);

    return Response.json({ ok: true, db: "up", retencion, avisos }, { headers: SIN_CACHE });
  } catch (e) {
    // Incluye la falta de SUPABASE_SECRET_KEY: así el cron aparece en rojo en Vercel.
    console.error("[api/cron/diario] No se pudo consultar la base:", e instanceof Error ? e.message : e);
    return Response.json({ ok: false, db: "error" }, { status: 500, headers: SIN_CACHE });
  }
}
