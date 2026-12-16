"use client";

// En qué rankings compite un lugar, con su puesto en vivo y el botón de voto.

import { Share2, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useParticipacion, useVotar } from "@/components/participacion/Participacion";
import { IconoCategoria } from "@/components/ranking/iconos";
import { useRankingVivo } from "@/components/ranking/useRankingVivo";
import { BotonVoto, Contador } from "@/components/ranking/Voto";
import type { RankingCategoria } from "@/lib/tipos";

export function RankingsDeLugar({ rankings, lugarId }: { rankings: RankingCategoria[]; lugarId: string }) {
  return (
    <ul className="divide-y divide-linea overflow-hidden rounded-tarjeta border border-linea bg-hoja">
      {rankings.map((r) => (
        <FilaRankingLugar key={r.categoria.id} ranking={r} lugarId={lugarId} />
      ))}
    </ul>
  );
}

function FilaRankingLugar({ ranking, lugarId }: { ranking: RankingCategoria; lugarId: string }) {
  const { puestos, total } = useRankingVivo(ranking);
  const votar = useVotar();
  const { compartirVoto } = useParticipacion();
  const p = puestos.find((x) => x.lugar.id === lugarId);
  if (!p) return null;
  const { categoria } = ranking;

  return (
    <li className="relative flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
      {p.votado && <span className="absolute inset-y-0 left-0 w-[3px] bg-lapacho" aria-hidden="true" />}
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cal-2 text-musgo">
        <IconoCategoria slug={categoria.slug} className="size-[1.125rem]" />
      </span>
      <div className="min-w-0 flex-1">
        <Link href={`/ranking/${categoria.slug}`} className="font-bold hover:underline hover:underline-offset-4">
          {total === 0 ? (
            <>Ranking de {categoria.nombre.toLowerCase()}</>
          ) : (
            <>
              <span className="font-titulo text-[1.125rem] font-semibold num">#{p.posicion}</span> en {categoria.nombre}
            </>
          )}
        </Link>
        <p className="flex flex-wrap items-center gap-x-1.5 text-[0.9375rem] text-musgo">
          <span>
            {total === 0 ? "Todavía sin votos" : (
              <>
                <Contador valor={p.votos} /> {p.votos === 1 ? "voto" : "votos"}
              </>
            )}
          </span>
          {p.votosSemana > 0 && (
            <span className="inline-flex items-center gap-1 text-rio">
              <TrendingUp className="size-3.5" aria-hidden="true" />+{p.votosSemana} esta semana
            </span>
          )}
        </p>
      </div>
      <BotonVoto
        votado={p.votado}
        nombre={p.lugar.nombre}
        onClick={() =>
          votar({
            categoriaId: categoria.id,
            categoriaSlug: categoria.slug,
            categoriaNombre: categoria.nombre,
            lugarId: p.lugar.id,
            lugarSlug: p.lugar.slug,
            lugarNombre: p.lugar.nombre,
          })
        }
      />
      {p.votado && (
        <button
          type="button"
          onClick={() => compartirVoto({ lugarNombre: p.lugar.nombre, lugarSlug: p.lugar.slug, categoriaNombre: categoria.nombre, categoriaSlug: categoria.slug })}
          className="presionable inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-durazno font-bold text-monte hover:bg-durazno-2"
        >
          <Share2 className="size-4" aria-hidden="true" />
          Compartir mi voto
        </button>
      )}
    </li>
  );
}
