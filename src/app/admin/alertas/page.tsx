// Cola de revisión de votos: alertas (abiertas, revisadas, descartadas) y lotes de anulación.

import type { Metadata } from "next";
import Link from "next/link";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { obtenerAlertasAdmin, type AlertaAdmin } from "@/lib/datos/admin";
import { obtenerLotesAnulacion } from "@/lib/datos/antifraude";
import type { EstadoAlerta } from "@/lib/tipos";
import { fechaConHora } from "@/components/cupones/formato";
import { MENSAJE_ERROR_CARGA, Pestanas, filtroValido } from "../_ui/Pestanas";
import { TituloSeccion } from "../_ui/piezas";
import { ListaLotes } from "./Lotes";
import { cantidadTexto, tipoAlerta } from "./textos";

export const metadata: Metadata = { title: "Alertas" };

const ESTADOS = ["abierta", "revisada", "descartada", "lotes"] as const;
const TEXTOS: Record<(typeof ESTADOS)[number], string> = { abierta: "Abiertas", revisada: "Revisadas", descartada: "Descartadas", lotes: "Anulaciones" };

export default async function PaginaAlertas({ searchParams }: PageProps<"/admin/alertas">) {
  const p = await searchParams;
  const estado = filtroValido(p.estado, ESTADOS, "abierta");
  return (
    <>
      <TituloSeccion
        titulo="Alertas de votos"
        descripcion="El sistema avisa cuando los votos tienen un patrón raro. Revisá los votos de cada alerta: anular es reversible y nada se borra."
      />
      <Pestanas base="/admin/alertas" actual={estado} opciones={ESTADOS.map((e) => ({ valor: e, texto: TEXTOS[e] }))} />
      {estado === "lotes" ? <SeccionLotes /> : <SeccionAlertas estado={estado} />}
    </>
  );
}

async function SeccionAlertas({ estado }: { estado: EstadoAlerta }) {
  const alertas = await obtenerAlertasAdmin(estado);
  if (alertas === null) return <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>;
  if (alertas.length === 0) {
    return (
      <EstadoVacio titulo={estado === "abierta" ? "No hay alertas para revisar" : "No hay alertas en este estado"}>
        {estado === "abierta"
          ? "Cuando el sistema detecte un patrón raro en los votos, va a aparecer acá."
          : `Todavía no hay alertas ${TEXTOS[estado].toLowerCase()}.`}
      </EstadoVacio>
    );
  }
  return (
    <>
      <p role="status" className="text-[0.9375rem] text-tinta-2">
        {alertas.length === 200 ? "Se muestran las 200 más nuevas." : alertas.length === 1 ? "1 alerta." : `${alertas.length} alertas.`}
      </p>
      <ul className="grid gap-3 xl:grid-cols-2">
        {alertas.map((a) => (
          <li key={a.id}>
            <TarjetaAlerta alerta={a} />
          </li>
        ))}
      </ul>
    </>
  );
}

async function SeccionLotes() {
  const lotes = await obtenerLotesAnulacion();
  if (lotes === null) return <Aviso tono="error">{MENSAJE_ERROR_CARGA}</Aviso>;
  return <ListaLotes lotes={lotes} />;
}

function TarjetaAlerta({ alerta }: { alerta: AlertaAdmin }) {
  const tipo = tipoAlerta(alerta.tipo);
  const abierta = alerta.estado === "abierta";
  return (
    <article className="flex h-full flex-col gap-3 rounded-tarjeta bg-hoja p-4 shadow-suave sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Etiqueta tono={abierta ? "aviso" : "neutro"}>{abierta ? "Abierta" : alerta.estado === "revisada" ? "Revisada" : "Descartada"}</Etiqueta>
        <span className="num font-titulo text-[1.25rem] font-bold">{cantidadTexto(alerta.tipo, alerta.cantidad)}</span>
      </div>
      <div>
        <h2 className="font-sans text-[1.0625rem] leading-snug font-bold">{tipo.etiqueta}</h2>
        <p className="mt-0.5 text-[0.9375rem] text-tinta-2">{tipo.explicacion}</p>
      </div>
      <p className="[overflow-wrap:anywhere]">
        {alerta.lugar ? <span className="font-semibold">{alerta.lugar.nombre}</span> : <span className="font-semibold">Varios lugares</span>}
        {alerta.categoria && <span className="text-tinta-2"> en {alerta.categoria.nombre}</span>}
      </p>
      <p className="num text-[0.8125rem] text-tinta-2">
        {fechaConHora(alerta.ventanaDesde)} a {fechaConHora(alerta.ventanaHasta)}
        {alerta.ipHashCorto && ` · red ${alerta.ipHashCorto}`}
      </p>
      {alerta.nota && <p className="text-[0.875rem] text-tinta-2 [overflow-wrap:anywhere]">Nota: {alerta.nota}</p>}
      <Link
        href={`/admin/alertas/${alerta.id}`}
        className="presionable mt-auto inline-flex h-12 items-center justify-center self-start rounded-full bg-monte px-5 font-semibold text-white hover:bg-monte-2"
      >
        {abierta ? "Revisar votos" : "Ver detalle"}
        <span className="sr-only">: {tipo.etiqueta}</span>
      </Link>
    </article>
  );
}
