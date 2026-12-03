// Pie de página: bloque marino con una ola arriba (el río) y la firma de
// Litoral Labs.

import Link from "next/link";
import { Icono } from "@/components/ui/Icono";
import { Logo } from "./Logo";

export const INSTAGRAM_LITORAL_LABS = "https://www.instagram.com/litorallabs/";

const LINKS = [
  { href: "/categorias", texto: "Categorías" },
  { href: "/mapa", texto: "Mapa" },
  { href: "/proponer", texto: "Proponer un lugar" },
  { href: "/sobre", texto: "Sobre el proyecto" },
  { href: "/privacidad", texto: "Privacidad" },
];

export function Pie() {
  return (
    <footer className="mt-auto text-white">
      {/* Ola: la orilla del río */}
      <svg viewBox="0 0 1440 48" preserveAspectRatio="none" aria-hidden="true" className="block h-6 w-full sm:h-10">
        <path
          d="M0 30c120-18 240-18 360 0s240 18 360 0 240-18 360 0 240 18 360 0v18H0Z"
          fill="#172943"
        />
      </svg>
      <div className="bg-marino">
        <div className="mx-auto grid w-full max-w-[1200px] gap-10 px-4 pt-8 pb-10 sm:px-6 md:grid-cols-[1.3fr_1fr] lg:px-8 lg:pt-10 lg:pb-12">
          <div className="flex flex-col gap-4">
            <Logo claro />
            <p className="max-w-[38ch] text-[0.9375rem] leading-relaxed text-white/75">
              Los paranaenses eligen. Todos descubren. Los rankings se arman con los votos de la gente:
              una cuenta, un voto por categoría.
            </p>
            <a
              href={INSTAGRAM_LITORAL_LABS}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[0.9375rem] font-semibold transition-colors hover:bg-white/20"
            >
              <Icono nombre="instagram" className="size-5" />
              @litorallabs
            </a>
          </div>

          <nav aria-label="Secundaria">
            <ul className="grid grid-cols-2 gap-x-6 gap-y-3 text-[0.9375rem]">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-white/80 underline-offset-4 hover:text-white hover:underline">
                    {link.texto}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="border-t border-white/15">
          <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-2 px-4 py-5 text-[0.875rem] text-white/70 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p className="flex items-center gap-1.5">
              Hecho con
              <Icono nombre="corazon" className="size-4 text-naranja" titulo="cariño" />
              por{" "}
              <a
                href={INSTAGRAM_LITORAL_LABS}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-white hover:text-amarillo"
              >
                Litoral Labs
              </a>
            </p>
            <p>Paraná · Entre Ríos · Argentina</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
