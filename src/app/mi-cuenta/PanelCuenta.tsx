// Mis votos y propuestas (datos reales de la persona logueada).

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { IconoCategoria } from "@/components/ranking/iconos";
import { Contenedor } from "@/components/ui/Varios";
import type { UsuarioActual } from "@/lib/auth";
import type { LugarResponsable, MiSolicitud } from "@/lib/datos/reclamos";
import type { MiLugar, MiVotoDetalle } from "@/lib/datos/usuario";
import { fechaCorta } from "@/lib/visual";
import { BotonProponer } from "./BotonesCuenta";
import { SeccionAvisos } from "./SeccionAvisos";
import { SeccionBeneficios } from "./SeccionBeneficios";
import { SeccionDatos } from "./SeccionDatos";
import { SeccionGuardados } from "./SeccionGuardados";

const ESTADO_LUGAR = {
  pendiente: { texto: "En revisión", clases: "bg-aviso-claro text-aviso" },
  aprobado: { texto: "Aprobada", clases: "bg-ok-claro text-ok" },
  rechazado: { texto: "Rechazada", clases: "bg-error-claro text-error" },
} as const;

const ESTADO_SOLICITUD = {
  pendiente: { texto: "En revisión", clases: "bg-aviso-claro text-aviso" },
  aprobada: { texto: "Aprobada", clases: "bg-ok-claro text-ok" },
  rechazada: { texto: "Rechazada", clases: "bg-error-claro text-error" },
} as const;

