// Errores de la app: fallas del servidor y del navegador agrupadas por tipo y día, sin datos
// de personas. Se guardan 14 días. Marcá como vistos los que ya revisaste.

import type { Metadata } from "next";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { obtenerErroresAdmin } from "@/lib/datos/admin-errores";
import { MENSAJE_ERROR_CARGA, Pestanas, filtroValido } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";
import { AccionesErrores, TarjetaError } from "./Errores";

export const metadata: Metadata = { title: "Errores" };

const FILTROS = ["nuevos", "todos"] as const;

export default async function PaginaErrores({ searchParams }: PageProps<"/admin/errores">) {
  const p = await searchParams;
  const filtro = filtroValido(p.estado, FILTROS, "nuevos");
  const errores = await obtenerErroresAdmin(filtro);
  return (
    <>
      <TituloSeccion
        titulo="Errores de la app"
        cantidad={errores?.length}
        descripcion="Cuando algo falla en el sitio queda acá, sin datos de quien lo vio. Se borran solos a los 14 días."
      />
      <Pestanas
        base="/admin/errores"
        actual={filtro}
        opciones={[
          { valor: "nuevos", texto: "Nuevos" },
          { valor: "todos", texto: "Todos" },
        ]}
      />
      {errores === null ? (
        <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>
      ) : (
        <>
          <AccionesErrores nuevos={errores.filter((e) => !e.visto).length} hayVistos={filtro === "nuevos" ? null : errores.some((e) => e.visto)} />
          {errores.length === 0 ? (
            <EstadoVacio titulo={filtro === "nuevos" ? "Sin errores nuevos" : "Sin errores en 14 días"}>
              {filtro === "nuevos" ? "Todo lo que falló ya está revisado. Si aparece algo, se suma acá." : "No se registró ninguna falla. Eso es buena señal."}
            </EstadoVacio>
          ) : (
            <ul className="grid gap-3 xl:grid-cols-2">
              {errores.map((e) => (
                <li key={e.id}>
                  <TarjetaError error={e} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
