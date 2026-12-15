"use client";

// Lista pública de reseñas con "Ver más". La primera página viene renderizada del servidor (`inicial`);
// si esa lectura falló se pide desde acá, con reintento.

import { BotonDenunciar } from "@/components/lugares/DenunciarContenido";
import { Spinner } from "@/components/ui/Boton";
import { useResenas, type PaginaResenas } from "@/lib/cliente/useResenas";
import type { ResenaPublica } from "@/lib/resenas";
import { fechaResena } from "@/lib/visual";
import { useIdResenaPropia } from "./ContextoResenaPropia";
import { ListaAspectos, Veredicto } from "./Veredicto";

const claseSecundario =
  "presionable inline-flex h-11 items-center justify-center gap-2 rounded-full border border-linea-2 bg-hoja px-5 text-[0.9375rem] font-bold text-monte hover:border-monte aria-busy:cursor-progress";

export function ListaResenas({ slug, inicial }: { slug: string; inicial?: PaginaResenas }) {
  const r = useResenas(slug, { inicial });
  const propia = useIdResenaPropia();

  if (r.cargando) {
    return (
      <div aria-busy="true" aria-label="Cargando reseñas" className="mt-4 flex flex-col gap-3">
        {[0, 1].map((i) => (
          <div key={i} className="esqueleto h-28 rounded-tarjeta" />
        ))}
      </div>
    );
  }

  if (r.error) {
    return (
      <div role="alert" className="mt-4 rounded-tarjeta bg-error-claro px-4 py-4 text-error">
        <p className="font-bold">{r.error}</p>
        <button type="button" onClick={r.reintentar} className={`${claseSecundario} mt-3`}>
          Probar de nuevo
        </button>
      </div>
    );
  }

  // Sin reseñas: la invitación ya está arriba, en el formulario.
  if (r.vacio) return null;

  return (
    <>
      <ul aria-label="Reseñas publicadas" className="mt-4 divide-y divide-linea overflow-hidden rounded-tarjeta border border-linea bg-hoja">
        {r.items.map((resena) => (
          <ItemResena key={resena.id} resena={resena} propia={resena.id === propia} />
        ))}
      </ul>
      {r.errorMas && (
        <p role="alert" className="mt-3 text-[0.9375rem] font-bold text-error">
          {r.errorMas}
        </p>
      )}
      {r.hayMas && (
        <button type="button" onClick={r.cargarMas} aria-busy={r.cargandoMas || undefined} className={`${claseSecundario} mt-3 w-full`}>
          {r.cargandoMas && <Spinner />}
          {r.cargandoMas ? "Cargando…" : r.errorMas ? "Probar de nuevo" : "Ver más reseñas"}
        </button>
      )}
    </>
  );
}

function ItemResena({ resena, propia }: { resena: ResenaPublica; propia: boolean }) {
  return (
    <li className="px-4 pt-4 pb-1.5 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <Veredicto recomienda={resena.recomienda} />
        <time dateTime={resena.creadoEn} className="text-[0.8125rem] text-musgo">
          {fechaResena(resena.creadoEn)}
        </time>
      </div>
      <p className="mt-2.5 whitespace-pre-line [overflow-wrap:anywhere]">{resena.texto}</p>
      {resena.aspectos.length > 0 && (
        <div className="mt-2.5">
          <ListaAspectos aspectos={resena.aspectos} />
        </div>
      )}
      <div className="mt-1 flex min-h-11 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[0.9375rem] font-bold">{resena.autor}</span>
        {propia ? (
          <span className="shrink-0 rounded-full bg-cal-2 px-2.5 py-1 text-[0.8125rem] font-bold">Tu reseña</span>
        ) : (
          <span className="-mr-3 shrink-0">
            <BotonDenunciar tipo="resena" id={resena.id} etiqueta={`Denunciar la reseña de ${resena.autor}`} />
          </span>
        )}
      </div>
    </li>
  );
}
