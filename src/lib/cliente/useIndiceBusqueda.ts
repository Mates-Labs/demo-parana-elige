"use client";

// Índice de búsqueda del ranking (lugar x categoría), pedido a /api/indice-busqueda la primera vez que
// `activo` es true (la persona empezó a escribir). Queda en memoria para el resto de la sesión.
// Si falla, el buscador sigue andando con los puestos de la categoría: solo faltan los resultados de otras.

import { useEffect, useState } from "react";
import type { EntradaIndice } from "@/lib/datos/lugares";

const TIMEOUT_MS = 8000;

let guardado: EntradaIndice[] | null = null;
let pendiente: Promise<EntradaIndice[]> | null = null;

function esIndice(valor: unknown): valor is EntradaIndice[] {
  return Array.isArray(valor);
}

async function pedir(): Promise<EntradaIndice[]> {
  const respuesta = await fetch("/api/indice-busqueda", { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: "application/json" } });
  if (!respuesta.ok) throw new Error(`indice_${respuesta.status}`);
  const cuerpo: unknown = await respuesta.json();
  if (!esIndice(cuerpo)) throw new Error("indice_invalido");
  return cuerpo;
}

const VACIO: EntradaIndice[] = [];

export function useIndiceBusqueda(activo: boolean): EntradaIndice[] {
  const [indice, setIndice] = useState<EntradaIndice[]>(guardado ?? VACIO);

  useEffect(() => {
    if (!activo || guardado) return;
    let vigente = true;
    pendiente ??= pedir();
    pendiente
      .then((datos) => {
        guardado = datos;
        if (vigente) setIndice(datos);
      })
      .catch(() => {
        pendiente = null; // se reintenta la próxima vez que escriba
      });
    return () => {
      vigente = false;
    };
  }, [activo]);

  return indice;
}
