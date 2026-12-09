"use client";

import { Etiqueta } from "@/components/ui/Etiqueta";
import { actualizarCategoria } from "@/lib/acciones/admin";
import { moverCategoria } from "@/lib/acciones/admin-revision";
import type { CategoriaAdmin } from "@/lib/datos/admin";
import { formatearNumero } from "@/lib/visual";
import { useAccion } from "../_ui/piezas";

function Interruptor({ activo, etiqueta, disabled, alCambiar }: { activo: boolean; etiqueta: string; disabled: boolean; alCambiar: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={disabled}
      onClick={alCambiar}
      className="presionable flex min-h-11 items-center gap-2 text-[0.875rem] font-semibold disabled:opacity-50"
    >
      <span className={`relative h-6 w-10 rounded-full transition-colors duration-200 ${activo ? "bg-monte" : "bg-niebla-2 ring-1 ring-linea-2 ring-inset"}`}>
        <span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-suave transition-transform duration-200 ${activo ? "translate-x-4" : ""}`} />
      </span>
      {etiqueta}
    </button>
  );
}

export function FilaCategoria({ categoria, primera, ultima }: { categoria: CategoriaAdmin; primera: boolean; ultima: boolean }) {
  const { pendiente, ejecutar } = useAccion();
  return (
    <div className={`flex flex-col gap-3 rounded-tarjeta p-4 shadow-suave lg:flex-row lg:items-center ${categoria.activa ? "bg-hoja" : "bg-niebla"}`}>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          <span>{categoria.nombre}</span>
          {!categoria.activa && <Etiqueta tono="aviso">Oculta</Etiqueta>}
          {categoria.esPortada && <Etiqueta tono="lapacho">Portada</Etiqueta>}
        </p>
        <p className="text-[0.8125rem] text-tinta-2">
          {categoria.totalLugares} lugares · {formatearNumero(categoria.totalVotos)} votos · /{categoria.slug}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5">
        <Interruptor activo={categoria.activa} etiqueta="Visible" disabled={pendiente} alCambiar={() => ejecutar(() => actualizarCategoria(categoria.id, { activa: !categoria.activa }))} />
        <Interruptor activo={categoria.destacada} etiqueta="En el inicio" disabled={pendiente} alCambiar={() => ejecutar(() => actualizarCategoria(categoria.id, { destacada: !categoria.destacada }))} />
        <Interruptor activo={categoria.esPortada} etiqueta="Portada" disabled={pendiente} alCambiar={() => ejecutar(() => actualizarCategoria(categoria.id, { es_portada: !categoria.esPortada }))} />
        <div className="flex gap-1" role="group" aria-label={`Orden de ${categoria.nombre}`}>
          <button type="button" aria-label="Subir" disabled={pendiente || primera} onClick={() => ejecutar(() => moverCategoria(categoria.id, "arriba"))} className="presionable size-11 rounded-full bg-niebla text-lg ring-1 ring-linea ring-inset disabled:opacity-40">
            ↑
          </button>
          <button type="button" aria-label="Bajar" disabled={pendiente || ultima} onClick={() => ejecutar(() => moverCategoria(categoria.id, "abajo"))} className="presionable size-11 rounded-full bg-niebla text-lg ring-1 ring-linea ring-inset disabled:opacity-40">
            ↓
          </button>
        </div>
      </div>
    </div>
  );
}
