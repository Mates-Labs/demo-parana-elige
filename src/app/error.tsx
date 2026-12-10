"use client";

// Pantalla de error de los segmentos: se muestra dentro del encabezado y el pie del sitio.
// Reporta el error (sin datos personales) y ofrece reintentar o volver al inicio.
// No muestra mensajes técnicos: el detalle queda en /admin/errores.

import { ArrowRight, RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Destellos, IlustracionRio } from "@/components/ilustraciones/Ilustraciones";
import { Contenedor } from "@/components/ui/Varios";
import { reportarError } from "@/lib/cliente/errores";

export default function ErrorDeSegmento({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const e = error as { message?: unknown; digest?: unknown } | null;
    reportarError({
      mensaje: typeof e?.message === "string" ? e.message : "Error sin mensaje",
      digest: typeof e?.digest === "string" ? e.digest : undefined,
    });
  }, [error]);

  return (
    <main className="flex flex-1 items-center overflow-x-clip pb-16">
      <Contenedor className="grid items-center gap-8 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <div className="relative mx-auto w-full max-w-[26rem] lg:order-2 lg:max-w-[32rem]">
          <div className="rounded-[2rem] bg-durazno px-6 pt-8 pb-4 sm:px-10">
            <Destellos className="absolute top-4 left-5 size-9" />
            <IlustracionRio className="mx-auto h-auto w-full" />
          </div>
        </div>
        <div role="alert">
          <p className="font-titulo text-[1.0625rem] font-bold text-lapacho-oscuro">Algo salió mal</p>
          <h1 className="mt-2 text-[2rem] sm:text-[2.75rem]">Se nos enredó la línea</h1>
          <p className="mt-3 max-w-[40ch] text-[1.0625rem] text-musgo">
            Esta pantalla no pudo cargar. No hiciste nada mal: ya nos llegó el aviso. Probá de nuevo y, si sigue igual, volvé al inicio.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="presionable group inline-flex h-14 items-center gap-2.5 rounded-full bg-lapacho px-7 text-[1.0625rem] font-bold text-white shadow-[0_12px_24px_-12px_rgb(242_100_34/0.8)] hover:bg-lapacho-hover"
            >
              <RotateCw className="size-5 transition-transform duration-300 group-hover:-rotate-90 motion-reduce:transition-none" aria-hidden="true" />
              Reintentar
            </button>
            <Link
              href="/"
              className="presionable inline-flex h-14 items-center gap-2.5 rounded-full bg-monte px-7 text-[1.0625rem] font-bold text-white hover:bg-monte-2"
            >
              Volver al inicio
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Contenedor>
    </main>
  );
}
