"use client";

// Interruptor "Abierto ahora" para el ranking y el mapa. Es un toggle (aria-pressed). Anuncia la cantidad de
// lugares abiertos y aclara que los lugares sin horario cargado no entran en el filtro.
// `ahora` null (antes de montar): el botón se dibuja igual (no mueve el diseño) pero sin cantidades.

import { Clock } from "lucide-react";
import { useAhora } from "@/lib/cliente/useAhora";
import type { TramoCompacto } from "@/lib/horarios";
import { estaAbiertoAhora } from "./EstadoAbierto";

/** Cuántos lugares están abiertos y cuántos no tienen horario cargado. null hasta que el navegador monta. */
export function useResumenAbiertos(listas: readonly (readonly TramoCompacto[])[]): { abiertos: number; sinHorario: number } | null {
  const ahora = useAhora();
  if (!ahora) return null;
  let abiertos = 0;
  let sinHorario = 0;
  for (const h of listas) {
    if (h.length === 0) sinHorario++;
    else if (estaAbiertoAhora(h, ahora)) abiertos++;
  }
  return { abiertos, sinHorario };
}

export function FiltroAbiertoAhora({
  activo,
  alCambiar,
  resumen,
  className = "",
}: {
  activo: boolean;
  alCambiar: (activo: boolean) => void;
  resumen: { abiertos: number; sinHorario: number } | null;
  className?: string;
}) {
  const anuncio =
    activo && resumen ? `${resumen.abiertos} ${resumen.abiertos === 1 ? "lugar abierto" : "lugares abiertos"} ahora.` : "";
  return (
    <div className={className}>
      <button
        type="button"
        aria-pressed={activo}
        onClick={() => alCambiar(!activo)}
        className={`presionable inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[0.9375rem] font-bold ${
          activo ? "border-monte bg-monte text-white hover:bg-monte-2" : "border-linea-2 bg-hoja text-monte hover:border-monte"
        }`}
      >
        <Clock className="size-4" aria-hidden="true" />
        Abierto ahora
        {resumen && (
          <span className={`num rounded-full px-1.5 text-[0.8125rem] ${activo ? "bg-white/20" : "bg-cal-2 text-musgo"}`}>{resumen.abiertos}</span>
        )}
      </button>
      <p role="status" className="sr-only">
        {anuncio}
      </p>
      {activo && resumen && resumen.sinHorario > 0 && (
        <p className="mt-2 text-[0.875rem] text-musgo">
          {resumen.sinHorario === 1 ? "1 lugar no tiene horario cargado y no aparece en este filtro." : `${resumen.sinHorario} lugares no tienen horario cargado y no aparecen en este filtro.`}
        </p>
      )}
    </div>
  );
}
