"use client";

// Mapa + lista. Tocar un pin marca el lugar en la lista y viceversa.
// Celular: mapa arriba, lista abajo. Escritorio: lista a la izquierda.
// El lugar elegido se muestra en una tarjeta flotante sobre el mapa, con la
// valoración de Google Maps (si la hay) y los accesos a la ficha y a Maps.

import { ChevronRight, Navigation, Search, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { EstrellasGoogle } from "@/components/ui/EstrellasGoogle";
import { FECHA_CONSULTA_GOOGLE } from "@/lib/google";
import { normalizar } from "@/lib/simulacion/consultas";

/** Lugares que muestra la lista por tanda. */
const POR_TANDA = 30;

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

  const [busqueda, setBusqueda] = useState("");
  const [cantidad, setCantidad] = useState(POR_TANDA);
  const zonaMapa = useRef<HTMLDivElement>(null);
  const zonaLista = useRef<HTMLDivElement>(null);

  const puntos = useMemo(
    () => lugares.map((l) => ({ slug: l.slug, nombre: l.nombre, lat: l.lat, lng: l.lng, posicion: l.mejorPosicion })),
    [lugares],
  );

  const q = normalizar(busqueda);
  const filtrados = useMemo(
    () =>
      q
        ? lugares
            .filter((l) => normalizar(`${l.nombre} ${l.barrio ?? ""} ${l.mejorCategoria ?? ""}`).includes(q))
            // Primero los mejor ubicados en su ranking; los que no compiten, al final.
            .sort((a, b) => (a.mejorPosicion ?? Infinity) - (b.mejorPosicion ?? Infinity) || a.nombre.localeCompare(b.nombre, "es"))
        : lugares,
    [lugares, q],
  );
  const visibles = filtrados.slice(0, cantidad);

  /** En escritorio la lista tiene su propio scroll: se mueve solo ese contenedor, nunca la página. */
  function mostrarEnLista(slug: string) {
    const lista = zonaLista.current;
    if (!lista || lista.scrollHeight <= lista.clientHeight) return;
    requestAnimationFrame(() => {
      const fila = document.getElementById(`mapa-${slug}`);
      if (!fila) return;
      const arriba = fila.offsetTop - lista.offsetTop;
      if (arriba < lista.scrollTop || arriba + fila.offsetHeight > lista.scrollTop + lista.clientHeight) {
        lista.scrollTo({ top: arriba - lista.clientHeight / 3, behavior: reducir ? "auto" : "smooth" });
      }
    });
  }

  /** Tocar un pin: marca el lugar en la lista (si hace falta, la alarga hasta mostrarlo). */
  function elegirDesdeMapa(slug: string | null) {
    setElegido(slug);
    if (!slug) return;
    const indice = filtrados.findIndex((l) => l.slug === slug);
    if (indice >= cantidad) setCantidad(Math.ceil((indice + 1) / POR_TANDA) * POR_TANDA);
    mostrarEnLista(slug);
  }

  /** Tocar un lugar de la lista: en celular sube hasta el mapa para ver la tarjeta. */
  function elegirDesdeLista(slug: string) {
    setElegido(slug);
    const mapa = zonaMapa.current;
    if (!mapa) return;
    const caja = mapa.getBoundingClientRect();
    if (caja.top < 0 || caja.bottom > window.innerHeight) {
      window.scrollTo({ top: window.scrollY + caja.top, behavior: reducir ? "auto" : "smooth" });
    }
  }

  return (
    <main className="flex flex-1 flex-col lg:grid lg:grid-cols-[24rem_minmax(0,1fr)]">
      <h1 className="sr-only">Mapa de lugares de Paraná</h1>
      <div ref={zonaMapa} className="relative h-[50svh] border-y border-linea lg:order-2 lg:h-auto lg:min-h-[calc(100svh-4rem)] lg:border-y-0 lg:border-l">
        <MapaLeaflet puntos={puntos} seleccionado={elegido} alSeleccionar={elegirDesdeMapa} className="absolute inset-0" />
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
      <div ref={zonaLista} className="relative lg:order-1 lg:max-h-[calc(100svh-4rem)] lg:overflow-y-auto">
        <div className="px-4 pt-5 pb-3 sm:px-6">
          <h2 className="text-[1.375rem]">Lugares con ubicación</h2>
          <p className="mt-1 text-[0.9375rem] text-musgo">
            {lugares.length} lugares. Tocá un pin o un lugar para verlo en el mapa; los números agrupan lugares cercanos.
          </p>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-musgo" aria-hidden="true" />
            <label htmlFor="buscar-mapa" className="sr-only">
              Buscar por nombre, zona o categoría
            </label>
            <input
              id="buscar-mapa"
              type="search"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setCantidad(POR_TANDA);
              }}
              placeholder="Buscar lugar, zona o categoría"
              autoComplete="off"
              enterKeyHint="search"
              className="h-12 w-full rounded-full border border-linea bg-hoja pr-11 pl-10 text-base text-monte placeholder:text-musgo transition-[border-color,box-shadow] duration-150 hover:border-linea-2 focus:border-monte [&::-webkit-search-cancel-button]:hidden"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => {
                  setBusqueda("");
                  setCantidad(POR_TANDA);
                }}
                aria-label="Borrar búsqueda"
                className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-musgo hover:bg-cal hover:text-monte"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <p aria-live="polite" className="sr-only">
            {q ? `${filtrados.length} ${filtrados.length === 1 ? "resultado" : "resultados"}` : ""}
          </p>
        </div>
        {filtrados.length === 0 && (
          <div className="border-y border-linea bg-hoja px-4 py-6 sm:px-6">
            <p className="font-bold [overflow-wrap:anywhere]">No encontramos “{busqueda.trim()}”.</p>
            <p className="mt-1 text-[0.9375rem] text-musgo">Probá con otro nombre, un barrio o una categoría, como “pizzería”.</p>
          </div>
        )}
        <ul className={`divide-y divide-linea border-y border-linea bg-hoja ${filtrados.length === 0 ? "hidden" : ""}`}>
          {visibles.map((l) => {
            const activo = l.slug === elegido;
            return (
              <li key={l.slug} id={`mapa-${l.slug}`} className={`relative ${activo ? "bg-lapacho-claro" : ""}`}>
                {activo && <span className="absolute inset-y-0 left-0 w-[3px] bg-lapacho" aria-hidden="true" />}
                <div className="flex items-center gap-2 py-2 pr-2 pl-4 sm:pl-6">
                  <button type="button" onClick={() => elegirDesdeLista(l.slug)} aria-pressed={activo} className="min-w-0 flex-1 py-1.5 text-left">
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
        {filtrados.length > visibles.length && (
          <div className="flex flex-col items-center gap-1 px-4 py-5 sm:px-6">
            <button
              type="button"
              onClick={() => setCantidad((c) => c + POR_TANDA)}
              className="presionable inline-flex h-11 items-center rounded-full border border-linea-2 bg-hoja px-5 font-bold hover:border-monte"
            >
              Mostrar {Math.min(POR_TANDA, filtrados.length - visibles.length)} más
            </button>
            <p className="text-[0.8125rem] text-musgo">
              Ves {visibles.length} de {filtrados.length}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
