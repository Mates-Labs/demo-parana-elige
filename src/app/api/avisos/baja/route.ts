// Baja de los avisos por correo desde el enlace de cada mensaje. Sin sesión: el permiso es la firma.
//   GET  /api/avisos/baja?u=<uuid>&t=<hmac>  -> página con botón de confirmación (no modifica nada).
//   POST /api/avisos/baja?u=<uuid>&t=<hmac>  -> aplica la baja (botón o "one-click" del cliente de correo).
// Responde HTML porque lo abre una persona. 400 enlace inválido, 429 demasiados pedidos, 503 no disponible.

import { connection, type NextRequest } from "next/server";
import { hashIpActual } from "@/lib/acciones/comun";
import { consumirLimite } from "@/lib/acciones/limites";
import { enlaceDeBajaValido } from "@/lib/correo/despachar";
import { crearClienteAdmin } from "@/lib/supabase/admin";

const CABECERAS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  // La firma viaja en la URL: que no salga en el Referer.
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
} as const;

/** `titulo`, `texto` y `accion` son siempre cadenas nuestras; `accion` solo lleva un uuid y un hex ya validados. */
function pagina(status: number, titulo: string, texto: string, accion?: string) {
  const html = `<!doctype html>
<html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo} · Paraná Elige</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px 16px;box-sizing:border-box;background:#faf6f0;color:#131e30;font-family:system-ui,sans-serif}
main{width:100%;max-width:420px;box-sizing:border-box;background:#fff;border:1px solid #eadfd0;border-radius:20px;padding:32px 24px}
h1{margin:0 0 12px;font-size:1.5rem;line-height:1.25}p{margin:0 0 20px;line-height:1.5;color:#565d6e}
button{width:100%;min-height:48px;border:0;border-radius:999px;background:#b9430c;color:#fff;font:700 1rem system-ui,sans-serif;cursor:pointer}
button:focus-visible,a:focus-visible{outline:3px solid #131e30;outline-offset:3px}a{color:#b9430c;font-weight:700}</style></head>
<body><main><h1>${titulo}</h1><p>${texto}</p>${accion ? `<form method="post" action="${accion}"><button type="submit">Dejar de recibir avisos</button></form>` : `<a href="/">Ir a Paraná Elige</a>`}</main></body></html>`;
  return new Response(html, { status, headers: status === 429 ? { ...CABECERAS, "Retry-After": "3600" } : CABECERAS });
}

const invalido = () => pagina(400, "Enlace inválido", "Este enlace de baja no es válido. Podés desactivar los avisos desde Mi cuenta.");
const noDisponible = () => pagina(503, "No pudimos hacerlo", "Probá de nuevo en un rato o desactivá los avisos desde Mi cuenta.");

function leer(request: NextRequest): { u: string; t: string } | null {
  const u = request.nextUrl.searchParams.get("u") ?? "";
  const t = request.nextUrl.searchParams.get("t") ?? "";
  return enlaceDeBajaValido(u, t) ? { u, t } : null;
}

export async function GET(request: NextRequest) {
  await connection();
  const enlace = leer(request);
  if (!enlace) return invalido();
  return pagina(
    200,
    "Avisos por correo",
    "Si confirmás, no te vamos a escribir más cuando revisemos lo que enviaste. Lo podés volver a activar desde Mi cuenta.",
    `/api/avisos/baja?u=${enlace.u}&amp;t=${enlace.t}`,
  );
}

export async function POST(request: NextRequest) {
  await connection();
  try {
    // El límite va antes de validar: frena también a quien prueba firmas al azar.
    const ip = await hashIpActual();
    if (ip && (await consumirLimite(`baja:ip:${ip}`, 30, "1 hour")) === "excedido") {
      return pagina(429, "Demasiados intentos", "Probá de nuevo en un rato.");
    }
    const enlace = leer(request);
    if (!enlace) return invalido();

    const admin = crearClienteAdmin();
    const { error } = await admin.from("perfiles").update({ avisos_correo: false }).eq("id", enlace.u);
    if (error) {
      console.error("[api/avisos/baja] No se pudo aplicar la baja:", error.code, error.message);
      return noDisponible();
    }
    const { error: errorCola } = await admin
      .from("avisos_correo")
      .update({ estado: "omitido", error: "desactivado" })
      .eq("usuario_id", enlace.u)
      .eq("estado", "pendiente");
    // No es grave: tomar_avisos() también omite a quien apagó los avisos.
    if (errorCola) console.warn("[api/avisos/baja] Cola:", errorCola.code);

    return pagina(200, "Listo", "No te vamos a mandar más avisos por correo. Si cambiás de idea, activalos desde Mi cuenta.");
  } catch (e) {
    console.error("[api/avisos/baja] Falla inesperada:", e instanceof Error ? e.message : e);
    return noDisponible();
  }
}
