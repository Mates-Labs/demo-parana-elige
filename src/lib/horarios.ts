// Horarios compactos para calcular "Abierto ahora" en el navegador. Módulo puro (sin dependencias de servidor).
// Incluye el cálculo del estado (estadoHorario): ver docs/plan-fase-3.md §2.1.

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

// ---------------------------------------------------------------------------
// Estado "Abierto ahora"
// ---------------------------------------------------------------------------

export const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"] as const;

export type EstadoHorario =
  | {
      estado: "abierto";
      /** "HH:MM" en hora de Paraná. null = abierto las 24 h todos los días (no hay cierre). */
      cierra: string | null;
      /** Cierra en menos de 60 minutos. */
      pronto: boolean;
      texto: string;
    }
  | {
      estado: "cerrado";
      /** Próxima apertura. null si no hay tramos válidos (no ocurre: sin tramos es "sin_dato"). */
      abre: { dia: number; hora: string } | null;
      /** Abre en menos de 60 minutos. */
      pronto: boolean;
      texto: string;
    }
  | { estado: "sin_dato"; texto: string };

const MIN_DIA = 1440;
const MIN_SEMANA = 7 * MIN_DIA;
const AVISO_PRONTO_MIN = 60;
const DIA_POR_ABREVIATURA: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

let formateador: Intl.DateTimeFormat | null = null;

/** Día de la semana (0 = domingo) y minutos desde las 00:00 en la zona del negocio. */
export function ahoraLocal(ahora: Date): { dia: number; minutos: number } {
  formateador ??= new Intl.DateTimeFormat("en-US", { timeZone: ZONA, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  let dia = 0;
  let hora = 0;
  let minuto = 0;
  for (const parte of formateador.formatToParts(ahora)) {
    if (parte.type === "weekday") dia = DIA_POR_ABREVIATURA[parte.value] ?? 0;
    else if (parte.type === "hour") hora = Number(parte.value) % 24;
    else if (parte.type === "minute") minuto = Number(parte.value);
  }
  return { dia, minutos: hora * 60 + minuto };
}

function hhmm(minutosDelDia: number): string {
  const m = ((minutosDelDia % MIN_DIA) + MIN_DIA) % MIN_DIA;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Intervalos [inicio, fin) en minutos de la semana, unidos si se tocan (cierre 23:59 + apertura 00:00 cuentan como continuos). */
function intervalosUnidos(tramos: readonly TramoCompacto[]): [number, number][] {
  const sueltos: [number, number][] = [];
  for (const [dia, abre, cierra] of tramos) {
    if (!Number.isInteger(dia) || dia < 0 || dia > 6 || !(abre >= 0 && abre < MIN_DIA) || !(cierra >= 0 && cierra < MIN_DIA) || abre === cierra) continue;
    const inicio = dia * MIN_DIA + abre;
    const fin = dia * MIN_DIA + cierra + (cierra < abre ? MIN_DIA : 0);
    // Tres copias de la semana: el derrame de sábado a domingo y la próxima apertura quedan a la vista.
    for (const k of [-1, 0, 1]) sueltos.push([inicio + k * MIN_SEMANA, fin + k * MIN_SEMANA]);
  }
  sueltos.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const unidos: [number, number][] = [];
  for (const t of sueltos) {
    const ultimo = unidos[unidos.length - 1];
    const holgura = ultimo && ultimo[1] % MIN_DIA === MIN_DIA - 1 ? 1 : 0;
    if (ultimo && t[0] <= ultimo[1] + holgura) ultimo[1] = Math.max(ultimo[1], t[1]);
    else unidos.push([t[0], t[1]]);
  }
  return unidos;
}

function cuandoAbre(diasDeDiferencia: number, dia: number): string {
  if (diasDeDiferencia <= 0) return "hoy";
  if (diasDeDiferencia === 1) return "mañana";
  return `el ${DIAS_SEMANA[dia]}`;
}

/**
 * Estado de un lugar a un instante dado, siempre en hora de Paraná (nunca la del dispositivo).
 * Apertura inclusiva, cierre exclusivo. Un tramo que cruza la medianoche pertenece al día en que abre.
 * Sin tramos válidos = "sin_dato": jamás se informa "cerrado" por falta de datos.
 */
export function estadoHorario(tramos: readonly TramoCompacto[], ahora: Date): EstadoHorario {
  const intervalos = intervalosUnidos(tramos);
  if (intervalos.length === 0) return { estado: "sin_dato", texto: "Sin horario cargado" };

  const local = ahoraLocal(ahora);
  const t = local.dia * MIN_DIA + local.minutos;

  const actual = intervalos.find(([inicio, fin]) => inicio <= t && t < fin);
  if (actual) {
    if (actual[1] - actual[0] >= MIN_SEMANA) return { estado: "abierto", cierra: null, pronto: false, texto: "Abierto ahora · las 24 horas" };
    const cierra = hhmm(actual[1]);
    const pronto = actual[1] - t < AVISO_PRONTO_MIN;
    return {
      estado: "abierto",
      cierra,
      pronto,
      texto: pronto ? `Cierra pronto · a las ${cierra}` : `Abierto ahora · cierra a las ${cierra}`,
    };
  }

  const proximo = intervalos.find(([inicio]) => inicio > t);
  if (!proximo) return { estado: "cerrado", abre: null, pronto: false, texto: "Cerrado" };
  const diaApertura = (((Math.floor(proximo[0] / MIN_DIA) % 7) + 7) % 7);
  const hora = hhmm(proximo[0]);
  const diferenciaDias = Math.floor(proximo[0] / MIN_DIA) - local.dia;
  const pronto = proximo[0] - t < AVISO_PRONTO_MIN;
  return {
    estado: "cerrado",
    abre: { dia: diaApertura, hora },
    pronto,
    texto: pronto ? `Abre pronto · a las ${hora}` : `Cerrado · abre ${cuandoAbre(diferenciaDias, diaApertura)} a las ${hora}`,
  };
}
