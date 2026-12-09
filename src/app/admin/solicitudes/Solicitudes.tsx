"use client";

import Link from "next/link";
import { useState } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { resolverSolicitudLugar } from "@/lib/acciones/admin-revision";
import type { SolicitudAdmin } from "@/lib/datos/admin-revision";
import { fechaHora } from "@/lib/visual";
import { ModalMotivo } from "../moderacion/Moderacion";
import { useAccion } from "../_ui/piezas";

const TIPOS = { reclamo: "Reclamo de dueño", correccion: "Corrección de datos", baja: "Pedido de baja" } as const;
const CAMPOS: Record<string, string> = {
  direccion: "Dirección",
  barrio: "Barrio",
  telefono: "Teléfono",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  web: "Web",
};
const EFECTO = {
  reclamo: "Al aprobar, la persona queda como responsable de la ficha y el lugar figura como verificado.",
  correccion: "Al aprobar, se aplican los cambios pedidos a la ficha (los vacíos no pisan nada).",
  baja: "Al aprobar, el lugar deja de mostrarse en el sitio.",
} as const;

export function TarjetaSolicitud({ solicitud }: { solicitud: SolicitudAdmin }) {
  const { pendiente, ejecutar } = useAccion();
  const [rechazo, setRechazo] = useState(false);
  const abierta = solicitud.estado === "pendiente";
  const cambios = Object.entries(solicitud.cambios).filter(([, v]) => v.trim() !== "");
  return (
    <article className="flex flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Etiqueta tono={solicitud.tipo === "baja" ? "error" : "lapacho"}>{TIPOS[solicitud.tipo]}</Etiqueta>
        {solicitud.relacion && <Etiqueta>{solicitud.relacion}</Etiqueta>}
        {!abierta && <Etiqueta tono={solicitud.estado === "aprobada" ? "isla" : "neutro"}>{solicitud.estado}</Etiqueta>}
      </div>
      <h3 className="text-[1.25rem] font-bold">
        {solicitud.lugar ? (
          <Link href={`/admin/lugares/${solicitud.lugar.id}`} className="inline-flex min-h-11 items-center hover:underline">
            {solicitud.lugar.nombre}
          </Link>
        ) : (
          "Lugar borrado"
        )}
      </h3>
      <p className="max-w-[70ch] whitespace-pre-line">{solicitud.mensaje}</p>
      {solicitud.prueba && (
        <p className="text-[0.9375rem]">
          <strong className="font-semibold">Prueba:</strong> {solicitud.prueba}
        </p>
      )}
      {cambios.length > 0 && (
        <dl className="grid gap-x-4 gap-y-1 rounded-medio bg-niebla p-3 text-[0.9375rem] sm:grid-cols-[auto_1fr_1fr]">
          {cambios.map(([clave, valor]) => (
            <div key={clave} className="contents">
              <dt className="font-semibold">{CAMPOS[clave] ?? clave}</dt>
              <dd className="text-tinta-2 line-through decoration-tinta-3">{solicitud.lugarActual[clave] || "sin dato"}</dd>
              <dd className="font-semibold">{valor}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="text-[0.8125rem] text-tinta-2">
        {solicitud.solicitante?.nombre ?? "Alguien"} · {fechaHora(solicitud.creadoEn)}
        {solicitud.notaAdmin && ` · Nota: ${solicitud.notaAdmin}`}
      </p>
      {abierta && (
        <>
          <p className="text-[0.8125rem] text-tinta-2">{EFECTO[solicitud.tipo]}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => ejecutar(() => resolverSolicitudLugar(solicitud.id, "aprobada"))} aria-busy={pendiente || undefined} className={clasesBoton(solicitud.tipo === "baja" ? "peligro" : "monte", "medio")}>
              {pendiente && <Spinner />}
              Aprobar
            </button>
            <button type="button" onClick={() => setRechazo(true)} disabled={pendiente} className={clasesBoton("suave", "medio")}>
              Rechazar
            </button>
          </div>
        </>
      )}
      <ModalMotivo
        abierto={rechazo}
        titulo="Rechazar la solicitud"
        motivosSugeridos={["No pudimos verificar que sea el responsable", "Los datos pedidos no son válidos", "Ya está resuelto"]}
        pendiente={pendiente}
        alCerrar={() => setRechazo(false)}
        alConfirmar={(m) => ejecutar(() => resolverSolicitudLugar(solicitud.id, "rechazada", m), () => setRechazo(false))}
      />
    </article>
  );
}
