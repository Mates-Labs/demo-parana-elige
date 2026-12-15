"use client";

// "Abierto ahora" / "Cerrado · abre…". Todo el cálculo es del navegador (useAhora): en el servidor y durante la
// hidratación `ahora` es null y no se pinta nada, así el HTML cacheado no depende del momento y no hay
// diferencias de hidratación. Sin horario cargado nunca se dice "cerrado".

import { useMemo } from "react";
import { useAhora } from "@/lib/cliente/useAhora";
import { estadoHorario, type EstadoHorario, type TramoCompacto } from "@/lib/horarios";

/** Estado del lugar ahora mismo. null hasta que el navegador monta (no pintar nada con null). */
export function useEstadoHorario(horarios: readonly TramoCompacto[]): EstadoHorario | null {
  const ahora = useAhora();
  return useMemo(() => (ahora ? estadoHorario(horarios, ahora) : null), [horarios, ahora]);
}

/** true solo si hay horario y está abierto en este instante. */
export function estaAbiertoAhora(horarios: readonly TramoCompacto[], ahora: Date): boolean {
  return horarios.length > 0 && estadoHorario(horarios, ahora).estado === "abierto";
}

const CHIP = "inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.8125rem] leading-snug font-bold";

function Punto({ clase }: { clase: string }) {
  return <span className={`size-1.5 shrink-0 rounded-full ${clase}`} aria-hidden="true" />;
}

/**
 * Chip discreto para tarjetas y mapa. Sin horario no dibuja nada.
 * Hasta que el navegador monta reserva el alto del chip para que la lista no salte.
 */
export function ChipAbierto({ horarios, className = "" }: { horarios: readonly TramoCompacto[]; className?: string }) {
  const estado = useEstadoHorario(horarios);
  if (horarios.length === 0) return null;
  if (!estado) return <span className={`inline-block h-[1.5rem] ${className}`} aria-hidden="true" />;
  if (estado.estado === "sin_dato") return null;
  if (estado.estado === "abierto") {
    return estado.pronto ? (
      <span className={`${CHIP} bg-aviso-claro text-aviso ${className}`}>
        <Punto clase="bg-aviso" />
        {estado.texto}
      </span>
    ) : (
      <span className={`${CHIP} bg-ok-claro text-ok ${className}`}>
        <Punto clase="bg-ok" />
        {estado.texto}
      </span>
    );
  }
  return (
    <span className={`${CHIP} border border-linea font-semibold ${estado.pronto ? "text-aviso" : "text-musgo"} ${className}`}>
      <Punto clase={estado.pronto ? "bg-aviso" : "bg-musgo-2"} />
      {estado.texto}
    </span>
  );
}

/** Línea de la ficha. Sin horario dice "Sin horario cargado" (jamás "cerrado"). */
export function EstadoFicha({ horarios, className = "" }: { horarios: readonly TramoCompacto[]; className?: string }) {
  const estado = useEstadoHorario(horarios);
  if (horarios.length === 0) {
    return <p className={`text-[0.9375rem] text-musgo ${className}`}>Sin horario cargado</p>;
  }
  // Mismo alto antes y después de montar.
  if (!estado || estado.estado === "sin_dato") return <p className={`min-h-[1.5rem] ${className}`} aria-hidden="true" />;
  const abierto = estado.estado === "abierto";
  const tono = abierto ? (estado.pronto ? "text-aviso" : "text-ok") : estado.pronto ? "text-aviso" : "text-musgo";
  const punto = abierto ? (estado.pronto ? "bg-aviso" : "bg-ok") : estado.pronto ? "bg-aviso" : "bg-musgo-2";
  return (
    <p className={`flex min-h-[1.5rem] items-center gap-2 text-[0.9375rem] font-bold ${tono} ${className}`}>
      <span className={`size-2 shrink-0 rounded-full ${punto}`} aria-hidden="true" />
      <span>{estado.texto}</span>
    </p>
  );
}
