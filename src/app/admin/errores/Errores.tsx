"use client";

import { useState } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Icono } from "@/components/ui/Icono";
import { Modal } from "@/components/ui/Modal";
import { borrarErroresVistos, marcarErroresVistos } from "@/lib/acciones/admin-errores";
import type { ErrorAdmin } from "@/lib/datos/admin-errores";
import { fechaHora, formatearNumero, haceCuanto } from "@/lib/visual";
import { useAccion } from "../_ui/piezas";

/** Barra de acciones masivas: marcar todos y borrar vistos (con confirmación). */
export function AccionesErrores({ nuevos, hayVistos }: { nuevos: number; hayVistos: boolean | null }) {
  const { pendiente, ejecutar } = useAccion();
  const [confirmar, setConfirmar] = useState(false);
  // hayVistos === null: la lista actual solo trae nuevos, no se sabe; se deja disponible.
  const puedeBorrar = hayVistos !== false;
  if (nuevos === 0 && !puedeBorrar) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {nuevos > 0 && (
        <button type="button" onClick={() => ejecutar(() => marcarErroresVistos("todos"))} disabled={pendiente} aria-busy={pendiente || undefined} className={clasesBoton("monte", "medio")}>
          {pendiente ? <Spinner /> : <Icono nombre="check" className="size-5" />}
          Marcar todos como vistos
        </button>
      )}
      {puedeBorrar && (
        <button type="button" onClick={() => setConfirmar(true)} disabled={pendiente} className={clasesBoton("suave", "medio")}>
          <Icono nombre="basura" className="size-5" />
          Borrar vistos
        </button>
      )}
      <Modal abierto={confirmar} alCerrar={() => !pendiente && setConfirmar(false)} titulo="Borrar errores vistos">
        <div className="flex flex-col gap-4">
          <h2 className="text-[1.5rem] font-extrabold">¿Borrar los errores vistos?</h2>
          <p className="text-tinta-2">Se borran los errores que ya marcaste como vistos. Los nuevos no se tocan. Esto no se puede deshacer.</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setConfirmar(false)} disabled={pendiente} className={clasesBoton("suave", "medio")}>
              Cancelar
            </button>
            <button
              type="button"
              aria-busy={pendiente || undefined}
              disabled={pendiente}
              onClick={() => ejecutar(() => borrarErroresVistos(), () => setConfirmar(false))}
              className={clasesBoton("peligro", "medio")}
            >
              {pendiente && <Spinner />}
              Borrar vistos
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function TarjetaError({ error }: { error: ErrorAdmin }) {
  const { pendiente, ejecutar } = useAccion();
  return (
    <article className={`flex flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5 ${error.visto ? "opacity-80" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Etiqueta tono={error.visto ? "neutro" : "error"}>{error.visto ? "Visto" : "Nuevo"}</Etiqueta>
        <Etiqueta tono="rio">{error.origen === "servidor" ? "Servidor" : "Navegador"}</Etiqueta>
        <span className="num ml-auto font-titulo text-[1.25rem] font-bold">
          {formatearNumero(error.veces)} {error.veces === 1 ? "vez" : "veces"}
        </span>
      </div>
      <p className="font-semibold break-words [overflow-wrap:anywhere]">{error.mensaje}</p>
      <dl className="grid gap-x-4 gap-y-1 text-[0.875rem] text-tinta-2 sm:grid-cols-[auto_minmax(0,1fr)]">
        <dt className="font-semibold text-monte">Ruta</dt>
        <dd className="num break-words [overflow-wrap:anywhere]">{error.ruta || "—"}</dd>
        <dt className="font-semibold text-monte">Última vez</dt>
        <dd>
          <time dateTime={error.ultimaEn} title={fechaHora(error.ultimaEn)}>
            {haceCuanto(error.ultimaEn)}
          </time>{" "}
          · primera: {fechaHora(error.primeraEn)}
        </dd>
        {error.digest && (
          <>
            <dt className="font-semibold text-monte">Código</dt>
            <dd className="num break-all">{error.digest}</dd>
          </>
        )}
      </dl>
      {!error.visto && (
        <div>
          <button
            type="button"
            onClick={() => ejecutar(() => marcarErroresVistos([error.id]))}
            disabled={pendiente}
            aria-busy={pendiente || undefined}
            className={clasesBoton("suave", "medio")}
          >
            {pendiente ? <Spinner /> : <Icono nombre="check" className="size-5" />}
            Marcar visto
          </button>
        </div>
      )}
    </article>
  );
}
