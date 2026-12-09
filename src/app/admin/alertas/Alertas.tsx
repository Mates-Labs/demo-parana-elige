"use client";

import Link from "next/link";
import { useState } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Modal } from "@/components/ui/Modal";
import { claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { resolverAlerta } from "@/lib/acciones/admin";
import type { AlertaAdmin } from "@/lib/datos/admin";
import { fechaHora } from "@/lib/visual";
import { useAccion } from "../_ui/piezas";

const TIPOS: Record<string, string> = {
  pico_lugar: "Pico de votos a un lugar",
  ip_repetida: "Muchas cuentas desde una misma red",
  cuentas_nuevas: "Votos de cuentas recién creadas",
};

export function TarjetaAlerta({ alerta }: { alerta: AlertaAdmin }) {
  const { pendiente, ejecutar } = useAccion();
  const [anular, setAnular] = useState(false);
  const [nota, setNota] = useState("");
  const abierta = alerta.estado === "abierta";
  const votosAnulados = typeof alerta.detalle.votos_anulados === "number" ? alerta.detalle.votos_anulados : null;
  return (
    <article className="flex flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Etiqueta tono={abierta ? "aviso" : "neutro"}>{abierta ? "Abierta" : alerta.estado}</Etiqueta>
        <Etiqueta tono="rio">{TIPOS[alerta.tipo] ?? alerta.tipo}</Etiqueta>
        <span className="num font-titulo text-[1.25rem] font-bold">{alerta.cantidad} votos</span>
      </div>
      <p>
        {alerta.lugar ? (
          <Link href={`/lugar/${alerta.lugar.slug}`} target="_blank" className="inline-flex min-h-11 items-center font-semibold hover:underline">
            {alerta.lugar.nombre}
          </Link>
        ) : (
          <span className="font-semibold">Varios lugares</span>
        )}
        {alerta.categoria && <span className="text-tinta-2"> en {alerta.categoria.nombre}</span>}
      </p>
      <p className="text-[0.8125rem] text-tinta-2">
        Ventana: {fechaHora(alerta.ventanaDesde)} a {fechaHora(alerta.ventanaHasta)}
        {alerta.ipHashCorto && ` · red ${alerta.ipHashCorto}`}
        {votosAnulados !== null && ` · ${votosAnulados} votos anulados`}
        {alerta.nota && ` · Nota: ${alerta.nota}`}
      </p>
      {abierta && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => ejecutar(() => resolverAlerta(alerta.id, "normal"))} disabled={pendiente} className={clasesBoton("suave", "medio")}>
            Es normal
          </button>
          <button type="button" onClick={() => setAnular(true)} disabled={pendiente} className={clasesBoton("peligro", "medio")}>
            Anular votos
          </button>
        </div>
      )}
      <Modal abierto={anular} alCerrar={() => !pendiente && setAnular(false)} titulo="Anular los votos de esta alerta">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            ejecutar(() => resolverAlerta(alerta.id, "anular", nota), () => {
              setAnular(false);
              setNota("");
            });
          }}
        >
          <h2 className="text-[1.5rem] font-extrabold">¿Anular los votos sospechosos?</h2>
          <p className="text-tinta-2">Los votos de esta ventana dejan de contar en el ranking. No se borran: quedan marcados como anulados.</p>
          <div>
            <label htmlFor="nota-alerta" className={claseEtiquetaCampo}>
              Nota <span className="font-normal text-tinta-2">(opcional)</span>
            </label>
            <textarea id="nota-alerta" value={nota} onChange={(e) => setNota(e.target.value)} rows={3} maxLength={500} className={claseCampo} />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setAnular(false)} disabled={pendiente} className={clasesBoton("suave", "medio")}>
              Cancelar
            </button>
            <button type="submit" aria-busy={pendiente || undefined} className={clasesBoton("peligro", "medio")}>
              {pendiente && <Spinner />}
              Anular votos
            </button>
          </div>
        </form>
      </Modal>
    </article>
  );
}
