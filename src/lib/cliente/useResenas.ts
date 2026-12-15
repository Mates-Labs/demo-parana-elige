"use client";

// Lista de reseñas de una ficha con "Ver más": GET /api/resenas?lugar=<slug>&cursor=<opaco>&limite=
// - Con `inicial` (primera página renderizada en el servidor) no se pide nada al montar.
// - AbortController (al cambiar de lugar o desmontar), tope de 8 s y reintentos con espera para red y 5xx.
// - Los errores llegan como texto listo para mostrar; `reintentar` repite el pedido que falló.
// - No duplica reseñas al paginar (si entre páginas entra una nueva, el corte se corre).

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { RESENAS_POR_PAGINA, esAspecto, type ResenaPublica } from "@/lib/resenas";

const ENDPOINT = "/api/resenas";
const TIMEOUT_MS = 8000;
const ESPERAS_MS = [600, 1500];
const MENSAJE_RED = "No pudimos cargar las reseñas. Revisá tu conexión y probá de nuevo.";
const MENSAJE_GENERICO = "No pudimos cargar las reseñas. Probá de nuevo en un rato.";

export type PaginaResenas = { items: ResenaPublica[]; siguiente: string | null };

class ErrorResenas extends Error {
  constructor(
    mensaje: string,
    readonly reintentable: boolean,
  ) {
    super(mensaje);
  }
}

function esResena(v: unknown): v is ResenaPublica {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    typeof r.recomienda === "boolean" &&
    typeof r.texto === "string" &&
    typeof r.autor === "string" &&
    typeof r.creadoEn === "string" &&
    Array.isArray(r.aspectos) &&
    r.aspectos.every(esAspecto)
  );
}

async function pedirUnaVez(url: string, señal: AbortSignal): Promise<PaginaResenas> {
  let respuesta: Response;
  let cuerpo: unknown;
  // Un controlador propio por pedido: corta por tiempo o cuando se cancela el de afuera.
  const control = new AbortController();
  const cortar = () => control.abort();
  const temporizador = window.setTimeout(cortar, TIMEOUT_MS);
  señal.addEventListener("abort", cortar);
  try {
    respuesta = await fetch(url, { signal: control.signal });
    cuerpo = await respuesta.json().catch(() => null);
  } catch {
    throw new ErrorResenas(MENSAJE_RED, true);
  } finally {
    window.clearTimeout(temporizador);
    señal.removeEventListener("abort", cortar);
  }
  const datos = (typeof cuerpo === "object" && cuerpo !== null ? cuerpo : {}) as {
    items?: unknown;
    siguiente?: unknown;
    error?: { message?: unknown };
  };
  if (!respuesta.ok) {
    const mensaje = typeof datos.error?.message === "string" ? datos.error.message : MENSAJE_GENERICO;
    // 429 no se reintenta solo (hay que esperar un minuto); 400 y 404 no van a cambiar.
    throw new ErrorResenas(mensaje, respuesta.status >= 500);
  }
  if (!Array.isArray(datos.items)) throw new ErrorResenas(MENSAJE_GENERICO, true);
  return { items: datos.items.filter(esResena), siguiente: typeof datos.siguiente === "string" ? datos.siguiente : null };
}

function esperar(ms: number, señal: AbortSignal): Promise<void> {
  return new Promise((resolver) => {
    const fin = () => {
      window.clearTimeout(temporizador);
      señal.removeEventListener("abort", fin);
      resolver();
    };
    const temporizador = window.setTimeout(fin, ms);
    señal.addEventListener("abort", fin);
  });
}

async function pedirPagina(slug: string, cursor: string | null, limite: number, señal: AbortSignal): Promise<PaginaResenas> {
  const params = new URLSearchParams({ lugar: slug, limite: String(limite) });
  if (cursor) params.set("cursor", cursor);
  const url = `${ENDPOINT}?${params.toString()}`;
  for (let intento = 0; ; intento++) {
    try {
      return await pedirUnaVez(url, señal);
    } catch (e) {
      const espera = ESPERAS_MS[intento];
      if (señal.aborted || espera === undefined || !(e instanceof ErrorResenas && e.reintentable)) throw e;
      await esperar(espera, señal);
      if (señal.aborted) throw e;
    }
  }
}

function sinRepetidas(actuales: ResenaPublica[], nuevas: ResenaPublica[]): ResenaPublica[] {
  const vistas = new Set(actuales.map((r) => r.id));
  return [...actuales, ...nuevas.filter((r) => !vistas.has(r.id))];
}

type Estado = {
  slug: string;
  items: ResenaPublica[];
  siguiente: string | null;
  /** Ya llegó la primera página. */
  cargado: boolean;
  cargandoMas: boolean;
  error: string | null;
  errorMas: string | null;
  intento: number;
};

type Accion =
  | { tipo: "primera"; pagina: PaginaResenas }
  | { tipo: "primera_error"; mensaje: string }
  | { tipo: "reintentar" }
  | { tipo: "mas_inicio" }
  | { tipo: "mas"; pagina: PaginaResenas; cursor: string }
  | { tipo: "mas_error"; mensaje: string };

