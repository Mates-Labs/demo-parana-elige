// Sobre el proyecto: qué es, cómo se vota, cómo cuidamos los rankings y quién
// lo hace.

import type { Metadata } from "next";
import { EscenaParana } from "@/components/ilustraciones/EscenaParana";
import { IlustracionUrna } from "@/components/ilustraciones/Pequenas";
import { INSTAGRAM_LITORAL_LABS } from "@/components/layout/Pie";
import { Boton } from "@/components/ui/Boton";
import { Icono, type NombreIcono } from "@/components/ui/Icono";
import { Contenedor } from "@/components/ui/Varios";

export const metadata: Metadata = {
  title: "Sobre el proyecto",
  description: "Qué es Lo Mejor de Paraná y cómo funcionan los rankings.",
};

const REGLAS: { icono: NombreIcono; titulo: string; texto: string }[] = [
  { icono: "usuario", titulo: "Una cuenta, un voto", texto: "Votás con tu cuenta de Google, una vez por categoría. Podés cambiar tu voto durante la temporada." },
  { icono: "calendario", titulo: "Temporadas", texto: "Cada año arranca una temporada nueva y los rankings vuelven a cero. Los ganadores quedan guardados." },
  { icono: "escudo", titulo: "Rankings cuidados", texto: "Revisamos votos sospechosos y moderamos cada lugar y foto antes de publicarlos." },
  { icono: "corazon", titulo: "Sin pagar para aparecer", texto: "Ningún lugar paga por estar ni por subir puestos. Lo deciden los votos." },
];

export default function Sobre() {
  return (
    <main>
      <Contenedor className="grid items-center gap-8 py-10 lg:grid-cols-2 lg:gap-14 lg:py-16">
        <div className="flex flex-col items-start gap-5">
          <h1 className="text-[2.5rem] leading-none font-black sm:text-[3.5rem]">Los paranaenses eligen. Todos descubren.</h1>
          <p className="max-w-[48ch] text-[1.125rem] leading-relaxed text-gris">
            Lo Mejor de Paraná es un ranking hecho por la gente de la ciudad: la milanesa, el atardecer, la
            plaza para el mate. Vos votás tus favoritos y quien llega a Paraná (o quien vive acá hace años)
            descubre adónde ir.
          </p>
        </div>
        <EscenaParana className="h-auto w-full" />
      </Contenedor>

      <section className="bg-white py-12 lg:py-16">
        <Contenedor>
          <h2 className="mb-8 text-[2rem] font-black sm:text-[2.5rem]">Cómo funciona</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {REGLAS.map((r) => (
              <li key={r.titulo} className="flex flex-col gap-3 rounded-tarjeta bg-crema p-5">
                <span className="flex size-11 items-center justify-center rounded-full bg-marino text-white">
                  <Icono nombre={r.icono} className="size-5" />
                </span>
                <h3 className="text-[1.1875rem] font-extrabold">{r.titulo}</h3>
                <p className="text-[0.9375rem] text-gris">{r.texto}</p>
              </li>
            ))}
          </ul>
        </Contenedor>
      </section>

      <Contenedor className="py-12 lg:py-16">
        <div className="grid items-center gap-6 rounded-grande bg-celeste-claro p-6 sm:p-10 md:grid-cols-[auto_minmax(0,1fr)] md:gap-10">
          <IlustracionUrna className="mx-auto h-auto w-40 md:w-48" />
          <div className="flex flex-col items-start gap-4">
            <h2 className="text-[1.75rem] font-black sm:text-[2.25rem]">Hecho por Litoral Labs</h2>
            <p className="max-w-[52ch] text-marino/80">
              Lo Mejor de Paraná es un proyecto de Litoral Labs. Si tenés ideas para el ranking o encontrás algo
              que no funciona, escribinos por Instagram.
            </p>
            <Boton href={INSTAGRAM_LITORAL_LABS} variante="marino" tamano="chico" icono="instagram" target="_blank" rel="noopener noreferrer">
              @litorallabs
            </Boton>
          </div>
        </div>
      </Contenedor>
    </main>
  );
}
