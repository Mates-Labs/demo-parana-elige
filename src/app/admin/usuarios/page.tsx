// Usuarios: ver cuentas, buscar por nombre y suspender o reactivar.

import type { Metadata } from "next";
import Link from "next/link";
import { Icono } from "@/components/ui/Icono";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { obtenerUsuarioActual } from "@/lib/auth";
import { obtenerUsuariosAdmin } from "@/lib/datos/admin-revision";
import { MENSAJE_ERROR_CARGA } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";
import { FilaUsuario } from "./Usuarios";

export const metadata: Metadata = { title: "Usuarios" };

export default async function PaginaUsuarios({ searchParams }: PageProps<"/admin/usuarios">) {
  const p = await searchParams;
  const busqueda = typeof p.q === "string" ? p.q : "";
  const soloBaneados = p.estado === "suspendidas";
  const [usuarios, yo] = await Promise.all([obtenerUsuariosAdmin({ busqueda, soloBaneados }), obtenerUsuarioActual()]);
  return (
    <>
      <TituloSeccion titulo="Usuarios" cantidad={usuarios?.length} descripcion="Las cuentas suspendidas no pueden votar ni participar, y sus reseñas dejan de mostrarse." />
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
        {soloBaneados && <input type="hidden" name="estado" value="suspendidas" />}
        <div className="flex gap-1.5">
          {[
            { v: "todas", t: "Todas" },
            { v: "suspendidas", t: "Suspendidas" },
          ].map((o) => {
            const activo = (o.v === "suspendidas") === soloBaneados;
            return (
              <Link
                key={o.v}
                href={`/admin/usuarios?estado=${o.v}${busqueda ? `&q=${encodeURIComponent(busqueda)}` : ""}`}
                aria-current={activo ? "page" : undefined}
                className={`presionable inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] font-semibold ${activo ? "bg-monte text-white" : "bg-hoja ring-1 ring-linea ring-inset hover:bg-white"}`}
              >
                {o.t}
              </Link>
            );
          })}
        </div>
      </form>
      {usuarios === null ? (
        <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>
      ) : usuarios.length === 0 ? (
        <EstadoVacio titulo="No hay cuentas con ese filtro">Probá con otro nombre.</EstadoVacio>
      ) : (
        <ul className="flex flex-col gap-2">
          {usuarios.map((u) => (
            <li key={u.id}>
              <FilaUsuario usuario={u} esYo={u.id === yo?.id} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
