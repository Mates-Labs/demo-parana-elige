// Next.js llama a onRequestError cuando el servidor captura un error (render, route handler,
// server action, proxy). Lo guardamos en errores_app sin servicios externos. Corre solo en el
// runtime Node (en Vercel Hobby las funciones son Node); en edge no hace nada. Todo dentro de
// try/catch: reportar un error nunca puede romper ni demorar la respuesta.

import type { Instrumentation } from "next";

const VENTANA_MS = 60_000;
const MAX_HUELLAS = 200;
// Dedupe en memoria (por instancia): evita martillar la base ante un loop de errores.
const recientes = new Map<string, number>();

export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : "";
    // Controles de flujo de Next (404 y redirecciones) y cancelaciones no son errores.
    if (/^NEXT_(NOT_FOUND|REDIRECT|HTTP_ERROR_FALLBACK)/.test(digest) || /^NEXT_REDIRECT/.test(digest)) return;
    const nombre = err instanceof Error ? err.name : "";
    const mensaje = err instanceof Error ? err.message : String(err);
    if (nombre === "AbortError" || nombre === "ResponseAborted" || /NEXT_NOT_FOUND|NEXT_REDIRECT/.test(mensaje)) return;

    const { registrarErrorApp, normalizarRuta, sanearMensaje, huellaError } = await import("@/lib/acciones/errores");
    const ruta = normalizarRuta(request.path);
    const texto = sanearMensaje(`${nombre ? `${nombre}: ` : ""}${mensaje}`);

    const huella = huellaError("servidor", ruta, texto);
    const ahora = Date.now();
    const ultima = recientes.get(huella);
    if (ultima !== undefined && ahora - ultima < VENTANA_MS) return;
    if (recientes.size >= MAX_HUELLAS) recientes.delete(recientes.keys().next().value as string);
    recientes.set(huella, ahora);

    await registrarErrorApp({ origen: "servidor", mensaje: texto, ruta, digest });
  } catch {
    // Nunca relanzar desde el reporte de errores.
  }
};
