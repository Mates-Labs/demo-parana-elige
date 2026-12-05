"use client";

// Selector de secciones: fijo arriba al scrollear, con scroll horizontal en el
// celular. La sección elegida va en lapacho.

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Contenedor } from "@/components/ui/Varios";
import { IconoSeccion } from "./iconos";

export type SeccionSelector = { slug: string; nombre: string; href: string };

export function SelectorSecciones({ secciones, activa }: { secciones: SeccionSelector[]; activa: string }) {
  const lista = useRef<HTMLUListElement>(null);

  // En el celular, la sección elegida siempre queda a la vista.
  useEffect(() => {
    const ul = lista.current;
    const el = ul?.querySelector<HTMLElement>('[aria-current="page"]')?.parentElement;
    if (ul && el) ul.scrollLeft = el.offsetLeft - ul.clientWidth / 2 + el.clientWidth / 2;
  }, [activa]);

  return (
    <nav aria-label="Secciones" className="sticky top-0 z-30 border-b border-linea bg-cal/90 backdrop-blur-md backdrop-saturate-150">
      <Contenedor className="!px-0 sm:!px-6 lg:!px-8">
        <ul ref={lista} className="sin-scrollbar relative flex gap-2 overflow-x-auto px-4 py-2.5 sm:px-0">
          {secciones.map((s) => {
            const elegida = s.slug === activa;
            return (
              <li key={s.slug} className="shrink-0">
                <Link
                  href={s.href}
                  scroll={false}
                  aria-current={elegida ? "page" : undefined}
                  className={`presionable flex h-11 items-center gap-2 rounded-full border px-4 text-[0.9375rem] font-bold ${
                    elegida ? "border-lapacho bg-lapacho text-white" : "border-linea bg-hoja text-monte hover:border-linea-2"
                  }`}
                >
                  <IconoSeccion slug={s.slug} className="size-[1.125rem]" />
                  {s.nombre}
                </Link>
              </li>
            );
          })}
        </ul>
      </Contenedor>
    </nav>
  );
}
