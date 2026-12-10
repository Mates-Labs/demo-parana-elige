// POST /api/errores — recibe errores del navegador (error.tsx / global-error.tsx vía sendBeacon).
// Reglas: mismo origen (sin CORS), cuerpo <= 2 KB, validación estricta con zod, límite por hash de IP
// (20/hora; sin IP_HASH_SALT, 200/hora globales), nunca guarda usuario, IP ni user-agent, y nunca
// devuelve detalle interno. Si no se puede comprobar el límite se responde 204 sin guardar.

import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { hashIpActual } from "@/lib/acciones/comun";
import { registrarErrorApp, MAX_DIGEST, MAX_MENSAJE, MAX_RUTA } from "@/lib/acciones/errores";
import { consumirLimite } from "@/lib/acciones/limites";
import { supabaseConfigurado } from "@/lib/supabase/config";

const MAX_BYTES = 2048;
const CABECERAS = { "Cache-Control": "no-store" } as const;

const Cuerpo = z
  .object({
    origen: z.literal("cliente"),
    mensaje: z.string().min(1).max(MAX_MENSAJE),
    ruta: z.string().min(1).max(MAX_RUTA),
    digest: z.string().max(MAX_DIGEST).optional(),
  })
  .strict();

function respuestaError(status: number, code: string, message: string, extra: Record<string, string> = {}) {
  return Response.json({ error: { code, message } }, { status, headers: { ...CABECERAS, ...extra } });
}

/** Lee el cuerpo con tope duro de bytes (el Content-Length puede faltar o mentir). null = se pasó. */
async function leerCuerpoAcotado(request: NextRequest): Promise<string | null> {
  const declarado = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declarado) && declarado > MAX_BYTES) return null;
  if (!request.body) return "";
  const lector = request.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await lector.cancel().catch(() => undefined);
      return null;
    }
    partes.push(value);
  }
  return Buffer.concat(partes).toString("utf8");
}

/** Mismo origen: si el navegador manda Origin, tiene que coincidir con el host del pedido. */
function origenPermitido(request: NextRequest): boolean {
  const origen = request.headers.get("origin");
  if (!origen) return true; // sendBeacon/fetch del mismo sitio lo envían; sin Origin no es un navegador cruzado
  try {
    return new URL(origen).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  // Fuerza ejecución en cada pedido (con Cache Components, un handler sin datos dinámicos se prerenderiza).
  await connection();

  try {
    if (!origenPermitido(request)) return respuestaError(403, "origen_no_permitido", "Origen no permitido.");

    const texto = await leerCuerpoAcotado(request);
    if (texto === null) return respuestaError(413, "cuerpo_grande", "El cuerpo es demasiado grande.");

    let json: unknown;
    try {
      json = JSON.parse(texto);
    } catch {
      return respuestaError(400, "datos_invalidos", "El cuerpo no es un JSON válido.");
    }
    const parseado = Cuerpo.safeParse(json);
    if (!parseado.success) return respuestaError(400, "datos_invalidos", "Los datos no tienen el formato esperado.");

    // Sin base configurada no hay dónde guardar: se ignora sin molestar al navegador.
    if (!supabaseConfigurado()) return new Response(null, { status: 204, headers: CABECERAS });

    const ip = await hashIpActual();
    const estado = ip ? await consumirLimite(`errores:ip:${ip}`, 20, "1 hour") : await consumirLimite("errores:global", 200, "1 hour");
    if (estado === "excedido") {
      return respuestaError(429, "limite", "Demasiados reportes. Probá más tarde.", { "Retry-After": "3600" });
    }
    // Si no se puede comprobar el límite: nunca abierto ni bloqueante.
    if (estado === "error") return new Response(null, { status: 204, headers: CABECERAS });

    await registrarErrorApp(parseado.data);
    return new Response(null, { status: 204, headers: CABECERAS });
  } catch (e) {
    console.error("[api/errores] Falla inesperada:", e instanceof Error ? e.message : e);
    // El reporte es de mejor esfuerzo: no se filtra detalle ni se rompe al navegador.
    return new Response(null, { status: 204, headers: CABECERAS });
  }
}
