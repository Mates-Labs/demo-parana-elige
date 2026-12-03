"use client";

// Explorador del mapa: buscador, filtros por sección, marcadores y tarjetas.
//
// Escritorio: panel lateral con la lista + mapa grande con una tarjeta
//             flotante del lugar elegido.
// Celular:    mapa a pantalla completa que se puede arrastrar, buscador y
//             filtros arriba, y un carrusel de tarjetas abajo. Tocar un
//             marcador lleva el carrusel a esa tarjeta (y al revés).

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { MapaParana } from "@/components/ilustraciones/MapaParana";
import { PinMapa } from "@/components/mapa/PinMapa";
import { FotoEjemplo } from "@/components/ui/FotoEjemplo";
import { Icono } from "@/components/ui/Icono";
import type { CategoriaDemo, LugarDemo, SeccionDemo, SlugSeccion } from "@/lib/demo/datos";

export type LugarMapa = {
  lugar: LugarDemo;
  categoria: CategoriaDemo;
  /** Mejor puesto del lugar en algún ranking */
  posicion: number;
  categoriaPosicion: string;
};

export function ExploradorMapa({ lugares, secciones }: { lugares: LugarMapa[]; secciones: SeccionDemo[] }) {
  const [busqueda, setBusqueda] = useState("");
  const [seccion, setSeccion] = useState<SlugSeccion | "todas">("todas");
  const [elegido, setElegido] = useState<string | null>(lugares[0]?.lugar.slug ?? null);
  const lienzoMovil = useRef<HTMLDivElement>(null);
  const carrusel = useRef<HTMLUListElement>(null);

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return lugares.filter(
      (l) =>
        (seccion === "todas" || l.categoria.seccion === seccion) &&
        (!texto ||
          l.lugar.nombre.toLowerCase().includes(texto) ||
          l.lugar.barrio.toLowerCase().includes(texto) ||
          l.categoria.nombre.toLowerCase().includes(texto)),
    );
  }, [lugares, busqueda, seccion]);

  const seleccionado = visibles.find((l) => l.lugar.slug === elegido) ?? null;

  // En el celular arrancamos con el mapa centrado en la costanera / centro.
  useEffect(() => {
    const el = lienzoMovil.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) * 0.55;
  }, []);

  function elegirDesdeMapa(slug: string) {
    setElegido(slug);
    // Lleva el carrusel del celular a la tarjeta.
    const tarjeta = carrusel.current?.querySelector<HTMLElement>(`[data-slug="${slug}"]`);
    tarjeta?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  const marcadores = (
    <>
      <MapaParana className="absolute inset-0 h-full w-full" />
      {visibles.map((l) => {
        const activo = l.lugar.slug === elegido;
        return (
          <button
            key={l.lugar.slug}
            type="button"
            onClick={() => elegirDesdeMapa(l.lugar.slug)}
            aria-label={`${l.lugar.nombre}, ${l.categoria.nombre}`}
            aria-pressed={activo}
            className="absolute -translate-x-1/2 -translate-y-full rounded-full"
            style={{ left: `${l.lugar.mapa.x / 10}%`, top: `${l.lugar.mapa.y / 7}%`, zIndex: activo ? 10 : 1 }}
          >
            <PinMapa icono={l.lugar.icono} seleccionado={activo} posicion={l.posicion} />
          </button>
        );
      })}
    </>
  );

  const buscador = (
    <label className="flex h-12 items-center gap-2 rounded-full bg-white px-4 shadow-tarjeta ring-1 ring-linea focus-within:ring-2 focus-within:ring-marino">
      <Icono nombre="buscar" className="size-5 shrink-0 text-gris" />
      <span className="sr-only">Buscar un lugar</span>
      <input
        type="search"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscá un lugar o un barrio"
        className="w-full bg-transparent text-base placeholder:text-gris-claro focus:outline-none"
      />
    </label>
  );

  const filtros = (
    <div role="group" aria-label="Filtrar por sección" className="sin-scrollbar flex gap-2 overflow-x-auto">
      {[{ slug: "todas" as const, nombre: "Todos" }, ...secciones].map((s) => {
        const activo = seccion === s.slug;
        return (
          <button
            key={s.slug}
            type="button"
            aria-pressed={activo}
            onClick={() => setSeccion(s.slug)}
            className={`h-9 shrink-0 rounded-full px-3.5 text-[0.875rem] font-semibold shadow-sm transition-colors ${
              activo ? "bg-marino text-white" : "bg-white text-marino ring-1 ring-linea hover:ring-arena-oscura"
            }`}
          >
            {s.nombre}
          </button>
        );
      })}
    </div>
  );

  const sinResultados = (
    <div className="flex flex-col items-center gap-2 rounded-tarjeta bg-white p-6 text-center ring-1 ring-linea">
      <Icono nombre="buscar" className="size-7 text-gris-claro" />
      <p className="font-bold">No encontramos lugares con “{busqueda}”.</p>
      <button
        type="button"
        onClick={() => {
          setBusqueda("");
          setSeccion("todas");
        }}
        className="text-[0.9375rem] font-bold text-marino underline underline-offset-4"
      >
        Limpiar la búsqueda
      </button>
    </div>
  );

  return (
    <>
      {/* =========================================================== Celular */}
      <div className="relative flex h-[calc(100dvh-4rem-4.25rem-env(safe-area-inset-bottom))] flex-col lg:hidden">
        <div className="absolute inset-x-0 top-0 z-20 flex flex-col gap-2.5 p-3">
          {buscador}
          {filtros}
        </div>

        <div ref={lienzoMovil} className="sin-scrollbar relative flex-1 overflow-auto bg-celeste-claro">
          <div className="relative aspect-[10/7] h-full">{marcadores}</div>
        </div>

        <div className="absolute inset-x-0 bottom-0 z-20 pb-3">
          {visibles.length === 0 ? (
            <div className="px-3">{sinResultados}</div>
          ) : (
            <ul ref={carrusel} className="sin-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-3">
              {visibles.map((l) => (
                <li key={l.lugar.slug} data-slug={l.lugar.slug} className="w-[85%] max-w-sm shrink-0 snap-center">
                  <TarjetaMapa item={l} activo={l.lugar.slug === elegido} alElegir={() => setElegido(l.lugar.slug)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* ========================================================= Escritorio */}
      <div className="hidden grid-cols-[380px_minmax(0,1fr)] border-b border-linea lg:grid">
        <aside className="relative border-r border-linea bg-crema">
          <div className="absolute inset-0 flex flex-col">
          <div className="flex flex-col gap-3 border-b border-linea p-5">
            <h2 className="text-[1.75rem] font-black">Mapa</h2>
            {buscador}
            {filtros}
            <p className="text-[0.8125rem] text-gris">
              {visibles.length} {visibles.length === 1 ? "lugar" : "lugares"} · mapa ilustrado y lugares de ejemplo
            </p>
          </div>
          <ul className="flex flex-1 flex-col gap-2 overflow-y-auto p-3">
            {visibles.length === 0 && <li>{sinResultados}</li>}
            {visibles.map((l) => (
              <li key={l.lugar.slug}>
                <button
                  type="button"
                  onClick={() => setElegido(l.lugar.slug)}
                  aria-pressed={l.lugar.slug === elegido}
                  className={`flex w-full items-center gap-3 rounded-tarjeta p-2.5 text-left transition-colors ${
                    l.lugar.slug === elegido ? "bg-white shadow-tarjeta ring-2 ring-naranja-accion" : "hover:bg-white"
                  }`}
                >
                  <FotoEjemplo icono={l.lugar.icono} etiqueta={false} className="size-14 shrink-0 rounded-medio" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-extrabold">{l.lugar.nombre}</span>
                    <span className="truncate text-[0.8125rem] text-gris">
                      {l.categoria.nombre} · {l.lugar.barrio}
                    </span>
                    {l.posicion <= 3 && (
                      <span className="mt-0.5 flex items-center gap-1 text-[0.8125rem] font-semibold text-amarillo-oscuro">
                        <Icono nombre="corona" className="size-3.5" />
                        {l.posicion}° en {l.categoriaPosicion}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          </div>
        </aside>

        <div className="relative aspect-[10/7] w-full overflow-hidden bg-celeste-claro">
          {marcadores}

          {seleccionado && (
            <div className="absolute bottom-6 left-6 z-20 w-[340px]">
              <TarjetaMapa item={seleccionado} activo alCerrar={() => setElegido(null)} />
            </div>
          )}

          <div className="absolute top-5 right-5 z-20 flex flex-col overflow-hidden rounded-medio bg-white shadow-tarjeta ring-1 ring-linea">
            <button type="button" aria-label="Acercar" className="flex size-10 items-center justify-center hover:bg-arena">
              <Icono nombre="mas" className="size-5" />
            </button>
            <span className="h-px bg-linea" />
            <button type="button" aria-label="Alejar" className="flex size-10 items-center justify-center hover:bg-arena">
              <span className="h-0.5 w-3.5 rounded-full bg-marino" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function TarjetaMapa({
  item,
  activo,
  alElegir,
  alCerrar,
}: {
  item: LugarMapa;
  activo: boolean;
  alElegir?: () => void;
  alCerrar?: () => void;
}) {
  const { lugar, categoria, posicion, categoriaPosicion } = item;
  return (
    <article
      onClick={alElegir}
      className={`relative flex gap-3 rounded-tarjeta bg-white p-2.5 shadow-flotante transition-[box-shadow] ${
        activo ? "ring-2 ring-naranja-accion" : "ring-1 ring-linea"
      }`}
    >
      <FotoEjemplo icono={lugar.icono} etiqueta={false} className="w-24 shrink-0 self-stretch rounded-medio" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-0.5 pr-1">
        <p className="text-[0.75rem] font-bold text-naranja-hover">{categoria.nombre}</p>
        <h3 className="truncate text-[1.0625rem] leading-tight font-extrabold">{lugar.nombre}</h3>
        <p className="flex items-center gap-1 text-[0.8125rem] text-gris">
          <Icono nombre="ubicacion" className="size-3.5" />
          {lugar.barrio}
        </p>
        {posicion <= 3 && (
          <p className="flex items-center gap-1 text-[0.8125rem] font-semibold text-amarillo-oscuro">
            <Icono nombre="corona" className="size-3.5" />
            {posicion}° en {categoriaPosicion}
          </p>
        )}
        <Link
          href={`/lugar/${lugar.slug}`}
          className="mt-1.5 inline-flex items-center gap-1 self-start text-[0.875rem] font-bold text-marino underline-offset-4 hover:underline"
        >
          Ver el lugar
          <Icono nombre="chevron-derecha" className="size-4" />
        </Link>
      </div>
      {alCerrar && (
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar"
          className="absolute top-1.5 right-1.5 rounded-full p-1.5 text-gris hover:bg-arena hover:text-marino"
        >
          <Icono nombre="cerrar" className="size-4" />
        </button>
      )}
    </article>
  );
}
