"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { clasesBoton, Spinner } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { resolverReporte } from "@/lib/acciones/admin-revision";
import type { ReporteAdmin } from "@/lib/datos/admin-revision";
import { fechaHora } from "@/lib/visual";
import { ModalMotivo } from "../moderacion/Moderacion";
import { useAccion } from "../_ui/piezas";

const MOTIVOS: Record<string, string> = {
  ofensivo: "Ofensivo",
  difamatorio: "Difamatorio",
  spam: "Spam",
  falso: "Falso",
  datos_personales: "Datos personales",
  otro: "Otro",
};
const TIPOS = { resena: "Reseña", foto: "Foto", lugar: "Lugar" } as const;

export function TarjetaReporte({ reporte }: { reporte: ReporteAdmin }) {
  const { pendiente, ejecutar } = useAccion();
  const [retirar, setRetirar] = useState(false);
  const abierto = reporte.estado === "abierto";
  const o = reporte.objetivo;
  const esLugar = reporte.tipo === "lugar";
  return (
    <article className="flex flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Etiqueta tono="rio">{TIPOS[reporte.tipo]}</Etiqueta>
        <Etiqueta tono="aviso">{MOTIVOS[reporte.motivo] ?? reporte.motivo}</Etiqueta>
        {reporte.reportesDelObjetivo > 1 && <Etiqueta tono="error">{reporte.reportesDelObjetivo} reportes</Etiqueta>}
        {!abierto && <Etiqueta tono={reporte.estado === "resuelto" ? "isla" : "neutro"}>{reporte.estado}</Etiqueta>}
      </div>

      {o ? (
        <div className="flex flex-col gap-2 rounded-medio bg-niebla p-3 sm:flex-row">
          {o.url && (
            <span className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-medio bg-niebla-2 sm:w-40">
              <Image src={o.url} alt={o.titulo} fill sizes="160px" className="object-cover" unoptimized />
            </span>
          )}
          <div className="min-w-0">
            <p className="font-semibold">
              {o.enlace ? (
                <Link href={o.enlace} target="_blank" className="inline-flex min-h-11 items-center hover:underline">
                  {o.titulo}
                </Link>
              ) : (
                o.titulo
              )}
            </p>
            {o.texto && <p className="mt-1 max-w-[70ch] whitespace-pre-line text-[0.9375rem]">{o.texto}</p>}
            <p className="mt-1 text-[0.8125rem] text-tinta-2">Estado actual: {o.estadoActual}</p>
          </div>
        </div>
      ) : (
        <p className="text-tinta-2 italic">Lo reportado ya no existe.</p>
      )}

      {reporte.detalle && <p className="max-w-[70ch] text-[0.9375rem]">“{reporte.detalle}”</p>}
      <p className="text-[0.8125rem] text-tinta-2">
        Reportó {reporte.reportadoPor?.nombre ?? "alguien"} · {fechaHora(reporte.creadoEn)}
        {reporte.notaAdmin && ` · Nota: ${reporte.notaAdmin}`}
      </p>

      {abierto && (
        <div className="flex flex-wrap gap-2">
          {esLugar ? (
            o && (
              <Link href={`/admin/lugares/${reporte.objetivoId}`} className={clasesBoton("contorno", "medio")}>
                Editar el lugar
              </Link>
            )
          ) : (
            <button type="button" onClick={() => setRetirar(true)} disabled={pendiente || !o} className={clasesBoton("peligro", "medio")}>
              Retirar contenido
            </button>
          )}
          <button type="button" onClick={() => ejecutar(() => resolverReporte(reporte.id, "resuelto"))} aria-busy={pendiente || undefined} className={clasesBoton("monte", "medio")}>
            {pendiente && <Spinner />}
            Resuelto
          </button>
          <button
            type="button"
            onClick={() => ejecutar(() => resolverReporte(reporte.id, "descartado", { restaurarContenido: reporte.tipo === "resena" && o?.estadoActual === "oculta" }))}
            disabled={pendiente}
            className={clasesBoton("suave", "medio")}
          >
            {reporte.tipo === "resena" && o?.estadoActual === "oculta" ? "Descartar y republicar" : "Descartar"}
          </button>
        </div>
      )}
      <ModalMotivo
        abierto={retirar}
        titulo={reporte.tipo === "foto" ? "Retirar la foto" : "Ocultar la reseña"}
        confirmar="Retirar"
        etiqueta="Nota (queda en el registro)"
        motivosSugeridos={["Incumple las reglas de la comunidad", "Datos personales", "Contenido ofensivo"]}
        pendiente={pendiente}
        alCerrar={() => setRetirar(false)}
        alConfirmar={(m) => ejecutar(() => resolverReporte(reporte.id, "resuelto", { retirarContenido: true, nota: m }), () => setRetirar(false))}
      />
    </article>
  );
}
