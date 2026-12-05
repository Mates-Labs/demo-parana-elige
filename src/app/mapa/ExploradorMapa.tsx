"use client";

// Mapa + lista. Tocar un pin marca el lugar en la lista y viceversa.
// Celular: mapa arriba, lista abajo. Escritorio: lista a la izquierda.

import { ChevronRight, Navigation } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";

const MapaLeaflet = dynamic(() => import("@/components/mapa/MapaLeaflet").then((m) => m.MapaLeaflet), {
  ssr: false,
  loading: () => <div className="esqueleto absolute inset-0" />,
});

export type LugarMapaVista = {
  slug: string;
  nombre: string;
  barrio: string | null;
  lat: number;
  lng: number;
  mejorPosicion: number | null;
  mejorCategoria: string | null;
};

export function ExploradorMapa({ lugares }: { lugares: LugarMapaVista[] }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const puntos = lugares.map((l) => ({ slug: l.slug, nombre: l.nombre, lat: l.lat, lng: l.lng, posicion: l.mejorPosicion }));

  function elegir(slug: string | null) {
    setElegido(slug);
    if (slug) document.getElementById(`mapa-${slug}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <main className="flex flex-1 flex-col lg:grid lg:grid-cols-[24rem_minmax(0,1fr)]">
      <h1 className="sr-only">Mapa de lugares de Paraná</h1>
      <div className="relative h-[50svh] border-y border-linea lg:order-2 lg:h-auto lg:min-h-[calc(100svh-4rem)] lg:border-y-0 lg:border-l">
        <MapaLeaflet puntos={puntos} seleccionado={elegido} alSeleccionar={elegir} className="absolute inset-0" />
      </div>
      <div className="lg:order-1 lg:max-h-[calc(100svh-4rem)] lg:overflow-y-auto">
        <div className="px-4 pt-5 pb-3 sm:px-6">
          <h2 className="text-[1.375rem]">Lugares con ubicación</h2>
          <p className="mt-1 text-[0.9375rem] text-musgo">Tocá un pin o un lugar para verlo en el mapa.</p>
        </div>
        <ul className="divide-y divide-linea border-y border-linea bg-hoja">
          {lugares.map((l) => {
            const activo = l.slug === elegido;
            return (
              <li key={l.slug} id={`mapa-${l.slug}`} className={`relative ${activo ? "bg-lapacho-claro" : ""}`}>
                {activo && <span className="absolute inset-y-0 left-0 w-[3px] bg-lapacho" aria-hidden="true" />}
                <div className="flex items-center gap-2 py-2 pr-2 pl-4 sm:pl-6">
                  <button type="button" onClick={() => elegir(l.slug)} aria-pressed={activo} className="min-w-0 flex-1 py-1.5 text-left">
                    <span className="block truncate font-bold">{l.nombre}</span>
                    <span className="block truncate text-[0.875rem] text-musgo">
                      {l.barrio}
                      {l.mejorPosicion && l.mejorCategoria ? ` · #${l.mejorPosicion} en ${l.mejorCategoria}` : ""}
                    </span>
                  </button>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Cómo llegar a ${l.nombre}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-musgo hover:bg-cal hover:text-monte"
                  >
                    <Navigation className="size-[1.125rem]" aria-hidden="true" />
                  </a>
                  <Link
                    href={`/lugar/${l.slug}`}
                    aria-label={`Ver ${l.nombre}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-musgo hover:bg-cal hover:text-monte"
                  >
                    <ChevronRight className="size-[1.125rem]" aria-hidden="true" />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