function estadoInicial(slug: string, inicial: PaginaResenas | undefined): Estado {
  return {
    slug,
    items: inicial?.items ?? [],
    siguiente: inicial?.siguiente ?? null,
    cargado: inicial !== undefined,
    cargandoMas: false,
    error: null,
    errorMas: null,
    intento: 0,
  };
}

function reducir(estado: Estado, accion: Accion): Estado {
  switch (accion.tipo) {
    case "primera":
      return { ...estado, items: accion.pagina.items, siguiente: accion.pagina.siguiente, cargado: true, error: null };
    case "primera_error":
      return { ...estado, error: accion.mensaje };
    case "reintentar":
      return { ...estado, error: null, intento: estado.intento + 1 };
    case "mas_inicio":
      return { ...estado, cargandoMas: true, errorMas: null };
    case "mas":
      return {
        ...estado,
        items: sinRepetidas(estado.items, accion.pagina.items),
        // Si el servidor devolviera el mismo cursor, se corta para no repetir el pedido sin fin.
        siguiente: accion.pagina.siguiente === accion.cursor ? null : accion.pagina.siguiente,
        cargandoMas: false,
      };
    case "mas_error":
      return { ...estado, cargandoMas: false, errorMas: accion.mensaje };
  }
}

export type EstadoResenas = {
  items: ResenaPublica[];
  /** Cargando la primera página (solo sin `inicial`). */
  cargando: boolean;
  /** Error de la primera página; la lista está vacía. */
  error: string | null;
  cargandoMas: boolean;
  /** Error de "Ver más"; lo ya cargado se conserva. */
  errorMas: string | null;
  hayMas: boolean;
  /** Primera página cargada y sin reseñas. */
  vacio: boolean;
  cargarMas: () => void;
  reintentar: () => void;
};

type Accionada = Accion & { slug: string; inicial: PaginaResenas | undefined };

function reducirPorLugar(estado: Estado, accion: Accionada): Estado {
  return reducir(estado.slug === accion.slug ? estado : estadoInicial(accion.slug, accion.inicial), accion);
}

export function useResenas(lugarSlug: string, opciones: { inicial?: PaginaResenas; limite?: number } = {}): EstadoResenas {
  const { inicial, limite = RESENAS_POR_PAGINA } = opciones;
  const [guardado, despachar] = useReducer(reducirPorLugar, undefined, () => estadoInicial(lugarSlug, inicial));
  const delLugar = useMemo(() => estadoInicial(lugarSlug, inicial), [lugarSlug, inicial]);
  const estado = guardado.slug === lugarSlug ? guardado : delLugar;
  const pedidoMas = useRef<AbortController | null>(null);

  const faltaPrimera = !estado.cargado && estado.error === null;
  const { intento } = estado;

  useEffect(() => {
    if (!faltaPrimera) return;
    const control = new AbortController();
    const base = { slug: lugarSlug, inicial: undefined };
    pedirPagina(lugarSlug, null, limite, control.signal).then(
      (pagina) => {
        if (!control.signal.aborted) despachar({ ...base, tipo: "primera", pagina });
      },
      (e: unknown) => {
        if (!control.signal.aborted) despachar({ ...base, tipo: "primera_error", mensaje: e instanceof ErrorResenas ? e.message : MENSAJE_GENERICO });
      },
    );
    return () => control.abort();
  }, [lugarSlug, limite, faltaPrimera, intento]);

  useEffect(
    () => () => {
      pedidoMas.current?.abort();
      pedidoMas.current = null;
    },
    [lugarSlug],
  );

  const cargarMas = useCallback(() => {
    const cursor = estado.siguiente;
    // El ref evita dos pedidos por un doble clic antes del siguiente render.
    if (!cursor || pedidoMas.current) return;
    const control = new AbortController();
    pedidoMas.current = control;
    const base = { slug: lugarSlug, inicial };
    despachar({ ...base, tipo: "mas_inicio" });
    pedirPagina(lugarSlug, cursor, limite, control.signal).then(
      (pagina) => {
        if (control.signal.aborted) return;
        pedidoMas.current = null;
        despachar({ ...base, tipo: "mas", pagina, cursor });
      },
      (e: unknown) => {
        if (control.signal.aborted) return;
        pedidoMas.current = null;
        despachar({ ...base, tipo: "mas_error", mensaje: e instanceof ErrorResenas ? e.message : MENSAJE_GENERICO });
      },
    );
  }, [estado.siguiente, lugarSlug, inicial, limite]);

  const reintentar = useCallback(() => {
    if (estado.error !== null) despachar({ slug: lugarSlug, inicial, tipo: "reintentar" });
    else cargarMas();
  }, [estado.error, lugarSlug, inicial, cargarMas]);

  return {
    items: estado.items,
    cargando: faltaPrimera,
    error: estado.error,
    cargandoMas: estado.cargandoMas,
    errorMas: estado.errorMas,
    hayMas: estado.siguiente !== null,
    vacio: estado.cargado && estado.items.length === 0,
    cargarMas,
    reintentar,
  };
}
