// Piezas chicas del sistema: contenedor, estado vacío, aviso, campos.

import type { ReactNode } from "react";
import { Icono, type NombreIcono } from "./Icono";

export { formatearNumero } from "@/lib/visual";

/** Contenedor de página: ancho máximo y márgenes laterales consistentes. */
export function Contenedor({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[var(--ancho-pagina,1180px)] px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

/** Estado vacío: qué pasa + qué hacer. */
export function EstadoVacio({
  ilustracion,
  titulo,
  children,
  accion,
  className = "",
}: {
  ilustracion?: ReactNode;
  titulo: string;
  children: ReactNode;
  accion?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-start gap-2 rounded-tarjeta border border-linea bg-hoja px-5 py-6 ${className}`}>
      {ilustracion && <div className="mb-1 text-musgo">{ilustracion}</div>}
      <h3 className="text-[1.125rem]">{titulo}</h3>
      <div className="max-w-[46ch] text-musgo">{children}</div>
      {accion && <div className="mt-2">{accion}</div>}
    </div>
  );
}

const TONOS_AVISO = {
  info: "bg-cal-2 text-monte",
  aviso: "bg-aviso-claro text-aviso",
  error: "bg-error-claro text-error",
  exito: "bg-ok-claro text-ok",
} as const;

/** Aviso en línea (no flotante). */
export function Aviso({
  tono = "info",
  icono,
  children,
  className = "",
}: {
  tono?: keyof typeof TONOS_AVISO;
  icono?: NombreIcono;
  children: ReactNode;
  className?: string;
}) {
  const i: NombreIcono = icono ?? (tono === "exito" ? "check" : tono === "info" ? "info" : "alerta");
  return (
    <div
      role={tono === "error" ? "alert" : undefined}
      className={`flex items-start gap-2.5 rounded-medio px-3.5 py-3 text-[0.9375rem] leading-snug ${TONOS_AVISO[tono]} ${className}`}
    >
      <Icono nombre={i} className="mt-px size-[1.125rem] shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Clases de los campos de formulario (16px: el iPhone no hace zoom). */
export const claseCampo =
  "w-full rounded-medio border border-linea-2 bg-hoja px-3.5 py-3 text-base text-monte placeholder:text-musgo-2 transition-[border-color,box-shadow] duration-150 hover:border-musgo-2 focus:border-monte aria-[invalid=true]:border-error";

export const claseEtiquetaCampo = "mb-1.5 block text-[0.9375rem] font-bold";

/** Error de un campo, enlazado con aria-describedby. */
export function ErrorCampo({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 flex items-center gap-1.5 text-[0.875rem] font-bold text-error">
      <Icono nombre="alerta" className="size-4 shrink-0" />
      {children}
    </p>
  );
}

/**
 * Datos cortos separados por "·" (zona · votos). Si no entran en una línea,
 * el dato pasa entero abajo y el separador del principio de cada línea queda
 * recortado: nunca hay un "·" colgando al final ni al comienzo.
 */
export function Separados({ children, className = "" }: { children: ReactNode[]; className?: string }) {
  const items = children.filter((c) => c !== null && c !== undefined && c !== false && c !== "");
  return (
    <span className={`block overflow-hidden ${className}`}>
      <span className="-ml-3.5 flex flex-wrap">
        {items.map((item, i) => (
          <span key={i} className="whitespace-nowrap before:inline-block before:w-3.5 before:text-center before:content-['·']">
            {item}
          </span>
        ))}
      </span>
    </span>
  );
}
