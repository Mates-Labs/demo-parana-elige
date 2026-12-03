"use client";

// Panel del usuario con pestañas: Mis votos, Mis lugares, Mis fotos y
// Actividad. En el celular las pestañas se deslizan de costado.

import Link from "next/link";
import { useState } from "react";
import { IconoCategoria, type NombreIconoCategoria } from "@/components/ilustraciones/IconosCategoria";
import { Boton } from "@/components/ui/Boton";
import { EtiquetaEstado } from "@/components/ui/Etiqueta";
import { FotoEjemplo } from "@/components/ui/FotoEjemplo";
import { Icono, type NombreIcono } from "@/components/ui/Icono";
import { AvisoDemo } from "@/components/ui/Varios";

type Estado = "pendiente" | "aprobado" | "rechazado";

export type DatosPanel = {
  nombre: string;
  desde: string;
  temporada: string;
  totalCategorias: number;
  votos: { categoria: string; slugCategoria: string; icono: NombreIconoCategoria; lugar: string; fecha: string }[];
  propuestas: { nombre: string; categoria: string; estado: Estado; fecha: string; motivo?: string }[];
  fotos: { lugar: string; icono: NombreIconoCategoria; estado: Estado }[];
  pendientes: { slug: string; titulo: string; icono: NombreIconoCategoria }[];
};

type Pestana = "votos" | "lugares" | "fotos" | "actividad";

