"use client";

// "Los más votados de Paraná": el tablero de la portada. Con pocos votos no hay puestos (todos
// empatan): se muestran los ya votados y lugares con foto para estrenar el ranking.
// Se vota desde acá con el mismo flujo que en el ranking.

import Link from "next/link";
import { useSesion } from "@/components/auth/SesionProvider";
import { useVotar } from "@/components/participacion/Participacion";
import { BotonVoto, Contador } from "@/components/ranking/Voto";
import { FotoLugar } from "@/components/ui/FotoLugar";
import type { CategoriaBreve, LugarMasVotado, LugarResumen, LugarSugerido, MasVotados } from "@/lib/tipos";

/** slug de categoría → id (para poder votar). */
type Ids = Record<string, string>;

export function MasVotadosBloque({ datos, ids }: { datos: MasVotados; ids: Ids }) {
  const { estado, temporada, totalVotos, items, sugeridos } = datos;
  const conPuestos = estado === "con_votos";
  const abierta = temporada.abierta;
  const [primero, ...resto] = items;

  const cerradaSinVotos = !abierta && items.length === 0;

  const bajada = !abierta
    ? cerradaSinVotos
      ? `${temporada.nombre} cerró sin votos.`
      : `${temporada.nombre}: la votación está cerrada. Así quedó.`
    : conPuestos
      ? `${totalVotos.toLocaleString("es-AR")} votos en ${temporada.nombre}. Se puede cambiar: el tuyo mueve la tabla.`
      : estado === "sin_votos"
        ? "Todavía no votó nadie. El primer voto lo ponés vos."
        : `Van ${totalVotos} ${totalVotos === 1 ? "voto" : "votos"}: todavía no alcanza para hablar de puestos. El tuyo puede decidir quién va primero.`;

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="mas-votados" className="rounded-grande bg-monte px-3 pt-5 pb-3 text-white sm:px-5 sm:pt-7 sm:pb-5">
        <div className="px-2">
          <h2 id="mas-votados" className="text-[1.75rem] leading-[1.02] sm:text-[2.5rem]">
            Los más votados de Paraná
          </h2>
          <p className="mt-2 max-w-[46ch] text-[0.9375rem] leading-snug text-white/75 sm:text-base">{bajada}</p>
          {cerradaSinVotos && (
            <Link href="/categorias" className="mt-1 inline-flex min-h-11 items-center font-bold underline underline-offset-4">
              Ver las categorías
            </Link>
          )}
        </div>

        {items.length > 0 &&
          (conPuestos ? (
            <ol className="mt-4">
              <Primero item={primero} ids={ids} votable={abierta} />
              {resto.map((i) => (
                <Fila key={i.lugar.id} item={i} ids={ids} votable={abierta} puesto />
              ))}
            </ol>
          ) : (
            <>
              <h3 className="mt-5 px-2 text-[1rem] text-lapacho">Ya tienen votos</h3>
              <ul className="mt-1">
                {items.map((i) => (
                  <Fila key={i.lugar.id} item={i} ids={ids} votable={abierta} />
                ))}
              </ul>
            </>
          ))}
      </section>

      {abierta && sugeridos.length > 0 && <Sugeridos lista={sugeridos} ids={ids} />}
    </div>
  );
}

/** Voto de esta persona y cuánto cambia el total respecto de lo que trajo el servidor. */
function useVotoLugar(lugar: LugarResumen, categoria: CategoriaBreve, ids: Ids, votosEnCategoria: number) {
  const { votos, ajustes, sesion } = useSesion();
  const votar = useVotar();
  const categoriaId = ids[categoria.slug];
  const ajuste = categoriaId ? ajustes[categoriaId] : undefined;
  const base = ajuste?.conteos ? (ajuste.conteos[lugar.id] ?? 0) : votosEnCategoria;
  const nuevo = Math.max(0, base + (ajuste?.deltas[lugar.id] ?? 0));
  return {
    diferencia: nuevo - votosEnCategoria,
    votado: Boolean(sesion && categoriaId && votos[categoriaId] === lugar.id),
    votar: categoriaId
      ? () =>
          votar({
            categoriaId,
            categoriaSlug: categoria.slug,
            categoriaNombre: categoria.nombre,
            lugarId: lugar.id,
            lugarSlug: lugar.slug,
            lugarNombre: lugar.nombre,
          })
      : null,
  };
}

