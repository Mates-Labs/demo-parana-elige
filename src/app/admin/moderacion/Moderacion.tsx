"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Icono } from "@/components/ui/Icono";
import { Modal } from "@/components/ui/Modal";
import { claseCampo, claseEtiquetaCampo } from "@/components/ui/Varios";
import { moderarCategoriaDeLugar, moderarFoto, moderarLugar } from "@/lib/acciones/admin";
import type { CategoriaPendiente, FotoAdmin, LugarAdmin } from "@/lib/datos/admin";
import { fechaHora } from "@/lib/visual";
import { useAccion } from "../_ui/piezas";

const MOTIVOS = ["Ya existe en el sitio", "No está en Paraná", "Datos incompletos o confusos", "No corresponde a la categoría", "Contenido inapropiado"];

export function ModalMotivo({
  abierto,
  titulo,
  alCerrar,
  alConfirmar,
  pendiente,
  motivosSugeridos = MOTIVOS,
  confirmar = "Rechazar",
  etiqueta = "Motivo (lo ve quien lo envió)",
}: {
  abierto: boolean;
  titulo: string;
  alCerrar: () => void;
  alConfirmar: (motivo: string) => void;
  pendiente: boolean;
  motivosSugeridos?: string[];
  confirmar?: string;
  etiqueta?: string;
}) {
  const [motivo, setMotivo] = useState("");
  return (
    <Modal abierto={abierto} alCerrar={() => !pendiente && alCerrar()} titulo={titulo}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          alConfirmar(motivo.trim());
        }}
      >
        <h2 className="text-[1.5rem] font-extrabold">{titulo}</h2>
        <div className="flex flex-wrap gap-1.5">
          {motivosSugeridos.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMotivo(m)}
              className={`presionable min-h-11 rounded-full px-3.5 text-[0.875rem] font-semibold ${motivo === m ? "bg-monte text-white" : "bg-niebla ring-1 ring-linea ring-inset"}`}
            >
              {m}
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="motivo" className={claseEtiquetaCampo}>
            {etiqueta}
          </label>
          <textarea id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={300} className={claseCampo} />
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={alCerrar} disabled={pendiente} className={clasesBoton("suave", "medio")}>
            Cancelar
          </button>
          <button type="submit" aria-busy={pendiente || undefined} className={clasesBoton("peligro", "medio")}>
            {pendiente && <Spinner />}
            {confirmar}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function TarjetaLugarPendiente({ lugar }: { lugar: LugarAdmin }) {
  const { pendiente, ejecutar } = useAccion();
  const [rechazo, setRechazo] = useState(false);
  const foto = lugar.fotos[0];
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-tarjeta bg-hoja shadow-suave sm:flex-row">
      <div className="relative aspect-[16/9] shrink-0 bg-niebla-2 sm:aspect-auto sm:w-48">
        {foto?.url ? (
          <Image src={foto.url} alt={`Foto enviada de ${lugar.nombre}`} fill sizes="(min-width: 640px) 192px, 100vw" className="object-cover" unoptimized={foto.estado !== "aprobado"} />
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-[0.8125rem] text-tinta-3">
            <Icono nombre="foto" className="size-7" />
            Sin foto
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="text-[1.25rem] font-bold">{lugar.nombre}</h3>
          <p className="text-[0.875rem] text-tinta-2">
            {[lugar.barrio, lugar.direccion].filter(Boolean).join(" · ") || "Sin dirección"}
            {lugar.lat !== null && " · con ubicación"}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {lugar.categorias.map((c) => (
            <Etiqueta key={c.id} tono="rio">
              {c.nombre}
            </Etiqueta>
          ))}
        </div>
        {lugar.descripcion && <p className="line-clamp-3 text-[0.9375rem]">{lugar.descripcion}</p>}
        {(lugar.telefono || lugar.whatsapp || lugar.web || lugar.horarioNota) && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[0.875rem]">
            {lugar.telefono && (
              <>
                <dt className="text-tinta-2">Teléfono</dt>
                <dd className="break-words">{lugar.telefono}</dd>
              </>
            )}
            {lugar.whatsapp && (
              <>
                <dt className="text-tinta-2">WhatsApp</dt>
                <dd className="break-words">{lugar.whatsapp}</dd>
              </>
            )}
            {lugar.web && (
              <>
                <dt className="text-tinta-2">Web</dt>
                <dd className="break-all">{lugar.web}</dd>
              </>
            )}
            {lugar.horarioNota && (
              <>
                <dt className="text-tinta-2">Horarios</dt>
                <dd className="break-words">{lugar.horarioNota}</dd>
              </>
            )}
          </dl>
        )}
        <p className="text-[0.8125rem] text-tinta-2">
          Propuesto por {lugar.propuestoPor?.nombre ?? "alguien"} · {fechaHora(lugar.creadoEn)}
          {lugar.instagram && ` · @${lugar.instagram}`}
        </p>
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => ejecutar(() => moderarLugar(lugar.id, "aprobado"))}
            aria-busy={pendiente || undefined}
            className={clasesBoton("monte", "medio")}
          >
            {pendiente ? <Spinner /> : <Icono nombre="check" className="size-4" />}
            Aprobar
          </button>
          <button type="button" onClick={() => setRechazo(true)} disabled={pendiente} className={clasesBoton("suave", "medio")}>
            Rechazar
          </button>
          <Link href={`/admin/lugares/${lugar.id}`} className={`${clasesBoton("contorno", "medio")} ml-auto`}>
            <Icono nombre="editar" className="size-4" />
            Editar
          </Link>
        </div>
      </div>
      <ModalMotivo
        abierto={rechazo}
        titulo={`Rechazar ${lugar.nombre}`}
        pendiente={pendiente}
        alCerrar={() => setRechazo(false)}
        alConfirmar={(m) => ejecutar(() => moderarLugar(lugar.id, "rechazado", m || undefined), () => setRechazo(false))}
      />
    </article>
  );
}

