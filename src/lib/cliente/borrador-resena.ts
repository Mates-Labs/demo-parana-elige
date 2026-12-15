"use client";

// Borrador de una reseña en sessionStorage: sobrevive al viaje de ida y vuelta del ingreso con Google
// (misma idea que el borrador de "Proponer un lugar"). Uno por lugar; se borra al enviar.

import { useCallback, useSyncExternalStore, useMemo } from "react";
import { ASPECTOS_MAX, TEXTO_MAX, esAspecto, type Aspecto } from "@/lib/resenas";

export type CamposResena = {
  /** null: todavía no eligió. */
  recomienda: boolean | null;
  texto: string;
  aspectos: Aspecto[];
};

/** `pendiente`: se guardó justo antes de pedir el ingreso (hay que retomar el envío al volver). */
export type BorradorResena = CamposResena & { pendiente: boolean };

const PREFIJO = "parana-elige:resena-borrador:";
/** Un borrador más viejo que esto no se restaura. */
const VIGENCIA_MS = 6 * 60 * 60 * 1000;

// Lo leído de cada clave queda fijo mientras el formulario esté montado y no se limpie: guardar mientras se escribe no tiene que
// cambiar el borrador restaurado ni volver a renderizar el formulario.
const lecturas = new Map<string, string | null>();
const oyentes = new Set<() => void>();

function leerCrudo(clave: string): string | null {
  let crudo = lecturas.get(clave);
  if (crudo === undefined) {
    try {
      crudo = window.sessionStorage.getItem(clave);
    } catch {
      crudo = null;
    }
    lecturas.set(clave, crudo);
  }
  return crudo;
}

function interpretar(crudo: string | null): BorradorResena | null {
  if (!crudo) return null;
  try {
    const b: unknown = JSON.parse(crudo);
    if (typeof b !== "object" || b === null) return null;
    const c = b as Record<string, unknown>;
    if (typeof c.guardadoEn !== "number" || Date.now() - c.guardadoEn > VIGENCIA_MS) return null;
    return {
      recomienda: typeof c.recomienda === "boolean" ? c.recomienda : null,
      texto: typeof c.texto === "string" ? c.texto.slice(0, TEXTO_MAX * 3) : "",
      aspectos: Array.isArray(c.aspectos) ? [...new Set(c.aspectos.filter(esAspecto))].slice(0, ASPECTOS_MAX) : [],
      pendiente: c.pendiente === true,
    };
  } catch {
    return null;
  }
}

/** Guarda el borrador (un borrador vacío se borra). Se puede llamar en cada tecla. */
export function guardarBorradorResena(lugarId: string, campos: CamposResena, pendiente = false): void {
  const clave = PREFIJO + lugarId;
  const vacio = campos.recomienda === null && campos.texto.trim() === "" && campos.aspectos.length === 0;
  try {
    if (vacio) window.sessionStorage.removeItem(clave);
    else {
      const { recomienda, texto, aspectos } = campos;
      window.sessionStorage.setItem(clave, JSON.stringify({ recomienda, texto, aspectos, pendiente, guardadoEn: Date.now() }));
    }
  } catch {
    // Sin sessionStorage (modo privado estricto): se pierde el borrador, nada más.
  }
}

export function borrarBorradorResena(lugarId: string): void {
  const clave = PREFIJO + lugarId;
  try {
    window.sessionStorage.removeItem(clave);
  } catch {
    // nada que borrar
  }
  lecturas.set(clave, null);
  for (const avisar of oyentes) avisar();
}

function suscribir(avisar: () => void): () => void {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
    // Sin formularios montados se vuelve a leer de sessionStorage la próxima vez.
    if (oyentes.size === 0) lecturas.clear();
  };
}

const nunca = () => () => {};

export type BorradorDeResena = {
  /** Lo que había guardado al abrir el formulario; null si no hay nada (o todavía no se leyó). */
  borrador: BorradorResena | null;
  /** false en el servidor y durante la hidratación: recién con true `borrador` es definitivo. */
  listo: boolean;
  /** `pendiente: true` justo antes de pedir el ingreso. */
  guardar: (campos: CamposResena, opciones?: { pendiente?: boolean }) => void;
  /** Llamar cuando el envío salió bien (o la persona descarta lo escrito). */
  limpiar: () => void;
};

export function useBorradorResena(lugarId: string): BorradorDeResena {
  const crudo = useSyncExternalStore(
    suscribir,
    () => leerCrudo(PREFIJO + lugarId),
    () => null,
  );
  const listo = useSyncExternalStore(
    nunca,
    () => true,
    () => false,
  );
  const borrador = useMemo(() => interpretar(crudo), [crudo]);
  const guardar = useCallback(
    (campos: CamposResena, opciones?: { pendiente?: boolean }) => guardarBorradorResena(lugarId, campos, opciones?.pendiente === true),
    [lugarId],
  );
  const limpiar = useCallback(() => borrarBorradorResena(lugarId), [lugarId]);
  return { borrador, listo, guardar, limpiar };
}
