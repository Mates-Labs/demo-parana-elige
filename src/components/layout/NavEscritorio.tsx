"use client";

// Navegación de escritorio: la sección actual queda marcada con una píldora.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ENLACES_NAV, estaActivo } from "./enlaces";

export function NavEscritorio() {
  const ruta = usePathname();
  return (
    <nav aria-label="Principal" className="hidden lg:block">
      <ul className="flex items-center gap-1">
        {ENLACES_NAV.map((enlace) => {
          const activo = estaActivo(enlace.href, ruta);
          return (
            <li key={enlace.href}>
              <Link
                href={enlace.href}
                aria-current={activo ? "page" : undefined}
                className={`rounded-full px-3.5 py-2 text-[0.9375rem] font-semibold transition-colors ${
                  activo ? "bg-marino text-white" : "text-marino hover:bg-arena"
                }`}
              >
                {enlace.texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
