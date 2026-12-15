// Detalle de una alerta: votos con sus señales, anulación (reversible) y lotes de esta alerta.

import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Aviso, EstadoVacio } from "@/components/ui/Varios";
import { fechaConHora } from "@/components/cupones/formato";
import { esUuid } from "@/lib/acciones/comun";
import { obtenerAlertaAdmin } from "@/lib/datos/admin";
import { obtenerLotesAnulacion, obtenerVotosDeAlerta } from "@/lib/datos/antifraude";
import { PUNTOS_SENAL, type Senal } from "@/lib/tipos";
import { MENSAJE_ERROR_CARGA } from "../../_ui/Pestanas";
import { SENALES, cantidadTexto, tipoAlerta } from "../textos";
import { RevisionVotos } from "./RevisionVotos";

export const metadata: Metadata = { title: "Revisar alerta" };

export default function PaginaAlerta({ params }: PageProps<"/admin/alertas/[id]">) {
  return (
    <>
      <Link href="/admin/alertas" className="-ml-2 inline-flex h-11 items-center gap-1 self-start rounded-full pr-3 pl-1.5 text-[0.9375rem] text-tinta-2 hover:bg-niebla-2 hover:text-monte">
        <ChevronLeft className="size-[1.125rem]" aria-hidden="true" />
        Alertas de votos
      </Link>
      <Suspense fallback={<EsqueletoAlerta />}>
        <Contenido params={params} />
      </Suspense>
    </>
  );
}

function EsqueletoAlerta() {
  return (
    <div aria-busy="true" aria-label="Cargando la alerta" className="flex flex-col gap-4">
      <div className="esqueleto h-10 w-80 max-w-full rounded-full" />
      <div className="esqueleto h-24 rounded-tarjeta" />
      <div className="esqueleto h-80 rounded-tarjeta" />
    </div>
  );
}

async function Contenido({ params }: { params: PageProps<"/admin/alertas/[id]">["params"] }) {
  const { id } = await params;
  if (!esUuid(id)) notFound();
  const [alerta, votos, lotes] = await Promise.all([obtenerAlertaAdmin(id), obtenerVotosDeAlerta(id), obtenerLotesAnulacion()]);
  if (alerta === undefined) notFound();
  if (alerta === null) {
    return (
      <Aviso tono="error">
        {MENSAJE_ERROR_CARGA}{" "}
        <Link href={`/admin/alertas/${id}`} className="inline-flex min-h-11 items-center font-bold underline underline-offset-2">
          Reintentar
        </Link>
      </Aviso>
    );
  }

  const tipo = tipoAlerta(alerta.tipo);
  const abierta = alerta.estado === "abierta";
  const lotesAlerta = (lotes ?? []).filter((l) => l.alertaId === alerta.id);
  const senalesUsadas = [...new Set((votos ?? []).flatMap((v) => v.senales))] as Senal[];

  return (
    <>
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Etiqueta tono={abierta ? "aviso" : "neutro"}>{abierta ? "Abierta" : alerta.estado === "revisada" ? "Revisada" : "Descartada"}</Etiqueta>
          <span className="num font-titulo text-[1.25rem] font-bold">{cantidadTexto(alerta.tipo, alerta.cantidad)}</span>
        </div>
        <h1 className="text-[1.75rem] font-extrabold sm:text-[2.25rem]">{tipo.etiqueta}</h1>
        <p className="max-w-[60ch] text-tinta-2">{tipo.explicacion}</p>
        <p className="[overflow-wrap:anywhere]">
          {alerta.lugar ? (
            <Link href={`/lugar/${alerta.lugar.slug}`} target="_blank" className="font-semibold hover:underline">
              {alerta.lugar.nombre}
              <span className="sr-only"> (se abre en otra pestaña)</span>
            </Link>
          ) : (
            <span className="font-semibold">Varios lugares</span>
          )}
          {alerta.categoria && <span className="text-tinta-2"> en {alerta.categoria.nombre}</span>}
        </p>
        <p className="num text-[0.875rem] text-tinta-2">
          Ventana: {fechaConHora(alerta.ventanaDesde)} a {fechaConHora(alerta.ventanaHasta)}
          {alerta.ipHashCorto && ` · red ${alerta.ipHashCorto}`}
        </p>
        {alerta.nota && <p className="text-[0.9375rem] text-tinta-2 [overflow-wrap:anywhere]">Nota: {alerta.nota}</p>}
      </header>

      {votos === null ? (
        <Aviso tono="error">
          No se pudieron cargar los votos de esta alerta. Revisá que la migración 21 esté aplicada; el detalle está en el log del servidor.{" "}
          <Link href={`/admin/alertas/${id}`} className="inline-flex min-h-11 items-center font-bold underline underline-offset-2">
            Reintentar
          </Link>
        </Aviso>
      ) : votos.length === 0 ? (
        <>
          <EstadoVacio titulo="Esta alerta no abarca votos">
            Los votos pudieron haberse borrado por una baja de cuenta. Si ya no hace falta, descartala para sacarla de la cola.
          </EstadoVacio>
          <RevisionVotos alertaId={alerta.id} abierta={abierta} votos={[]} lotes={lotesAlerta} />
        </>
      ) : (
        <>
          <section aria-labelledby="senales" className="rounded-tarjeta border border-linea bg-hoja p-4 sm:p-5">
            <h2 id="senales" className="font-sans text-[1.0625rem] font-bold">
              Cómo se calculan los puntos
            </h2>
            <p className="mt-1 max-w-[62ch] text-[0.9375rem] text-tinta-2">
              Cada voto suma puntos por las señales que cumple. Los que alcanzan el umbral de revisión (se configura en los ajustes antifraude) vienen preseleccionados, pero decidís vos: es una pista, no una prueba.
            </p>
            <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {(Object.keys(SENALES) as Senal[])
                .filter((s) => senalesUsadas.includes(s))
                .map((s) => (
                  <div key={s}>
                    <dt className="text-[0.9375rem] font-bold">
                      {SENALES[s].etiqueta} <span className="num font-normal text-tinta-2">({PUNTOS_SENAL[s] === 0 ? "sin puntos" : `+${PUNTOS_SENAL[s]}`})</span>
                    </dt>
                    <dd className="text-[0.875rem] text-tinta-2">{SENALES[s].explicacion}</dd>
                  </div>
                ))}
            </dl>
          </section>
          <RevisionVotos alertaId={alerta.id} abierta={abierta} votos={votos} lotes={lotesAlerta} />
        </>
      )}
    </>
  );
}
