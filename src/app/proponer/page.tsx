// Proponer un lugar: formulario de DEMOSTRACIÓN (valida en pantalla y muestra
// el mensaje de éxito, pero no envía nada). En la Fase 4 se conecta a una
// Server Action que guarda la propuesta como "pendiente".

import type { Metadata } from "next";
import { IlustracionProponer } from "@/components/ilustraciones/Pequenas";
import { Icono } from "@/components/ui/Icono";
import { Contenedor } from "@/components/ui/Varios";
import { CATEGORIAS, SECCIONES } from "@/lib/demo/datos";
import { FormularioPropuesta } from "./FormularioPropuesta";

export const metadata: Metadata = {
  title: "Proponer un lugar",
  description: "Sumá un lugar de Paraná a los rankings.",
};

const PASOS = [
  { icono: "editar" as const, texto: "Completás los datos del lugar." },
  { icono: "reloj" as const, texto: "Lo revisamos (suele tardar unos días)." },
  { icono: "voto" as const, texto: "Si está todo bien, entra al ranking y se puede votar." },
];

export default function PaginaProponer() {
  const categorias = SECCIONES.map((s) => ({
    seccion: s.nombre,
    opciones: CATEGORIAS.filter((c) => c.seccion === s.slug).map((c) => ({ valor: c.slug, texto: c.nombre })),
  }));

  return (
    <main>
      <Contenedor className="grid gap-8 py-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:py-14">
        <div className="flex flex-col gap-5 lg:sticky lg:top-28 lg:self-start">
          <IlustracionProponer className="hidden h-auto w-56 lg:block" />
          <h1 className="text-[2.5rem] leading-none font-black sm:text-[3.25rem]">Proponer un lugar</h1>
          <p className="max-w-[42ch] text-[1.125rem] leading-relaxed text-gris">
            ¿Conocés un lugar que todos deberían descubrir? Contanos cuál es y por qué lo recomendás.
          </p>
          {/* Es una secuencia real, por eso va numerada */}
          <ol className="flex flex-col gap-3 rounded-tarjeta bg-white p-5 ring-1 ring-linea">
            {PASOS.map((paso, i) => (
              <li key={paso.texto} className="flex items-start gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-celeste-claro font-titulo font-black text-celeste-oscuro">
                  {i + 1}
                </span>
                <span className="flex items-center gap-2 pt-1 text-[0.9375rem]">
                  <Icono nombre={paso.icono} className="size-4 shrink-0 text-gris" />
                  {paso.texto}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <FormularioPropuesta categorias={categorias} />
      </Contenedor>
    </main>
  );
}
