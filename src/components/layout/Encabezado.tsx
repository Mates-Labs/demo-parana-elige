// Encabezado: logo, links (escritorio) y la cuenta. No queda fijo: lo que se
// fija arriba al scrollear es el selector de secciones.

import Link from "next/link";
import { Contenedor } from "@/components/ui/Varios";
import { Logo } from "./Logo";
import { MenuCuenta } from "./MenuCuenta";

const LINKS = [
  { href: "/categorias", texto: "Todos los rankings" },
  { href: "/mapa", texto: "Mapa" },
  { href: "/sobre", texto: "Cómo funciona" },
];

export function Encabezado() {
  return (
    <header className="bg-cal">
      <Contenedor className="flex h-14 items-center justify-between gap-4 sm:h-16">
        <Link href="/" aria-label="Paraná Elige, ir al inicio" className="-m-1 shrink-0 rounded-chico p-1">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <nav aria-label="Principal" className="mr-2 hidden md:block">
            <ul className="flex items-center gap-1">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="flex h-10 items-center rounded-full px-3.5 text-[0.9375rem] text-musgo hover:bg-cal-2 hover:text-monte">
                    {l.texto}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <MenuCuenta />
        </div>
      </Contenedor>
    </header>
  );
}
