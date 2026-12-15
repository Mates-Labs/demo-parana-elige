// GET /api/mi-cuenta/datos — descarga en JSON de los datos de quien está logueado (Ley 25.326, acceso).
// Solo lo propio: la RPC exportar_mis_datos() no recibe parámetros y filtra por auth.uid().
// Sin caché, máximo 3 por día, y no se atiende si el pedido viene de otro sitio.
// Vale también para cuentas suspendidas y admins: el derecho de acceso es de todos.

import { connection, type NextRequest } from "next/server";
import { consumirCupoDiario, devolverCupoDiario } from "@/lib/acciones/limites";
import { DESCARGAS_DIA, type ExportacionDatos } from "@/lib/cuenta";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const CABECERAS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } as const;

function respuestaError(status: number, code: string, message: string, extra: Record<string, string> = {}) {
  return Response.json({ error: { code, message } }, { status, headers: { ...CABECERAS, ...extra } });
}

export async function GET(request: NextRequest) {
  await connection();

  // Un enlace o formulario de otro sitio no puede disparar la descarga ni gastar el cupo.
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return respuestaError(403, "origen_no_permitido", "Origen no permitido.");
  }

  try {
    if (!supabaseConfigurado()) return respuestaError(503, "sin_configurar", "La web todavía no está conectada a la base de datos.");

    const supabase = await crearClienteServidor();
    // getUser() pregunta al servidor de Auth: una sesión cerrada o una cuenta borrada ya no sirven.
    const { data: sesion } = await supabase.auth.getUser();
    const usuario = sesion?.user;
    if (!usuario) return respuestaError(401, "sin_sesion", "Iniciá sesión para descargar tus datos.");

    const cupo = await consumirCupoDiario("exportar", usuario.id, DESCARGAS_DIA, 10);
    if (cupo === "excedido") {
      return respuestaError(429, "limite", "Ya descargaste tus datos varias veces hoy. Probá de nuevo mañana.", { "Retry-After": "86400" });
    }
    if (cupo === "error") return respuestaError(503, "error", "No pudimos preparar la descarga. Probá de nuevo en un rato.");

    const { data, error } = await supabase.rpc("exportar_mis_datos");
    if (error || !data) {
      console.error("[api/mi-cuenta/datos] exportar_mis_datos:", error?.code, error?.message);
      await devolverCupoDiario("exportar", usuario.id);
      // PGRST202: la función no existe todavía (falta aplicar la migración 18).
      return error?.code === "PGRST202"
        ? respuestaError(503, "sin_configurar", "La descarga todavía no está disponible. Escribinos y te mandamos tus datos.")
        : respuestaError(500, "error", "No pudimos preparar la descarga. Probá de nuevo en un rato.");
    }

    const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
    return new Response(JSON.stringify(data as ExportacionDatos, null, 2), {
      headers: {
        ...CABECERAS,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="parana-elige-mis-datos-${fecha}.json"`,
      },
    });
  } catch (e) {
    console.error("[api/mi-cuenta/datos] Falla inesperada:", e instanceof Error ? e.message : e);
    return respuestaError(500, "error", "No pudimos preparar la descarga. Probá de nuevo en un rato.");
  }
}
