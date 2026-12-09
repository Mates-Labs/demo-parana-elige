// Temporada: fecha de apertura y cierre de la votación, y alta de temporadas nuevas.

import type { Metadata } from "next";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { obtenerTemporadasAdmin } from "@/lib/datos/admin";
import { MENSAJE_ERROR_CARGA } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";
import { FormularioTemporada, TarjetaTemporada } from "./Temporadas";

export const metadata: Metadata = { title: "Temporadas" };

export default async function PaginaTemporadas() {
  const temporadas = await obtenerTemporadasAdmin();
  return (
    <>
      <TituloSeccion titulo="Temporadas" cantidad={temporadas?.length} descripcion="Solo una temporada está activa a la vez. Los votos se cuentan por temporada." />
      {temporadas === null ? (
        <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>
      ) : temporadas.length === 0 ? (
        <EstadoVacio titulo="Todavía no hay temporadas">Creá la primera abajo y activala para habilitar los votos.</EstadoVacio>
      ) : (
        <ul className="flex flex-col gap-3">
          {temporadas.map((t) => (
            <li key={t.id}>
              <TarjetaTemporada temporada={t} />
            </li>
          ))}
        </ul>
      )}
      <section aria-labelledby="titulo-nueva-temporada" className="flex flex-col gap-3 rounded-tarjeta border border-linea bg-hoja p-4 sm:p-5">
        <h2 id="titulo-nueva-temporada" className="text-[1.25rem] font-bold">
          Nueva temporada
        </h2>
        <FormularioTemporada temporada={null} />
      </section>
    </>
  );
}
