"use client";

// Mensaje de confirmación que aparece abajo y se va solo.
// En el celular queda por encima de la barra de navegación.

import { useEffect } from "react";
import { Icono } from "./Icono";

export function Toast({
  mensaje,
  alCerrar,
  duracion = 3500,
}: {
  mensaje: string | null;
  alCerrar: () => void;
  duracion?: number;
}) {
  useEffect(() => {
    if (!mensaje) return;
    const id = window.setTimeout(alCerrar, duracion);
    return () => window.clearTimeout(id);
  }, [mensaje, alCerrar, duracion]);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none">
      {mensaje && (
        <div className="fixed bottom-24 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-tarjeta bg-marino px-4 py-3.5 text-white shadow-flotante motion-safe:animate-[aparecer-abajo_220ms_ease-out] md:bottom-8">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-verde text-marino">
            <Icono nombre="check" className="size-5" />
          </span>
          <p className="text-[0.9375rem] font-semibold">{mensaje}</p>
        </div>
      )}
    </div>
  );
}
