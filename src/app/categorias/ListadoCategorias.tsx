"use client";

// Listado de categorías agrupado por sección, con filtros (chips) arriba.
// El filtro es sólo visual: no cambia la URL.

import Link from "next/link";
import { useState } from "react";
import { IconoCategoria } from "@/components/ilustraciones/IconosCategoria";
import { Icono } from "@/components/ui/Icono";
import { Contenedor, formatearNumero } from "@/components/ui/Varios";
import type { CategoriaDemo, SeccionDemo, SlugSeccion } from "@/lib/demo/datos";

export type CategoriaListado = CategoriaDemo & {
  votos: number;
  participantes: number;
  lider: string | null;
};

const TONO: Record<SlugSeccion, { fondo: string; icono: string }> = {
  comida: { fondo: "bg-naranja-claro", icono: "bg-white" },
  paisajes: { fondo: "bg-amarillo-claro", icono: "bg-white" },
  lugares: { fondo: "bg-verde-claro", icono: "bg-white" },
  salidas: { fondo: "bg-celeste-claro", icono: "bg-white" },
};

export function ListadoCategorias({
  secciones,
  categorias,
}: {
  secciones: SeccionDemo[];
  categorias: CategoriaListado[];
}) {
  const [filtro, setFiltro] = useState<SlugSeccion | "todas">("todas");
  const visibles = filtro === "todas" ? secciones : secciones.filter((s) => s.slug === filtro);

  const chips: { valor: SlugSeccion | "todas"; texto: string }[] = [
    { valor: "todas", texto: "Todas" },
    ...secciones.map((s) => ({ valor: s.slug, texto: s.nombre })),
  ];

  return (
    <>
      {/* Filtros: fijos debajo del encabezado al hacer scroll */}
      <div className="sticky top-16 z-20 border-b border-linea bg-crema/95 lg:top-[4.5rem]">
        <Contenedor>
          <div
            role="group"
            aria-label="Filtrar por sección"
            className="sin-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-3 sm:mx-0 sm:px-0"
          >
            {chips.map((chip) => {
              const activo = filtro === chip.valor;
              return (
                <button
                  key={chip.valor}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setFiltro(chip.valor)}
                  className={`h-10 shrink-0 rounded-full px-4 text-[0.9375rem] font-semibold transition-colors ${
                    activo ? "bg-marino text-white" : "bg-white text-marino ring-1 ring-linea hover:ring-arena-oscura"
                  }`}
                >
                  {chip.texto}
                </button>
              );
            })}
          </div>
        </Contenedor>
      </div>

      <Contenedor className="flex flex-col gap-12 py-10 lg:gap-16 lg:py-14">
        {visibles.map((seccion) => {
          const propias = categorias.filter((c) => c.seccion === seccion.slug);
          return (
            <section key={seccion.slug} id={seccion.slug} aria-labelledby={`t-${seccion.slug}`} className="scroll-mt-40">
              <div className="mb-5 flex items-baseline justify-between gap-4">
                <h2 id={`t-${seccion.slug}`} className="text-[1.75rem] font-black sm:text-[2rem]">
                  {seccion.nombre}
                </h2>
                <p className="hidden text-gris sm:block">{seccion.descripcion}</p>
              </div>

              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {propias.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/ranking/${c.slug}`}
                      className="group flex h-full items-stretch gap-4 rounded-tarjeta bg-white p-3 ring-1 ring-linea transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-tarjeta"
                    >
                      <span
                        className={`flex w-20 shrink-0 items-center justify-center rounded-medio sm:w-24 ${TONO[c.seccion].fondo}`}
                      >
                        <IconoCategoria
                          nombre={c.icono}
                          className="size-14 transition-transform duration-300 group-hover:-rotate-6 sm:size-16"
                        />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1 py-1">
                        <span className="text-[1.125rem] leading-tight font-extrabold">{c.titulo}</span>
                        <span className="text-[0.875rem] leading-snug text-gris">{c.descripcion}</span>
                        <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-[0.8125rem]">
                          {c.lider ? (
                            <>
                              <span className="flex items-center gap-1 font-semibold text-marino">
                                <Icono nombre="corona" className="size-4 text-amarillo-oscuro" />
                                {c.lider}
                              </span>
                              <span className="text-gris">{formatearNumero(c.votos)} votos</span>
                            </>
                          ) : (
                            <span className="font-semibold text-naranja-hover">Todavía sin lugares: proponé el primero</span>
                          )}
                        </span>
                      </span>
                      <Icono
                        nombre="chevron-derecha"
                        className="size-5 self-center text-gris-claro transition-colors group-hover:text-marino"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </Contenedor>
    </>
  );
}
