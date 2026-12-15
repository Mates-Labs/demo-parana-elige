"use client";

// Códigos entregados de un cupón (sin datos de personas) y "Deshacer canje" para corregir un error.

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { fechaConHora } from "@/components/cupones/formato";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta, type TonoEtiqueta } from "@/components/ui/Etiqueta";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toasts";
import { EstadoVacio } from "@/components/ui/Varios";
import { deshacerCanje } from "@/lib/acciones/cupones";
import { formatearCodigo } from "@/lib/cupones";
import type { CodigoCuponAdmin, EstadoCodigoCupon } from "@/lib/tipos";

const ESTADOS: Record<EstadoCodigoCupon, { texto: string; tono: TonoEtiqueta }> = {
  vigente: { texto: "Vigente", tono: "isla" },
  usado: { texto: "Usado", tono: "neutro" },
  vencido: { texto: "Vencido", tono: "neutro" },
  suspendido: { texto: "Suspendido", tono: "aviso" },
  anulado: { texto: "Anulado", tono: "error" },
};

export function CodigosCupon({ codigos }: { codigos: CodigoCuponAdmin[] }) {
  const [deshacer, setDeshacer] = useState<CodigoCuponAdmin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const toast = useToast();
  const router = useRouter();

  if (codigos.length === 0) {
    return <EstadoVacio titulo="Todavía no se entregó ningún código">Los códigos aparecen acá cuando alguien vote este lugar con el cupón activo y los cupones encendidos.</EstadoVacio>;
  }

  function confirmar() {
    if (!deshacer) return;
    setError(null);
    iniciar(async () => {
      try {
        const r = await deshacerCanje(deshacer.id);
        if (r.ok) {
          toast.exito(r.mensaje);
          setDeshacer(null);
          router.refresh();
        } else setError(r.mensaje);
      } catch {
        setError("No pudimos deshacer el canje. Revisá la conexión y probá de nuevo.");
      }
    });
  }

  return (
    <>
      <p role="status" className="mb-2 text-[0.9375rem] text-tinta-2">
        {codigos.length === 500 ? "Se muestran los 500 más nuevos." : `${codigos.length} ${codigos.length === 1 ? "código" : "códigos"}.`}
      </p>
      <div className="overflow-hidden rounded-tarjeta border border-linea bg-hoja">
        <table className="w-full border-collapse text-left text-[0.9375rem]">
          <caption className="sr-only">Códigos entregados de este cupón</caption>
          <thead className="bg-niebla-2 text-[0.8125rem] text-tinta-2">
            <tr>
              <th scope="col" className="px-3 py-3 font-semibold sm:px-4">Código</th>
              <th scope="col" className="px-3 py-3 font-semibold">Estado</th>
              <th scope="col" className="hidden px-3 py-3 font-semibold lg:table-cell">Entregado</th>
              <th scope="col" className="hidden px-3 py-3 font-semibold lg:table-cell">Usado</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold sm:px-4">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linea">
            {codigos.map((c) => {
              const e = ESTADOS[c.estado];
              return (
                <tr key={c.id}>
                  <th scope="row" className="num px-2.5 py-2.5 font-titulo text-[0.9375rem] font-bold tracking-[0.02em] whitespace-nowrap sm:px-4 sm:text-base">
                    {formatearCodigo(c.codigo)}
                    <span className="num mt-0.5 block font-sans text-[0.75rem] font-normal tracking-normal whitespace-normal text-tinta-2 lg:hidden">
                      {fechaConHora(c.entregadoEn)}
                      {c.usadoEn && ` · usado ${fechaConHora(c.usadoEn)}`}
                    </span>
                  </th>
                  <td className="px-1.5 py-2.5 sm:px-3">
                    <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>
                  </td>
                  <td className="num hidden px-3 py-2.5 whitespace-nowrap text-tinta-2 lg:table-cell">{fechaConHora(c.entregadoEn)}</td>
                  <td className="num hidden px-3 py-2.5 whitespace-nowrap text-tinta-2 lg:table-cell">{c.usadoEn ? fechaConHora(c.usadoEn) : "—"}</td>
                  <td className="px-1 py-1 text-right sm:px-4">
                    {c.estado === "usado" && (
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setDeshacer(c);
                        }}
                        className="presionable inline-flex min-h-11 items-center rounded-full px-2 font-semibold sm:px-3 text-lapacho-oscuro underline underline-offset-2 hover:bg-lapacho-claro"
                      >
                        Deshacer<span className="hidden sm:inline">&nbsp;canje</span><span className="sr-only"> canje del código {formatearCodigo(c.codigo)}</span>
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal abierto={deshacer !== null} alCerrar={() => !pendiente && setDeshacer(null)} titulo="Deshacer canje" tituloVisible bloqueado={pendiente} cerrarAlTocarFondo={false}>
        {deshacer && (
          <div className="flex flex-col gap-4 pt-1">
            <p>
              El código <strong className="num">{formatearCodigo(deshacer.codigo)}</strong> vuelve a estar vigente y se puede canjear de nuevo. Usalo solo si se marcó por error.
            </p>
            {error && (
              <p role="alert" className="rounded-medio bg-error-claro px-3.5 py-3 text-[0.9375rem] font-semibold text-error">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" autoFocus onClick={() => setDeshacer(null)} disabled={pendiente} className={clasesBoton("suave", "medio")}>
                Cancelar
              </button>
              <button type="button" onClick={confirmar} aria-busy={pendiente || undefined} className={clasesBoton("monte", "medio")}>
                {pendiente && <Spinner />}
                Deshacer canje
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