function Credito({ lugar, className = "" }: { lugar: LugarResumen; className?: string }) {
  if (!lugar.foto?.autor) return null;
  return (
    <span className={`block text-[0.6875rem] leading-tight [overflow-wrap:anywhere] ${className}`}>
      Foto: {lugar.foto.autor}
      {lugar.foto.licencia ? `, ${lugar.foto.licencia}` : ""}
    </span>
  );
}

function EnlaceCategoria({ categoria, className }: { categoria: CategoriaBreve; className: string }) {
  return (
    <Link
      href={`/ranking/${categoria.slug}`}
      className={`relative z-10 inline-flex min-h-11 items-center gap-1 underline decoration-1 underline-offset-4 ${className}`}
    >
      {categoria.nombre}
      <span className="sr-only">: ver ranking</span>
    </Link>
  );
}

function Primero({ item, ids, votable }: { item: LugarMasVotado; ids: Ids; votable: boolean }) {
  const { lugar, categoria } = item;
  const v = useVotoLugar(lugar, categoria, ids, item.votosEnCategoria);
  return (
    <li className="mb-2">
      <Link href={`/lugar/${lugar.slug}`} className="group relative block aspect-[16/10] overflow-hidden rounded-tarjeta bg-durazno">
        <FotoLugar
          url={lugar.foto?.url ?? null}
          alt={lugar.foto?.textoAlt ?? lugar.nombre}
          ilustracion={categoria.slug}
          sizes="(min-width: 1024px) 620px, 100vw"
          className="absolute inset-0 transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        <span className="num absolute bottom-0 left-0 rounded-tr-tarjeta bg-monte pt-2 pr-4 font-titulo text-[4.5rem] leading-[0.85] font-extrabold text-lapacho sm:text-[6rem]">
          <span className="sr-only">Puesto </span>
          {item.puesto}
        </span>
        <span className="sr-only">: {lugar.nombre}</span>
      </Link>
      <div className="flex flex-col items-start gap-2 px-2 pt-3 sm:flex-row sm:items-end sm:gap-3">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <h3 className="text-[1.375rem] [overflow-wrap:anywhere] sm:text-[1.75rem]">
            <Link href={`/lugar/${lugar.slug}`} className="-my-3 block py-3 hover:underline">
              <span className="line-clamp-3 sm:line-clamp-2">{lugar.nombre}</span>
            </Link>
          </h3>
          <p className="flex flex-wrap items-center gap-x-3 text-[0.9375rem] text-white/75">
            <EnlaceCategoria categoria={categoria} className="text-white" />
            <span>
              <Contador valor={item.votos + v.diferencia} /> {item.votos + v.diferencia === 1 ? "voto" : "votos"}
            </span>
          </p>
          <Credito lugar={lugar} className="text-white/60" />
        </div>
        {votable && v.votar && <BotonVoto votado={v.votado} nombre={lugar.nombre} onClick={v.votar} className="sm:mb-1" />}
      </div>
    </li>
  );
}

