"use client";

// El corazón de la web: el ranking de una categoría.
// Buscador instantáneo (nombre o zona, sin importar acentos), orden por
// "Más votados" o "Tendencia de la semana", fila con puesto, zona, votos,
// etiquetas y botón de voto. Se reordena al instante al votar o al cambiar
// el orden.

import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { ChevronRight, Plus, Search, Share2, ThumbsUp, TrendingUp, X } from "lucide-react";
import { BotonCompartir } from "@/components/compartir/BotonCompartir";
import { CreditosFotos } from "@/components/ui/CreditosFotos";
import { FotoPortada, useFotoPortada } from "@/components/portada/FotoPortada";
import Image from "next/image";
import { fotoDePortada, rutaFotoPortada } from "@/lib/fotos-portada";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BotonQuieroIr } from "@/components/lugares/BotonQuieroIr";
import { ChipAbierto, estaAbiertoAhora } from "@/components/lugares/EstadoAbierto";
import { FiltroAbiertoAhora, useResumenAbiertos } from "@/components/lugares/FiltroAbiertoAhora";
import { useParticipacion, useVotar } from "@/components/participacion/Participacion";
import { useAhora } from "@/lib/cliente/useAhora";
import { textoCompartirRanking } from "@/lib/compartir";
import { useIndiceBusqueda, type EstadoIndice } from "@/lib/cliente/useIndiceBusqueda";
import type { ResumenResenas } from "@/lib/resenas";
import { normalizar } from "@/lib/texto";
import type { RankingCategoria } from "@/lib/tipos";
import { formatearNumero } from "@/lib/visual";
import { useRankingVivo, type PuestoVivo } from "./useRankingVivo";
import { BeneficioPorVotar } from "@/components/cupones/BeneficioPorVotar";
import type { CuponPublico } from "@/lib/tipos";
import { BotonVoto, Contador } from "./Voto";

type Orden = "votos" | "semana";

