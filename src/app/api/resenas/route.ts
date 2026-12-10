// GET /api/resenas?lugar=<slug>&cursor=<opaco>&limite=<1..20> — "Ver más" de las reseñas de una ficha.
// Pública, sin sesión y sin CORS (mismo origen). Devuelve solo reseñas publicadas de lugares aprobados,
// con el autor abreviado ("Pedro R."): nunca ids de personas, correos ni hashes de IP. La respuesta no
// depende de quién pregunta, así que se cachea en la CDN. Límite blando por hash de IP que falla abierto.

import { connection, type NextRequest } from "next/server";
import { hashIpActual } from "@/lib/acciones/comun";
import { consumirLimite } from "@/lib/acciones/limites";
import { decodificarCursor, obtenerIdLugarPublico, obtenerResenasPublicas } from "@/lib/datos/resenas";
import { RESENAS_POR_PAGINA, RESENAS_POR_PAGINA_MAX } from "@/lib/resenas";

const CACHE_OK = "public, max-age=0, s-maxage=60, stale-while-revalidate=300";
const SIN_CACHE = "no-store";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function error(status: number, code: string, message: string, extra: Record<string, string> = {}) {
  return Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": SIN_CACHE, ...extra } });
}

export async function GET(request: NextRequest) {
  // Fuerza ejecución en cada pedido (con Cache Components un GET sin datos dinámicos se prerenderiza).
  await connection();

  try {
    const params = request.nextUrl.searchParams;

    const slug = params.get("lugar") ?? "";
    if (slug.length < 1 || slug.length > 100 || !SLUG.test(slug)) {
      return error(400, "lugar_invalido", "Indicá el lugar (lugar=<slug>).");
    }

    const cursor = params.get("cursor");
    if (cursor !== null && (cursor === "" || !decodificarCursor(cursor))) {
      return error(400, "cursor_invalido", "El cursor no es válido.");
    }

    let limite = RESENAS_POR_PAGINA;
    const limiteCrudo = params.get("limite");
    if (limiteCrudo !== null) {
      if (!/^\d{1,2}$/.test(limiteCrudo)) return error(400, "limite_invalido", `El límite es un número entre 1 y ${RESENAS_POR_PAGINA_MAX}.`);
      limite = Number(limiteCrudo);
      if (limite < 1 || limite > RESENAS_POR_PAGINA_MAX) {
        return error(400, "limite_invalido", `El límite es un número entre 1 y ${RESENAS_POR_PAGINA_MAX}.`);
      }
    }

    // Límite blando: solo se aplica si hay IP con hash y la base responde (falla abierta).
    const ip = await hashIpActual();
    if (ip) {
      const estado = await consumirLimite(`resenas:ip:${ip}`, 120, "1 minute");
      if (estado === "excedido") return error(429, "limite", "Demasiados pedidos. Probá en un minuto.", { "Retry-After": "60" });
    }

    const lugarId = await obtenerIdLugarPublico(slug);
    if (!lugarId) return error(404, "lugar_no_encontrado", "No encontramos ese lugar.");

    const pagina = await obtenerResenasPublicas(lugarId, { cursor, limite });
    if (pagina.error) return error(503, "resenas_no_disponibles", "No pudimos cargar las reseñas. Probá de nuevo en un rato.", { "Retry-After": "30" });

    return Response.json({ items: pagina.items, siguiente: pagina.siguiente }, { headers: { "Cache-Control": CACHE_OK } });
  } catch (e) {
    console.error("[api/resenas] Falla inesperada:", e instanceof Error ? e.message : e);
    return error(500, "error_interno", "Algo salió mal. Probá de nuevo.");
  }
}
