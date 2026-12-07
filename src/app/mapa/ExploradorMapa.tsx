"use client";

// Mapa + lista. Tocar un pin marca el lugar en la lista y viceversa.
// Celular: mapa arriba, lista abajo. Escritorio: lista a la izquierda.
// El lugar elegido se muestra en una tarjeta flotante sobre el mapa, con la
// valoración de Google Maps (si la hay) y los accesos a la ficha y a Maps.

import { ChevronRight, Navigation, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EstrellasGoogle } from "@/components/ui/EstrellasGoogle";
import { FECHA_CONSULTA_GOOGLE } from "@/lib/google";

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
  ratingGoogle: number | null;
  resenasGoogle: number | null;
  mapsUrl: string | null;
};

/** Link a Google Maps: la ficha del lugar si la tenemos; si no, la ruta por coordenadas. */
function linkMaps(l: LugarMapaVista) {
  return l.mapsUrl ?? `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}`;
}

export function ExploradorMapa({ lugares }: { lugares: LugarMapaVista[] }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const reducir = useReducedMotion();
  const lugarElegido = elegido ? (lugares.find((l) => l.slug === elegido) ?? null) : null;

  // Escape cierra la tarjeta del lugar elegido.
  useEffect(() => {
    if (!elegido) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") setElegido(null);
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [elegido]);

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
        <AnimatePresence>
          {lugarElegido && (
            <motion.section
              key={lugarElegido.slug}
              aria-label={`Lugar elegido: ${lugarElegido.nombre}`}
              initial={reducir ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducir ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
              transition={reducir ? { duration: 0.12 } : { type: "spring", duration: 0.32, bounce: 0 }}
              className="absolute inset-x-3 bottom-3 z-[1000] origin-bottom rounded-tarjeta border border-linea bg-hoja p-4 shadow-[0_14px_36px_-14px_rgb(19_30_48/0.4),0_1px_2px_rgb(19_30_48/0.08)] sm:right-auto sm:left-4 sm:w-[22rem] lg:bottom-5 lg:left-5"
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-2 text-[1.125rem] leading-snug [overflow-wrap:anywhere]">{lugarElegido.nombre}</h2>
                  {(lugarElegido.barrio || (lugarElegido.mejorPosicion && lugarElegido.mejorCategoria)) && (
                    <p className="mt-0.5 text-[0.875rem] text-musgo">
                      {lugarElegido.barrio}
                      {lugarElegido.barrio && lugarElegido.mejorPosicion && lugarElegido.mejorCategoria ? " · " : ""}
                      {lugarElegido.mejorPosicion && lugarElegido.mejorCategoria ? `#${lugarElegido.mejorPosicion} en ${lugarElegido.mejorCategoria}` : ""}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setElegido(null)}
                  aria-label="Cerrar"
                  className="-mt-1.5 -mr-1.5 flex size-11 shrink-0 items-center justify-center rounded-full text-musgo hover:bg-cal hover:text-monte"
                >
                  <X className="size-[1.125rem]" aria-hidden="true" />
                </button>
              </div>
              {lugarElegido.ratingGoogle !== null && (
                <div className="mt-2">
                  <EstrellasGoogle rating={lugarElegido.ratingGoogle} resenas={lugarElegido.resenasGoogle} />
                  <p className="mt-1 text-[0.75rem] leading-snug text-musgo">Valoración de Google Maps, consultada el {FECHA_CONSULTA_GOOGLE}</p>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href={`/lugar/${lugarElegido.slug}`}
                  className="presionable inline-flex h-11 items-center gap-1 rounded-full bg-monte px-4 text-[0.9375rem] font-bold text-white hover:bg-monte-2"
                >
                  Ver lugar
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
                <a
                  href={linkMaps(lugarElegido)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="presionable inline-flex h-11 items-center gap-2 rounded-full border border-linea-2 bg-hoja px-4 text-[0.9375rem] font-bold hover:border-monte"
                >
                  <Navigation className="size-4" aria-hidden="true" />
                  {lugarElegido.mapsUrl ? "Google Maps" : "Cómo llegar"}
                </a>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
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
                    href={linkMaps(l)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={l.mapsUrl ? `Ver ${l.nombre} en Google Maps` : `Cómo llegar a ${l.nombre}`}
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