export function FilaCategoriaPendiente({ item }: { item: CategoriaPendiente }) {
  const { pendiente, ejecutar } = useAccion();
  return (
    <div className="flex flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:flex-row sm:items-center">
      <p className="flex-1">
        <Link href={`/lugar/${item.lugar.slug}`} className="inline-flex min-h-11 items-center font-semibold hover:underline" target="_blank">
          {item.lugar.nombre}
        </Link>{" "}
        <span className="text-tinta-2">en</span> <strong className="font-semibold">{item.categoria.nombre}</strong>
        <span className="block text-[0.8125rem] text-tinta-2">{fechaHora(item.creadoEn)}</span>
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={() => ejecutar(() => moderarCategoriaDeLugar(item.lugar.id, item.categoria.id, "aprobado"))} aria-busy={pendiente || undefined} className={clasesBoton("monte", "medio")}>
          {pendiente ? <Spinner /> : <Icono nombre="check" className="size-4" />}
          Aprobar
        </button>
        <button type="button" onClick={() => ejecutar(() => moderarCategoriaDeLugar(item.lugar.id, item.categoria.id, "rechazado"))} disabled={pendiente} className={clasesBoton("suave", "medio")}>
          Rechazar
        </button>
      </div>
    </div>
  );
}

export function TarjetaFotoPendiente({ foto }: { foto: FotoAdmin }) {
  const { pendiente, ejecutar } = useAccion();
  const [rechazo, setRechazo] = useState(false);
  const peso = foto.pesoBytes ? `${Math.round(foto.pesoBytes / 1024)} KB` : null;
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-tarjeta bg-hoja shadow-suave">
      <div className="relative aspect-[4/3] bg-niebla-2">
        {foto.url ? (
          <Image src={foto.url} alt={foto.textoAlt || `Foto de ${foto.lugar?.nombre ?? "un lugar"}`} fill sizes="(min-width: 1024px) 33vw, 50vw" className="object-cover" unoptimized />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-tinta-3">
            <Icono nombre="foto" className="size-8" />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="font-semibold">
          {foto.lugar ? foto.lugar.nombre : "Lugar borrado"}
          {foto.lugar && foto.lugar.estado !== "aprobado" && <span className="ml-1.5 text-[0.8125rem] font-normal text-aviso">(lugar {foto.lugar.estado})</span>}
        </p>
        <p className="text-[0.8125rem] text-tinta-2">
          {foto.subidaPor?.nombre ?? "Alguien"} · {fechaHora(foto.creadoEn)}
          {foto.ancho && foto.alto ? ` · ${foto.ancho}×${foto.alto}` : ""}
          {peso ? ` · ${peso}` : ""}
        </p>
        {foto.textoAlt && <p className="text-[0.875rem] italic text-tinta-2">“{foto.textoAlt}”</p>}
        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          <button type="button" onClick={() => ejecutar(() => moderarFoto(foto.id, "aprobado"))} aria-busy={pendiente || undefined} className={clasesBoton("monte", "medio")}>
            {pendiente ? <Spinner /> : <Icono nombre="check" className="size-4" />}
            Aprobar
          </button>
          <button type="button" onClick={() => ejecutar(() => moderarFoto(foto.id, "aprobado", { comoPortada: true }))} disabled={pendiente} className={clasesBoton("contorno", "medio")}>
            <Icono nombre="corona" className="size-4" />
            Como portada
          </button>
          <button type="button" onClick={() => setRechazo(true)} disabled={pendiente} className={clasesBoton("suave", "medio")}>
            Rechazar
          </button>
        </div>
      </div>
      <ModalMotivo
        abierto={rechazo}
        titulo="Rechazar la foto"
        pendiente={pendiente}
        motivosSugeridos={["Foto borrosa u oscura", "No es del lugar", "Tiene personas reconocibles", "Parece sacada de internet"]}
        alCerrar={() => setRechazo(false)}
        alConfirmar={(m) => ejecutar(() => moderarFoto(foto.id, "rechazado", { motivo: m || undefined }), () => setRechazo(false))}
      />
    </article>
  );
}
