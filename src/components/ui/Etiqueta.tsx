// Etiqueta (píldora chica) para categorías, barrios y estados.

import type { ReactNode } from "react";
import { Icono, type NombreIcono } from "./Icono";

export type TonoEtiqueta = "neutro" | "lapacho" | "isla" | "rio" | "monte" | "error" | "aviso" | "vidrio";

const TONOS: Record<TonoEtiqueta, string> = {
  neutro: "bg-hoja text-monte ring-1 ring-inset ring-linea",
  lapacho: "bg-lapacho-claro text-lapacho-oscuro",
  isla: "bg-isla-claro text-isla-oscuro",
  rio: "bg-rio-claro text-rio-oscuro",
  monte: "bg-monte text-white",
  error: "bg-error-claro text-error",
  aviso: "bg-aviso-claro text-aviso",
  vidrio: "bg-monte/55 text-white backdrop-blur-sm",
};

export function Etiqueta({
  tono = "neutro",
  icono,
  children,
  className = "",
}: {
  tono?: TonoEtiqueta;
  icono?: NombreIcono;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.8125rem] leading-none font-semibold ${TONOS[tono]} ${className}`}
    >
      {icono && <Icono nombre={icono} className="size-3.5" />}
      {children}
    </span>
  );
}

/** Estado de moderación como etiqueta. */
export function EtiquetaEstado({ estado }: { estado: "pendiente" | "aprobado" | "rechazado" }) {
  if (estado === "aprobado") return <Etiqueta tono="isla" icono="check">Publicado</Etiqueta>;
  if (estado === "rechazado") return <Etiqueta tono="error" icono="cerrar">No publicado</Etiqueta>;
  return <Etiqueta tono="aviso" icono="reloj">En revisión</Etiqueta>;
}

/** Marca sutil para los lugares de ejemplo (se borran antes del lanzamiento). */
export function MarcaEjemplo({ className = "" }: { className?: string }) {
  return (
    <span
      title="Lugar de ejemplo para probar la web: no es un comercio real."
      className={`inline-flex items-center rounded-full border border-dashed border-current px-1.5 py-px text-[0.6875rem] leading-tight font-semibold tracking-wide opacity-75 ${className}`}
    >
      ejemplo
    </span>
  );
}
