// Reportes de reseñas, fotos y lugares hechos por la comunidad.

import type { Metadata } from "next";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { obtenerReportesAdmin, type EstadoReporte } from "@/lib/datos/admin-revision";
import { MENSAJE_ERROR_CARGA, Pestanas, filtroValido } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";
import { TarjetaReporte } from "./Reportes";

export const metadata: Metadata = { title: "Reportes" };

const ESTADOS = ["abierto", "resuelto", "descartado"] as const satisfies readonly EstadoReporte[];
const TEXTOS: Record<EstadoReporte, string> = { abierto: "Abiertos", resuelto: "Resueltos", descartado: "Descartados" };

export default async function PaginaReportes({ searchParams }: PageProps<"/admin/reportes">) {
  const p = await searchParams;
  const estado = filtroValido(p.estado, ESTADOS, "abierto");
  const reportes = await obtenerReportesAdmin(estado);
  return (
    <>
      <TituloSeccion titulo="Reportes" cantidad={reportes?.length} descripcion="Al resolver un reporte se cierran todos los que tiene el mismo contenido." />
      <Pestanas base="/admin/reportes" actual={estado} opciones={ESTADOS.map((e) => ({ valor: e, texto: TEXTOS[e] }))} />
      {reportes === null ? (
        <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>
      ) : reportes.length === 0 ? (
        <EstadoVacio titulo="Sin reportes">No hay reportes {TEXTOS[estado].toLowerCase()}.</EstadoVacio>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {reportes.map((r) => (
            <li key={r.id}>
              <TarjetaReporte reporte={r} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