export function ExploradorRanking({
  ranking,
  otrasCategorias,
  resenas = {},
  beneficios = {},
}: {
  ranking: RankingCategoria;
  /** Categorías de la misma sección (sub-selector). */
  otrasCategorias: { slug: string; nombre: string }[];
  /** Resumen de reseñas por lugar (solo los que tienen). */
  resenas?: Record<string, ResumenResenas>;
  /** Beneficios por votar que hoy se entregan, por lugar. Vacío con los cupones apagados. */
  beneficios?: Record<string, CuponPublico>;
}) {
  const { categoria } = ranking;
  const reducir = useReducedMotion();
  const { puestos, total, miVoto, sesion, listo } = useRankingVivo(ranking);
  const { abrirPropuesta, pedirIngreso, compartirVoto } = useParticipacion();
  const votar = useVotar();
  const [busqueda, setBusqueda] = useState("");
  const [orden, setOrden] = useState<Orden>("votos");
  const [soloAbiertos, setSoloAbiertos] = useState(false);
  const ahora = useAhora();
  const resumenAbiertos = useResumenAbiertos(puestos.map((p) => p.lugar.horarios));

  // Las filas se animan al reordenar, pero no cuando el estado guardado llega
  // al cargar la página.
  const [animar, setAnimar] = useState(false);
  useEffect(() => {
    if (!listo) return;
    const id = requestAnimationFrame(() => setAnimar(true));
    return () => cancelAnimationFrame(id);
  }, [listo]);

  const q = normalizar(busqueda);
  // Los lugares de otras categorías se piden recién al escribir (no viajan con la página).
  const buscaEnOtras = q.length >= 2;
  const { indice, estado: estadoIndice, reintentar } = useIndiceBusqueda(buscaEnOtras);
  const visibles = useMemo(() => {
    const lista = orden === "semana" ? [...puestos].sort((a, b) => a.posicionSemana - b.posicionSemana) : puestos;
    const abiertos = soloAbiertos && ahora ? lista.filter((p) => estaAbiertoAhora(p.lugar.horarios, ahora)) : lista;
    if (!q) return abiertos;
    return abiertos.filter((p) => normalizar(`${p.lugar.nombre} ${p.lugar.barrio ?? ""}`).includes(q));
  }, [puestos, orden, q, soloAbiertos, ahora]);

  const enOtras = useMemo(() => {
    if (q.length < 2) return [];
    const vistos = new Set<string>();
    return indice
      .filter((e) => e.categoriaSlug !== categoria.slug && normalizar(`${e.nombre} ${e.barrio ?? ""}`).includes(q))
      .filter((e) => {
        const clave = `${e.slug}:${e.categoriaSlug}`;
        if (vistos.has(clave)) return false;
        vistos.add(clave);
        return true;
      })
      .slice(0, 6);
  }, [indice, q, categoria.slug]);

  function alVotar(p: PuestoVivo) {
    votar({
      categoriaId: categoria.id,
      categoriaSlug: categoria.slug,
      categoriaNombre: categoria.nombre,
      lugarId: p.lugar.id,
      lugarSlug: p.lugar.slug,
      lugarNombre: p.lugar.nombre,
    });
  }

  // Sin votos todavía: no hay puesto que mostrar (todos empatan); se ordena por nombre.
  const sinVotos = total === 0;
  const lider = sinVotos ? undefined : puestos[0];
  const votado = miVoto ? puestos.find((p) => p.lugar.id === miVoto.lugarId)?.lugar : undefined;
  const votadoNombre = votado?.nombre ?? null;

  const fotoCategoria = fotoDePortada(categoria.slug, categoria.seccion_slug);

  return (
    <div className="grid gap-x-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        {/* Título del ranking */}
        <header className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:justify-between sm:pt-8">
          <div className="min-w-0">
            <h1 className="text-[1.75rem] leading-[1.05] sm:text-[2.5rem]">{categoria.titulo}</h1>
            <p className="mt-2 text-[0.9375rem] text-musgo sm:text-base">
              {sinVotos ? (
                <>Todavía nadie votó en este ranking. Un voto por persona, y lo cambiás cuando quieras.</>
              ) : (
                <>
                  Ya {total === 1 ? "votó" : "votaron"} <Contador valor={total} className="font-bold text-monte" /> {total === 1 ? "persona" : "personas"}. Un voto por persona, y lo cambiás cuando quieras.
                </>
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <BotonCompartir
                titulo={categoria.titulo}
                texto={textoCompartirRanking({ categoria: categoria.nombre, top: puestos.filter((p) => p.votos > 0).slice(0, 3).map((p) => p.lugar.nombre) })}
                ruta={`/ranking/${categoria.slug}`}
              />
              {votado && (
                <button
                  type="button"
                  onClick={() => compartirVoto({ lugarNombre: votado.nombre, lugarSlug: votado.slug, categoriaNombre: categoria.nombre, categoriaSlug: categoria.slug })}
                  className="presionable inline-flex h-11 items-center gap-2 rounded-full bg-monte px-4 text-[0.9375rem] font-bold text-white hover:bg-monte-2"
                >
                  <Share2 className="size-4" aria-hidden="true" />
                  Compartir mi voto
                </button>
              )}
            </div>
          </div>
          {/* En escritorio "Va primero" ya muestra una foto al costado: no se repite. */}
          <div className={`relative order-first h-28 w-full shrink-0 overflow-hidden rounded-[1.5rem] bg-durazno sm:order-none sm:w-44 ${lider ? "lg:hidden" : ""}`}>
            <Image src={rutaFotoPortada(fotoCategoria)} alt="" fill sizes="(min-width: 640px) 176px, 100vw" style={{ objectPosition: fotoCategoria.encuadre }} className="foto-borde rounded-[1.5rem] object-cover" />
          </div>
        </header>

        {/* Sub-categorías de la sección */}
        {otrasCategorias.length > 1 && <PestanasCategorias categorias={otrasCategorias} activa={categoria.slug} />}

        {/* Buscador + orden */}
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-musgo" aria-hidden="true" />
            <label htmlFor="buscar" className="sr-only">
              Buscar por nombre o zona
            </label>
            <input
              id="buscar"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar lugar o zona"
              autoComplete="off"
              enterKeyHint="search"
              className="h-12 w-full rounded-full border border-linea bg-hoja pr-11 pl-10 text-base text-monte placeholder:text-musgo transition-[border-color,box-shadow] duration-150 hover:border-linea-2 focus:border-monte [&::-webkit-search-cancel-button]:hidden"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda("")}
                aria-label="Borrar búsqueda"
                className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-musgo hover:bg-cal hover:text-monte"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <SelectorOrden orden={orden} alCambiar={setOrden} />
        </div>
        <FiltroAbiertoAhora className="mt-2.5" activo={soloAbiertos} alCambiar={setSoloAbiertos} resumen={resumenAbiertos} />

        {/* Lista */}
        <div aria-live="polite" className="sr-only">
          {q ? `${visibles.length} ${visibles.length === 1 ? "resultado" : "resultados"}` : ""}
        </div>

        {sinVotos && puestos.length > 0 && (
          <div className="mt-4 rounded-tarjeta border border-dashed border-linea-2 bg-hoja px-4 py-3.5">
            <p className="font-bold">El ranking arranca en cero.</p>
            <p className="mt-0.5 text-[0.9375rem] text-musgo">Por ahora los lugares van en orden alfabético. Tu voto decide quién va primero.</p>
          </div>
        )}

        {visibles.length > 0 ? (
          <LayoutGroup>
            <ol className={`mt-2.5 overflow-hidden rounded-tarjeta border border-linea bg-hoja`} aria-label={`Ranking: ${categoria.nombre}`}>
              {visibles.map((p) => (
                <motion.li
                  key={p.lugar.id}
                  layout={animar && !reducir ? "position" : false}
                  transition={{ type: "spring", duration: 0.45, bounce: 0 }}
                  className="relative border-b border-linea bg-hoja last:border-b-0"
                >
                  <Fila puesto={p} orden={orden} sinVotos={sinVotos} recomienda={resenas[p.lugar.id]?.porcentaje ?? null} beneficio={beneficios[p.lugar.id] ?? null} alVotar={() => alVotar(p)} />
                </motion.li>
              ))}
            </ol>
          </LayoutGroup>
        ) : (
          <div className="mt-4 rounded-tarjeta border border-linea bg-hoja px-5 py-6">
            {soloAbiertos && !q ? (
              <>
                <p className="text-[1.0625rem] font-bold">Ahora no hay lugares abiertos en este ranking.</p>
                <p className="mt-1 text-musgo">Solo cuentan los lugares con horario cargado. Probá más tarde o mirá todos.</p>
                <button
                  type="button"
                  onClick={() => setSoloAbiertos(false)}
                  className="presionable mt-4 inline-flex h-11 items-center rounded-full border border-linea-2 px-5 font-bold hover:border-monte"
                >
                  Ver todos los lugares
                </button>
              </>
            ) : q ? (
              <>
                <p className="text-[1.0625rem] font-bold [overflow-wrap:anywhere]">No encontramos “{busqueda.trim()}” en {categoria.nombre}.</p>
                <p className="mt-1 text-musgo">{soloAbiertos ? "Con el filtro Abierto ahora solo se buscan lugares con horario cargado." : "¿Lo sumamos? Si existe y está en Paraná, lo agregamos al ranking."}</p>
              </>
            ) : (
              <>
                <p className="text-[1.0625rem] font-bold">Todavía no hay lugares en este ranking.</p>
                <p className="mt-1 text-musgo">Proponé el primero y arrancamos.</p>
              </>
            )}
            {!(soloAbiertos && !q) && (
              <button
                type="button"
                onClick={() => abrirPropuesta({ nombre: busqueda.trim() || undefined, categoriaSlug: categoria.slug })}
                className="presionable mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-monte px-5 font-bold text-white hover:bg-monte-2"
              >
                <Plus className="size-4" aria-hidden="true" />
                Proponer un lugar
              </button>
            )}
          </div>
        )}

        {/* Estado de la búsqueda en otras categorías (con resultados propios reserva alto; sin ellos la tarjeta de "no encontramos" ya ocupa el lugar) */}
        {buscaEnOtras && estadoIndice !== "listo" && <EstadoOtrosRankings estado={estadoIndice} alReintentar={reintentar} reservar={visibles.length > 0} />}

        {/* Coincidencias en otras categorías */}
        {enOtras.length > 0 && (
          <section className="mt-6" aria-labelledby="en-otras">
            <h2 id="en-otras" className="text-[1.0625rem]">
              También en otros rankings
            </h2>
            <ul className="mt-2 divide-y divide-linea rounded-tarjeta border border-linea bg-hoja">
              {enOtras.map((e) => (
                <li key={`${e.slug}-${e.categoriaSlug}`}>
                  <Link
                    href={`/ranking/${e.categoriaSlug}`}
                    className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-cal"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{e.nombre}</span>
                      <span className="block text-[0.875rem] text-musgo">
                        {e.posicion ? `#${e.posicion} en ${e.categoriaNombre}` : e.categoriaNombre}
                        {e.barrio ? ` · ${e.barrio}` : ""}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-musgo" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ¿Falta tu lugar favorito? (celular y tablet; en escritorio está al costado) */}
        {visibles.length > 0 && (
          <button
            type="button"
            onClick={() => abrirPropuesta({ categoriaSlug: categoria.slug })}
            className="presionable mt-4 flex w-full items-center gap-3 rounded-tarjeta border border-dashed border-linea-2 px-4 py-3.5 text-left hover:border-monte hover:bg-hoja lg:hidden"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cal-2">
              <Plus className="size-[1.125rem]" aria-hidden="true" />
            </span>
            <span className="flex-1">
              <span className="block font-bold">¿Falta tu lugar favorito?</span>
              <span className="block text-[0.875rem] text-musgo">Proponelo y lo sumamos al ranking.</span>
            </span>
            <ChevronRight className="size-4 text-musgo" aria-hidden="true" />
          </button>
        )}

        {/* Con foto propia del primero, en escritorio no se ve la de categoría. */}
        <CreditosFotos className={`mt-8 ${lider?.lugar.foto?.url ? "lg:hidden" : ""}`} fotos={[fotoCategoria]} />
      </div>

      {/* Costado (escritorio) */}
      <aside className="hidden lg:block">
        <div className="sticky top-24 mt-8 flex flex-col gap-3">
          {lider && <TarjetaLider key={lider.lugar.id} lugar={lider.lugar} categoria={categoria.slug} seccion={categoria.seccion_slug} />}
          <div className="rounded-tarjeta border border-linea bg-hoja p-5">
            <h2 className="text-[1.0625rem]">Tu voto en {categoria.nombre}</h2>
            {miVoto && votadoNombre ? (
              <>
                <p className="mt-2 flex items-center gap-2 font-bold">
                  <span className="size-2 rounded-full bg-lapacho" aria-hidden="true" />
                  {votadoNombre}
                </p>
                <p className="mt-1 text-[0.9375rem] text-musgo">Para cambiarlo, votá otro lugar.</p>
              </>
            ) : sesion ? (
              <p className="mt-2 text-[0.9375rem] text-musgo">Todavía no votaste en esta categoría. Elegí uno de la lista.</p>
            ) : (
              <>
                <p className="mt-2 text-[0.9375rem] text-musgo">Ingresá con Google y votá en un toque.</p>
                <button
                  type="button"
                  onClick={() => pedirIngreso()}
                  className="presionable mt-3 h-11 w-full rounded-full border border-linea-2 font-bold hover:border-monte"
                >
                  Ingresar
                </button>
              </>
            )}
          </div>
          <div className="rounded-tarjeta border border-linea bg-hoja p-5">
            <h2 className="text-[1.0625rem]">¿Falta tu lugar favorito?</h2>
            <p className="mt-2 text-[0.9375rem] text-musgo">Proponelo y, si está en Paraná, lo sumamos al ranking.</p>
            <button
              type="button"
              onClick={() => abrirPropuesta({ categoriaSlug: categoria.slug })}
              className="presionable mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-monte font-bold text-white hover:bg-monte-2"
            >
              <Plus className="size-4" aria-hidden="true" />
              Proponer un lugar
            </button>
          </div>
          <p className="px-1 text-[0.875rem] text-musgo">
            {formatearNumero(ranking.puestos.length)} {ranking.puestos.length === 1 ? "lugar compite" : "lugares compiten"} en {categoria.nombre.toLowerCase()}. Los votos se cuentan al instante.
          </p>
          <p className="px-1 text-[0.8125rem] text-musgo">Los datos de los lugares son de relevamiento propio y de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL).</p>
        </div>
      </aside>
    </div>
  );
}

/** Quién va primero (costado, escritorio). */
function TarjetaLider({ lugar, categoria, seccion }: { lugar: PuestoVivo["lugar"]; categoria: string; seccion: string }) {
  const foto = useFotoPortada(lugar.foto?.url, categoria, seccion);
  return (
    <Link href={`/lugar/${lugar.slug}`} className="group overflow-hidden rounded-tarjeta border border-linea bg-hoja">
      <div className="relative aspect-[16/10] overflow-hidden bg-durazno">
        <FotoPortada
          foto={foto}
          alt={foto.ilustrativa ? "" : (lugar.foto?.textoAlt ?? lugar.nombre)}
          sizes="304px"
          className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
      <div className="px-5 py-4">
        <p className="text-[0.875rem] text-musgo">Va primero</p>
        <p className="font-titulo text-[1.25rem] font-semibold">{lugar.nombre}</p>
        {foto.ilustrativa ? (
          <p className="mt-1 text-[0.8125rem] text-musgo">
            Foto ilustrativa{foto.reemplazo ? `: ${foto.reemplazo.autor}, ${foto.reemplazo.licencia}` : ""}
          </p>
        ) : (
          lugar.foto?.autor && (
            <p className="mt-1 text-[0.75rem] text-musgo">
              Foto: {lugar.foto.autor}, {lugar.foto.licencia}
            </p>
          )
        )}
      </div>
    </Link>
  );
}

/**
 * Leyenda de carga o de error (con reintento) mientras el índice de otros rankings no está listo.
 * El botón "Reintentar" sigue montado (aria-disabled) mientras se reintenta, así el foco no se pierde;
 * si el pedido termina bien y el foco estaba acá, pasa al buscador.
 */
function EstadoOtrosRankings({ estado, alReintentar, reservar }: { estado: EstadoIndice; alReintentar: () => void; reservar: boolean }) {
  const caja = useRef<HTMLDivElement>(null);
  const [fallo, setFallo] = useState(false);
  if (estado === "error" && !fallo) setFallo(true);
  const cargando = estado === "cargando";

  useLayoutEffect(() => {
    const nodo = caja.current;
    return () => {
      if (nodo && nodo.contains(document.activeElement)) document.getElementById("buscar")?.focus({ preventScroll: true });
    };
  }, []);

  const conBoton = fallo;
  // Sin resultados propios: mientras carga es solo aviso para lectores (sr-only). Si falla, la caja aparece como contenido
  // nuevo AL FINAL de la página, debajo del cartel "No encontramos…": no desplaza nada visible, así que no hace falta reservarla.
  // Con resultados propios la caja ya está en pantalla cargando y en error: ambos estados comparten EXACTAMENTE la misma
  // estructura de dos filas (texto de alto fijo, botón o su espacio reservado) y la misma altura fija, sin saltos del pie.
  const oculto = !conBoton && !reservar;
  return (
    <div
      ref={caja}
      role="status"
      aria-live="polite"
      className={
        oculto
          ? "sr-only"
          : "mt-6 box-border flex h-[8.5rem] flex-col justify-center gap-2 overflow-hidden rounded-tarjeta border border-linea bg-hoja px-4 sm:h-24 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
      }
    >
      <div className="flex h-12 min-w-0 items-center sm:h-auto sm:flex-1">
        <p className={cargando || !conBoton ? "line-clamp-2 text-musgo" : "line-clamp-2 font-bold"}>
          {cargando || !conBoton ? "Buscando en otros rankings…" : "No pudimos buscar en otros rankings."}
        </p>
      </div>
      <div className="flex h-11 shrink-0 items-center sm:w-32 sm:justify-end">
        {conBoton ? (
          <button
            type="button"
            aria-disabled={cargando}
            onClick={() => {
              if (!cargando) alReintentar();
            }}
            className="presionable inline-flex h-11 min-w-11 items-center rounded-full border border-linea-2 px-5 font-bold hover:border-monte aria-disabled:cursor-progress aria-disabled:opacity-60"
          >
            Reintentar
          </button>
        ) : (
          <span className="block h-3 w-2/3 rounded-full bg-cal-2 motion-safe:animate-pulse sm:w-full" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}

/**
 * Pestañas de las categorías de la sección. En celular y tablet es una fila con
 * desplazamiento horizontal: la activa se centra al montar (moviendo solo el
 * scrollLeft del contenedor, nunca el scroll de la página) y los bordes se
 * funden cuando hay más pestañas hacia ese lado. En escritorio se acomodan en
 * varias líneas, todas a la vista.
 */
function PestanasCategorias({ categorias, activa }: { categorias: { slug: string; nombre: string }[]; activa: string }) {
  const contenedor = useRef<HTMLElement>(null);
  const [bordes, setBordes] = useState({ izq: false, der: false });

  useEffect(() => {
    const nav = contenedor.current;
    if (!nav) return;
    const medir = () => {
      const max = nav.scrollWidth - nav.clientWidth;
      setBordes({ izq: nav.scrollLeft > 4, der: nav.scrollLeft < max - 4 });
    };
    const elegida = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (elegida && nav.scrollWidth > nav.clientWidth) {
      const caja = elegida.getBoundingClientRect();
      const centro = caja.left - nav.getBoundingClientRect().left + nav.scrollLeft + caja.width / 2;
      nav.scrollLeft = Math.max(0, centro - nav.clientWidth / 2);
    }
    medir();
    nav.addEventListener("scroll", medir, { passive: true });
    const obs = new ResizeObserver(medir);
    obs.observe(nav);
    return () => {
      nav.removeEventListener("scroll", medir);
      obs.disconnect();
    };
  }, [activa]);

  const mascara =
    bordes.izq || bordes.der
      ? `linear-gradient(to right, ${bordes.izq ? "transparent 0, #000 2.5rem" : "#000 0"}, ${bordes.der ? "#000 calc(100% - 2.5rem), transparent 100%" : "#000 100%"})`
      : undefined;

  return (
    <nav
      ref={contenedor}
      aria-label="Categorías de esta sección"
      style={{ maskImage: mascara, WebkitMaskImage: mascara }}
      className="sin-scrollbar relative -mx-4 mt-4 overflow-x-auto overscroll-x-contain scroll-px-4 px-4 sm:mx-0 sm:px-0 lg:overflow-visible lg:[mask-image:none]! lg:[-webkit-mask-image:none]!"
    >
      <ul className="flex gap-1.5 lg:flex-wrap">
        {categorias.map((c) => {
          const esActiva = c.slug === activa;
          return (
            <li key={c.slug} className="shrink-0">
              <Link
                href={`/ranking/${c.slug}`}
                scroll={false}
                aria-current={esActiva ? "page" : undefined}
                className={`presionable flex h-11 items-center rounded-full px-3.5 text-[0.9375rem] whitespace-nowrap ${
                  esActiva ? "bg-monte font-bold text-white" : "text-musgo hover:bg-cal-2 hover:text-monte"
                }`}
              >
                {c.nombre}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SelectorOrden({ orden, alCambiar }: { orden: Orden; alCambiar: (o: Orden) => void }) {
  const reducir = useReducedMotion();
  const opciones: { valor: Orden; corto: string; largo: string }[] = [
    { valor: "votos", corto: "Más votados", largo: "Más votados" },
    { valor: "semana", corto: "Tendencia", largo: "Tendencia de la semana" },
  ];
  return (
    <div role="group" aria-label="Ordenar" className="grid h-14 grid-cols-2 rounded-full border border-linea bg-cal-2 p-1 sm:inline-grid sm:w-auto">
      {opciones.map((o) => {
        const activo = orden === o.valor;
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={activo}
            onClick={() => alCambiar(o.valor)}
            className={`relative flex items-center justify-center gap-1.5 rounded-full px-4 text-[0.9375rem] transition-colors duration-150 ${
              activo ? "font-bold text-monte" : "text-musgo hover:text-monte"
            }`}
          >
            {activo && (
              <motion.span
                layoutId="orden-activo"
                transition={reducir ? { duration: 0 } : { type: "spring", duration: 0.35, bounce: 0 }}
                className="absolute inset-0 rounded-full border border-linea bg-hoja shadow-suave"
                aria-hidden="true"
              />
            )}
            {o.valor === "semana" && <TrendingUp className={`relative size-4 ${activo ? "text-rio" : ""}`} aria-hidden="true" />}
            <span className="relative whitespace-nowrap">
              <span className="lg:hidden">{o.corto}</span>
              <span className="hidden lg:inline">{o.largo}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Fila({
  puesto: p,
  orden,
  sinVotos,
  recomienda,
  beneficio,
  alVotar,
}: {
  puesto: PuestoVivo;
  orden: Orden;
  sinVotos: boolean;
  /** Porcentaje que lo recomienda; null si todavía hay pocas reseñas. */
  recomienda: number | null;
  beneficio: CuponPublico | null;
  alVotar: () => void;
}) {
  const posicion = orden === "semana" ? p.posicionSemana : p.posicion;
  return (
    <div className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-start gap-x-3 py-3.5 pr-3 pl-3.5 sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:gap-x-4 sm:py-4 sm:pr-4 sm:pl-5">
      {p.votado && <span className="absolute inset-y-0 left-0 w-[3px] bg-lapacho" aria-hidden="true" />}
      {sinVotos ? (
        <span className="pt-0.5 font-titulo text-[1.625rem] leading-none font-semibold text-musgo-2 sm:text-[1.875rem]" aria-label="Sin puesto todavía">
          –
        </span>
      ) : (
        <span className="pt-0.5 font-titulo text-[1.625rem] leading-none font-semibold tracking-[-0.03em] num sm:text-[1.875rem]" aria-label={`Puesto ${posicion}`}>
          <span className="text-[0.6em] text-musgo-2" aria-hidden="true">
            #
          </span>
          {posicion}
        </span>
      )}

      <div className="min-w-0 self-center">
        <Link
          href={`/lugar/${p.lugar.slug}`}
          className="-my-3 line-clamp-2 py-3 text-[1.0625rem] leading-snug font-bold after:absolute after:inset-0 hover:underline hover:decoration-linea-2 hover:underline-offset-4 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-lapacho"
        >
          {p.lugar.nombre}
        </Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[0.9375rem] text-musgo">
          {p.lugar.barrio && (
            <span className="whitespace-nowrap">
              {p.lugar.barrio}
              <span aria-hidden="true"> ·</span>
            </span>
          )}
          <span className="whitespace-nowrap">
            <Contador valor={p.votos} /> {p.votos === 1 ? "voto" : "votos"}
          </span>
        </p>
        {orden === "semana" && (
          <p className="mt-0.5 inline-flex items-center gap-1 text-[0.9375rem] font-bold text-rio">
            <TrendingUp className="size-3.5" aria-hidden="true" />
            <span>
              +<Contador valor={p.votosSemana} /> esta semana
            </span>
          </p>
        )}
      </div>

      <BotonVoto votado={p.votado} nombre={p.lugar.nombre} onClick={alVotar} className="self-center" />

      <div className="col-span-2 col-start-2 mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5">
        {(p.etiquetas.length > 0 || recomienda !== null || p.lugar.horarios.length > 0) && (
          <ul className="mr-1 flex min-w-0 flex-wrap items-center gap-1.5" aria-label="Horario, recomendación y etiquetas">
            {p.lugar.horarios.length > 0 && (
              <li className="min-w-0">
                <ChipAbierto horarios={p.lugar.horarios} />
              </li>
            )}
            {recomienda !== null && (
              <li className="num inline-flex items-center gap-1 rounded-full bg-ok-claro px-2.5 py-0.5 text-[0.8125rem] font-bold text-ok">
                <ThumbsUp className="size-3" aria-hidden="true" />
                {recomienda} % lo recomienda
              </li>
            )}
            {p.etiquetas.slice(0, 2).map((e) => (
              <li key={e} className="rounded-full border border-linea px-2.5 py-0.5 text-[0.8125rem] text-musgo">
                {e}
              </li>
            ))}
          </ul>
        )}
        <BotonQuieroIr
          lugarId={p.lugar.id}
          nombre={p.lugar.nombre}
          className={p.etiquetas.length > 0 || recomienda !== null || p.lugar.horarios.length > 0 ? "ml-auto -mr-2" : "-ml-3.5 sm:-ml-3"}
        />
      </div>
      {beneficio && <BeneficioPorVotar cupon={beneficio} lugarNombre={p.lugar.nombre} className="col-span-2 col-start-2 mt-1.5" />}
    </div>
  );
}
