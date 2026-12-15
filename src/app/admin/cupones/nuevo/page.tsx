import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Aviso } from "@/components/ui/Varios";
import { obtenerCuponesEncendidos, obtenerLugaresParaCupon } from "@/lib/datos/cupones";
import { MENSAJE_ERROR_CARGA } from "../../_ui/Pestanas";
import { TituloSeccion } from "../../_ui/piezas";
import { AvisoApagado } from "../AvisoApagado";
import { FormularioCupon } from "../FormularioCupon";

export const metadata: Metadata = { title: "Nuevo cupón" };

export default async function PaginaNuevoCupon() {
  const [lugares, encendidos] = await Promise.all([obtenerLugaresParaCupon(), obtenerCuponesEncendidos()]);
  return (
    <>
      <Link href="/admin/cupones" className="-ml-2 inline-flex h-11 items-center gap-1 self-start rounded-full pr-3 pl-1.5 text-[0.9375rem] text-tinta-2 hover:bg-niebla-2 hover:text-monte">
        <ChevronLeft className="size-[1.125rem]" aria-hidden="true" />
        Beneficios por votar
      </Link>
      <TituloSeccion titulo="Nuevo cupón" descripcion="Cargalo a pedido del local. Se crea como borrador y lo activás cuando el local lo confirme." />
      <AvisoApagado encendidos={encendidos} />
      {lugares === null ? <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso> : <FormularioCupon cupon={null} lugares={lugares} />}
    </>
  );
}
