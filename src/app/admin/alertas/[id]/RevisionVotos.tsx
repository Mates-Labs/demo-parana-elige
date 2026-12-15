"use client";

// Tabla de votos de una alerta: selección múltiple, anular con motivo (reversible), restaurar y descartar.
// En pantallas angostas cada voto es una tarjeta; desde 1024 px es una tabla. Son las mismas filas y la misma selección.

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { fechaConHora } from "@/components/cupones/formato";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toasts";
import { ErrorCampo, claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { anularVotos, descartarAlerta, restaurarAnulacion } from "@/lib/acciones/antifraude";
import { MOTIVO_ANULACION_MAX, MOTIVO_ANULACION_MIN } from "@/lib/validacion/cupon";
import type { LoteAnulacion, VotoSospechoso } from "@/lib/tipos";
import { SENALES, edadCuenta } from "../textos";

type Dialogo = "anular" | "restaurar" | "descartar" | null;

function estadoVoto(v: VotoSospechoso): { texto: string; tono: "error" | "isla" | "neutro" } {
  if (v.anulado) return { texto: "Anulado", tono: "error" };
  if (v.anulacionId) return { texto: "Restaurado", tono: "isla" };
  return { texto: "Cuenta", tono: "neutro" };
}

function Senales({ voto }: { voto: VotoSospechoso }) {
  if (voto.senales.length === 0) return <span className="text-[0.875rem] text-tinta-2">Sin señales</span>;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Señales">
      {voto.senales.map((s) => (
        <li key={s}>
          <Etiqueta tono={s === "con_cupon" ? "neutro" : "aviso"} className="whitespace-normal leading-tight">
            <span title={SENALES[s].explicacion}>{SENALES[s].etiqueta}</span>
          </Etiqueta>
        </li>
      ))}
    </ul>
  );
}

