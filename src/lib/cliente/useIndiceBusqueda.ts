"use client";

// Índice de búsqueda del ranking (lugar x categoría), pedido a /api/indice-busqueda la primera vez que
// `activo` es true (la persona empezó a escribir). Queda en memoria para el resto de la sesión.
// Devuelve el estado del pedido (cargando | listo | error) para que la UI no muestre un "no hay resultados"
// definitivo mientras el índice no llegó, y un `reintentar` real si falló o venció el tiempo.

import { useCallback, useEffect, useState } from "react";
import type { EntradaIndice } from "@/lib/datos/lugares";

const TIMEOUT_MS = 8000;

export type EstadoIndice = "cargando" | "listo" | "error";

let guardado: EntradaIndice[] | null = null;

function esIndice(valor: unknown): valor is EntradaIndice[] {
  return Array.isArray(valor);
}

async function pedir(signal: AbortSignal): Promise<EntradaIndice[]> {
  const respuesta = await fetch("/api/indice-busqueda", { signal, headers: { Accept: "application/json" } });
  if (!respuesta.ok) throw new Error(`indice_${respuesta.status}`);
  const cuerpo: unknown = await respuesta.json();
  if (!esIndice(cuerpo)) throw new Error("indice_invalido");
  return cuerpo;
}

const VACIO: EntradaIndice[] = [];

export function useIndiceBusqueda(activo: boolean): { indice: EntradaIndice[]; estado: EstadoIndice; reintentar: () => void } {
  const [indice, setIndice] = useState<EntradaIndice[]>(guardado ?? VACIO);
  const [estado, setEstado] = useState<EstadoIndice>(guardado ? "listo" : "cargando");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!activo || guardado) return;
    const control = new AbortController();
    let vencio = false;
    const reloj = setTimeout(() => {
      vencio = true;
      control.abort();
    }, TIMEOUT_MS);
    pedir(control.signal)
      .then((datos) => {
        guardado = datos;
        setIndice(datos);
        setEstado("listo");
      })
      .catch(() => {
        // Desmontaje o cambio de dependencias: no se toca el estado. Fallo o vencimiento: se avisa.
        if (control.signal.aborted && !vencio) return;
        setEstado("error");
      })
      .finally(() => clearTimeout(reloj));
    return () => {
      clearTimeout(reloj);
      control.abort();
      setEstado((previo) => (previo === "error" ? "cargando" : previo)); // la próxima activación vuelve a pedir
    };
  }, [activo, intento]);

  const reintentar = useCallback(() => {
    setEstado("cargando");
    setIntento((n) => n + 1);
  }, []);

  return guardado ? { indice: guardado, estado: "listo", reintentar } : { indice, estado, reintentar };
}
