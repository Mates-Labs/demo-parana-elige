// Pie: links secundarios, la firma y el aviso de versión de prueba.

import Link from "next/link";
import { Contenedor } from "@/components/ui/Varios";
import { Logo } from "./Logo";

export const INSTAGRAM_LITORAL_LABS = "https://www.instagram.com/litorallabs/";

const LINKS = [
  { href: "/categorias", texto: "Todos los rankings" },
  { href: "/mapa", texto: "Mapa" },
  { href: "/proponer", texto: "Proponer un lugar" },
  { href: "/sobre", texto: "Cómo funciona" },
  { href: "/privacidad", texto: "Privacidad" },
];

export function Pie() {
  return (
    <footer className="mt-auto border-t border-linea bg-hoja">
      <Contenedor className="flex flex-col gap-6 py-8 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="max-w-[38ch] text-[0.9375rem] text-musgo">Los rankings de Paraná, votados por la gente de Paraná.</p>
        </div>
        <nav aria-label="Secundaria">
          <ul className="grid grid-cols-2 gap-x-8 gap-y-1 sm:flex sm:flex-wrap sm:gap-x-1">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="flex min-h-11 items-center rounded-chico text-[0.9375rem] text-musgo hover:text-monte hover:underline hover:underline-offset-4 sm:px-3">
                  {l.texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Contenedor>
      <div className="border-t border-linea">
        <Contenedor className="flex flex-col gap-1 py-4 text-[0.8125rem] text-musgo sm:flex-row sm:justify-between">
          <p>Versión de prueba: los votos y las cuentas son simulados y se guardan solo en este navegador.</p>
          <p>
            Hecho en Paraná por{" "}
            <a href={INSTAGRAM_LITORAL_LABS} target="_blank" rel="noopener noreferrer" className="font-bold text-monte hover:underline">
              Litoral Labs
            </a>
          </p>
        </Contenedor>
      </div>
    </footer>
  );
}
