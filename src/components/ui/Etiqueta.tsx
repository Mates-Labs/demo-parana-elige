// Etiqueta (píldora chica) para categorías, barrios y estados.

import type { ReactNode } from "react";
import { Icono, type NombreIcono } from "./Icono";

export type TonoEtiqueta = "neutro" | "naranja" | "verde" | "amarillo" | "celeste" | "marino" | "error";

const TONOS: Record<TonoEtiqueta, string> = {
  neutro: "bg-white text-marino ring-1 ring-linea",
  naranja: "bg-naranja-claro text-naranja-hover",
  verde: "bg-verde-claro text-verde-oscuro",
  amarillo: "bg-amarillo-claro text-amarillo-oscuro",
  celeste: "bg-celeste-claro text-celeste-oscuro",
  marino: "bg-marino text-white",
  error: "bg-error-claro text-error",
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
  if (estado === "aprobado") return <Etiqueta tono="verde" icono="check">Publicado</Etiqueta>;
  if (estado === "rechazado") return <Etiqueta tono="error" icono="cerrar">No publicado</Etiqueta>;
  return <Etiqueta tono="amarillo" icono="reloj">En revisión</Etiqueta>;
}
