"use client";

// Búsqueda global del encabezado: GET /api/buscar?q=
// - Debounce de 200 ms, AbortController (se cancela lo anterior), caché en memoria por consulta.
// - Consulta de 2 a 60 caracteres (BUSQUEDA_MIN / BUSQUEDA_MAX); fuera de ese rango no se pide nada.
// - Errores de la API ({error:{code,message}} 400/429/503) y de red se devuelven como texto legible.
// `useNavegacionResultados` aplana lugares + categorías en una lista navegable por teclado.

import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { BUSQUEDA_MAX, BUSQUEDA_MIN, type ResultadoBusqueda, type ResultadoBusquedaCategoria, type ResultadoBusquedaLugar } from "@/lib/tipos";

const DEBOUNCE_MS = 200;
const TIMEOUT_MS = 8000;
const MAX_CACHE = 50;
const ENDPOINT = "/api/buscar";

const cache = new Map<string, ResultadoBusqueda>();

function guardarEnCache(clave: string, valor: ResultadoBusqueda): void {
  if (cache.size >= MAX_CACHE) {
    const primera = cache.keys().next();
    if (!primera.done) cache.delete(primera.value);
  }
  cache.set(clave, valor);
}

/** Consulta normalizada para la caché y el pedido: espacios colapsados, recortada a BUSQUEDA_MAX; "" si es muy corta. */
function normalizar(consulta: string): string {
  const limpia = consulta.replace(/\s+/g, " ").trim().slice(0, BUSQUEDA_MAX).trim();
  return limpia.length >= BUSQUEDA_MIN ? limpia : "";
}

function esResultado(valor: unknown): valor is ResultadoBusqueda {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return Array.isArray(v.lugares) && Array.isArray(v.categorias);
}

async function mensajeDeError(respuesta: Response): Promise<string> {
  try {
    const cuerpo: unknown = await respuesta.json();
    const mensaje = (cuerpo as { error?: { message?: unknown } } | null)?.error?.message;
    if (typeof mensaje === "string" && mensaje) return mensaje;
  } catch {
    // cuerpo no JSON: se usa el texto genérico
  }
  return respuesta.status === 429 ? "Demasiadas búsquedas. Probá en un minuto." : "No pudimos buscar. Probá de nuevo en un rato.";
}

export type EstadoBusqueda = {
  /** Hay una consulta válida y todavía no llegó la respuesta. */
  cargando: boolean;
  /** Mensaje listo para mostrar, o null. */
  error: string | null;
  /** Resultado de la consulta actual; mientras carga conserva el anterior (evita parpadeo); null si no hay consulta válida. */
  resultados: ResultadoBusqueda | null;
  /** La consulta ya normalizada que se está buscando ("" si es muy corta). */
  consulta: string;
  /** Vuelve a pedir la consulta actual después de un error. */
  reintentar: () => void;
};

type Recibido = { clave: string; resultados: ResultadoBusqueda | null; error: string | null };

export function useBusqueda(texto: string): EstadoBusqueda {
  const clave = normalizar(texto);
  const [recibido, setRecibido] = useState<Recibido>({ clave: "", resultados: null, error: null });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!clave || cache.has(clave)) return;

    const controlador = new AbortController();
    let vencio = false;
    const temporizador = window.setTimeout(async () => {
      const limite = window.setTimeout(() => {
        vencio = true;
        controlador.abort();
      }, TIMEOUT_MS);
      try {
        const respuesta = await fetch(`${ENDPOINT}?q=${encodeURIComponent(clave)}`, { signal: controlador.signal, headers: { Accept: "application/json" } });
        if (!respuesta.ok) {
          setRecibido({ clave, resultados: null, error: await mensajeDeError(respuesta) });
          return;
        }
        const cuerpo: unknown = await respuesta.json();
        if (!esResultado(cuerpo)) throw new Error("respuesta_invalida");
        guardarEnCache(clave, cuerpo);
        setRecibido({ clave, resultados: cuerpo, error: null });
      } catch {
        if (controlador.signal.aborted && !vencio) return; // cancelada por una consulta nueva
        setRecibido({ clave, resultados: null, error: vencio ? "La búsqueda tardó demasiado. Probá de nuevo." : "No pudimos buscar. Revisá tu conexión." });
      } finally {
        window.clearTimeout(limite);
      }
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(temporizador);
      controlador.abort();
    };
  }, [clave, intento]);

  const reintentar = useCallback(() => {
    setRecibido((r) => ({ ...r, clave: "", error: null }));
    setIntento((n) => n + 1);
  }, []);

  const guardado = clave ? cache.get(clave) ?? null : null;
  const actual = recibido.clave === clave ? recibido : null;
  const resultados = guardado ?? actual?.resultados ?? (clave ? recibido.resultados : null);
  const error = guardado ? null : (actual?.error ?? null);
  const cargando = Boolean(clave) && !guardado && !actual;

  return { cargando, error, resultados: clave ? resultados : null, consulta: clave, reintentar };
}

export type ItemNavegable = (ResultadoBusquedaLugar | ResultadoBusquedaCategoria) & { href: string };

function aplanar(resultados: ResultadoBusqueda | null): ItemNavegable[] {
  if (!resultados) return [];
  return [
    ...resultados.lugares.map((l) => ({ ...l, href: `/lugar/${l.slug}` })),
    ...resultados.categorias.map((c) => ({ ...c, href: `/ranking/${c.slug}` })),
  ];
}

type OpcionesNavegacion = {
  /** Enter sobre un ítem activo. */
  onElegir: (item: ItemNavegable) => void;
  /** Escape. */
  onCerrar?: () => void;
};

/**
 * Lista aplanada (lugares primero, luego categorías) con índice activo (-1 = ninguno).
 * Se reinicia sola cuando cambian los resultados. `onKeyDown` va en el campo de búsqueda.
 */
export function useNavegacionResultados(resultados: ResultadoBusqueda | null, { onElegir, onCerrar }: OpcionesNavegacion) {
  const items = useMemo(() => aplanar(resultados), [resultados]);
  const [seleccion, setSeleccion] = useState<{ de: ResultadoBusqueda | null; indice: number }>({ de: null, indice: -1 });
  const indiceActivo = seleccion.de === resultados && seleccion.indice < items.length ? seleccion.indice : -1;

  const fijar = useCallback((indice: number) => setSeleccion({ de: resultados, indice }), [resultados]);

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === "ArrowDown" && items.length > 0) {
        e.preventDefault();
        fijar(indiceActivo + 1 >= items.length ? 0 : indiceActivo + 1);
      } else if (e.key === "ArrowUp" && items.length > 0) {
        e.preventDefault();
        fijar(indiceActivo <= 0 ? items.length - 1 : indiceActivo - 1);
      } else if (e.key === "Enter" && indiceActivo >= 0) {
        e.preventDefault();
        onElegir(items[indiceActivo]);
      } else if (e.key === "Escape") {
        onCerrar?.();
      }
    },
    [items, indiceActivo, fijar, onElegir, onCerrar],
  );

  return { items, indiceActivo, setIndiceActivo: fijar, onKeyDown };
}
