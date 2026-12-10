"use client";

// Buscador global (combobox WAI-ARIA con listbox). Dos formas:
//  - BuscadorEscritorio: lupa en el encabezado que abre un panel anclado (atajo "/").
//  - BuscadorMovil: campo dentro del menú hamburguesa, con resultados debajo.
// Lugares y Categorías, con "barrio · rubro" como detalle. No se registra qué se busca.

import { MapPin, Plus, RotateCw, Search, Trophy, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useParticipacion } from "@/components/participacion/Participacion";
import { useBusqueda, useNavegacionResultados, type ItemNavegable } from "@/lib/cliente/useBusqueda";
import { BUSQUEDA_MAX, type ResultadoBusqueda } from "@/lib/tipos";

/* ----------------------------------------------------------------------------
   Resaltado de coincidencias (sin acentos ni mayúsculas, con negrita + fondo)
---------------------------------------------------------------------------- */

function sinMarcas(c: string): string {
  return c.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function Resaltado({ texto, consulta }: { texto: string; consulta: string }) {
  const partes = useMemo(() => {
    const chars = Array.from(texto);
    const norm = chars.map(sinMarcas);
    if (norm.some((n) => n.length !== 1)) return null; // caracteres raros: sin resaltar
    const plano = norm.join("");
    const rangos: [number, number][] = [];
    for (const t of sinMarcas(consulta).split(/\s+/).filter(Boolean)) {
      let desde = 0;
      for (;;) {
        const i = plano.indexOf(t, desde);
        if (i < 0) break;
        rangos.push([i, i + t.length]);
        desde = i + t.length;
      }
    }
    if (rangos.length === 0) return null;
    rangos.sort((a, b) => a[0] - b[0]);
    const unidos: [number, number][] = [];
    for (const r of rangos) {
      const ultimo = unidos[unidos.length - 1];
      if (ultimo && r[0] <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], r[1]);
      else unidos.push([...r]);
    }
    const salida: { t: string; m: boolean }[] = [];
    let cursor = 0;
    for (const [a, b] of unidos) {
      if (a > cursor) salida.push({ t: chars.slice(cursor, a).join(""), m: false });
      salida.push({ t: chars.slice(a, b).join(""), m: true });
      cursor = b;
    }
    if (cursor < chars.length) salida.push({ t: chars.slice(cursor).join(""), m: false });
    return salida;
  }, [texto, consulta]);

  if (!partes) return <>{texto}</>;
  return (
    <>
      {partes.map((p, i) =>
        p.m ? (
          <mark key={i} className="rounded-[0.2rem] bg-lapacho-claro font-extrabold text-monte">
            {p.t}
          </mark>
        ) : (
          <Fragment key={i}>{p.t}</Fragment>
        ),
      )}
    </>
  );
}

/* ----------------------------------------------------------------------------
   Núcleo: campo + resultados
---------------------------------------------------------------------------- */

type NucleoProps = {
  /** Se llamó a elegir un resultado o a proponer un lugar: el contenedor se cierra. */
  alTerminar: () => void;
  /** Escape con el campo vacío (o siempre, si `escapeBorra` es false). */
  alEscape: () => void;
  /** En el menú móvil el primer Escape borra el texto; en el panel cierra todo. */
  escapeBorra?: boolean;
  enfocarAlMontar?: boolean;
  /** Muestra la ayuda cuando todavía no hay consulta. */
  ayuda?: boolean;
  /** Clases del contenedor de resultados (altura máxima/scroll). */
  claseResultados?: string;
};

