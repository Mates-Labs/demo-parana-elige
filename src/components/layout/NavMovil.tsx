"use client";

// Barra de navegación fija abajo, sólo en el celular. "Proponer" va en el
// centro, en naranja: es la acción que queremos que la gente encuentre.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icono, type NombreIcono } from "@/components/ui/Icono";
import { estaActivo } from "./enlaces";

const ITEMS: { href: string; texto: string; icono: NombreIcono; destacado?: boolean }[] = [
  { href: "/", texto: "Inicio", icono: "inicio" },
  { href: "/categorias", texto: "Categorías", icono: "categorias" },
  { href: "/proponer", texto: "Proponer", icono: "mas", destacado: true },
  { href: "/mapa", texto: "Mapa", icono: "mapa" },
  { href: "/mi-cuenta", texto: "Mi cuenta", icono: "usuario" },
];

export function NavMovil() {
  const ruta = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-linea bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid h-[4.25rem] max-w-lg grid-cols-5">
        {ITEMS.map((item) => {
          const activo = estaActivo(item.href, ruta);
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={activo ? "page" : undefined}
                className={`flex flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold transition-colors ${
                  activo ? "text-marino" : "text-gris"
                }`}
              >
                {item.destacado ? (
                  <span
                    className={`-mt-5 flex size-12 items-center justify-center rounded-full bg-naranja-accion text-white shadow-flotante ring-4 ring-white transition-transform active:scale-95`}
                  >
                    <Icono nombre={item.icono} className="size-6" />
                  </span>
                ) : (
                  <span
                    className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                      activo ? "bg-naranja-claro text-naranja-hover" : ""
                    }`}
                  >
                    <Icono nombre={item.icono} className="size-[1.375rem]" />
                  </span>
                )}
                {item.texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
