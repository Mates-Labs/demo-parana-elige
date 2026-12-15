"use client";

// Hora actual en el cliente para "Abierto ahora". Nunca se lee la hora en el render del servidor:
// el snapshot de servidor (y el de la hidratación) es null, así el HTML cacheado no depende del momento
// y no hay diferencias de hidratación. Al montar se fija la hora; después se refresca cada minuto
// y al volver a la pestaña. Con la pestaña oculta no corre ningún temporizador.
// Con null no se pinta ningún estado.

import { useSyncExternalStore } from "react";

const MINUTO_MS = 60_000;

let actual: Date | null = null;
let temporizador: ReturnType<typeof setInterval> | null = null;
const escuchas = new Set<() => void>();

function refrescar(): void {
  actual = new Date();
  for (const avisar of escuchas) avisar();
}

function detener(): void {
  if (temporizador !== null) clearInterval(temporizador);
  temporizador = null;
}

function arrancar(): void {
  if (temporizador === null) temporizador = setInterval(refrescar, MINUTO_MS);
}

function alCambiarVisibilidad(): void {
  if (document.hidden) {
    detener();
  } else {
    refrescar();
    arrancar();
  }
}

function suscribir(avisar: () => void): () => void {
  escuchas.add(avisar);
  if (escuchas.size === 1) {
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    if (!document.hidden) arrancar();
  }
  // La hora de arranque se fija recién al montar (nunca durante el render de hidratación).
  if (actual === null || Date.now() - actual.getTime() >= MINUTO_MS / 2) refrescar();
  return () => {
    escuchas.delete(avisar);
    if (escuchas.size === 0) {
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      detener();
    }
  };
}

function instante(): Date | null {
  // Sin nadie suscripto la hora puede estar vieja: se descarta (se cachea hasta la próxima suscripción).
  if (actual !== null && escuchas.size === 0) return null;
  return actual;
}

function instanteServidor(): null {
  return null;
}

/** Hora actual del navegador. null en el servidor, en la hidratación y hasta que el componente monta. */
export function useAhora(): Date | null {
  return useSyncExternalStore(suscribir, instante, instanteServidor);
}