export function PanelCuenta({
  usuario,
  votos,
  lugares,
  totalCategorias,
  responsable,
  solicitudes,
}: {
  usuario: UsuarioActual;
  votos: MiVotoDetalle[];
  lugares: MiLugar[];
  totalCategorias: number;
  /** Lugares de los que es responsable verificada. */
  responsable: LugarResponsable[];
  /** Reclamos y ediciones enviados. */
  solicitudes: MiSolicitud[];
}) {
  const vigentes = votos.filter((v) => !v.anulado);

  return (
    <main className="flex-1 pb-16">
      <Contenedor className="max-w-[720px] pt-6 sm:pt-10">
        <h1 className="text-[1.75rem] sm:text-[2.25rem]">Hola, {usuario.nombre.split(" ")[0]}</h1>
        <p className="mt-1 text-musgo">
          {totalCategorias > 0 ? `Votaste en ${vigentes.length} de ${totalCategorias} rankings.` : "Todavía no hay rankings abiertos para votar."}
        </p>
        {usuario.baneado && (
          <p role="alert" className="mt-4 rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
            Tu cuenta está suspendida: no podés votar ni proponer lugares. Si creés que es un error, escribinos.
          </p>
        )}

        {responsable.length > 0 && (
          <section aria-labelledby="mis-lugares" className="mt-8">
            <h2 id="mis-lugares" className="text-[1.25rem]">
              Tus lugares
            </h2>
            <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-tarjeta border border-linea bg-hoja">
              {responsable.map((l) => (
                <li key={l.lugarId} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0 flex-1 basis-40">
                    <Link href={`/lugar/${l.slug}`} className="block truncate py-2.5 font-bold hover:underline hover:underline-offset-4">
                      {l.nombre}
                    </Link>
                    <p className="text-[0.875rem] text-musgo">{l.rol === "duenio" ? "Sos el dueño" : "Sos el encargado"}</p>
                  </div>
                  {l.edicionPendiente ? (
                    <span className="shrink-0 rounded-full bg-aviso-claro px-2.5 py-1 text-[0.8125rem] font-bold text-aviso">Cambio en revisión</span>
                  ) : (
                    <Link href={`/mi-cuenta/lugares/${l.slug}`} className="presionable inline-flex h-11 shrink-0 items-center rounded-full bg-monte px-4 text-[0.9375rem] font-bold text-white hover:bg-monte-2">
                      Proponer cambios
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {solicitudes.length > 0 && (
          <section aria-labelledby="mis-solicitudes" className="mt-10">
            <h2 id="mis-solicitudes" className="text-[1.25rem]">
              Tus solicitudes
            </h2>
            <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-tarjeta border border-linea bg-hoja">
              {solicitudes.map((s) => {
                const estado = ESTADO_SOLICITUD[s.estado];
                return (
                  <li key={s.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 px-4 py-3.5 sm:px-5">
                    <div className="min-w-0 flex-1 basis-40">
                      <Link href={`/lugar/${s.lugar.slug}`} className="block truncate py-2.5 font-bold hover:underline hover:underline-offset-4">
                        {s.lugar.nombre}
                      </Link>
                      <p className="text-[0.875rem] text-musgo">
                        {s.tipo === "reclamo" ? "Reclamo del lugar" : "Cambios en la ficha"} · {fechaCorta(s.creadoEn)}
                      </p>
                      {s.notaAdmin && <p className="mt-0.5 text-[0.875rem] text-musgo [overflow-wrap:anywhere]">Respuesta: {s.notaAdmin}</p>}
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[0.8125rem] font-bold ${estado.clases}`}>{estado.texto}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section aria-labelledby="mis-votos" className="mt-8">
          <h2 id="mis-votos" className="text-[1.25rem]">
            Tus votos
          </h2>
          {votos.length === 0 ? (
            <div className="mt-3 rounded-tarjeta border border-linea bg-hoja px-5 py-6">
              <p className="font-bold">Todavía no votaste.</p>
              <p className="mt-1 text-musgo">Elegí una categoría y tocá “Votar” en tu favorito.</p>
              <Link href="/categorias" className="presionable mt-4 inline-flex h-11 items-center rounded-full bg-lapacho px-5 font-bold text-white hover:bg-lapacho-hover">
                Ir a votar
              </Link>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-tarjeta border border-linea bg-hoja">
              {votos.map(({ categoria, lugar, anulado }) => (
                <li key={categoria.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cal-2 text-musgo">
                    <IconoCategoria slug={categoria.slug} className="size-[1.125rem]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.875rem] text-musgo">{categoria.nombre}</p>
                    <Link href={`/lugar/${lugar.slug}`} className="block truncate font-bold hover:underline hover:underline-offset-4">
                      {lugar.nombre}
                    </Link>
                  </div>
                  {anulado ? (
                    <span className="shrink-0 rounded-full bg-error-claro px-2.5 py-1 text-[0.8125rem] font-bold text-error">Revisión de actividad sospechosa</span>
                  ) : (
                    <Link
                      href={`/ranking/${categoria.slug}`}
                      className="presionable flex h-11 shrink-0 items-center rounded-full px-3.5 text-[0.9375rem] text-musgo hover:bg-cal hover:text-monte"
                    >
                      Cambiar
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
          {vigentes.length < votos.length && (
            <p className="mt-2 text-[0.9375rem] text-musgo">
              Un voto con “Revisión de actividad sospechosa” no cuenta en el ranking por ahora: detectamos un patrón raro y lo estamos revisando. Si votaste de forma normal, escribinos desde{" "}
              <Link href="/contacto" className="font-bold text-lapacho-oscuro underline underline-offset-2">
                Contacto
              </Link>{" "}
              y lo restauramos.
            </p>
          )}
        </section>

        <SeccionBeneficios />

        <SeccionGuardados />

        <section aria-labelledby="mis-propuestas" className="mt-10">
          <div className="flex items-end justify-between gap-3">
            <h2 id="mis-propuestas" className="text-[1.25rem]">
              Tus propuestas
            </h2>
            <BotonProponer />
          </div>
          {lugares.length === 0 ? (
            <div className="mt-3 rounded-tarjeta border border-linea bg-hoja px-5 py-6">
              <p className="font-bold">No propusiste lugares todavía.</p>
              <p className="mt-1 text-musgo">Si falta tu lugar favorito en algún ranking, sumalo.</p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-tarjeta border border-linea bg-hoja">
              {lugares.map((l) => {
                const estado = ESTADO_LUGAR[l.estado];
                return (
                  <li key={l.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{l.nombre}</p>
                      <p className="text-[0.875rem] text-musgo">
                        {[l.categorias.map((c) => c.nombre).join(", "), l.barrio, fechaCorta(l.creadoEn)].filter(Boolean).join(" · ")}
                      </p>
                      {l.estado === "rechazado" && l.motivoRechazo && <p className="mt-0.5 text-[0.875rem] text-musgo">Motivo: {l.motivoRechazo}</p>}
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[0.8125rem] font-bold ${estado.clases}`}>{estado.texto}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <Link href="/categorias" className="mt-10 flex items-center justify-between rounded-tarjeta border border-linea bg-hoja px-5 py-4 font-bold hover:border-linea-2">
          Ver todos los rankings
          <ChevronRight className="size-4 text-musgo" aria-hidden="true" />
        </Link>

        <SeccionAvisos email={usuario.email} />

        <SeccionDatos usuario={usuario} />
      </Contenedor>
    </main>
  );
}
