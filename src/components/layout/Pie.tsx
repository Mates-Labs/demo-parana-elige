// Pie: ola oscura con la firma, el lugar y los links secundarios.

import { Heart, MapPin } from "lucide-react";
import Link from "next/link";
import { Ondas, OlaPie } from "@/components/ilustraciones/Ilustraciones";
import { Contenedor } from "@/components/ui/Varios";

export const INSTAGRAM_LITORAL_LABS = "https://www.instagram.com/litorallabs/";

const LINKS = [
  { href: "/categorias", texto: "Categorías" },
  { href: "/mapa", texto: "Mapa" },
  { href: "/proponer", texto: "Proponer un lugar" },
  { href: "/sobre", texto: "Sobre el proyecto" },
  { href: "/terminos", texto: "Términos" },
  { href: "/privacidad", texto: "Privacidad" },
  { href: "/cookies", texto: "Cookies" },
  { href: "/bases-del-ranking", texto: "Bases del ranking" },
  { href: "/contacto", texto: "Contacto" },
];

export function Pie() {
  return (
    <footer className="mt-auto bg-cal">
      <OlaPie className="block h-8 w-full sm:h-12" />
      <div className="-mt-px bg-marino text-white">
        <Contenedor className="pt-2 pb-8">
          <nav aria-label="Secundaria">
            <ul className="flex flex-wrap justify-center gap-x-1 gap-y-0 sm:justify-start">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="flex min-h-11 items-center rounded-full px-3 text-[0.9375rem] text-white/75 hover:text-white hover:underline hover:underline-offset-4">
                    {l.texto}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-4 grid items-center gap-5 text-[0.9375rem] sm:grid-cols-[1fr_auto_1fr]">
            <p className="flex items-center justify-center gap-2.5 sm:justify-start">
              <Heart className="size-5 fill-lapacho text-lapacho" aria-hidden="true" />
              <span>
                Hecho por{" "}
                <a href={INSTAGRAM_LITORAL_LABS} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold hover:underline">
                  Litoral Labs
                </a>
              </span>
            </p>
            <Ondas className="mx-auto hidden h-7 w-auto opacity-90 sm:block" />
            <p className="flex items-center justify-center gap-2 sm:justify-end">
              <MapPin className="size-5 fill-white/10" aria-hidden="true" />
              Paraná &bull; Entre Ríos &bull; Argentina
            </p>
          </div>
        </Contenedor>
      </div>
    </footer>
  );
}
