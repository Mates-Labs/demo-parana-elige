"use client";

// Último recurso: se muestra cuando falla el layout raíz. Reemplaza al documento entero, así que
// trae su propio <html>, estilos autocontenidos (sin Tailwind ni fuentes de la app) y el logo inline.

import { useEffect } from "react";
import { reportarError } from "@/lib/cliente/errores";

const CSS = `
*{box-sizing:border-box}
html,body{margin:0;min-height:100%}
body{background:#faf6f0;color:#131e30;font-family:"Atkinson Hyperlegible Next","Atkinson Hyperlegible",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:16px;line-height:1.55;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
.ge{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px 20px;overflow-x:hidden}
.ge-caja{width:100%;max-width:30rem}
.ge-marca{display:flex;align-items:center;gap:10px;margin-bottom:28px}
.ge-marca svg{height:36px;width:auto}
.ge-marca span{font-weight:800;font-size:1.375rem;letter-spacing:-.035em;line-height:1}
.ge-tarjeta{background:#fcebd9;border-radius:2rem;padding:28px 24px 32px}
.ge-kicker{margin:0;font-weight:700;color:#b9430c}
h1{margin:8px 0 0;font-size:clamp(1.875rem,8vw,2.5rem);line-height:1.05;letter-spacing:-.03em;font-weight:800;text-wrap:balance}
p.ge-texto{margin:14px 0 0;font-size:1.0625rem;color:#565d6e;max-width:40ch}
.ge-acciones{display:flex;flex-wrap:wrap;gap:12px;margin-top:26px}
.ge-btn{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:0 28px;border-radius:999px;border:0;font:inherit;font-size:1.0625rem;font-weight:700;text-decoration:none;cursor:pointer;transition:transform .16s cubic-bezier(.23,1,.32,1),background-color .16s}
.ge-btn:active{transform:scale(.97)}
.ge-btn:focus-visible{outline:2px solid #f26422;outline-offset:2px}
.ge-primario{background:#f26422;color:#fff}
.ge-primario:hover{background:#dc5513}
.ge-oscuro{background:#131e30;color:#fff}
.ge-oscuro:hover{background:#24324b}
@media (prefers-reduced-motion:reduce){.ge-btn{transition:none}.ge-btn:active{transform:none}}
`;

export default function ErrorGlobal({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const e = error as { message?: unknown; digest?: unknown } | null;
    reportarError({
      mensaje: typeof e?.message === "string" ? e.message : "Error sin mensaje",
      digest: typeof e?.digest === "string" ? e.digest : undefined,
    });
  }, [error]);

  return (
    <html lang="es-AR">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
        <title>Algo salió mal · Paraná Elige</title>
        <style dangerouslySetInnerHTML={{ __html: CSS }} />
      </head>
      <body>
        <main className="ge">
          <div className="ge-caja" role="alert">
            <div className="ge-marca">
              <svg viewBox="0 0 44 52" aria-hidden="true">
                <path d="M22 50C12 37 4 29 4 21a18 18 0 1 1 36 0c0 8-8 16-18 29Z" fill="#f26422" />
                <circle cx="22" cy="22" r="7.5" fill="#fff" />
                <g fill="#f7b32b" stroke="#f7b32b" strokeWidth="1.2" strokeLinejoin="round">
                  <path d="M10 8 6 1l6 3 4-5 3 6 2-6 3 6 4-3 -1 8Z" transform="translate(5 0) scale(.82)" />
                </g>
              </svg>
              <span>Paraná Elige</span>
            </div>
            <div className="ge-tarjeta">
              <p className="ge-kicker">Algo salió mal</p>
              <h1>Se nos cortó la luz en la costanera</h1>
              <p className="ge-texto">
                El sitio no pudo cargar. No hiciste nada mal: ya nos llegó el aviso. Probá de nuevo y, si sigue igual, volvé en unos minutos.
              </p>
              <div className="ge-acciones">
                <button type="button" className="ge-btn ge-primario" onClick={() => retry()}>
                  Reintentar
                </button>
                {/* Enlace común (no next/link): el router puede estar roto. */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" className="ge-btn ge-oscuro">
                  Volver al inicio
                </a>
              </div>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
