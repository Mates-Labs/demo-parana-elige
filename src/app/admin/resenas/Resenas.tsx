"use client";

import Link from "next/link";
import { useState } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Icono } from "@/components/ui/Icono";
import { moderarResena } from "@/lib/acciones/admin-revision";
import type { ResenaAdmin } from "@/lib/datos/admin-revision";
import { fechaHora } from "@/lib/visual";
import { ModalMotivo } from "../moderacion/Moderacion";
import { useAccion } from "../_ui/piezas";

const MOTIVOS_RECHAZO = ["Lenguaje ofensivo", "Datos personales", "Spam o publicidad", "No habla del lugar", "Acusación sin pruebas"];

export function TarjetaResena({ resena }: { resena: ResenaAdmin }) {
  const { pendiente, ejecutar } = useAccion();
  const [modal, setModal] = useState<"rechazar" | "ocultar" | null>(null);
  const puedePublicar = resena.estado !== "publicada";
  return (
    <article className="flex flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="num font-titulo text-[1.25rem] font-bold" aria-label={`${resena.estrellas} de 5 estrellas`}>
          {"★".repeat(resena.estrellas)}
          <span className="text-tinta-3">{"★".repeat(5 - resena.estrellas)}</span>
        </span>
        {resena.lugar && (
          <Link href={`/lugar/${resena.lugar.slug}`} target="_blank" className="inline-flex min-h-11 items-center font-semibold hover:underline">
            {resena.lugar.nombre}
          </Link>
        )}
        <Etiqueta tono={resena.estado === "publicada" ? "isla" : resena.estado === "pendiente" ? "aviso" : "error"}>{resena.estado}</Etiqueta>
      </div>
      {resena.texto ? <p className="max-w-[70ch] whitespace-pre-line">{resena.texto}</p> : <p className="text-tinta-2 italic">Solo estrellas, sin texto.</p>}
      <p className="text-[0.8125rem] text-tinta-2">
        {resena.autor?.nombre ?? "Alguien"} · {fechaHora(resena.creadoEn)}
        {resena.motivoRechazo && ` · Motivo: ${resena.motivoRechazo}`}
      </p>
      <div className="flex flex-wrap gap-2">
        {puedePublicar && (
          <button type="button" onClick={() => ejecutar(() => moderarResena(resena.id, "publicada"))} aria-busy={pendiente || undefined} className={clasesBoton("monte", "medio")}>
            {pendiente ? <Spinner /> : <Icono nombre="check" className="size-4" />}
            Publicar
          </button>
        )}
        {resena.estado !== "rechazada" && (
          <button type="button" onClick={() => setModal("rechazar")} disabled={pendiente} className={clasesBoton("suave", "medio")}>
            Rechazar
          </button>
        )}
        {resena.estado === "publicada" && (
          <button type="button" onClick={() => setModal("ocultar")} disabled={pendiente} className={clasesBoton("suave", "medio")}>
            Ocultar
          </button>
        )}
      </div>
      <ModalMotivo
        abierto={modal !== null}
        titulo={modal === "ocultar" ? "Ocultar la reseña" : "Rechazar la reseña"}
        confirmar={modal === "ocultar" ? "Ocultar" : "Rechazar"}
        motivosSugeridos={MOTIVOS_RECHAZO}
        pendiente={pendiente}
        alCerrar={() => setModal(null)}
        alConfirmar={(m) => ejecutar(() => moderarResena(resena.id, modal === "ocultar" ? "oculta" : "rechazada", m), () => setModal(null))}
      />
    </article>
  );
}
