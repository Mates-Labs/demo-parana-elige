"use client";

// Galería del lugar.
// Celular: carrusel deslizable a todo el ancho con indicador de puntos.
// Escritorio: una foto grande y un mosaico de las demás.

import { useRef, useState } from "react";
import type { NombreIconoCategoria } from "@/components/ilustraciones/IconosCategoria";
import { FotoEjemplo } from "@/components/ui/FotoEjemplo";
import { Icono } from "@/components/ui/Icono";

export function Galeria({
  icono,
  cantidad,
  nombre,
}: {
  icono: NombreIconoCategoria;
  cantidad: number;
  nombre: string;
}) {
  const [actual, setActual] = useState(0);
  const carrusel = useRef<HTMLDivElement>(null);
  const fotos = Array.from({ length: cantidad }, (_, i) => i);

  return (
    <section aria-label={`Fotos de ${nombre}`}>
      {/* Celular */}
      <div className="-mx-4 sm:hidden">
        <div
          ref={carrusel}
          onScroll={(e) => {
            const el = e.currentTarget;
            setActual(Math.round(el.scrollLeft / el.clientWidth));
          }}
          className="sin-scrollbar flex snap-x snap-mandatory overflow-x-auto"
        >
          {fotos.map((i) => (
            <FotoEjemplo key={i} icono={icono} variante={i} className="aspect-[4/3] w-full shrink-0 snap-center" />
          ))}
        </div>
        <div className="mt-3 flex justify-center gap-1.5" aria-hidden="true">
          {fotos.map((i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all ${i === actual ? "w-5 bg-marino" : "w-2 bg-arena-oscura"}`}
            />
          ))}
        </div>
      </div>

      {/* Escritorio y tablet */}
      <div className="hidden h-[420px] grid-cols-4 grid-rows-2 gap-3 overflow-hidden rounded-grande sm:grid">
        {fotos.slice(0, 5).map((i) => (
          <FotoEjemplo
            key={i}
            icono={icono}
            variante={i}
            etiqueta={i === 0}
            className={i === 0 ? "col-span-2 row-span-2" : ""}
          />
        ))}
        {cantidad < 5 && (
          <button
            type="button"
            className="flex flex-col items-center justify-center gap-2 bg-white text-[0.9375rem] font-bold text-marino ring-1 ring-linea ring-inset hover:bg-arena"
          >
            <Icono nombre="camara" className="size-6" />
            Sumá tu foto
          </button>
        )}
      </div>
    </section>
  );
}
