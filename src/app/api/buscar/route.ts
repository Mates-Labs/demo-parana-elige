// GET /api/buscar?q=<2..60 caracteres> — búsqueda global de lugares y categorías.
// Pública, sin sesión y sin CORS (mismo origen). La respuesta no depende de quién pregunta,
// así que se cachea en la CDN. Límite blando por hash de IP (60/min) que falla abierto: si no se
// puede comprobar, se busca igual. Nunca devuelve detalle interno ni registra qué se busca.

import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { consumirLimite } from "@/lib/acciones/limites";
import { hashIpActual } from "@/lib/acciones/comun";
import { buscarGlobal } from "@/lib/datos/busqueda";
import { BUSQUEDA_MAX, BUSQUEDA_MIN } from "@/lib/tipos";

const CACHE_OK = "public, max-age=0, s-maxage=60, stale-while-revalidate=300";
const SIN_CACHE = "no-store";

const Consulta = z.string().trim().min(BUSQUEDA_MIN).max(BUSQUEDA_MAX);

function error(status: number, code: string, message: string, extra: Record<string, string> = {}) {
  return Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": SIN_CACHE, ...extra } });
}

export async function GET(request: NextRequest) {
  // Fuerza ejecución en cada pedido (con Cache Components un GET sin datos dinámicos se prerenderiza).
  await connection();

  try {
    const q = Consulta.safeParse(request.nextUrl.searchParams.get("q") ?? "");
    if (!q.success) {
      return error(400, "consulta_invalida", `Escribí entre ${BUSQUEDA_MIN} y ${BUSQUEDA_MAX} caracteres.`);
    }

    // Límite blando: solo se aplica si hay IP con hash y la base responde (falla abierta).
    const ip = await hashIpActual();
    if (ip) {
      const estado = await consumirLimite(`buscar:ip:${ip}`, 60, "1 minute");
      if (estado === "excedido") return error(429, "limite", "Demasiadas búsquedas. Probá en un minuto.", { "Retry-After": "60" });
    }

    const resultado = await buscarGlobal(q.data);
    if (!resultado) return error(503, "busqueda_no_disponible", "No pudimos buscar. Probá de nuevo en un rato.", { "Retry-After": "30" });

    return Response.json(resultado, { headers: { "Cache-Control": CACHE_OK } });
  } catch (e) {
    console.error("[api/buscar] Falla inesperada:", e instanceof Error ? e.message : e);
    return error(500, "error_interno", "Algo salió mal. Probá de nuevo.");
  }
}
