"use client";

// Activar, pausar o finalizar un cupón, siempre con confirmación que explica la consecuencia.

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toasts";
import { cambiarEstadoCupon } from "@/lib/acciones/cupones";
import type { EstadoCupon } from "@/lib/tipos";
import { TRANSICIONES } from "./textos";

type Destino = "activo" | "pausado" | "finalizado";

const VERBOS: Record<Destino, string> = { activo: "Activar", pausado: "Pausar", finalizado: "Finalizar" };

function consecuencia(destino: Destino, entregados: number, apagado: boolean): string {
  if (destino === "activo")
    return apagado
      ? "Queda activo, pero hoy los cupones están apagados: nadie lo ve ni recibe códigos hasta que se encienda el interruptor. Un lugar solo puede tener un cupón activo."
      : "Desde ahora se entrega a quien vote este lugar y se ve la etiqueta “Beneficio por votar”. Un lugar solo puede tener un cupón activo.";
  if (destino === "pausado")
    return `Deja de entregarse y la etiqueta se retira. ${entregados > 0 ? `Los ${entregados} códigos ya entregados siguen valiendo y se pueden canjear.` : "Todavía no se entregó ningún código."} Lo podés activar de nuevo.`;
  return `Es definitivo: no se puede reactivar. ${entregados > 0 ? `Los ${entregados} códigos ya entregados siguen valiendo hasta su fecha de canje.` : "Todavía no se entregó ningún código."}`;
}

export function CambiarEstado({
  id,
  titulo,
  estado,
  entregados,
  apagado,
}: {
  id: string;
  titulo: string;
  estado: EstadoCupon;
  entregados: number;
  apagado: boolean;
}) {
  const [destino, setDestino] = useState<Destino | null>(null);
  const [ultimo, setUltimo] = useState<Destino>("activo");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const opciones = TRANSICIONES[estado];
  if (opciones.length === 0) return null;

  function confirmar() {
    if (!destino) return;
    setError(null);
    iniciar(async () => {
      try {
        const r = await cambiarEstadoCupon(id, destino);
        if (r.ok) {
          toast.exito(r.mensaje);
          setDestino(null);
          router.refresh();
        } else setError(r.mensaje);
      } catch {
        setError("No pudimos cambiar el estado. Revisá la conexión y probá de nuevo.");
      }
    });
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => {
              setError(null);
              setUltimo(o);
              setDestino(o);
            }}
            className={clasesBoton(o === "finalizado" ? "contorno" : "suave", "medio")}
          >
            {VERBOS[o]}
            <span className="sr-only"> cupón {titulo}</span>
          </button>
        ))}
      </div>
      <Modal abierto={destino !== null} alCerrar={() => !pendiente && setDestino(null)} titulo={`${VERBOS[ultimo]} cupón`} tituloVisible bloqueado={pendiente} cerrarAlTocarFondo={false}>
        <div className="flex flex-col gap-4 pt-1">
          <p className="[overflow-wrap:anywhere]">
            <strong>{titulo}</strong>
          </p>
          <p>{consecuencia(ultimo, entregados, apagado)}</p>
          {error && (
            <p role="alert" className="rounded-medio bg-error-claro px-3.5 py-3 text-[0.9375rem] font-semibold text-error">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" autoFocus onClick={() => setDestino(null)} disabled={pendiente} className={clasesBoton("suave", "medio")}>
              Cancelar
            </button>
            <button type="button" onClick={confirmar} aria-busy={pendiente || undefined} className={clasesBoton(ultimo === "finalizado" ? "peligro" : "monte", "medio")}>
              {pendiente && <Spinner />}
              {VERBOS[ultimo]} cupón
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
