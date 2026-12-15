// Textos de la cola de revisión de votos: qué significa cada tipo de alerta y cada señal.
// Sin "server-only": los usan páginas y componentes del cliente.

import type { Senal, TipoAlerta } from "@/lib/tipos";

export const TIPOS_ALERTA: Record<TipoAlerta, { etiqueta: string; explicacion: string; unidad: [string, string] }> = {
  pico_lugar: {
    etiqueta: "Pico de votos a un lugar",
    explicacion: "Un lugar recibió muchísimos votos en pocos minutos.",
    unidad: ["voto", "votos"],
  },
  ip_repetida: {
    etiqueta: "Muchas cuentas desde una misma red",
    explicacion: "Varias cuentas distintas votaron desde la misma conexión en poco tiempo.",
    unidad: ["voto", "votos"],
  },
  cuentas_nuevas: {
    etiqueta: "Votos de cuentas recién creadas",
    explicacion: "Muchos votos vinieron de cuentas que se crearon hace muy poco.",
    unidad: ["voto", "votos"],
  },
  cambios_repetidos: {
    etiqueta: "Cambios de voto repetidos",
    explicacion: "Una misma cuenta cambió su voto muchas veces en un día.",
    unidad: ["cambio", "cambios"],
  },
  ritmo_imposible: {
    etiqueta: "Ritmo de voto imposible",
    explicacion: "Una misma cuenta votó más rápido de lo que puede hacerlo una persona.",
    unidad: ["voto", "votos"],
  },
};

/** Tipo desconocido (por ejemplo, creado por una versión nueva de la base): se muestra sin romper. */
export function tipoAlerta(tipo: string): { etiqueta: string; explicacion: string; unidad: [string, string] } {
  return (TIPOS_ALERTA as Record<string, (typeof TIPOS_ALERTA)[TipoAlerta]>)[tipo] ?? { etiqueta: tipo, explicacion: "Tipo de alerta sin descripción.", unidad: ["voto", "votos"] };
}

export function cantidadTexto(tipo: string, n: number): string {
  const [uno, varios] = tipoAlerta(tipo).unidad;
  return `${n} ${n === 1 ? uno : varios}`;
}

export const SENALES: Record<Senal, { etiqueta: string; explicacion: string }> = {
  cuenta_nueva: { etiqueta: "Cuenta nueva", explicacion: "La cuenta se había creado hacía muy poco cuando votó." },
  voto_inmediato: { etiqueta: "Votó enseguida", explicacion: "Votó a los pocos minutos de crear la cuenta." },
  ip_compartida: { etiqueta: "Red compartida", explicacion: "Varias cuentas votaron a este lugar desde la misma conexión." },
  ritmo_rapido: { etiqueta: "Ritmo rápido", explicacion: "La cuenta emitió muchos votos en menos de un minuto." },
  solo_este_lugar: { etiqueta: "Solo vota acá", explicacion: "Todos los votos de la cuenta van a este mismo lugar." },
  con_cupon: { etiqueta: "Con beneficio", explicacion: "El lugar tenía un beneficio por votar cuando se votó. Es solo un dato: no suma puntos." },
};

/** "Hace 3 h" / "5 días" para la edad de una cuenta. */
export function edadCuenta(horas: number): string {
  if (horas < 1) return "menos de 1 h";
  if (horas < 48) return `${horas} h`;
  return `${Math.round(horas / 24)} días`;
}
