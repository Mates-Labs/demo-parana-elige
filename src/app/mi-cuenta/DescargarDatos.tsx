"use client";

// Descarga del JSON con fetch (y no con un link): así los errores se explican acá
// en vez de dejar a la persona mirando un JSON de error.

import { Check, Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BotonGoogle } from "@/components/auth/BotonGoogle";
import { Boton } from "@/components/ui/Boton";
import { Aviso } from "@/components/ui/Varios";
import { DESCARGAS_DIA, RUTA_MIS_DATOS } from "@/lib/cuenta";

type Estado =
  | { fase: "quieto" }
  | { fase: "cargando" }
  | { fase: "lista"; archivo: string }
  | { fase: "error"; status: number; mensaje: string };

/** Respaldo por si la respuesta no trae el mensaje (o la corta algo en el medio). */
const MENSAJES: Record<number, string> = {
  401: "Tu sesión se cerró. Volvé a ingresar para descargar tus datos.",
  403: "El navegador bloqueó el pedido. Recargá la página y probá desde acá.",
  429: "Ya descargaste tus datos varias veces hoy. Probá de nuevo mañana.",
  503: "La descarga no está disponible en este momento. Probá más tarde.",
  500: "No pudimos preparar la descarga. Probá de nuevo en un rato.",
};

export function DescargarDatos() {
  const [estado, setEstado] = useState<Estado>({ fase: "quieto" });

  async function descargar() {
    setEstado({ fase: "cargando" });
    try {
      const respuesta = await fetch(RUTA_MIS_DATOS, { cache: "no-store" });
      if (!respuesta.ok) {
        const cuerpo = (await respuesta.json().catch(() => null)) as { error?: { message?: string } } | null;
        setEstado({ fase: "error", status: respuesta.status, mensaje: cuerpo?.error?.message ?? MENSAJES[respuesta.status] ?? MENSAJES[500] });
        return;
      }
      const archivo = respuesta.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "parana-elige-mis-datos.json";
      const url = URL.createObjectURL(await respuesta.blob());
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = archivo;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setEstado({ fase: "lista", archivo });
    } catch {
      setEstado({ fase: "error", status: 0, mensaje: "No pudimos conectarnos. Revisá tu conexión y probá de nuevo." });
    }
  }

  return (
    <div className="px-4 py-5 sm:px-5">
      <h3 className="text-[1.0625rem]">Una copia de todo lo tuyo</h3>
      <p className="mt-1 max-w-[52ch] text-[0.9375rem] text-musgo">
        Un archivo JSON con tu cuenta, votos, reseñas, fotos, propuestas y solicitudes. Podés descargarlo hasta {DESCARGAS_DIA} veces por día.
      </p>
      <Boton variante="contorno" className="mt-3 w-full sm:w-auto" cargando={estado.fase === "cargando"} onClick={descargar}>
        {estado.fase !== "cargando" && <Download className="size-[1.15em]" aria-hidden="true" />}
        {estado.fase === "cargando" ? "Preparando el archivo…" : "Descargar mis datos"}
      </Boton>

      <div aria-live="polite">
        {estado.fase === "lista" && (
          <p className="mt-3 flex items-start gap-2 text-[0.9375rem] font-bold text-ok">
            <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">Descargado: {estado.archivo}</span>
          </p>
        )}
      </div>

      {estado.fase === "error" && (
        <Aviso tono="error" className="mt-3">
          <p className="font-bold">{estado.mensaje}</p>
          {(estado.status === 500 || estado.status === 503) && (
            <Link href="/contacto" className="inline-flex min-h-11 items-center underline underline-offset-4">
              Pedirlos por contacto
            </Link>
          )}
        </Aviso>
      )}
      {estado.fase === "error" && estado.status === 401 && (
        <div className="mt-3 max-w-sm">
          <BotonGoogle siguiente="/mi-cuenta" />
        </div>
      )}
    </div>
  );
}
