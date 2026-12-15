// Beneficios por votar (cupones): lista con estado, entregas y canjes.

import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { clasesBoton } from "@/components/ui/Boton";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { obtenerCuponesAdmin, obtenerCuponesEncendidos } from "@/lib/datos/cupones";
import { MENSAJE_ERROR_CARGA } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";
import { AvisoApagado } from "./AvisoApagado";
import { TarjetaCupon } from "./TarjetaCupon";

export const metadata: Metadata = { title: "Beneficios por votar" };

export default async function PaginaCuponesAdmin() {
  const [cupones, encendidos] = await Promise.all([obtenerCuponesAdmin(), obtenerCuponesEncendidos()]);
  return (
    <>
      <TituloSeccion
        titulo="Beneficios por votar"
        cantidad={cupones?.length}
        descripcion="Cada local puede ofrecer un beneficio a quien lo vote. Lo cargás vos, a pedido del local. Un solo cupón activo por lugar."
        accion={
          <Link href="/admin/cupones/nuevo" className={clasesBoton("primario", "medio")}>
            <Plus className="size-5" aria-hidden="true" />
            Nuevo cupón
          </Link>
        }
      />
      <AvisoApagado encendidos={encendidos} />
      {cupones === null ? (
        <Aviso tono="error">
          {MENSAJE_ERROR_CARGA} Los cupones llegan con la migración 22.{" "}
          <Link href="/admin/cupones" className="inline-flex min-h-11 items-center font-bold underline underline-offset-2">
            Reintentar
          </Link>
        </Aviso>
      ) : cupones.length === 0 ? (
        <EstadoVacio
          titulo="Todavía no hay cupones"
          accion={
            <Link href="/admin/cupones/nuevo" className={clasesBoton("monte", "medio")}>
              Cargar el primero
            </Link>
          }
        >
          Cuando un local te pida ofrecer un beneficio, cargalo acá con el título, las condiciones y las fechas.
        </EstadoVacio>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {cupones.map((c) => (
            <li key={c.id}>
              <TarjetaCupon cupon={c} apagado={encendidos !== true} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