function NucleoBuscador({ alTerminar, alEscape, escapeBorra = false, enfocarAlMontar = false, ayuda = false, claseResultados = "" }: NucleoProps) {
  const router = useRouter();
  const { abrirPropuesta } = useParticipacion();
  const id = useId();
  const idLista = `${id}-lista`;
  const idOpcion = (i: number) => `${id}-op-${i}`;
  const campo = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState("");
  const { cargando, error, resultados, consulta, reintentar } = useBusqueda(texto);

  const elegir = useCallback(
    (item: ItemNavegable) => {
      router.push(item.href);
      alTerminar();
    },
    [router, alTerminar],
  );

  // La lista del hook trae lugares primero; acá se reordena si el texto coincide con una categoría
  // (el grupo "Categorías" va arriba) y la navegación por teclado sigue el orden visual.
  const { items: base } = useNavegacionResultados(resultados, { onElegir: elegir });
  const categoriaPrimero = useMemo(() => {
    const q = sinMarcas(consulta).trim();
    return q.length >= 2 && base.some((i) => i.tipo === "categoria" && sinMarcas(i.nombre).includes(q));
  }, [base, consulta]);
  const items = useMemo(() => {
    const l = base.filter((i) => i.tipo === "lugar");
    const c = base.filter((i) => i.tipo === "categoria");
    return categoriaPrimero ? [...c, ...l] : [...l, ...c];
  }, [base, categoriaPrimero]);
  const [seleccion, setSeleccion] = useState<{ de: ResultadoBusqueda | null; indice: number }>({ de: null, indice: -1 });
  const indiceActivo = seleccion.de === resultados && seleccion.indice < items.length ? seleccion.indice : -1;
  const setIndiceActivo = (indice: number) => setSeleccion({ de: resultados, indice });
  // Enter antes de que lleguen los resultados: se recuerda la consulta y se abre el primero al llegar.
  const enterPendiente = useRef<string | null>(null);

  useEffect(() => {
    const pendiente = enterPendiente.current;
    if (!pendiente || cargando) return;
    enterPendiente.current = null;
    if (pendiente === consulta && items.length > 0) elegir(items[0]);
  }, [cargando, consulta, items, elegir]);

  useEffect(() => {
    if (enfocarAlMontar) campo.current?.focus();
  }, [enfocarAlMontar]);

  function alTeclado(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      if (escapeBorra && texto) {
        e.nativeEvent.stopImmediatePropagation(); // que no cierre también el menú (React escucha en document)
        setTexto("");
      } else {
        alEscape();
      }
    } else if (e.key === "ArrowDown" && items.length > 0) {
      e.preventDefault();
      setIndiceActivo(indiceActivo + 1 >= items.length ? 0 : indiceActivo + 1);
    } else if (e.key === "ArrowUp" && items.length > 0) {
      e.preventDefault();
      setIndiceActivo(indiceActivo <= 0 ? items.length - 1 : indiceActivo - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (indiceActivo >= 0) elegir(items[indiceActivo]);
      else if (cargando) enterPendiente.current = consulta;
      else if (items.length > 0) elegir(items[0]);
    }
  }

  const hayTexto = texto.length > 0;
  const vacio = Boolean(consulta) && !cargando && !error && resultados !== null && items.length === 0;
  const primeraCarga = cargando && items.length === 0;
  const mensajeVivo = error
    ? error
    : primeraCarga
      ? "Buscando"
      : vacio
        ? "Sin resultados"
        : items.length > 0
          ? `${items.length} ${items.length === 1 ? "resultado" : "resultados"}`
          : "";

  const lugares = items.filter((i) => i.tipo === "lugar");
  const categorias = items.filter((i) => i.tipo === "categoria");
  const abrirLista = items.length > 0;

  const opcion = (item: ItemNavegable, indice: number): ReactNode => {
    const activo = indice === indiceActivo;
    return (
      <Link
        key={item.href}
        id={idOpcion(indice)}
        role="option"
        aria-selected={activo}
        href={item.href}
        tabIndex={-1}
        onClick={alTerminar}
        onMouseMove={() => {
          if (!activo) setIndiceActivo(indice);
        }}
        className={`flex min-h-14 items-center gap-3 rounded-medio px-2.5 py-2 transition-colors duration-100 ${activo ? "bg-durazno" : "hover:bg-durazno/60"}`}
      >
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${item.tipo === "lugar" ? "bg-lapacho-claro text-lapacho-oscuro" : "bg-monte text-white"}`}>
          {item.tipo === "lugar" ? <MapPin className="size-[1.125rem]" aria-hidden="true" /> : <Trophy className="size-[1.125rem]" aria-hidden="true" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[1rem] font-bold text-monte">
            <Resaltado texto={item.nombre} consulta={consulta} />
          </span>
          {item.detalle && (
            <span className="block truncate text-[0.875rem] text-musgo">
              <Resaltado texto={item.detalle} consulta={consulta} />
            </span>
          )}
        </span>
      </Link>
    );
  };

  const grupoLugares =
    lugares.length > 0 ? (
      <div role="group" aria-labelledby={`${id}-g-lugares`} className="pt-2">
        <div id={`${id}-g-lugares`} className="px-2.5 pb-1 text-[0.8125rem] font-bold tracking-wide text-musgo uppercase">
          Lugares
        </div>
        {lugares.map((l) => opcion(l, items.indexOf(l)))}
      </div>
    ) : null;
  const grupoCategorias =
    categorias.length > 0 ? (
      <div role="group" aria-labelledby={`${id}-g-cats`} className="pt-2">
        <div id={`${id}-g-cats`} className="px-2.5 pb-1 text-[0.8125rem] font-bold tracking-wide text-musgo uppercase">
          Categorías
        </div>
        {categorias.map((c) => opcion(c, items.indexOf(c)))}
      </div>
    ) : null;

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-musgo" aria-hidden="true" />
        <label htmlFor={`${id}-campo`} className="sr-only">
          Buscar lugares y categorías
        </label>
        <input
          ref={campo}
          id={`${id}-campo`}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={abrirLista}
          aria-controls={idLista}
          aria-activedescendant={abrirLista && indiceActivo >= 0 ? idOpcion(indiceActivo) : undefined}
          value={texto}
          maxLength={BUSQUEDA_MAX}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={alTeclado}
          placeholder="Buscar un lugar, barrio o categoría"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          className="h-12 w-full rounded-full border border-linea-2 bg-hoja pr-12 pl-12 text-base text-monte transition-[border-color,box-shadow] duration-150 placeholder:text-musgo hover:border-monte/50 focus:border-monte [&::-webkit-search-cancel-button]:hidden"
        />
        {hayTexto && (
          <button
            type="button"
            onClick={() => {
              setTexto("");
              campo.current?.focus();
            }}
            aria-label="Borrar búsqueda"
            className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-musgo hover:bg-cal hover:text-monte"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {mensajeVivo}
      </div>

      <div className={claseResultados} aria-busy={cargando}>
        <div id={idLista} role="listbox" aria-label="Resultados de búsqueda" hidden={!abrirLista} className={cargando ? "opacity-60 transition-opacity" : "transition-opacity"}>
          {categoriaPrimero ? <>{grupoCategorias}{grupoLugares}</> : <>{grupoLugares}{grupoCategorias}</>}
        </div>

        {primeraCarga && !error && (
          <div aria-hidden="true" className="space-y-1 pt-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 px-2.5 py-2">
                <div className="esqueleto size-9 shrink-0 rounded-full" />
                <div className="flex-1">
                  <div className="esqueleto h-4 w-3/5 rounded-chico" />
                  <div className="esqueleto mt-1.5 h-3.5 w-2/5 rounded-chico" />
                </div>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-medio bg-error-claro px-3.5 py-3">
            <p className="text-[0.9375rem] font-bold text-error">{error}</p>
            <button
              type="button"
              onClick={() => {
                reintentar();
                campo.current?.focus();
              }}
              className="presionable mt-2 inline-flex h-11 items-center gap-2 rounded-full bg-monte px-4 text-[0.9375rem] font-bold text-white hover:bg-monte-2"
            >
              <RotateCw className="size-4" aria-hidden="true" />
              Reintentar
            </button>
          </div>
        )}

        {vacio && (
          <div className="mt-3 rounded-medio bg-cal-2 px-3.5 py-3.5">
            <p className="text-[1rem] font-bold [overflow-wrap:anywhere]">No encontramos “{consulta}”.</p>
            <p className="mt-0.5 text-[0.9375rem] text-musgo">Probá con otro nombre o barrio.</p>
            <button
              type="button"
              onClick={() => {
                abrirPropuesta({ nombre: consulta });
                alTerminar();
              }}
              className="presionable mt-3 inline-flex h-11 items-center gap-2 rounded-full border border-linea-2 bg-hoja px-4 text-[0.9375rem] font-bold hover:border-monte"
            >
              <Plus className="size-4" aria-hidden="true" />
              ¿Falta el lugar? Proponelo
            </button>
          </div>
        )}

        {ayuda && !consulta && !error && (
          <p className="px-2.5 pt-3 pb-1 text-[0.9375rem] text-musgo">Probá con un nombre, un barrio o una categoría.</p>
        )}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
   Escritorio: lupa + panel anclado
---------------------------------------------------------------------------- */

function esCampoEditable(destino: EventTarget | null): boolean {
  if (!(destino instanceof Element)) return false;
  return Boolean(destino.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], .leaflet-container'));
}

export function BuscadorEscritorio() {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const idPanel = useId();

  const cerrar = useCallback((devolverFoco: boolean) => {
    setAbierto(false);
    if (devolverFoco) boton.current?.focus();
  }, []);

  // Atajo "/" (solo en pantallas grandes y fuera de campos, diálogos y el mapa).
  useEffect(() => {
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (esCampoEditable(e.target) || !window.matchMedia("(min-width: 64rem)").matches) return;
      e.preventDefault();
      setAbierto(true);
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (e.target instanceof Node && !caja.current?.contains(e.target)) setAbierto(false);
    };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [abierto]);

  return (
    <div
      ref={caja}
      className="relative hidden lg:block"
      onBlur={(e) => {
        if (abierto && e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) setAbierto(false);
      }}
    >
      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        aria-controls={abierto ? idPanel : undefined}
        aria-haspopup="dialog"
        aria-keyshortcuts="/"
        aria-label="Buscar"
        title="Buscar ( / )"
        className="presionable flex size-12 items-center justify-center rounded-full bg-durazno text-monte hover:bg-durazno-2"
      >
        <Search className="size-[1.375rem]" aria-hidden="true" />
      </button>

      {abierto && (
        <div
          id={idPanel}
          role="dialog"
          aria-label="Buscar en Paraná Elige"
          tabIndex={-1}
          className="absolute top-full right-0 z-50 mt-3 w-[28rem] max-w-[calc(100vw-2rem)] origin-top-right rounded-tarjeta border border-linea bg-hoja p-3 shadow-flotante outline-none motion-safe:animate-[aparecer_150ms_var(--ease-salida)]"
        >
          <NucleoBuscador enfocarAlMontar ayuda alTerminar={() => setAbierto(false)} alEscape={() => cerrar(true)} claseResultados="max-h-[min(26rem,calc(100svh-12rem))] overflow-y-auto overscroll-contain" />
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------
   Móvil: campo dentro del menú hamburguesa
---------------------------------------------------------------------------- */

export function BuscadorMovil({ alTerminar, alEscape }: { alTerminar: () => void; alEscape: () => void }) {
  return (
    <div className="mx-auto mb-3 max-w-[1180px]">
      <NucleoBuscador escapeBorra alTerminar={alTerminar} alEscape={alEscape} />
    </div>
  );
}
