"use client";

import Link from "next/link";
import { useState } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { quitarResponsable, resolverSolicitudLugar } from "@/lib/acciones/admin-revision";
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
  horario_nota: "Nota de horario",
  horarios: "Horarios",
};
const RELACIONES: Record<string, string> = { duenio: "Dueño", encargado: "Encargado", empleado: "Empleado", otro: "Otra relación" };
const ROLES = { duenio: "el dueño", encargado: "el encargado" } as const;
/** Vacíos en estos campos significan "borrar"; en el resto no pisan nada. */
const SE_PUEDEN_BORRAR = new Set(["horarios", "horario_nota"]);
const EFECTO = {
  reclamo: "Al aprobar, la persona queda como responsable de la ficha y el lugar figura como verificado. Verificala por el canal oficial del local, no por el contacto que dejó.",
  correccion: "Al aprobar, se aplican los cambios a la ficha.",
  baja: "Al aprobar, el lugar deja de mostrarse en el sitio.",
} as const;

export function TarjetaSolicitud({ solicitud }: { solicitud: SolicitudAdmin }) {
  const { pendiente, ejecutar } = useAccion();
  const [modal, setModal] = useState<"rechazar" | "quitar" | null>(null);
  const abierta = solicitud.estado === "pendiente";
  const cambios = Object.entries(solicitud.cambios).filter(([clave, v]) => v.trim() !== "" || SE_PUEDEN_BORRAR.has(clave));
  const nombre = solicitud.solicitante?.nombre ?? "Alguien";
  const prueba = solicitud.prueba?.trim() ?? "";
  const pruebaEsEnlace = /^https:\/\/\S+$/i.test(prueba);

  return (
    <article className="flex flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Etiqueta tono={solicitud.tipo === "baja" ? "error" : "lapacho"}>{TIPOS[solicitud.tipo]}</Etiqueta>
        {solicitud.relacion && <Etiqueta>{RELACIONES[solicitud.relacion] ?? solicitud.relacion}</Etiqueta>}
        {solicitud.solicitanteEsResponsable && <Etiqueta tono="isla">Ya es responsable</Etiqueta>}
        {!abierta && <Etiqueta tono={solicitud.estado === "aprobada" ? "isla" : "neutro"}>{solicitud.estado}</Etiqueta>}
      </div>
      <h3 className="text-[1.25rem] font-bold [overflow-wrap:anywhere]">
        {solicitud.lugar ? (
          <Link href={`/admin/lugares/${solicitud.lugar.id}`} className="inline-flex min-h-11 items-center hover:underline">
            {solicitud.lugar.nombre}
          </Link>
        ) : (
          "Lugar borrado"
        )}
      </h3>
      {solicitud.lugarVerificadoPor && (
        <p className="text-[0.875rem] font-semibold text-tinta-2">La ficha hoy está verificada por {ROLES[solicitud.lugarVerificadoPor]}.</p>
      )}
      <p className="max-w-[70ch] whitespace-pre-line [overflow-wrap:anywhere]">{solicitud.mensaje}</p>
      {solicitud.tipo === "reclamo" && (
        <p className="text-[0.9375rem] [overflow-wrap:anywhere]">
          <strong className="font-semibold">Contacto:</strong> {solicitud.contacto ?? "ya borrado (30 días después de resolver)"}
        </p>
      )}
      {prueba && (
        <p className="text-[0.9375rem] [overflow-wrap:anywhere]">
          <strong className="font-semibold">Prueba:</strong>{" "}
          {pruebaEsEnlace ? (
            <a href={prueba} target="_blank" rel="noopener noreferrer" className="inline-block py-2.5 underline underline-offset-2">
              {prueba}
            </a>
          ) : (
            prueba
          )}
        </p>
      )}
      {solicitud.otrosReclamos.length > 0 && (
        <div className="rounded-medio bg-aviso-claro p-3 text-[0.9375rem] text-aviso">
          <p className="font-bold">Hay otros reclamos de este lugar</p>
          <ul className="mt-1">
            {solicitud.otrosReclamos.map((o) => (
              <li key={o.id}>
                {o.solicitante ?? "Alguien"}
                {o.relacion ? ` (${(RELACIONES[o.relacion] ?? o.relacion).toLowerCase()})` : ""}, {o.estado}
              </li>
            ))}
          </ul>
        </div>
      )}
      {cambios.length > 0 && (
        <dl className="flex flex-col gap-2 rounded-medio bg-niebla p-3 text-[0.9375rem]">
          {cambios.map(([clave, valor]) => (
            <div key={clave} className="grid gap-x-4 sm:grid-cols-[9rem_minmax(0,1fr)]">
              <dt className="font-semibold">{CAMPOS[clave] ?? clave}</dt>
              <dd className="[overflow-wrap:anywhere]">
                <span className="block text-tinta-2">
                  Hoy: <del className="decoration-tinta-3">{solicitud.lugarActual[clave] || "sin dato"}</del>
                </span>
                <span className={`block font-semibold ${valor.trim() === "" ? "text-error" : ""}`}>Pide: {valor.trim() || "borrar"}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="text-[0.8125rem] text-tinta-2">
        {nombre} · {fechaHora(solicitud.creadoEn)}
        {solicitud.notaAdmin && ` · Nota: ${solicitud.notaAdmin}`}
      </p>
      {abierta && <p className="text-[0.8125rem] text-tinta-2">{EFECTO[solicitud.tipo]}</p>}
      {/* La base solo tiene dueño o encargado: cualquier otra relación se aprueba como encargado. */}
      {abierta && solicitud.tipo === "reclamo" && (solicitud.relacion === "empleado" || solicitud.relacion === "otro") && (
        <p className="rounded-medio bg-aviso-claro p-3 text-[0.9375rem] font-semibold text-pretty text-aviso">
          Si aprobás, queda como encargado. Si no corresponde, rechazá.
        </p>
      )}
      {(abierta || solicitud.solicitanteEsResponsable) && (
        <div className="flex flex-wrap gap-2">
          {abierta && (
            <>
              <button type="button" onClick={() => ejecutar(() => resolverSolicitudLugar(solicitud.id, "aprobada"))} aria-busy={pendiente || undefined} className={clasesBoton(solicitud.tipo === "baja" ? "peligro" : "monte", "medio")}>
                {pendiente && <Spinner />}
                Aprobar
              </button>
              <button type="button" onClick={() => setModal("rechazar")} disabled={pendiente} className={clasesBoton("suave", "medio")}>
                Rechazar
              </button>
            </>
          )}
          {solicitud.solicitanteEsResponsable && solicitud.lugar && solicitud.solicitante && (
            <button type="button" onClick={() => setModal("quitar")} disabled={pendiente} className={clasesBoton("contorno", "medio")}>
              Quitar responsable
            </button>
          )}
        </div>
      )}
      <ModalMotivo
        abierto={modal === "rechazar"}
        titulo="Rechazar la solicitud"
        motivosSugeridos={["No pudimos verificar que sea el responsable", "Los datos pedidos no son válidos", "Ya está resuelto"]}
        pendiente={pendiente}
        alCerrar={() => setModal(null)}
        alConfirmar={(m) => ejecutar(() => resolverSolicitudLugar(solicitud.id, "rechazada", m), () => setModal(null))}
      />
      <ModalMotivo
        abierto={modal === "quitar"}
        titulo={`¿Quitar a ${nombre} como responsable?`}
        confirmar="Quitar responsable"
        etiqueta="Nota (queda en la auditoría)"
        motivosSugeridos={["Dejó de trabajar en el lugar", "Verificación equivocada", "Pidió la baja"]}
        pendiente={pendiente}
        alCerrar={() => setModal(null)}
        alConfirmar={(nota) => {
          const { lugar, solicitante } = solicitud;
          if (lugar && solicitante) ejecutar(() => quitarResponsable(lugar.id, solicitante.id, nota || undefined), () => setModal(null));
        }}
      />
    </article>
  );
}
