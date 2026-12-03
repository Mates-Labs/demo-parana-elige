// Categorías: todas las secciones con sus rankings y un filtro por sección.
// Datos de demostración (src/lib/demo/datos.ts).

import type { Metadata } from "next";
import { IlustracionSeccion } from "@/components/ilustraciones/IlustracionesSeccion";
import { AvisoDemo, Contenedor } from "@/components/ui/Varios";
import { CATEGORIAS, obtenerRanking, SECCIONES, TEMPORADA_DEMO, totalVotos } from "@/lib/demo/datos";
import { ListadoCategorias, type CategoriaListado } from "./ListadoCategorias";

export const metadata: Metadata = {
  title: "Categorías",
  description: "Todos los rankings de Lo Mejor de Paraná: comida, paisajes, lugares y salidas.",
};

export default function Categorias() {
  // Armamos en el servidor lo que el listado necesita mostrar.
  const categorias: CategoriaListado[] = CATEGORIAS.map((c) => {
    const ranking = obtenerRanking(c.slug);
    return {
      ...c,
      votos: totalVotos(c.slug),
      participantes: ranking.length,
      lider: ranking[0]?.lugar.nombre ?? null,
    };
  });

  return (
    <main>
      {/* Encabezado ilustrado: las cuatro secciones como una tira */}
      <section className="border-b border-linea">
        <Contenedor className="flex flex-col gap-6 pt-8 pb-10 lg:flex-row lg:items-end lg:justify-between lg:pt-14 lg:pb-14">
          <div className="flex max-w-xl flex-col gap-4">
            <h1 className="text-[2.5rem] leading-none font-black sm:text-[3.25rem]">Categorías</h1>
            <p className="text-[1.125rem] leading-relaxed text-gris">
              Elegí una categoría, mirá cómo viene el ranking y votá tu favorito. Podés votar una vez en cada
              una y cambiar tu voto mientras dure la temporada {TEMPORADA_DEMO}.
            </p>
            <AvisoDemo />
          </div>
          <div className="grid w-full max-w-md grid-cols-4 gap-2 self-center lg:self-auto" aria-hidden="true">
            {SECCIONES.map((s, i) => (
              <div
                key={s.slug}
                className={`overflow-hidden rounded-medio ${
                  ["bg-naranja-claro", "bg-amarillo-claro", "bg-verde-claro", "bg-celeste-claro"][i]
                } ${i % 2 ? "translate-y-3" : ""}`}
              >
                <IlustracionSeccion seccion={s.slug} className="h-auto w-full" />
              </div>
            ))}
          </div>
        </Contenedor>
      </section>

      <ListadoCategorias secciones={SECCIONES} categorias={categorias} />
    </main>
  );
}
