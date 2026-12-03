// Piezas chicas del sistema: aviso de demo, estado vacío, contenedor y
// estilos de campos de formulario.

import type { ReactNode } from "react";
import { Icono } from "./Icono";

/** Contenedor de página: ancho máximo y márgenes laterales consistentes. */
export function Contenedor({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

/** Aviso de que la pantalla usa datos ficticios. */
export function AvisoDemo({ children }: { children?: ReactNode }) {
  return (
    <p className="inline-flex items-start gap-2 rounded-chico bg-amarillo-claro px-3 py-2 text-[0.8125rem] leading-snug font-medium text-amarillo-oscuro">
      <Icono nombre="info" className="mt-px size-4 shrink-0" />
      <span>{children ?? "Vista de diseño: los lugares y los votos son ficticios."}</span>
    </p>
  );
}

/** Estado vacío: ilustración + qué pasa + qué hacer. */
export function EstadoVacio({
  ilustracion,
  titulo,
  children,
  accion,
}: {
  ilustracion: ReactNode;
  titulo: string;
  children: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-grande bg-white px-6 py-10 text-center ring-1 ring-linea">
      <div className="w-48">{ilustracion}</div>
      <h3 className="text-[1.375rem] leading-tight font-extrabold">{titulo}</h3>
      <p className="max-w-[44ch] text-gris">{children}</p>
      {accion}
    </div>
  );
}

/** Clases de los campos de formulario. */
export const claseCampo =
  "w-full rounded-medio border-2 border-linea bg-white px-4 py-3 text-base text-marino placeholder:text-gris-claro transition-colors hover:border-arena-oscura focus:border-marino focus:outline-none aria-[invalid=true]:border-error";

export const claseEtiquetaCampo = "mb-1.5 block text-[0.9375rem] font-bold";

/** Número con separador de miles a la argentina: 1.284 */
export function formatearNumero(n: number) {
  return n.toLocaleString("es-AR");
}
