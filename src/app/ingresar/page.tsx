import type { Metadata } from "next";
import { Contenedor } from "@/components/ui/Varios";
import { PanelIngresoSim } from "./PanelIngresoSim";

export const metadata: Metadata = { title: "Ingresar", robots: { index: false } };

export default function PaginaIngresar() {
  return (
    <main className="flex-1 pb-16">
      <Contenedor className="max-w-[440px] pt-10 sm:pt-16">
        <h1 className="text-[1.75rem]">Ingresá a Paraná Elige</h1>
        <p className="mt-2 text-musgo">Un voto por categoría, y lo podés cambiar cuando quieras.</p>
        <div className="mt-6">
          <PanelIngresoSim />
        </div>
      </Contenedor>
    </main>
  );
}
