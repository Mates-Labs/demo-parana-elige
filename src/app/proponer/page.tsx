import type { Metadata } from "next";
import { metadatosPagina } from "@/lib/seo";
import { Contenedor } from "@/components/ui/Varios";
import { FormularioPropuesta } from "@/components/participacion/HojaPropuesta";

export const metadata: Metadata = metadatosPagina({
  titulo: "Proponer un lugar",
  descripcion: "¿Falta tu lugar favorito de Paraná en algún ranking? Proponelo y lo sumamos.",
  ruta: "/proponer",
});

export default function PaginaProponer() {
  return (
    <main className="flex-1 pb-16">
      <Contenedor className="max-w-[560px] pt-6 sm:pt-10">
        <h1 className="text-[1.75rem] sm:text-[2.25rem]">¿Falta tu lugar favorito?</h1>
        <div className="mt-4 rounded-tarjeta border border-linea bg-hoja p-5 sm:p-7">
          <FormularioPropuesta />
        </div>
      </Contenedor>
    </main>
  );
}