export function PanelUsuario({ datos }: { datos: DatosPanel }) {
  const [pestana, setPestana] = useState<Pestana>("votos");
  const progreso = Math.round((datos.votos.length / datos.totalCategorias) * 100);

  const pestanas: { id: Pestana; texto: string; icono: NombreIcono; cantidad?: number }[] = [
    { id: "votos", texto: "Mis votos", icono: "voto", cantidad: datos.votos.length },
    { id: "lugares", texto: "Mis lugares", icono: "ubicacion", cantidad: datos.propuestas.length },
    { id: "fotos", texto: "Mis fotos", icono: "foto", cantidad: datos.fotos.length },
    { id: "actividad", texto: "Actividad", icono: "reloj" },
  ];

  return (
    <div className="flex flex-col gap-8">
      {/* ---------------------------------------------------- Encabezado */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex items-center gap-4">
          <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-celeste font-titulo text-[1.75rem] font-black sm:size-20 sm:text-[2.25rem]">
            {datos.nombre.charAt(0)}
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="text-[1.875rem] leading-tight font-black sm:text-[2.5rem]">Hola, {datos.nombre}</h1>
            <p className="text-gris">Votando desde {datos.desde}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-tarjeta bg-marino p-5 text-white">
          <div className="flex items-baseline justify-between">
            <p className="font-bold">Tu temporada {datos.temporada}</p>
            <p className="text-[0.875rem] text-white/75">
              {datos.votos.length} de {datos.totalCategorias} categorías
            </p>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
            <div className="h-full rounded-full bg-amarillo" style={{ width: `${progreso}%` }} />
          </div>
          <p className="text-[0.875rem] text-white/80">
            Te faltan {datos.totalCategorias - datos.votos.length} categorías para completar tu temporada.
          </p>
        </div>
      </div>

      <AvisoDemo>Vista de diseño con una persona de ejemplo.</AvisoDemo>

      {/* ------------------------------------------------------ Pestañas */}
      <div>
        <div role="tablist" aria-label="Secciones de tu cuenta" className="sin-scrollbar -mx-4 flex gap-1 overflow-x-auto border-b border-linea px-4 sm:mx-0 sm:px-0">
          {pestanas.map((p) => {
            const activa = pestana === p.id;
            return (
              <button
                key={p.id}
                role="tab"
                type="button"
                id={`tab-${p.id}`}
                aria-selected={activa}
                aria-controls={`panel-${p.id}`}
                onClick={() => setPestana(p.id)}
                className={`-mb-px flex h-12 shrink-0 items-center gap-2 border-b-[3px] px-3 font-semibold transition-colors sm:px-4 ${
                  activa ? "border-naranja-accion text-marino" : "border-transparent text-gris hover:text-marino"
                }`}
              >
                <Icono nombre={p.icono} className="size-5" />
                {p.texto}
                {p.cantidad !== undefined && (
                  <span className={`rounded-full px-2 py-0.5 text-[0.75rem] ${activa ? "bg-naranja-claro text-naranja-hover" : "bg-arena"}`}>
                    {p.cantidad}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={`panel-${pestana}`} aria-labelledby={`tab-${pestana}`} className="pt-6">
          {pestana === "votos" && <MisVotos datos={datos} />}
          {pestana === "lugares" && <MisLugares datos={datos} />}
          {pestana === "fotos" && <MisFotos datos={datos} />}
          {pestana === "actividad" && <Actividad datos={datos} />}
        </div>
      </div>
    </div>
  );
}

function MisVotos({ datos }: { datos: DatosPanel }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <ul className="flex flex-col gap-2.5">
        {datos.votos.map((v) => (
          <li key={v.slugCategoria}>
            <Link
              href={`/ranking/${v.slugCategoria}`}
              className="group flex items-center gap-4 rounded-tarjeta bg-white p-3 ring-1 ring-linea transition-shadow hover:shadow-tarjeta"
            >
              <span className="flex size-14 shrink-0 items-center justify-center rounded-medio bg-arena">
                <IconoCategoria nombre={v.icono} className="size-10" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.8125rem] text-gris">{v.categoria}</span>
                <span className="truncate font-extrabold">{v.lugar}</span>
              </span>
              <span className="hidden text-[0.8125rem] text-gris sm:block">{v.fecha}</span>
              <span className="flex items-center gap-1 rounded-full bg-verde-claro px-2.5 py-1 text-[0.8125rem] font-semibold text-verde-oscuro">
                <Icono nombre="check" className="size-3.5" />
                Tu voto
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <aside className="flex flex-col gap-3 self-start rounded-tarjeta bg-amarillo-claro p-5">
        <h2 className="text-[1.25rem] font-black">Todavía no votaste en…</h2>
        <ul className="flex flex-col gap-2">
          {datos.pendientes.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/ranking/${c.slug}`}
                className="flex items-center gap-3 rounded-medio bg-white p-2 pr-3 font-semibold hover:ring-2 hover:ring-marino"
              >
                <IconoCategoria nombre={c.icono} className="size-9" />
                <span className="flex-1">{c.titulo}</span>
                <Icono nombre="chevron-derecha" className="size-4 text-gris" />
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

function MisLugares({ datos }: { datos: DatosPanel }) {
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2.5">
        {datos.propuestas.map((p) => (
          <li key={p.nombre} className="flex flex-col gap-2 rounded-tarjeta bg-white p-4 ring-1 ring-linea">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-extrabold">{p.nombre}</p>
                <p className="text-[0.875rem] text-gris">
                  {p.categoria} · propuesto el {p.fecha}
                </p>
              </div>
              <EtiquetaEstado estado={p.estado} />
            </div>
            {p.motivo && (
              <p className="flex items-start gap-2 rounded-medio bg-error-claro/60 p-2.5 text-[0.875rem]">
                <Icono nombre="info" className="mt-0.5 size-4 shrink-0 text-error" />
                {p.motivo}
              </p>
            )}
          </li>
        ))}
      </ul>
      <Boton href="/proponer" variante="contorno" tamano="chico" icono="mas" className="self-start">
        Proponer otro lugar
      </Boton>
    </div>
  );
}

function MisFotos({ datos }: { datos: DatosPanel }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {datos.fotos.map((f, i) => (
        <li key={i} className="overflow-hidden rounded-tarjeta bg-white ring-1 ring-linea">
          <FotoEjemplo icono={f.icono} variante={i} className="aspect-square w-full" />
          <div className="flex flex-col items-start gap-1.5 p-3">
            <p className="truncate text-[0.9375rem] font-bold">{f.lugar}</p>
            <EtiquetaEstado estado={f.estado} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Actividad({ datos }: { datos: DatosPanel }) {
  // Línea de tiempo armada con los votos y propuestas de ejemplo.
  const eventos = [
    ...datos.votos.map((v) => ({ fecha: v.fecha, texto: `Votaste por ${v.lugar} en ${v.categoria.toLowerCase()}`, icono: "voto" as const })),
    ...datos.propuestas.map((p) => ({ fecha: p.fecha, texto: `Propusiste ${p.nombre}`, icono: "mas" as const })),
  ];
  return (
    <ol className="relative flex flex-col gap-5 border-l-2 border-linea pl-6">
      {eventos.map((e, i) => (
        <li key={i} className="relative">
          <span className="absolute top-0.5 -left-[2.0625rem] flex size-7 items-center justify-center rounded-full bg-white text-marino ring-2 ring-linea">
            <Icono nombre={e.icono} className="size-3.5" />
          </span>
          <p className="font-semibold">{e.texto}</p>
          <p className="text-[0.8125rem] text-gris">{e.fecha}</p>
        </li>
      ))}
    </ol>
  );
}
