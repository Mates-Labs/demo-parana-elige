"use client";

// Lotes de anulación: cada vez que se anulan votos queda un lote que se puede revertir (entero acá,
// o voto por voto desde el detalle de la alerta). Revertir devuelve los votos al ranking.

import Link from "next/link";
import { useState, useTransition } from "react";
import { fechaConHora } from "@/components/cupones/formato";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toasts";
import { EstadoVacio } from "@/components/ui/Varios";
import { useRouter } from "next/navigation";
import { restaurarAnulacion } from "@/lib/acciones/antifraude";
import type { LoteAnulacion } from "@/lib/tipos";

export function ListaLotes({ lotes }: { lotes: LoteAnulacion[] }) {
  if (lotes.length === 0) {
    return (
      <EstadoVacio titulo="Todavía no se anuló ningún voto">
        Cuando anules votos desde una alerta, el lote queda registrado acá y lo podés revertir.
      </EstadoVacio>
    );
  }
  return (
    <>
      <p role="status" className="text-[0.9375rem] text-tinta-2">
        {lotes.length === 100 ? "Se muestran los 100 más nuevos." : lotes.length === 1 ? "1 lote." : `${lotes.length} lotes.`}
      </p>
      <ul className="grid gap-3 xl:grid-cols-2">
        {lotes.map((l) => (
          <li key={l.id}>
            <TarjetaLote lote={l} />
          </li>
        ))}
      </ul>
    </>
  );
}

function estadoLote(l: LoteAnulacion): { texto: string; tono: "error" | "aviso" | "isla" } {
  if (l.anuladosVigentes === 0) return { texto: "Revertido", tono: "isla" };
  if (l.anuladosVigentes < l.cantidad) return { texto: "Revertido en parte", tono: "aviso" };
  return { texto: "Vigente", tono: "error" };
}

function TarjetaLote({ lote }: { lote: LoteAnulacion }) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const estado = estadoLote(lote);

  function revertir() {
    setError(null);
    iniciar(async () => {
      try {
        const r = await restaurarAnulacion(lote.id);
        if (r.ok) {
          toast.exito(r.mensaje);
          setAbierto(false);
          router.refresh();
        } else {
          setError(r.mensaje);
        }
      } catch {
        setError("No pudimos revertir el lote. Revisá la conexión y probá de nuevo.");
      }
    });
  }

  return (
    <article className="flex h-full flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Etiqueta tono={estado.tono}>{estado.texto}</Etiqueta>
        <span className="num font-titulo text-[1.25rem] font-bold">{lote.cantidad === 1 ? "1 voto" : `${lote.cantidad} votos`}</span>
        {lote.anuladosVigentes > 0 && lote.anuladosVigentes < lote.cantidad && (
          <span className="num text-[0.875rem] text-tinta-2">{lote.anuladosVigentes} siguen anulados</span>
        )}
      </div>
      <p className="[overflow-wrap:anywhere]">
        <span className="font-semibold">Motivo:</span> {lote.motivo}
      </p>
      <p className="num text-[0.8125rem] text-tinta-2">
        {fechaConHora(lote.creadoEn)}
        {lote.creadoPorNombre && ` · por ${lote.creadoPorNombre}`}
        {lote.revertidaEn && ` · revertido el ${fechaConHora(lote.revertidaEn)}`}
      </p>
      <div className="mt-auto flex flex-wrap gap-2">
        {lote.anuladosVigentes > 0 && (
          <button type="button" onClick={() => setAbierto(true)} className={clasesBoton("contorno", "medio")}>
            Revertir lote
          </button>
        )}
        {lote.alertaId && (
          <Link href={`/admin/alertas/${lote.alertaId}`} className={clasesBoton("suave", "medio")}>
            Ver alerta
            <span className="sr-only"> de este lote (revertir solo algunos votos)</span>
          </Link>
        )}
      </div>

      <Modal abierto={abierto} alCerrar={() => !pendiente && setAbierto(false)} titulo="Revertir lote de anulación" tituloVisible bloqueado={pendiente} cerrarAlTocarFondo={false}>
        <div className="flex flex-col gap-4 pt-1">
          <p>
            Vas a devolver al ranking <strong className="num">{lote.anuladosVigentes === 1 ? "1 voto" : `${lote.anuladosVigentes} votos`}</strong> de este lote. Vuelven a contar enseguida y los códigos de beneficio suspendidos por la anulación se reactivan.
          </p>
          <p className="text-[0.9375rem] text-tinta-2 [overflow-wrap:anywhere]">Motivo de la anulación: {lote.motivo}</p>
          {error && (
            <p role="alert" className="rounded-medio bg-error-claro px-3.5 py-3 text-[0.9375rem] font-semibold text-error">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" autoFocus onClick={() => setAbierto(false)} disabled={pendiente} className={clasesBoton("suave", "medio")}>
              Cancelar
            </button>
            <button type="button" onClick={revertir} aria-busy={pendiente || undefined} className={clasesBoton("monte", "medio")}>
              {pendiente && <Spinner />}
              Revertir {lote.anuladosVigentes === 1 ? "1 voto" : `${lote.anuladosVigentes} votos`}
            </button>
          </div>
        </div>
      </Modal>
    </article>
  );
}
