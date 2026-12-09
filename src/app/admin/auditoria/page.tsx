// Auditoría: quién hizo qué (acciones del panel y cambios de estado de lugares, fotos y reseñas).

import type { Metadata } from "next";
import Link from "next/link";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { obtenerAuditoria } from "@/lib/datos/admin-revision";
import { fechaHora } from "@/lib/visual";
import { MENSAJE_ERROR_CARGA } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";

export const metadata: Metadata = { title: "Auditoría" };

const ENTIDADES = ["lugares", "fotos", "resenas", "categorias", "temporadas", "alertas_votos", "reportes", "solicitudes_lugar", "perfiles"] as const;

function resumirDetalle(detalle: Record<string, unknown>): string {
  const partes = Object.entries(detalle)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`);
  return partes.join(" · ").slice(0, 240);
}

export default async function PaginaAuditoria({ searchParams }: PageProps<"/admin/auditoria">) {
  const p = await searchParams;
  const entidad = (ENTIDADES as readonly string[]).find((e) => e === p.entidad);
  const registros = await obtenerAuditoria({ entidad, limite: 200 });
  return (
    <>
      <TituloSeccion titulo="Auditoría" cantidad={registros?.length} descripcion="Los últimos 200 movimientos. Se conservan 24 meses." />
      <nav aria-label="Filtrar por entidad" className="sin-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {[{ v: "", t: "Todo" }, ...ENTIDADES.map((e) => ({ v: e, t: e.replace("_", " ") }))].map((o) => {
          const activo = (entidad ?? "") === o.v;
          return (
            <Link
              key={o.v || "todo"}
              href={o.v ? `/admin/auditoria?entidad=${o.v}` : "/admin/auditoria"}
              aria-current={activo ? "page" : undefined}
              className={`presionable shrink-0 inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] font-semibold ${activo ? "bg-monte text-white" : "bg-hoja ring-1 ring-linea ring-inset hover:bg-white"}`}
            >
              {o.t}
            </Link>
          );
        })}
      </nav>
      {registros === null ? (
        <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>
      ) : registros.length === 0 ? (
        <EstadoVacio titulo="Sin movimientos">Todavía no hay acciones registradas con este filtro.</EstadoVacio>
      ) : (
        <ul className="flex flex-col gap-2">
          {registros.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 rounded-tarjeta bg-hoja p-3.5 shadow-suave sm:flex-row sm:items-baseline sm:gap-4">
              <p className="font-mono text-[0.8125rem] font-semibold sm:w-56 sm:shrink-0">{r.accion}</p>
              <p className="min-w-0 flex-1 text-[0.875rem] break-words text-tinta-2">
                {resumirDetalle(r.detalle) || "—"}
                {r.entidadId && <span className="block font-mono text-[0.75rem] text-tinta-3">{r.entidad} · {r.entidadId}</span>}
              </p>
              <p className="text-[0.8125rem] text-tinta-2 sm:w-52 sm:shrink-0 sm:text-right">
                {r.actor?.nombre ?? (r.actor ? r.actor.id.slice(0, 8) : "Sistema")} · {fechaHora(r.creadoEn)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