function Fila({ item, ids, votable, puesto = false }: { item: LugarMasVotado; ids: Ids; votable: boolean; puesto?: boolean }) {
  const { lugar, categoria } = item;
  const v = useVotoLugar(lugar, categoria, ids, item.votosEnCategoria);
  const total = item.votos + v.diferencia;
  return (
    <li className="flex items-center gap-3 border-t border-white/12 px-2 py-2.5">
      {puesto && (
        <span className="num w-7 shrink-0 text-center font-titulo text-[1.75rem] leading-none font-extrabold text-lapacho">
          <span className="sr-only">Puesto </span>
          {item.puesto}
        </span>
      )}
      <Link href={`/lugar/${lugar.slug}`} tabIndex={-1} aria-hidden="true" className="relative size-14 shrink-0 overflow-hidden rounded-medio bg-durazno sm:size-16">
        <FotoLugar url={lugar.foto?.url ?? null} alt="" ilustracion={categoria.slug} sizes="64px" className="absolute inset-0 size-full" />
      </Link>
      {/* En celular el botón va debajo del texto: el nombre usa todo el ancho libre. */}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <div className="w-full min-w-0 sm:w-auto sm:flex-1">
        <h4 className="text-[1.0625rem] leading-tight [overflow-wrap:anywhere]">
          <Link href={`/lugar/${lugar.slug}`} className="-my-3 block py-3 hover:underline">
            <span className="line-clamp-3 sm:line-clamp-2">{lugar.nombre}</span>
          </Link>
        </h4>
        <p className="flex flex-wrap items-center gap-x-2 text-[0.875rem] text-white/75">
          <EnlaceCategoria categoria={categoria} className="text-white" />
          <span className="whitespace-nowrap">
            <Contador valor={total} /> {total === 1 ? "voto" : "votos"}
          </span>
        </p>
        <Credito lugar={lugar} className="-mt-1 text-white/60" />
      </div>
      {votable && v.votar && <BotonVoto votado={v.votado} nombre={lugar.nombre} onClick={v.votar} />}
      </div>
    </li>
  );
}

/** Mosaico de lugares con foto y sin votos: el primero a todo el ancho; si sobra uno al final, también. */
function Sugeridos({ lista, ids }: { lista: LugarSugerido[]; ids: Ids }) {
  return (
    <section aria-labelledby="estrena">
      <h2 id="estrena" className="text-[1.5rem] sm:text-[2rem]">
        Estrená el ranking
      </h2>
      <p className="mt-1 text-musgo">Estos todavía esperan su primer voto.</p>
      <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5">
        {lista.map((s, i) => (
          <Sugerido key={s.lugar.id} sugerido={s} ids={ids} ancho={i === 0 || (i === lista.length - 1 && i % 2 === 1)} />
        ))}
      </ul>
    </section>
  );
}

function Sugerido({ sugerido, ids, ancho }: { sugerido: LugarSugerido; ids: Ids; ancho: boolean }) {
  const { lugar, categoria } = sugerido;
  const v = useVotoLugar(lugar, categoria, ids, 0);
  return (
    <li className={`flex min-w-0 flex-col items-start ${ancho ? "col-span-2" : ""}`}>
      <Link
        href={`/lugar/${lugar.slug}`}
        tabIndex={-1}
        aria-hidden="true"
        className={`group relative block w-full overflow-hidden rounded-tarjeta bg-durazno ${ancho ? "aspect-[16/9]" : "aspect-[4/5] sm:aspect-[4/3]"}`}
      >
        <FotoLugar
          url={lugar.foto?.url ?? null}
          alt=""
          ilustracion={categoria.slug}
          sizes={ancho ? "(min-width: 1024px) 620px, 100vw" : "(min-width: 1024px) 300px, 50vw"}
          className="absolute inset-0 foto-borde transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </Link>
      <Credito lugar={lugar} className="mt-1 text-musgo" />
      <h3 className={`mt-1.5 leading-tight [overflow-wrap:anywhere] ${ancho ? "text-[1.375rem] sm:text-[1.625rem]" : "text-[1.0625rem]"}`}>
        <Link href={`/lugar/${lugar.slug}`} className="-my-3 inline-block py-3 hover:underline">
          {lugar.nombre}
        </Link>
      </h3>
      <EnlaceCategoria categoria={categoria} className="text-[0.875rem] text-musgo" />
      {v.votar && <BotonVoto votado={v.votado} nombre={lugar.nombre} onClick={v.votar} className="mt-auto" />}
    </li>
  );
}
