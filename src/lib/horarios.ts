// Horarios compactos para calcular "Abierto ahora" en el navegador. Módulo puro (sin dependencias de servidor).
// El cálculo del estado (estadoHorario) se agrega acá: ver docs/plan-fase-3.md §2.1.

import type { HorarioTramo } from "@/lib/tipos";

/** Zona del negocio: la hora local sale siempre de acá, nunca de la zona del dispositivo. */
export const ZONA = "America/Argentina/Cordoba";

/** [día en que ABRE (0 = domingo), minutos de apertura, minutos de cierre]. cierra < abre = pasa la medianoche. */
export type TramoCompacto = [dia: number, abreMin: number, cierraMin: number];

const HORA = /^([01]\d|2[0-3]):([0-5]\d)/;

function aMinutos(hora: string): number | null {
  const m = HORA.exec(hora);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Acepta "HH:MM" o "HH:MM:SS" (como devuelve la base). Descarta lo inválido y ordena por día y apertura. */
export function compactar(tramos: readonly (Pick<HorarioTramo, "abre" | "cierra"> & { dia: number })[]): TramoCompacto[] {
  return tramos
    .flatMap((t): TramoCompacto[] => {
      const abre = aMinutos(t.abre);
      const cierra = aMinutos(t.cierra);
      if (!Number.isInteger(t.dia) || t.dia < 0 || t.dia > 6 || abre === null || cierra === null || abre === cierra) return [];
      return [[t.dia, abre, cierra]];
    })
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
}
