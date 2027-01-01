"use client";

// "Los más votados de Paraná": el tablero de la portada. Con pocos votos no hay puestos (todos
// empatan): se muestran los ya votados y lugares con foto para estrenar el ranking.
// Se vota desde acá con el mismo flujo que en el ranking.

import Link from "next/link";
import { useSesion } from "@/components/auth/SesionProvider";
import { useVotar } from "@/components/participacion/Participacion";
import { BotonVoto, Contador } from "@/components/ranking/Voto";
import { FotoPortada, useFotoPortada } from "@/components/portada/FotoPortada";
import type { CategoriaBreve, LugarMasVotado, LugarResumen, LugarSugerido, MasVotados } from "@/lib/tipos";

/** slug de categoría → id (para poder votar). */
type Ids = Record<string, string>;

export function MasVotadosBloque({ datos, ids }: { datos: MasVotados; ids: Ids }) {
  const { estado, temporada, totalVotos, items, sugeridos } = datos;
  const conPuestos = estado === "con_votos";
  const abierta = temporada.abierta;
  const podio = items.slice(0, 3);
  const resto = items.slice(3);
  // La primera columna es más ancha; con uno o dos lugares la fila se reparte distinto.
  const columnas =
    podio.length === 1 ? "md:grid-cols-1" : podio.length === 2 ? "md:grid-cols-[minmax(0,4fr)_minmax(0,3fr)]" : "md:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,4fr)]";
  const Lista = conPuestos ? "ol" : "ul";

  const cerradaSinVotos = !abierta && items.length === 0;

  const bajada = !abierta
    ? cerradaSinVotos
      ? `${temporada.nombre} cerró sin votos.`
      : `${temporada.nombre}: la votación está cerrada. Así quedó.`
    : conPuestos
      ? `${totalVotos.toLocaleString("es-AR")} votos en ${temporada.nombre}. Se puede cambiar: el tuyo mueve la tabla.`
      : estado === "sin_votos"
        ? "Todavía no votó nadie. El primer voto lo ponés vos."
        : `${totalVotos === 1 ? "Va 1 voto" : `Van ${totalVotos} votos`}: todavía no alcanza para hablar de puestos. El tuyo puede decidir quién va primero.`;

  return (
    <div className="flex flex-col gap-10 lg:gap-14">
      <section aria-labelledby="mas-votados" className="rounded-grande bg-hoja px-4 pt-5 pb-3 sm:px-6 sm:pt-7 sm:pb-6 lg:px-8">
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-8">
          <h2 id="mas-votados" className="text-[1.75rem] leading-[1.02] sm:text-[2.5rem]">
            Los más votados de Paraná
          </h2>
          <p className="mt-2 max-w-[46ch] text-[0.9375rem] leading-snug text-musgo sm:text-base lg:mt-0 lg:text-right">{bajada}</p>
        </div>
        {cerradaSinVotos && (
          <Link href="/categorias" className="mt-1 inline-flex min-h-11 items-center font-bold text-lapacho-oscuro underline underline-offset-4">
            Ver las categorías
          </Link>
        )}

        {items.length > 0 && (
          <>
            <Lista className={`mt-3 grid md:mt-6 md:gap-x-6 ${columnas}`}>
              {podio.map((i, n) => (
                <Destacado key={i.lugar.id} item={i} ids={ids} votable={abierta} puesto={conPuestos} primero={n === 0} solo={podio.length === 1} />
              ))}
            </Lista>
            {resto.length > 0 && (
              <Lista {...(conPuestos ? { start: 4 } : {})} className="grid md:mt-6 lg:grid-cols-2 lg:gap-x-6">
                {resto.map((i) => (
                  <Fila key={i.lugar.id} item={i} ids={ids} votable={abierta} puesto={conPuestos} />
                ))}
              </Lista>
            )}
          </>
        )}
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

function Credito({ lugar, foto, className = "" }: { lugar: LugarResumen; foto: ReturnType<typeof useFotoPortada>; className?: string }) {
  // La autoría de las fotos ilustrativas va en el pie de la portada.
  if (foto.ilustrativa) {
    const r = foto.reemplazo;
    return (
      <span className={`block text-[0.8125rem] leading-snug [overflow-wrap:anywhere] ${className}`}>
        Foto ilustrativa{r ? `: ${r.autor}, ${r.licencia}` : ""}
      </span>
    );
  }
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

/** Los tres primeros: en celular son filas; desde tablet, columnas con la foto arriba. */
function Destacado({
  item,
  ids,
  votable,
  puesto,
  primero,
  solo,
}: {
  item: LugarMasVotado;
  ids: Ids;
  votable: boolean;
  puesto: boolean;
  primero: boolean;
  solo: boolean;
}) {
  const { lugar, categoria } = item;
  const v = useVotoLugar(lugar, categoria, ids, item.votosEnCategoria);
  const total = item.votos + v.diferencia;
  // Con puestos, el primero también se destaca en celular: foto grande arriba.
  const grande = puesto && primero;
  const foto = useFotoPortada(lugar.foto?.url, categoria.slug);
  return (
    <li
      className={`relative flex min-w-0 gap-3 py-3 md:py-0 ${primero ? "" : "border-t border-linea md:border-0"} ${
        grande ? "flex-col" : puesto && !primero ? "max-md:items-center" : ""
      } ${
        // Desde tablet las columnas comparten las filas (foto, nombre, votos, crédito, botón):
        // así quedan a la misma altura aunque un nombre ocupe dos líneas.
        solo ? "md:flex-row md:items-center md:gap-6" : "md:row-span-5 md:grid md:grid-cols-[minmax(0,1fr)] md:grid-rows-subgrid md:gap-y-0"
      }`}
    >
      {/* En celular el segundo y el tercero llevan el número al costado, como el resto de la tabla. */}
      {puesto && !primero && (
        <span aria-hidden="true" className="num w-7 shrink-0 self-center text-center font-titulo text-[1.75rem] leading-none font-extrabold text-lapacho md:hidden">
          {item.puesto}
        </span>
      )}
      <Link
        href={`/lugar/${lugar.slug}`}
        tabIndex={-1}
        aria-hidden="true"
        className={`group relative block shrink-0 overflow-hidden bg-durazno md:h-[10rem] md:rounded-tarjeta lg:h-[11.5rem] ${solo ? "md:w-1/2" : "md:w-full"} ${
          grande ? "aspect-[16/10] w-full rounded-tarjeta md:aspect-auto" : "size-16 rounded-medio"
        }`}
      >
        <FotoPortada
          foto={foto}
          sizes={grande || primero ? "(min-width: 768px) 540px, 100vw" : "(min-width: 768px) 420px, 64px"}
          className="absolute inset-0 size-full foto-borde transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        {puesto && (
          <span
            className={`num absolute bottom-0 left-0 rounded-tr-tarjeta bg-hoja pt-2 pr-4 font-titulo leading-[0.8] font-extrabold text-lapacho ${
              grande ? "block text-[4.5rem]" : "hidden md:block md:text-[3.5rem]"
            } ${primero ? "lg:text-[5.5rem]" : "lg:text-[4rem]"}`}
          >
            {item.puesto}
          </span>
        )}
      </Link>
      {puesto && <span className="sr-only">Puesto {item.puesto}</span>}
      <div className={`flex min-w-0 flex-1 flex-col items-start ${solo ? "" : "md:contents"}`}>
        <h3 className={`w-full leading-tight ${solo ? "" : "md:row-start-2 md:mt-3"} [overflow-wrap:anywhere] ${primero ? "text-[1.0625rem] md:text-[1.375rem] lg:text-[1.75rem]" : "text-[1.0625rem] lg:text-[1.25rem]"} ${grande ? "text-[1.375rem]" : ""}`}>
          <Link href={`/lugar/${lugar.slug}`} className="-my-3 block py-3 hover:underline">
            <span className="line-clamp-3 sm:line-clamp-2">{lugar.nombre}</span>
          </Link>
        </h3>
        <p className={`flex flex-wrap items-center gap-x-3 text-[0.9375rem] text-musgo ${solo ? "" : "md:row-start-3"}`}>
          <EnlaceCategoria categoria={categoria} className="text-monte" />
          <span className="whitespace-nowrap">
            <Contador valor={total} /> {total === 1 ? "voto" : "votos"}
          </span>
        </p>
        <Credito lugar={lugar} foto={foto} className={`-mt-1 mb-2 text-musgo ${solo ? "" : "md:row-start-4"}`} />
        {votable && v.votar && <BotonVoto enPortada votado={v.votado} nombre={lugar.nombre} onClick={v.votar} className={`mt-auto ${solo ? "" : "md:row-start-5 md:justify-self-start"}`} />}
      </div>
    </li>
  );
}

/** Del cuarto en adelante: fila compacta. */
function Fila({ item, ids, votable, puesto }: { item: LugarMasVotado; ids: Ids; votable: boolean; puesto: boolean }) {
  const { lugar, categoria } = item;
  const v = useVotoLugar(lugar, categoria, ids, item.votosEnCategoria);
  const total = item.votos + v.diferencia;
  const foto = useFotoPortada(lugar.foto?.url, categoria.slug);
  return (
    <li className="flex items-center gap-3 border-t border-linea py-2.5">
      {puesto && (
        <span className="num w-7 shrink-0 text-center font-titulo text-[1.75rem] leading-none font-extrabold text-lapacho">
          <span className="sr-only">Puesto </span>
          {item.puesto}
        </span>
      )}
      <Link href={`/lugar/${lugar.slug}`} tabIndex={-1} aria-hidden="true" className="relative size-14 shrink-0 overflow-hidden rounded-medio bg-durazno sm:size-16">
        <FotoPortada foto={foto} sizes="64px" />
      </Link>
      {/* En celular el botón va debajo del texto: el nombre usa todo el ancho libre. */}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <h3 className="text-[1.0625rem] leading-tight [overflow-wrap:anywhere]">
            <Link href={`/lugar/${lugar.slug}`} className="-my-3 block py-3 hover:underline">
              <span className="line-clamp-3 sm:line-clamp-2">{lugar.nombre}</span>
            </Link>
          </h3>
          <p className="flex flex-wrap items-center gap-x-2 text-[0.875rem] text-musgo">
            <EnlaceCategoria categoria={categoria} className="text-monte" />
            <span className="whitespace-nowrap">
              <Contador valor={total} /> {total === 1 ? "voto" : "votos"}
            </span>
          </p>
          <Credito lugar={lugar} foto={foto} className="-mt-1 text-musgo" />
        </div>
        {votable && v.votar && <BotonVoto enPortada votado={v.votado} nombre={lugar.nombre} onClick={v.votar} />}
      </div>
    </li>
  );
}

/** Grilla pareja de lugares con foto y sin votos: mismas proporciones, mismo alto. */
function Sugeridos({ lista, ids }: { lista: LugarSugerido[]; ids: Ids }) {
  return (
    <section aria-labelledby="estrena">
      <h2 id="estrena" className="text-[1.5rem] sm:text-[2rem]">
        Estrená el ranking
      </h2>
      <p className="mt-1 text-musgo">Estos todavía esperan su primer voto.</p>
      <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 lg:grid-cols-3 lg:gap-x-6">
        {lista.map((s) => (
          <Sugerido key={s.lugar.id} sugerido={s} ids={ids} />
        ))}
      </ul>
    </section>
  );
}

function Sugerido({ sugerido, ids }: { sugerido: LugarSugerido; ids: Ids }) {
  const { lugar, categoria } = sugerido;
  const v = useVotoLugar(lugar, categoria, ids, 0);
  const foto = useFotoPortada(lugar.foto?.url, categoria.slug);
  return (
    <li className="flex min-w-0 flex-col">
      <Link
        href={`/lugar/${lugar.slug}`}
        tabIndex={-1}
        aria-hidden="true"
        className="group relative block aspect-[4/3] w-full overflow-hidden rounded-tarjeta bg-durazno lg:aspect-auto lg:h-[15rem] xl:h-[17rem]"
      >
        <FotoPortada
          foto={foto}
          sizes="(min-width: 1024px) 460px, 50vw"
          className="absolute inset-0 size-full foto-borde transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </Link>
      <Credito lugar={lugar} foto={foto} className="mt-1 text-musgo" />
      <div className="mt-1.5 flex flex-1 flex-col items-start sm:flex-row sm:gap-3">
        <div className="w-full min-w-0 sm:flex-1">
          <h3 className="text-[1.0625rem] leading-tight [overflow-wrap:anywhere] lg:text-[1.25rem]">
            <Link href={`/lugar/${lugar.slug}`} className="-my-3 inline-block py-3 hover:underline">
              {lugar.nombre}
            </Link>
          </h3>
          <EnlaceCategoria categoria={categoria} className="text-[0.875rem] text-musgo" />
        </div>
        {v.votar && <BotonVoto enPortada votado={v.votado} nombre={lugar.nombre} onClick={v.votar} className="mt-auto sm:mt-0" />}
      </div>
    </li>
  );
}
