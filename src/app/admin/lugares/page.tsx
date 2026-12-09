// Lugares: buscar, filtrar por estado, crear y editar.

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { clasesBoton } from "@/components/ui/Boton";
import { EtiquetaEstado, MarcaEjemplo } from "@/components/ui/Etiqueta";
import { Icono } from "@/components/ui/Icono";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { MENSAJE_ERROR_CARGA } from "../_ui/Pestanas";
import { obtenerLugaresAdmin } from "@/lib/datos/admin";
import type { EstadoModeracion } from "@/lib/tipos";
import { TituloSeccion } from "../_ui/piezas";

export const metadata: Metadata = { title: "Lugares" };

const ESTADOS: { valor: EstadoModeracion | "todos"; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "aprobado", texto: "Publicados" },
  { valor: "pendiente", texto: "Pendientes" },
  { valor: "rechazado", texto: "Rechazados" },
];

export default async function PaginaLugaresAdmin({ searchParams }: PageProps<"/admin/lugares">) {
  const p = await searchParams;
  const estado = (ESTADOS.find((e) => e.valor === p.estado)?.valor ?? "todos") as EstadoModeracion | "todos";
  const busqueda = typeof p.q === "string" ? p.q : "";
  const lugares = await obtenerLugaresAdmin({ estado, busqueda, limite: 200 });

  return (
    <>
      <TituloSeccion
        titulo="Lugares"
        cantidad={lugares?.length ?? 0}
        accion={
          <Link href="/admin/lugares/nuevo" className={clasesBoton("primario", "medio")}>
            <Icono nombre="mas" className="size-5" />
            Nuevo lugar
          </Link>
        }
      />
      <form className="flex flex-col gap-3 sm:flex-row sm:items-center" role="search">
        <label className="relative flex-1">
          <span className="sr-only">Buscar por nombre</span>
          <Icono nombre="buscar" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-tinta-2" />
          <input
            name="q"
            type="search"
            defaultValue={busqueda}
            placeholder="Buscar por nombre"
            className="h-12 w-full rounded-full bg-hoja pr-4 pl-11 text-base ring-1 ring-linea-2 ring-inset focus:ring-2 focus:ring-monte focus:outline-none"
          />
        </label>
        <input type="hidden" name="estado" value={estado} />
        <div className="sin-scrollbar flex gap-1.5 overflow-x-auto">
          {ESTADOS.map((e) => (
            <Link
              key={e.valor}
              href={`/admin/lugares?estado=${e.valor}${busqueda ? `&q=${encodeURIComponent(busqueda)}` : ""}`}
              aria-current={e.valor === estado ? "page" : undefined}
              className={`presionable shrink-0 inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] font-semibold ${
                e.valor === estado ? "bg-monte text-white" : "bg-hoja ring-1 ring-linea ring-inset hover:bg-white"
              }`}
            >
              {e.texto}
            </Link>
          ))}
        </div>
      </form>

      {lugares === null ? (
        <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>
      ) : lugares.length === 0 ? (
        <EstadoVacio titulo="No hay lugares con ese filtro">Probá con otra búsqueda o cargá uno nuevo.</EstadoVacio>
      ) : (
        <ul className="flex flex-col gap-2">
          {lugares.map((l) => {
            const portada = l.fotos.find((f) => f.esPortada && f.url) ?? l.fotos.find((f) => f.url);
            return (
              <li key={l.id}>
                <Link
                  href={`/admin/lugares/${l.id}`}
                  className="group flex items-center gap-3 rounded-tarjeta bg-hoja p-2.5 pr-4 shadow-suave transition-shadow hover:shadow-tarjeta"
                >
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-medio bg-niebla-2">
                    {portada?.url ? (
                      <Image src={portada.url} alt="" fill sizes="56px" className="object-cover" unoptimized={portada.url.includes("token=")} />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center text-tinta-3">
                        <Icono nombre="foto" className="size-5" />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-semibold">
                      <span className="truncate">{l.nombre}</span>
                      {l.esEjemplo && <MarcaEjemplo className="text-tinta-2" />}
                    </span>
                    <span className="block truncate text-[0.8125rem] text-tinta-2">
                      {[l.barrio, l.categorias.map((c) => c.nombre).join(", ")].filter(Boolean).join(" · ") || "Sin categorías"}
                      {l.lat === null && " · sin ubicación"}
                    </span>
                  </span>
                  <span className="hidden sm:block">
                    <EtiquetaEstado estado={l.estado} />
                  </span>
                  <Icono nombre="chevron-derecha" className="size-5 shrink-0 text-tinta-3" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
