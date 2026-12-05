"use client";

// Mis votos y propuestas (sesión simulada). Sin sesión, invita a ingresar.

import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useParticipacion, useVotar } from "@/components/participacion/Participacion";
import { BotonGoogleSim } from "@/components/participacion/BotonGoogleSim";
import { IconoCategoria } from "@/components/ranking/iconos";
import { Contenedor } from "@/components/ui/Varios";
import { obtenerCategorias } from "@/lib/simulacion/consultas";
import { useSimulacion } from "@/lib/simulacion/store";
import { fechaCorta } from "@/lib/visual";

const CATEGORIAS = obtenerCategorias();

export function PanelCuenta() {
  const { sesion, votos, propuestas, listo } = useSimulacion();
  const { pedirIngreso, abrirPropuesta } = useParticipacion();
  const votar = useVotar();

  if (!listo) {
    return (
      <main className="flex-1 pb-16" aria-busy="true">
        <Contenedor className="max-w-[720px] pt-8">
          <div className="esqueleto h-9 w-64 rounded-chico" />
          <div className="esqueleto mt-6 h-40 rounded-tarjeta" />
        </Contenedor>
      </main>
    );
  }

  if (!sesion) {
    return (
      <main className="flex-1 pb-16">
        <Contenedor className="max-w-[440px] pt-10 sm:pt-16">
          <h1 className="text-[1.75rem]">Tus votos y propuestas</h1>
          <p className="mt-2 text-musgo">Ingresá para ver dónde votaste y qué lugares propusiste.</p>
          <div className="mt-6">
            <BotonGoogleSim onClick={() => pedirIngreso()} />
          </div>
        </Contenedor>
      </main>
    );
  }

  const misVotos = CATEGORIAS.flatMap((c) => (votos[c.id] ? [{ categoria: c, voto: votos[c.id] }] : []));

  return (
    <main className="flex-1 pb-16">
      <Contenedor className="max-w-[720px] pt-6 sm:pt-10">
        <h1 className="text-[1.75rem] sm:text-[2.25rem]">Hola, {sesion.nombre.split(" ")[0]}</h1>
        <p className="mt-1 text-musgo">
          Votaste en {misVotos.length} de {CATEGORIAS.length} rankings.
        </p>

        <section aria-labelledby="mis-votos" className="mt-8">
          <h2 id="mis-votos" className="text-[1.25rem]">
            Tus votos
          </h2>
          {misVotos.length === 0 ? (
            <div className="mt-3 rounded-tarjeta border border-linea bg-hoja px-5 py-6">
              <p className="font-bold">Todavía no votaste.</p>
              <p className="mt-1 text-musgo">Elegí una categoría y tocá “Votar” en tu favorito.</p>
              <Link href="/" className="presionable mt-4 inline-flex h-11 items-center rounded-full bg-lapacho px-5 font-bold text-white hover:bg-lapacho-hover">
                Ir a votar
              </Link>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-tarjeta border border-linea bg-hoja">
              {misVotos.map(({ categoria, voto }) => (
                <li key={categoria.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cal-2 text-musgo">
                    <IconoCategoria slug={categoria.slug} className="size-[1.125rem]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.875rem] text-musgo">{categoria.nombre}</p>
                    <Link href={`/lugar/${voto.lugarSlug}`} className="block truncate font-bold hover:underline hover:underline-offset-4">
                      {voto.lugarNombre}
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      votar({
                        categoriaId: categoria.id,
                        categoriaSlug: categoria.slug,
                        categoriaNombre: categoria.nombre,
                        lugarId: voto.lugarId,
                        lugarSlug: voto.lugarSlug,
                        lugarNombre: voto.lugarNombre,
                      })
                    }
                    className="presionable h-11 shrink-0 rounded-full px-3.5 text-[0.9375rem] text-musgo hover:bg-cal hover:text-monte"
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="mis-propuestas" className="mt-10">
          <div className="flex items-end justify-between gap-3">
            <h2 id="mis-propuestas" className="text-[1.25rem]">
              Tus propuestas
            </h2>
            <button type="button" onClick={() => abrirPropuesta()} className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 font-bold hover:bg-cal-2">
              <Plus className="size-4" aria-hidden="true" />
              Proponer
            </button>
          </div>
          {propuestas.length === 0 ? (
            <div className="mt-3 rounded-tarjeta border border-linea bg-hoja px-5 py-6">
              <p className="font-bold">No propusiste lugares todavía.</p>
              <p className="mt-1 text-musgo">Si falta tu lugar favorito en algún ranking, sumalo.</p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-tarjeta border border-linea bg-hoja">
              {propuestas.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{p.nombre}</p>
                    <p className="text-[0.875rem] text-musgo">
                      {p.categoriaNombre} · {p.barrio} · {fechaCorta(p.creadaEn)}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-aviso-claro px-2.5 py-1 text-[0.8125rem] font-bold text-aviso">En revisión</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <Link href="/categorias" className="mt-10 flex items-center justify-between rounded-tarjeta border border-linea bg-hoja px-5 py-4 font-bold hover:border-linea-2">
          Ver todos los rankings
          <ChevronRight className="size-4 text-musgo" aria-hidden="true" />
        </Link>
      </Contenedor>
    </main>
  );
}
