// Solicitudes de dueños y encargados: reclamo de ficha, corrección de datos y baja.

import type { Metadata } from "next";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { obtenerSolicitudesAdmin, type EstadoSolicitud } from "@/lib/datos/admin-revision";
import { MENSAJE_ERROR_CARGA, Pestanas, filtroValido } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";
import { TarjetaSolicitud } from "./Solicitudes";

export const metadata: Metadata = { title: "Solicitudes" };

const ESTADOS = ["pendiente", "aprobada", "rechazada"] as const satisfies readonly EstadoSolicitud[];
const TEXTOS: Record<EstadoSolicitud, string> = { pendiente: "Pendientes", aprobada: "Aprobadas", rechazada: "Rechazadas" };

export default async function PaginaSolicitudes({ searchParams }: PageProps<"/admin/solicitudes">) {
  const p = await searchParams;
  const estado = filtroValido(p.estado, ESTADOS, "pendiente");
  const solicitudes = await obtenerSolicitudesAdmin(estado);
  return (
    <>
      <TituloSeccion titulo="Solicitudes" cantidad={solicitudes?.length} descripcion="Pedidos de quienes dicen ser responsables de un lugar. Verificá la prueba antes de aprobar." />
      <Pestanas base="/admin/solicitudes" actual={estado} opciones={ESTADOS.map((e) => ({ valor: e, texto: TEXTOS[e] }))} />
      {solicitudes === null ? (
        <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>
      ) : solicitudes.length === 0 ? (
        <EstadoVacio titulo="Sin solicitudes">No hay solicitudes {TEXTOS[estado].toLowerCase()}.</EstadoVacio>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {solicitudes.map((s) => (
            <li key={s.id}>
              <TarjetaSolicitud solicitud={s} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
