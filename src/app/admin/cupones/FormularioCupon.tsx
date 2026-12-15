"use client";

// Alta y edición de un cupón. Con códigos ya entregados, la oferta no puede cambiar (el backend lo exige):
// esos campos se muestran bloqueados y con la explicación. Vista previa de cómo lo ve el público.

import { Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { BeneficioPorVotar } from "@/components/cupones/BeneficioPorVotar";
import { aInputLocal, deInputLocal } from "@/components/cupones/formato";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { useToast } from "@/components/ui/Toasts";
import { ErrorCampo, claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { guardarCupon } from "@/lib/acciones/cupones";
import {
  CUPON_CONDICIONES_MAX,
  CUPON_CONDICIONES_MIN,
  CUPON_PEDIDO_MAX,
  CUPON_PEDIDO_MIN,
  CUPON_TITULO_MAX,
  CUPON_TITULO_MIN,
  TOPE_MAXIMO_CUPON,
} from "@/lib/cupones";
import { esquemaCupon } from "@/lib/validacion/cupon";
import type { CuponAdmin, CuponPublico } from "@/lib/tipos";

type LugarOpcion = { id: string; slug: string; nombre: string; barrio: string | null };
type Campo = "lugarId" | "titulo" | "condiciones" | "desde" | "hasta" | "canjeHasta" | "tope" | "pedidoPor";

const ETIQUETAS: Record<Campo, string> = {
  lugarId: "Lugar",
  titulo: "Título",
  condiciones: "Condiciones",
  desde: "Se entrega desde",
  hasta: "Se entrega hasta",
  canjeHasta: "Se puede usar hasta",
  tope: "Cantidad de códigos",
  pedidoPor: "Quién lo pidió",
};

const FECHA_VACIA = { desde: "Completá cuándo empieza la entrega.", hasta: "Completá cuándo termina la entrega.", canjeHasta: "Completá hasta cuándo se puede usar." } as const;

/** Si el valor del input es el mismo que el original (a nivel minuto), se manda el original para no perder segundos. */
function aIso(input: string, original: string | undefined): string {
  if (original && input === aInputLocal(original)) return original;
  return deInputLocal(input);
}

export function FormularioCupon({ cupon, lugares }: { cupon: CuponAdmin | null; lugares: LugarOpcion[] }) {
  const router = useRouter();
  const toast = useToast();
  const idBase = useId();
  const bloqueado = (cupon?.entregados ?? 0) > 0;
  const finalizado = cupon?.estado === "finalizado";
  const [lugarId, setLugarId] = useState(cupon?.lugar.id ?? "");
  const [titulo, setTitulo] = useState(cupon?.titulo ?? "");
  const [condiciones, setCondiciones] = useState(cupon?.condiciones ?? "");
  const [desde, setDesde] = useState(aInputLocal(cupon?.desde));
  const [hasta, setHasta] = useState(aInputLocal(cupon?.hasta));
  const [canjeHasta, setCanjeHasta] = useState(aInputLocal(cupon?.canjeHasta));
  const [tope, setTope] = useState(cupon ? String(cupon.tope) : "100");
  const [pedidoPor, setPedidoPor] = useState(cupon?.pedidoPor ?? "");
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [tocados, setTocados] = useState<Set<Campo>>(new Set());
  const [sucio, setSucio] = useState(false);
  const [pendiente, iniciar] = useTransition();
  const resumen = useRef<HTMLDivElement>(null);

  // Aviso del navegador si se intenta salir con cambios sin guardar.
  useEffect(() => {
    if (!sucio) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [sucio]);

  const datos = useMemo(
    () => ({
      id: cupon?.id ?? null,
      lugarId,
      titulo,
      condiciones,
      desde: bloqueado ? cupon!.desde : aIso(desde, cupon?.desde),
      hasta: bloqueado ? cupon!.hasta : aIso(hasta, cupon?.hasta),
      canjeHasta: bloqueado ? cupon!.canjeHasta : aIso(canjeHasta, cupon?.canjeHasta),
      tope: tope.trim() === "" ? Number.NaN : Number(tope),
      pedidoPor,
    }),
    [cupon, bloqueado, lugarId, titulo, condiciones, desde, hasta, canjeHasta, tope, pedidoPor],
  );

  function validar(): Partial<Record<Campo, string>> {
    const r = esquemaCupon.safeParse(datos);
    const e: Partial<Record<Campo, string>> = {};
    if (!r.success) {
      for (const i of r.error.issues) {
        const c = String(i.path[0]) as Campo;
        if (!(c in e)) e[c] = (c === "desde" || c === "hasta" || c === "canjeHasta") && datos[c] === "" ? FECHA_VACIA[c] : i.message;
      }
    }
    if (bloqueado && cupon && Number.isFinite(datos.tope) && datos.tope < cupon.tope) e.tope = `Con códigos entregados el tope solo se puede subir (hoy ${cupon.tope}).`;
    return e;
  }

  function tocar(c: Campo) {
    setTocados((t) => new Set(t).add(c));
    setErrores((prev) => {
      const e = validar();
      return { ...prev, [c]: e[c] };
    });
  }
  function cambio<T>(set: (v: T) => void, c: Campo) {
    return (v: T) => {
      set(v);
      setSucio(true);
      // Mientras escribe solo se limpia un error ya mostrado.
      if (errores[c]) setErrores((e) => ({ ...e, [c]: undefined }));
    };
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (pendiente) return;
    setErrorGeneral(null);
    const e2 = validar();
    setTocados(new Set(Object.keys(ETIQUETAS) as Campo[]));
    setErrores(e2);
    if (Object.keys(e2).length > 0) {
      requestAnimationFrame(() => resumen.current?.focus());
      return;
    }
    iniciar(async () => {
      try {
        const r = await guardarCupon(datos);
        if (r.ok) {
          setSucio(false);
          toast.exito(r.mensaje);
          if (!cupon) router.push(`/admin/cupones/${r.datos.id}`);
          else router.refresh();
        } else {
          const campos = (r.campos ?? {}) as Partial<Record<Campo, string>>;
          setErrores(campos);
          setErrorGeneral(Object.keys(campos).length > 0 ? null : r.mensaje);
          if (Object.keys(campos).length > 0) requestAnimationFrame(() => resumen.current?.focus());
        }
      } catch {
        setErrorGeneral("No pudimos guardar el cupón. Revisá la conexión y probá de nuevo: lo que escribiste sigue acá.");
      }
    });
  }

  const lista = Object.entries(errores).filter(([, m]) => m) as [Campo, string][];
  const lugarElegido = lugares.find((l) => l.id === lugarId) ?? (cupon && cupon.lugar.id === lugarId ? { ...cupon.lugar, barrio: null } : null);

  const vistaPrevia: CuponPublico = {
    lugarId,
    titulo: titulo.trim() || "Título del beneficio",
    condiciones: condiciones.trim() || "Acá van las condiciones: qué incluye, días y horarios, si hay que mostrar el código, qué no incluye.",
    desde: datos.desde || "",
    hasta: datos.hasta || "",
    canjeHasta: datos.canjeHasta || "",
    tope: Number.isFinite(datos.tope) ? datos.tope : 0,
    restantes: Math.max((Number.isFinite(datos.tope) ? datos.tope : 0) - (cupon?.entregados ?? 0), 0),
    disponible: true,
  };

  const bloq = (campo: ReactNode) => (bloqueado ? campo : null);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-5" aria-label={cupon ? "Editar cupón" : "Nuevo cupón"}>
        {bloqueado && (
          <div role="note" className="flex gap-3 rounded-tarjeta border border-aviso/30 bg-aviso-claro p-4 text-aviso">
            <Lock className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="text-[0.9375rem]">
              <p className="font-bold">Este cupón ya entregó {cupon!.entregados} {cupon!.entregados === 1 ? "código" : "códigos"}.</p>
              <p className="mt-0.5">
                La oferta obliga al local (Ley de Defensa del Consumidor): el lugar, el título, las condiciones y las fechas ya no se pueden cambiar. Todavía podés subir la cantidad, corregir quién lo pidió, pausarlo o finalizarlo.
              </p>
            </div>
          </div>
        )}
        {finalizado && (
          <p role="note" className="rounded-medio bg-niebla-2 px-4 py-3 text-[0.9375rem]">
            Este cupón está finalizado y no se reactiva. Si el local quiere ofrecer otro beneficio, creá un cupón nuevo.
          </p>
        )}

        {(lista.length > 0 || errorGeneral) && (
          <div ref={resumen} tabIndex={-1} role="alert" className="rounded-medio bg-error-claro px-4 py-3.5 text-error focus-visible:outline-2 focus-visible:outline-error">
            {errorGeneral ? (
              <p className="font-semibold">{errorGeneral}</p>
            ) : (
              <>
                <p className="font-bold">Revisá {lista.length === 1 ? "este campo" : `estos ${lista.length} campos`} antes de guardar:</p>
                <ul className="mt-1 list-disc pl-5 text-[0.9375rem]">
                  {lista.map(([c, m]) => (
                    <li key={c}>
                      <a href={`#${idBase}-${c}`} className="underline underline-offset-2">
                        {ETIQUETAS[c]}
                      </a>
                      : {m}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        <SelectorLugar
          id={`${idBase}-lugarId`}
          lugares={lugares}
          valor={lugarId}
          elegido={lugarElegido}
          bloqueado={bloqueado}
          error={errores.lugarId}
          alElegir={(id) => {
            cambio(setLugarId, "lugarId")(id);
          }}
        />

        <div>
          <label htmlFor={`${idBase}-titulo`} className={claseEtiquetaCampo}>
            Título del beneficio
          </label>
          <input
            id={`${idBase}-titulo`}
            value={titulo}
            onChange={(e) => cambio(setTitulo, "titulo")(e.target.value)}
            onBlur={() => tocar("titulo")}
            disabled={bloqueado || finalizado}
            maxLength={CUPON_TITULO_MAX + 20}
            autoComplete="off"
            aria-invalid={Boolean(errores.titulo)}
            aria-describedby={`${idBase}-titulo-ayuda ${idBase}-titulo-error`}
            className={`${claseCampo} disabled:bg-niebla-2 disabled:text-tinta-2`}
          />
          <p id={`${idBase}-titulo-ayuda`} className="num mt-1 text-[0.8125rem] text-tinta-2">
            Corto y claro, por ejemplo “10% de descuento en el total”. {CUPON_TITULO_MIN} a {CUPON_TITULO_MAX} caracteres ({titulo.trim().length}).
            {bloq(" Bloqueado: ya hay códigos entregados.")}
          </p>
          <ErrorCampo id={`${idBase}-titulo-error`}>{tocados.has("titulo") || errores.titulo ? errores.titulo : undefined}</ErrorCampo>
        </div>

        <div>
          <label htmlFor={`${idBase}-condiciones`} className={claseEtiquetaCampo}>
            Condiciones
          </label>
          <textarea
            id={`${idBase}-condiciones`}
            value={condiciones}
            onChange={(e) => cambio(setCondiciones, "condiciones")(e.target.value)}
            onBlur={() => tocar("condiciones")}
            disabled={bloqueado || finalizado}
            rows={6}
            maxLength={CUPON_CONDICIONES_MAX + 100}
            aria-invalid={Boolean(errores.condiciones)}
            aria-describedby={`${idBase}-condiciones-ayuda ${idBase}-condiciones-error`}
            className={`${claseCampo} disabled:bg-niebla-2 disabled:text-tinta-2`}
          />
          <p id={`${idBase}-condiciones-ayuda`} className="num mt-1 text-[0.8125rem] text-tinta-2">
            Qué incluye, días y horarios, límites, qué no incluye. Es lo que la persona lee antes de votar. {CUPON_CONDICIONES_MIN} a {CUPON_CONDICIONES_MAX} caracteres ({condiciones.trim().length}).
            {bloq(" Bloqueado: ya hay códigos entregados.")}
          </p>
          <ErrorCampo id={`${idBase}-condiciones-error`}>{tocados.has("condiciones") || errores.condiciones ? errores.condiciones : undefined}</ErrorCampo>
        </div>

        <fieldset className="grid gap-4 sm:grid-cols-3" disabled={bloqueado || finalizado}>
          <legend className="mb-1.5 text-[0.9375rem] font-bold">Fechas (hora de Paraná)</legend>
          {(
            [
              ["desde", desde, setDesde],
              ["hasta", hasta, setHasta],
              ["canjeHasta", canjeHasta, setCanjeHasta],
            ] as const
          ).map(([c, valor, set]) => (
            <div key={c}>
              <label htmlFor={`${idBase}-${c}`} className="mb-1.5 block text-[0.875rem] font-semibold">
                {ETIQUETAS[c]}
              </label>
              <input
                id={`${idBase}-${c}`}
                type="datetime-local"
                value={valor}
                onChange={(e) => cambio(set, c)(e.target.value)}
                onBlur={() => tocar(c)}
                aria-invalid={Boolean(errores[c])}
                aria-describedby={`${idBase}-${c}-error`}
                className={`${claseCampo} disabled:bg-niebla-2 disabled:text-tinta-2`}
              />
              <ErrorCampo id={`${idBase}-${c}-error`}>{tocados.has(c) || errores[c] ? errores[c] : undefined}</ErrorCampo>
            </div>
          ))}
          <p className="text-[0.8125rem] text-tinta-2 sm:col-span-3">
            Entrega: cuándo se dan códigos al votar. Uso: hasta cuándo se pueden canjear (hasta un año después del fin de la entrega).
            {bloq(" Bloqueadas: ya hay códigos entregados.")}
          </p>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${idBase}-tope`} className={claseEtiquetaCampo}>
              Cantidad de códigos
            </label>
            <input
              id={`${idBase}-tope`}
              type="number"
              inputMode="numeric"
              min={cupon && bloqueado ? cupon.tope : 1}
              max={TOPE_MAXIMO_CUPON}
              step={1}
              value={tope}
              onChange={(e) => cambio(setTope, "tope")(e.target.value)}
              onBlur={() => tocar("tope")}
              disabled={finalizado}
              aria-invalid={Boolean(errores.tope)}
              aria-describedby={`${idBase}-tope-ayuda ${idBase}-tope-error`}
              className={`${claseCampo} num disabled:bg-niebla-2 disabled:text-tinta-2`}
            />
            <p id={`${idBase}-tope-ayuda`} className="mt-1 text-[0.8125rem] text-tinta-2">
              De 1 a {TOPE_MAXIMO_CUPON}. {bloqueado ? "Solo se puede subir." : "Es el tope de personas que lo reciben."}
            </p>
            <ErrorCampo id={`${idBase}-tope-error`}>{tocados.has("tope") || errores.tope ? errores.tope : undefined}</ErrorCampo>
          </div>
          <div>
            <label htmlFor={`${idBase}-pedidoPor`} className={claseEtiquetaCampo}>
              Quién del local lo pidió
            </label>
            <input
              id={`${idBase}-pedidoPor`}
              value={pedidoPor}
              onChange={(e) => cambio(setPedidoPor, "pedidoPor")(e.target.value)}
              onBlur={() => tocar("pedidoPor")}
              disabled={finalizado}
              maxLength={CUPON_PEDIDO_MAX + 20}
              autoComplete="off"
              aria-invalid={Boolean(errores.pedidoPor)}
              aria-describedby={`${idBase}-pedidoPor-ayuda ${idBase}-pedidoPor-error`}
              className={`${claseCampo} disabled:bg-niebla-2 disabled:text-tinta-2`}
            />
            <p id={`${idBase}-pedidoPor-ayuda`} className="mt-1 text-[0.8125rem] text-tinta-2">
              Nombre y cómo contactarlo ({CUPON_PEDIDO_MIN} a {CUPON_PEDIDO_MAX} caracteres). Es interno: no se muestra al público.
            </p>
            <ErrorCampo id={`${idBase}-pedidoPor-error`}>{tocados.has("pedidoPor") || errores.pedidoPor ? errores.pedidoPor : undefined}</ErrorCampo>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={finalizado} aria-busy={pendiente || undefined} className={clasesBoton("monte", "medio")}>
            {pendiente && <Spinner />}
            {cupon ? "Guardar cambios" : "Crear como borrador"}
          </button>
          <Link href="/admin/cupones" className={clasesBoton("suave", "medio")}>
            {sucio ? "Salir sin guardar" : "Volver a la lista"}
          </Link>
        </div>
        {!cupon && <p className="text-[0.875rem] text-tinta-2">Se crea como borrador: no se entrega nada hasta que lo actives, cuando el local lo confirme.</p>}
      </form>

      <aside aria-labelledby={`${idBase}-previa`} className="flex flex-col gap-3 rounded-tarjeta border border-linea bg-cal-2/50 p-4 sm:p-5 lg:sticky lg:top-6">
        <h2 id={`${idBase}-previa`} className="font-sans text-[1.0625rem] font-bold">
          Así lo ve el público
        </h2>
        <p className="text-[0.875rem] text-tinta-2">En el ranking aparece la etiqueta; al tocarla se abre el detalle. También se muestra en la ficha del lugar.</p>
        <div className="rounded-tarjeta border border-linea bg-hoja p-4">
          <p className="font-bold [overflow-wrap:anywhere]">{lugarElegido?.nombre ?? "Nombre del lugar"}</p>
          <p className="text-[0.9375rem] text-musgo">Barrio · 0 votos</p>
          <BeneficioPorVotar key={`${titulo}${condiciones}${desde}${hasta}${canjeHasta}${tope}${lugarId}`} cupon={vistaPrevia} lugarNombre={lugarElegido?.nombre ?? "El local"} abiertoInicial vistaPrevia className="mt-2" />
        </div>
      </aside>
    </div>
  );
}

function SelectorLugar({
  id,
  lugares,
  valor,
  elegido,
  bloqueado,
  error,
  alElegir,
}: {
  id: string;
  lugares: LugarOpcion[];
  valor: string;
  elegido: { nombre: string; barrio: string | null } | null;
  bloqueado: boolean;
  error?: string;
  alElegir: (id: string) => void;
}) {
  const [consulta, setConsulta] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const idLista = `${id}-lista`;
  const botonCambiarRef = useRef<HTMLButtonElement>(null);
  const campoRef = useRef<HTMLInputElement>(null);
  // Al alternar entre combobox y texto el elemento enfocado desaparece: se devuelve el foco al que corresponde.
  const enfocar = useRef<"boton" | "campo" | null>(null);
  useEffect(() => {
    if (enfocar.current === "boton") botonCambiarRef.current?.focus();
    else if (enfocar.current === "campo") campoRef.current?.focus();
    enfocar.current = null;
  }, [valor, abierto]);
  const coincidencias = useMemo(() => {
    const q = consulta.trim().toLowerCase();
    const base = q ? lugares.filter((l) => `${l.nombre} ${l.barrio ?? ""}`.toLowerCase().includes(q)) : lugares;
    return base.slice(0, 8);
  }, [consulta, lugares]);

  if (valor && elegido && (bloqueado || !abierto)) {
    return (
      <div>
        <p className={claseEtiquetaCampo} id={`${id}-etiqueta`}>
          Lugar
        </p>
        <div className="flex flex-wrap items-center gap-2" id={id} tabIndex={-1}>
          <p className={`min-w-0 flex-1 rounded-medio border border-linea-2 px-3.5 py-3 [overflow-wrap:anywhere] ${bloqueado ? "bg-niebla-2 text-tinta-2" : "bg-hoja"}`}>
            {elegido.nombre}
            {elegido.barrio && <span className="text-tinta-2"> · {elegido.barrio}</span>}
          </p>
          {!bloqueado && (
            <button
              ref={botonCambiarRef}
              type="button"
              onClick={() => {
                setConsulta("");
                setAbierto(true);
                enfocar.current = "campo";
                alElegir("");
              }}
              className={clasesBoton("suave", "medio")}
            >
              Cambiar lugar
            </button>
          )}
        </div>
        {bloqueado && <p className="mt-1 text-[0.8125rem] text-tinta-2">Bloqueado: ya hay códigos entregados.</p>}
        <ErrorCampo id={`${id}-error`}>{error}</ErrorCampo>
      </div>
    );
  }

  function elegir(l: LugarOpcion) {
    alElegir(l.id);
    setAbierto(false);
    setConsulta("");
    enfocar.current = "boton";
  }

  return (
    <div className="relative">
      <label htmlFor={id} className={claseEtiquetaCampo}>
        Lugar
      </label>
      <input
        ref={campoRef}
        id={id}
        role="combobox"
        aria-expanded={abierto && coincidencias.length > 0}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={abierto && coincidencias[activo] ? `${id}-op-${coincidencias[activo].id}` : undefined}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-ayuda ${id}-error`}
        value={consulta}
        onChange={(e) => {
          setConsulta(e.target.value);
          setAbierto(true);
          setActivo(0);
        }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setTimeout(() => setAbierto(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setAbierto(true);
            setActivo((a) => Math.min(a + 1, coincidencias.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActivo((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && abierto && coincidencias[activo]) {
            e.preventDefault();
            elegir(coincidencias[activo]);
          } else if (e.key === "Escape") setAbierto(false);
        }}
        autoComplete="off"
        placeholder="Escribí el nombre del lugar"
        className={claseCampo}
      />
      <p id={`${id}-ayuda`} className="mt-1 text-[0.8125rem] text-tinta-2">
        Solo lugares publicados. {lugares.length === 0 ? "No hay lugares publicados para elegir." : `${lugares.length} disponibles.`}
      </p>
      <p role="status" className="sr-only">
        {abierto ? `${coincidencias.length} lugares encontrados` : ""}
      </p>
      {abierto && (
        <ul id={idLista} role="listbox" aria-label="Lugares" className="absolute inset-x-0 z-30 mt-1 max-h-72 overflow-y-auto rounded-medio border border-linea-2 bg-hoja py-1 shadow-flotante">
          {coincidencias.length === 0 ? (
            <li role="presentation" className="px-3.5 py-3 text-tinta-2">
              No hay lugares con “{consulta}”.
            </li>
          ) : (
            coincidencias.map((l, i) => (
              <li
                key={l.id}
                id={`${id}-op-${l.id}`}
                role="option"
                aria-selected={i === activo}
                onMouseDown={(e) => {
                  e.preventDefault();
                  elegir(l);
                }}
                onMouseEnter={() => setActivo(i)}
                className={`flex min-h-11 cursor-pointer flex-col justify-center px-3.5 py-1.5 ${i === activo ? "bg-lapacho-claro" : ""}`}
              >
                <span className="font-semibold [overflow-wrap:anywhere]">{l.nombre}</span>
                {l.barrio && <span className="text-[0.8125rem] text-tinta-2">{l.barrio}</span>}
              </li>
            ))
          )}
        </ul>
      )}
      <ErrorCampo id={`${id}-error`}>{error}</ErrorCampo>
    </div>
  );
}
