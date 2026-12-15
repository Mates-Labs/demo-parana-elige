import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormularioCanje } from "@/components/cupones/FormularioCanje";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Aviso } from "@/components/ui/Varios";
import { esUuid } from "@/lib/acciones/comun";
import { obtenerCodigosCuponAdmin, obtenerCuponAdmin, obtenerCuponesEncendidos, obtenerLugaresParaCupon } from "@/lib/datos/cupones";
import { MENSAJE_ERROR_CARGA } from "../../_ui/Pestanas";
import { AvisoApagado } from "../AvisoApagado";
import { CambiarEstado } from "../CambiarEstado";
import { CodigosCupon } from "../CodigosCupon";
import { FormularioCupon } from "../FormularioCupon";
import { ESTADOS_CUPON } from "../textos";

export const metadata: Metadata = { title: "Cupón" };

export default function PaginaCupon({ params }: PageProps<"/admin/cupones/[id]">) {
  return (
    <>
      <Link href="/admin/cupones" className="-ml-2 inline-flex h-11 items-center gap-1 self-start rounded-full pr-3 pl-1.5 text-[0.9375rem] text-tinta-2 hover:bg-niebla-2 hover:text-monte">
        <ChevronLeft className="size-[1.125rem]" aria-hidden="true" />
        Beneficios por votar
      </Link>
      <Suspense fallback={<div aria-busy="true" aria-label="Cargando el cupón" className="esqueleto h-96 rounded-tarjeta" />}>
        <Contenido params={params} />
      </Suspense>
    </>
  );
}

async function Contenido({ params }: { params: PageProps<"/admin/cupones/[id]">["params"] }) {
  const { id } = await params;
  if (!esUuid(id)) notFound();
  const [cupon, lugares, encendidos, codigos] = await Promise.all([
    obtenerCuponAdmin(id),
    obtenerLugaresParaCupon(),
    obtenerCuponesEncendidos(),
    obtenerCodigosCuponAdmin(id),
  ]);
  if (cupon === undefined) notFound();
  if (cupon === null || lugares === null) {
    return (
      <Aviso tono="error">
        {MENSAJE_ERROR_CARGA}{" "}
        <Link href={`/admin/cupones/${id}`} className="inline-flex min-h-11 items-center font-bold underline underline-offset-2">
          Reintentar
        </Link>
      </Aviso>
    );
  }
  const estado = ESTADOS_CUPON[cupon.estado];
  return (
    <>
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Etiqueta tono={estado.tono}>{estado.texto}</Etiqueta>
          <span className="num text-[0.9375rem] text-tinta-2">
            {cupon.entregados} entregados de {cupon.tope} · {cupon.canjeados} canjeados
          </span>
        </div>
        <h1 className="text-[1.75rem] font-extrabold [overflow-wrap:anywhere] sm:text-[2.25rem]">{cupon.titulo}</h1>
        <p className="text-tinta-2">{cupon.lugar.nombre}</p>
        <CambiarEstado id={cupon.id} titulo={cupon.titulo} estado={cupon.estado} entregados={cupon.entregados} apagado={encendidos !== true} />
      </header>
      <AvisoApagado encendidos={encendidos} />
      <FormularioCupon cupon={cupon} lugares={lugares} />

      <section aria-labelledby="canje-admin" className="flex flex-col gap-3 rounded-tarjeta border border-linea bg-hoja p-4 sm:p-5">
        <h2 id="canje-admin" className="text-[1.375rem] font-bold">
          Canjear un código
        </h2>
        <p className="max-w-[60ch] text-[0.9375rem] text-tinta-2">Para locales sin responsable verificado: el local te manda el código y lo marcás acá.</p>
        <div className="max-w-[28rem]">
          <FormularioCanje lugarId={cupon.lugar.id} lugarNombre={cupon.lugar.nombre} />
        </div>
      </section>

      <section aria-labelledby="codigos" className="flex flex-col gap-2">
        <h2 id="codigos" className="text-[1.375rem] font-bold">
          Códigos entregados
        </h2>
        {codigos === null ? <Aviso tono="error">No se pudieron cargar los códigos. {MENSAJE_ERROR_CARGA}</Aviso> : <CodigosCupon codigos={codigos} />}
      </section>
    </>
  );
}
