import Link from "next/link";
import { fechaConHora } from "@/components/cupones/formato";
import { clasesBoton } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import type { CuponAdmin } from "@/lib/tipos";
import { CambiarEstado } from "./CambiarEstado";
import { ESTADOS_CUPON } from "./textos";

export function TarjetaCupon({ cupon: c, apagado }: { cupon: CuponAdmin; apagado: boolean }) {
  const estado = ESTADOS_CUPON[c.estado];
  const pct = Math.min(100, Math.round((c.entregados / Math.max(c.tope, 1)) * 100));
  return (
    <article className="flex h-full flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Etiqueta tono={estado.tono}>{estado.texto}</Etiqueta>
        {apagado && c.estado === "activo" && <Etiqueta tono="aviso">No se entrega: cupones apagados</Etiqueta>}
      </div>
      <div className="min-w-0">
        <h2 className="font-sans text-[1.125rem] leading-snug font-bold [overflow-wrap:anywhere]">{c.titulo}</h2>
        <p className="[overflow-wrap:anywhere] text-tinta-2">{c.lugar.nombre}</p>
      </div>
      <div>
        <p className="num flex flex-wrap justify-between gap-x-3 text-[0.9375rem]">
          <span>
            <strong>{c.entregados}</strong> entregados de {c.tope}
          </span>
          <span>
            <strong>{c.canjeados}</strong> canjeados
          </span>
        </p>
        <div role="progressbar" aria-label="Códigos entregados" aria-valuemin={0} aria-valuemax={c.tope} aria-valuenow={c.entregados} className="mt-2 h-2 overflow-hidden rounded-full bg-niebla-2">
          <div className="h-full rounded-full bg-monte" style={{ width: `${c.entregados > 0 ? Math.max(pct, 2) : 0}%` }} />
        </div>
      </div>
      <p className="num text-[0.8125rem] text-tinta-2">
        Se entrega del {fechaConHora(c.desde)} al {fechaConHora(c.hasta)} · canje hasta {fechaConHora(c.canjeHasta)}
      </p>
      <p className="text-[0.8125rem] text-tinta-2 [overflow-wrap:anywhere]">Lo pidió: {c.pedidoPor}</p>
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <Link href={`/admin/cupones/${c.id}`} className={clasesBoton("monte", "medio")}>
          {c.entregados > 0 ? "Ver códigos y detalle" : "Editar"}
          <span className="sr-only">: {c.titulo}</span>
        </Link>
        <CambiarEstado id={c.id} titulo={c.titulo} estado={c.estado} entregados={c.entregados} apagado={apagado} />
      </div>
    </article>
  );
}
