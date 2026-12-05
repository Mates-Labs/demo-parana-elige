"use client";

import { Modal } from "@/components/ui/Modal";
import { BotonGoogleSim } from "./BotonGoogleSim";

export function HojaIngreso({
  abierto,
  motivo,
  conectando,
  alConectar,
  alCerrar,
}: {
  abierto: boolean;
  /** Nombre del lugar que la persona quería votar, si vino desde "Votar". */
  motivo?: string;
  conectando: boolean;
  alConectar: () => void;
  alCerrar: () => void;
}) {
  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo={motivo ? "Ingresá para votar" : "Ingresá a Paraná Elige"} tituloVisible ancho="sm:max-w-[26rem]">
      <div className="flex flex-col gap-5 pt-1">
        <p className="text-musgo">
          {motivo ? (
            <>
              Tu voto va para <strong className="font-bold text-monte">{motivo}</strong>. Un voto por categoría, y lo podés cambiar cuando quieras.
            </>
          ) : (
            "Un voto por categoría, y lo podés cambiar cuando quieras."
          )}
        </p>
        <BotonGoogleSim onClick={alConectar} cargando={conectando} />
        <p className="text-center text-[0.8125rem] text-musgo">Versión de prueba: no usa tu cuenta real de Google.</p>
      </div>
    </Modal>
  );
}
