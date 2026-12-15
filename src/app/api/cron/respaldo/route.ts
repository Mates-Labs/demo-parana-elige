// Respaldo semanal (Vercel Cron, ver vercel.json). Protegida con CRON_SECRET igual
// que /api/cron/diario: Vercel manda "Authorization: Bearer <CRON_SECRET>" solo.
//
// Exporta las tablas críticas con la clave secreta, las junta en UN JSON comprimido
// con gzip y lo sube al bucket privado "respaldos" con nombre fijo, reemplazando el
// anterior (así nunca ocupa más de dos archivos). Es un respaldo LÓGICO dentro del
// mismo proyecto de Supabase: protege de borrados accidentales, no de perder el
// proyecto (ver docs/respaldo.md).
//
// Defensa contra respaldos malos: si el nuevo está vacío no se sube nada; si pesa menos
// de la mitad del actual, el actual se conserva y el nuevo queda aparte como
// respaldo-previo.json.gz (la respuesta es 500 para que el cron se vea en rojo).
// Con ?forzar=1 se acepta igual (por ejemplo, tras una limpieza grande a propósito).

import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { connection } from "next/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { limpiarFotosHuerfanas } from "@/lib/limpieza-fotos";
import { ARCHIVO_ACTUAL, ARCHIVO_PREVIO, BUCKET_RESPALDOS, FRACCION_MINIMA, exportarRespaldo, pesoArchivo, subirArchivo } from "@/lib/respaldo";

/** Segundos. El plan Hobby de Vercel admite hasta 60; con unos miles de filas sobra. */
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
    console.error("[api/cron/respaldo] Falta CRON_SECRET en las variables de entorno.");
    return Response.json({ ok: false, error: "CRON_SECRET no está configurado." }, { status: 500, headers: SIN_CACHE });
  }
  if (!tokenValido(request.headers.get("authorization"), secreto)) {
    return Response.json({ ok: false, error: "No autorizado." }, { status: 401, headers: SIN_CACHE });
  }

  const forzar = request.nextUrl.searchParams.get("forzar") === "1";

  try {
    const admin = crearClienteAdmin();
    const { buffer, filas, totalFilas } = await exportarRespaldo(admin);

    // Un respaldo sin lugares ni categorías es un respaldo de una base rota o vacía.
    if (totalFilas === 0 || (filas.lugares ?? 0) === 0 || (filas.categorias ?? 0) === 0) {
      console.error("[api/cron/respaldo] El respaldo salió vacío: no se sube.", filas);
      return Response.json({ ok: false, error: "El respaldo está vacío; se conservó el anterior.", filas }, { status: 500, headers: SIN_CACHE });
    }

    const pesoActual = await pesoArchivo(admin, ARCHIVO_ACTUAL);
    const sospechoso = !forzar && pesoActual !== null && pesoActual > 0 && buffer.length < pesoActual * FRACCION_MINIMA;

    if (sospechoso) {
      // Se conserva el actual (bueno) y el nuevo se guarda aparte para revisarlo.
      await subirArchivo(admin, ARCHIVO_PREVIO, buffer);
      console.error(`[api/cron/respaldo] Respaldo sospechoso: ${buffer.length} B contra ${pesoActual} B. Se conservó el actual.`);
      return Response.json(
        { ok: false, error: "El respaldo nuevo es mucho más chico que el actual; se conservó el actual.", bytes: buffer.length, bytesActual: pesoActual, archivo: ARCHIVO_PREVIO, filas },
        { status: 500, headers: SIN_CACHE },
      );
    }

    await subirArchivo(admin, ARCHIVO_ACTUAL, buffer);

    // Con un respaldo bueno, el "previo" (un sospechoso viejo) ya no sirve. Además puede tener datos
    // de cuentas que después se eliminaron: no se guarda más de lo que promete /privacidad.
    const { error: errorPrevio } = await admin.storage.from(BUCKET_RESPALDOS).remove([ARCHIVO_PREVIO]);
    if (errorPrevio) console.error("[api/cron/respaldo] No se pudo borrar el respaldo previo:", errorPrevio.message);

    // Aprovecha la corrida semanal para soltar archivos que nadie va a usar. Si falla, el respaldo ya está hecho.
    let huerfanas: { revisados: number; borrados: number; bytes: number } | { error: string };
    try {
      huerfanas = await limpiarFotosHuerfanas(admin);
    } catch (e) {
      console.error("[api/cron/respaldo] Limpieza de fotos huérfanas:", e instanceof Error ? e.message : e);
      huerfanas = { error: "no se pudo completar" };
    }

    return Response.json({ ok: true, bytes: buffer.length, filas, huerfanas }, { headers: SIN_CACHE });
  } catch (e) {
    console.error("[api/cron/respaldo] Falló el respaldo:", e instanceof Error ? e.message : e);
    return Response.json({ ok: false, error: "No se pudo completar el respaldo." }, { status: 500, headers: SIN_CACHE });
  }
}