function CasillaTodos({ marcados, total, alCambiar, etiqueta, texto }: { marcados: number; total: number; alCambiar: (todos: boolean) => void; etiqueta: string; texto?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = marcados > 0 && marcados < total;
  }, [marcados, total]);
  return (
    <label className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center ${texto ? "w-full justify-start gap-2" : ""}`}>
      <input ref={ref} type="checkbox" checked={total > 0 && marcados === total} onChange={(e) => alCambiar(e.target.checked)} aria-label={etiqueta} className="size-5 accent-lapacho" />
      {texto}
    </label>
  );
}

export function RevisionVotos({ alertaId, abierta, votos, lotes }: { alertaId: string; abierta: boolean; votos: VotoSospechoso[]; lotes: LoteAnulacion[] }) {
  const router = useRouter();
  const toast = useToast();
  const idBase = useId();
  const [seleccion, setSeleccion] = useState<Set<string>>(() => new Set(votos.filter((v) => v.sugerido && !v.anulado).map((v) => v.votoId)));
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [motivo, setMotivo] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const motivoRef = useRef<HTMLTextAreaElement>(null);
  // <dialog>.showModal() enfoca el primer control (Cerrar); el motivo es lo primero que hay que completar.
  useEffect(() => {
    if (dialogo === "anular") motivoRef.current?.focus();
  }, [dialogo]);

  const porId = useMemo(() => new Map(votos.map((v) => [v.votoId, v])), [votos]);
  const elegidos = votos.filter((v) => seleccion.has(v.votoId));
  const paraAnular = elegidos.filter((v) => !v.anulado);
  const paraRestaurar = elegidos.filter((v) => v.anulado && v.anulacionId);
  const sugeridos = votos.filter((v) => v.sugerido && !v.anulado);

  function alternar(id: string, marcado: boolean) {
    setSeleccion((s) => {
      const n = new Set(s);
      if (marcado) n.add(id);
      else n.delete(id);
      return n;
    });
  }

  function cerrar() {
    if (pendiente) return;
    setDialogo(null);
    setError(null);
    setErrorMotivo(null);
  }

  function abrir(d: Exclude<Dialogo, null>) {
    setError(null);
    setErrorMotivo(null);
    setDialogo(d);
  }

  function confirmarAnular() {
    const limpio = motivo.trim();
    if (limpio.length < MOTIVO_ANULACION_MIN) {
      setErrorMotivo(`Escribí el motivo: al menos ${MOTIVO_ANULACION_MIN} caracteres. Queda registrado para quien revise después.`);
      return;
    }
    if (limpio.length > MOTIVO_ANULACION_MAX) {
      setErrorMotivo(`El motivo admite hasta ${MOTIVO_ANULACION_MAX} caracteres.`);
      return;
    }
    setErrorMotivo(null);
    setError(null);
    iniciar(async () => {
      try {
        const r = await anularVotos(alertaId, paraAnular.map((v) => v.votoId), limpio);
        if (r.ok) {
          toast.exito(r.mensaje);
          setDialogo(null);
          setMotivo("");
          setSeleccion(new Set());
          router.refresh();
        } else if (r.campos?.motivo) setErrorMotivo(r.campos.motivo);
        else setError(r.mensaje);
      } catch {
        setError("No pudimos anular los votos. Revisá la conexión y probá de nuevo: no se perdió lo que escribiste.");
      }
    });
  }

  function confirmarRestaurar() {
    setError(null);
    iniciar(async () => {
      try {
        // Un pedido por lote: restaurar solo los votos elegidos de cada uno.
        const porLote = new Map<string, string[]>();
        for (const v of paraRestaurar) porLote.set(v.anulacionId!, [...(porLote.get(v.anulacionId!) ?? []), v.votoId]);
        let total = 0;
        for (const [lote, ids] of porLote) {
          const r = await restaurarAnulacion(lote, ids);
          if (!r.ok) {
            setError(`${r.mensaje}${total > 0 ? ` Ya se restauraron ${total}.` : ""}`);
            router.refresh();
            return;
          }
          total += r.datos.restaurados;
        }
        toast.exito(total === 1 ? "Se restauró 1 voto: ya cuenta en el ranking." : `Se restauraron ${total} votos: ya cuentan en el ranking.`);
        setDialogo(null);
        setSeleccion(new Set());
        router.refresh();
      } catch {
        setError("No pudimos restaurar los votos. Revisá la conexión y probá de nuevo.");
      }
    });
  }

  function confirmarDescartar() {
    setError(null);
    iniciar(async () => {
      try {
        const r = await descartarAlerta(alertaId, nota.trim() || undefined);
        if (r.ok) {
          toast.exito(r.mensaje);
          setDialogo(null);
          router.refresh();
        } else setError(r.mensaje);
      } catch {
        setError("No pudimos descartar la alerta. Revisá la conexión y probá de nuevo.");
      }
    });
  }

  const todos = votos.length;
  return (
    <>
      {votos.length > 0 && (
        <section aria-labelledby={`${idBase}-votos`} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id={`${idBase}-votos`} className="text-[1.375rem] font-bold">
                Votos de la alerta
              </h2>
              <p className="text-[0.9375rem] text-tinta-2">
                {todos === 200 ? "Se muestran 200, los de más puntos primero." : `${todos} ${todos === 1 ? "voto" : "votos"}, los de más puntos primero.`} Las cuentas se identifican con un número: nunca vemos el correo.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSeleccion(new Set(sugeridos.map((v) => v.votoId)))}
                disabled={sugeridos.length === 0}
                className={clasesBoton("suave", "chico")}
              >
                Elegir sugeridos ({sugeridos.length})
              </button>
              <button type="button" onClick={() => setSeleccion(new Set())} disabled={seleccion.size === 0} className={clasesBoton("suave", "chico")}>
                Limpiar
              </button>
            </div>
          </div>

          {/* Tabla desde 1024 px */}
          <div className="hidden overflow-hidden rounded-tarjeta border border-linea bg-hoja lg:block">
            <table className="w-full border-collapse text-left text-[0.9375rem]">
              <caption className="sr-only">Votos de la alerta con sus señales y puntos</caption>
              <thead className="bg-niebla-2 text-[0.8125rem] text-tinta-2">
                <tr>
                  <th scope="col" className="w-12 px-2 py-1">
                    <CasillaTodos
                      marcados={elegidos.length}
                      total={todos}
                      alCambiar={(t) => setSeleccion(t ? new Set(votos.map((v) => v.votoId)) : new Set())}
                      etiqueta="Elegir todos los votos"
                    />
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">Cuenta</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Puntos</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Señales</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Edad de la cuenta</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Votó</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {votos.map((v) => {
                  const marcado = seleccion.has(v.votoId);
                  const est = estadoVoto(v);
                  return (
                    <tr key={v.votoId} className={marcado ? "bg-lapacho-claro/40" : v.anulado ? "bg-niebla/70" : ""}>
                      <td className="px-2 py-1">
                        <label className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                          <input type="checkbox" checked={marcado} onChange={(e) => alternar(v.votoId, e.target.checked)} aria-label={`Elegir ${v.alias}`} className="size-5 accent-lapacho" />
                        </label>
                      </td>
                      <th scope="row" className="px-3 py-3 font-bold whitespace-nowrap">{v.alias}</th>
                      <td className="num px-3 py-3 whitespace-nowrap">
                        <span className="font-bold">{v.puntos}</span>
                        {v.sugerido && <span className="ml-1.5 text-[0.8125rem] font-semibold text-lapacho-oscuro">sugerido</span>}
                      </td>
                      <td className="px-3 py-3"><Senales voto={v} /></td>
                      <td className="num px-3 py-3 whitespace-nowrap">{edadCuenta(v.edadCuentaHoras)}</td>
                      <td className="num px-3 py-3 whitespace-nowrap text-tinta-2">{fechaConHora(v.votadoEn)}</td>
                      <td className="px-3 py-3">{est.texto === "Cuenta" ? <span className="text-tinta-2">Cuenta</span> : <Etiqueta tono={est.tono}>{est.texto}</Etiqueta>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tarjetas en pantallas angostas */}
          <div className="flex flex-col gap-2 lg:hidden">
            <div className="flex min-h-11 items-center rounded-medio bg-hoja px-3 font-semibold ring-1 ring-linea ring-inset">
              <CasillaTodos
                marcados={elegidos.length}
                total={todos}
                alCambiar={(t) => setSeleccion(t ? new Set(votos.map((v) => v.votoId)) : new Set())}
                etiqueta="Elegir todos los votos"
                texto="Elegir todos"
              />
            </div>
            <ul className="flex flex-col gap-2">
              {votos.map((v) => {
                const marcado = seleccion.has(v.votoId);
                const est = estadoVoto(v);
                return (
                  <li key={v.votoId} className={`rounded-tarjeta border p-3 ${marcado ? "border-lapacho/50 bg-lapacho-claro/40" : "border-linea bg-hoja"}`}>
                    <label className="flex cursor-pointer items-start gap-2">
                      <span className="inline-flex min-h-11 min-w-11 items-center justify-center">
                        <input type="checkbox" checked={marcado} onChange={(e) => alternar(v.votoId, e.target.checked)} aria-label={`Elegir ${v.alias}`} className="size-5 accent-lapacho" />
                      </span>
                      <span className="min-w-0 flex-1 pt-2.5">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-bold">{v.alias}</span>
                          <span className="num text-[0.9375rem]">
                            {v.puntos} {v.puntos === 1 ? "punto" : "puntos"}
                            {v.sugerido && <span className="ml-1.5 font-semibold text-lapacho-oscuro">sugerido</span>}
                          </span>
                          {est.texto !== "Cuenta" && <Etiqueta tono={est.tono}>{est.texto}</Etiqueta>}
                        </span>
                        <span className="num mt-1 block text-[0.8125rem] text-tinta-2">
                          Cuenta de {edadCuenta(v.edadCuentaHoras)} · votó {fechaConHora(v.votadoEn)}
                        </span>
                      </span>
                    </label>
                    <div className="mt-1 pl-[3.25rem]">
                      <Senales voto={v} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {lotes.length > 0 && (
        <section aria-labelledby={`${idBase}-lotes`} className="flex flex-col gap-2">
          <h2 id={`${idBase}-lotes`} className="text-[1.375rem] font-bold">
            Anulaciones de esta alerta
          </h2>
          <ul className="flex flex-col gap-2">
            {lotes.map((l) => (
              <li key={l.id} className="rounded-tarjeta border border-linea bg-hoja p-3.5 text-[0.9375rem] [overflow-wrap:anywhere]">
                <span className="font-bold">{l.cantidad === 1 ? "1 voto" : `${l.cantidad} votos`}</span>
                <span className="text-tinta-2"> · {l.anuladosVigentes === 0 ? "revertido" : l.anuladosVigentes < l.cantidad ? `${l.anuladosVigentes} siguen anulados` : "vigente"} · {fechaConHora(l.creadoEn)}</span>
                <br />
                Motivo: {l.motivo}
              </li>
            ))}
          </ul>
          <p className="text-[0.875rem] text-tinta-2">Para devolver votos al ranking, elegí los anulados en la tabla y tocá “Restaurar”. El lote entero se revierte desde “Anulaciones”.</p>
        </section>
      )}

      {abierta && (
        <div className="flex flex-col items-start gap-2 rounded-tarjeta border border-linea bg-hoja p-4">
          <p className="font-semibold">¿Es tráfico normal?</p>
          <p className="max-w-[60ch] text-[0.9375rem] text-tinta-2">Si revisaste los votos y no hay nada raro, descartá la alerta. No se anula ningún voto.</p>
          <button type="button" onClick={() => abrir("descartar")} className={clasesBoton("contorno", "medio")}>
            Descartar alerta
          </button>
        </div>
      )}

      {/* Barra de acciones: aparece al elegir votos y no tapa la tabla (queda reservado el espacio de abajo). */}
      <div aria-hidden={elegidos.length === 0} className={elegidos.length === 0 ? "hidden" : "h-20"} />
      <div role="region" aria-label="Acciones sobre los votos elegidos" className={`fixed inset-x-0 bottom-0 z-40 border-t border-linea bg-hoja/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-flotante backdrop-blur-sm ${elegidos.length === 0 ? "hidden" : ""}`}>
        <div className="mx-auto flex w-full max-w-[1180px] flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:px-6 lg:px-8">
          <p role="status" className="num font-semibold">
            {elegidos.length} {elegidos.length === 1 ? "elegido" : "elegidos"} de {todos}
          </p>
          <div className="flex flex-wrap gap-2">
            {paraRestaurar.length > 0 && (
              <button type="button" onClick={() => abrir("restaurar")} className={clasesBoton("contorno", "medio")}>
                Restaurar {paraRestaurar.length}
              </button>
            )}
            {paraAnular.length > 0 && (
              <button type="button" onClick={() => abrir("anular")} className={clasesBoton("peligro", "medio")}>
                Anular {paraAnular.length}
              </button>
            )}
          </div>
        </div>
      </div>

      <Modal abierto={dialogo === "anular"} alCerrar={cerrar} titulo="Anular votos" tituloVisible bloqueado={pendiente} cerrarAlTocarFondo={false}>
        <form
          className="flex flex-col gap-4 pt-1"
          onSubmit={(e) => {
            e.preventDefault();
            confirmarAnular();
          }}
          noValidate
        >
          <p>
            Vas a anular <strong className="num">{paraAnular.length === 1 ? "1 voto" : `${paraAnular.length} votos`}</strong>. Dejan de contar en el ranking al instante; no se borran y los podés restaurar cuando quieras. Si alguno dio un código de beneficio, queda suspendido.
          </p>
          <p className="text-[0.9375rem] text-tinta-2">Las personas verán que su voto está en “Revisión de actividad sospechosa” y cómo reclamar.</p>
          <div>
            <label htmlFor={`${idBase}-motivo`} className={claseEtiquetaCampo}>
              Motivo
            </label>
            <textarea
              id={`${idBase}-motivo`}
              value={motivo}
              onChange={(e) => {
                setMotivo(e.target.value);
                if (errorMotivo) setErrorMotivo(null);
              }}
              rows={3}
              maxLength={MOTIVO_ANULACION_MAX + 50}
              ref={motivoRef}
              aria-invalid={Boolean(errorMotivo)}
              aria-describedby={`${idBase}-motivo-ayuda${errorMotivo ? ` ${idBase}-motivo-error` : ""}`}
              className={claseCampo}
            />
            <p id={`${idBase}-motivo-ayuda`} className="num mt-1 text-[0.8125rem] text-tinta-2">
              De {MOTIVO_ANULACION_MIN} a {MOTIVO_ANULACION_MAX} caracteres. Solo lo ve un admin. {motivo.trim().length}/{MOTIVO_ANULACION_MAX}
            </p>
            <ErrorCampo id={`${idBase}-motivo-error`}>{errorMotivo}</ErrorCampo>
          </div>
          {error && (
            <p role="alert" className="rounded-medio bg-error-claro px-3.5 py-3 text-[0.9375rem] font-semibold text-error">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={cerrar} disabled={pendiente} className={clasesBoton("suave", "medio")}>
              Cancelar
            </button>
            <button type="submit" aria-busy={pendiente || undefined} className={clasesBoton("peligro", "medio")}>
              {pendiente && <Spinner />}
              Anular {paraAnular.length === 1 ? "1 voto" : `${paraAnular.length} votos`}
            </button>
          </div>
        </form>
      </Modal>

      <Modal abierto={dialogo === "restaurar"} alCerrar={cerrar} titulo="Restaurar votos" tituloVisible bloqueado={pendiente} cerrarAlTocarFondo={false}>
        <div className="flex flex-col gap-4 pt-1">
          <p>
            Vas a devolver al ranking <strong className="num">{paraRestaurar.length === 1 ? "1 voto" : `${paraRestaurar.length} votos`}</strong> (
            {paraRestaurar.slice(0, 5).map((v) => porId.get(v.votoId)?.alias).join(", ")}
            {paraRestaurar.length > 5 ? "…" : ""}). Vuelven a contar enseguida y los códigos de beneficio suspendidos se reactivan.
          </p>
          {error && (
            <p role="alert" className="rounded-medio bg-error-claro px-3.5 py-3 text-[0.9375rem] font-semibold text-error">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" autoFocus onClick={cerrar} disabled={pendiente} className={clasesBoton("suave", "medio")}>
              Cancelar
            </button>
            <button type="button" onClick={confirmarRestaurar} aria-busy={pendiente || undefined} className={clasesBoton("monte", "medio")}>
              {pendiente && <Spinner />}
              Restaurar {paraRestaurar.length === 1 ? "1 voto" : `${paraRestaurar.length} votos`}
            </button>
          </div>
        </div>
      </Modal>

      <Modal abierto={dialogo === "descartar"} alCerrar={cerrar} titulo="Descartar alerta" tituloVisible bloqueado={pendiente} cerrarAlTocarFondo={false}>
        <form
          className="flex flex-col gap-4 pt-1"
          onSubmit={(e) => {
            e.preventDefault();
            confirmarDescartar();
          }}
        >
          <p>La alerta se marca como tráfico normal y sale de la cola. Ningún voto se anula.</p>
          <div>
            <label htmlFor={`${idBase}-nota`} className={claseEtiquetaCampo}>
              Nota <span className="font-normal text-tinta-2">(opcional)</span>
            </label>
            <textarea id={`${idBase}-nota`} value={nota} onChange={(e) => setNota(e.target.value)} rows={2} maxLength={300} className={claseCampo} />
          </div>
          {error && (
            <p role="alert" className="rounded-medio bg-error-claro px-3.5 py-3 text-[0.9375rem] font-semibold text-error">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" autoFocus onClick={cerrar} disabled={pendiente} className={clasesBoton("suave", "medio")}>
              Cancelar
            </button>
            <button type="submit" aria-busy={pendiente || undefined} className={clasesBoton("monte", "medio")}>
              {pendiente && <Spinner />}
              Descartar alerta
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
