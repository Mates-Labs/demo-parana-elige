// "Mis beneficios": códigos de los beneficios por votar. Lee la sesión: va dentro de <Suspense>.

import { Ticket } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CodigoCupon } from "@/components/cupones/CodigoCupon";
import { fechaLarga } from "@/components/cupones/formato";
import { Etiqueta, type TonoEtiqueta } from "@/components/ui/Etiqueta";
import { obtenerMisCupones } from "@/lib/datos/cupones";
import type { EstadoCodigoCupon, MiCupon } from "@/lib/tipos";

const ESTADOS: Record<EstadoCodigoCupon, { texto: string; tono: TonoEtiqueta }> = {
  vigente: { texto: "Para usar", tono: "isla" },
  usado: { texto: "Usado", tono: "neutro" },
  vencido: { texto: "Vencido", tono: "neutro" },
  suspendido: { texto: "Suspendido", tono: "aviso" },
  anulado: { texto: "Anulado", tono: "error" },
};

export function SeccionBeneficios() {
  return (
    <section aria-labelledby="mis-beneficios" className="mt-10 scroll-mt-24">
      <h2 id="mis-beneficios" className="text-[1.25rem]">
        Mis beneficios
      </h2>
      <p className="mt-0.5 text-[0.9375rem] text-musgo">Los códigos que recibiste por votar. Solo vos los ves.</p>
      <Suspense fallback={<div className="esqueleto mt-3 h-36 rounded-tarjeta" aria-busy="true" aria-label="Cargando tus beneficios" />}>
        <Contenido />
      </Suspense>
    </section>
  );
}

async function Contenido() {
  const cupones = await obtenerMisCupones();
  if (cupones.length === 0) {
    return (
      <div className="mt-3 flex items-start gap-3 rounded-tarjeta border border-linea bg-hoja px-5 py-6">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cal-2 text-musgo">
          <Ticket className="size-[1.125rem]" aria-hidden="true" />
        </span>
        <div>
          <p className="font-bold">Todavía no tenés beneficios.</p>
          <p className="mt-1 text-musgo">
            Si votás a un lugar con la etiqueta “Beneficio por votar”, el código aparece acá.{" "}
            <Link href="/categorias" className="inline-flex min-h-11 items-center font-bold text-lapacho-oscuro underline underline-offset-2">
              Ver rankings
            </Link>
          </p>
        </div>
      </div>
    );
  }
  return (
    <ul className="mt-3 flex flex-col gap-3">
      {cupones.map((c) => (
        <li key={c.codigo}>
          <Beneficio cupon={c} />
        </li>
      ))}
    </ul>
  );
}

function Beneficio({ cupon: c }: { cupon: MiCupon }) {
  const estado = ESTADOS[c.estado];
  const apagado = c.estado !== "vigente";
  return (
    <article className={`rounded-tarjeta border bg-hoja p-4 sm:p-5 ${apagado ? "border-linea" : "border-lapacho/30"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 font-bold [overflow-wrap:anywhere]">
          {c.lugar.slug ? (
            <Link href={`/lugar/${c.lugar.slug}`} className="inline-flex min-h-11 items-center hover:underline hover:underline-offset-4">
              {c.lugar.nombre}
            </Link>
          ) : (
            "Lugar eliminado"
          )}
        </p>
        <Etiqueta tono={estado.tono}>{estado.texto}</Etiqueta>
      </div>
      <p className="mt-1 text-[0.9375rem] [overflow-wrap:anywhere]">{c.titulo}</p>
      <CodigoCupon codigo={c.codigo} apagado={apagado} className="mt-3" />
      <p className="mt-3 text-[0.875rem] text-musgo">
        {c.estado === "usado" && c.usadoEn
          ? `Lo usaste el ${fechaLarga(c.usadoEn)}.`
          : c.estado === "vencido"
            ? `Venció el ${fechaLarga(c.canjeHasta)}.`
            : c.estado === "suspendido"
              ? "Este código está suspendido mientras se revisa tu voto por actividad sospechosa. Si se confirma que es válido, se reactiva solo."
              : c.estado === "anulado"
                ? "Este código ya no se puede usar."
                : `Válido hasta el ${fechaLarga(c.canjeHasta)}. No se canjea por dinero.`}
      </p>
      {c.estado === "suspendido" && (
        <Link href="/contacto" className="mt-1 inline-flex min-h-11 items-center text-[0.9375rem] font-bold text-lapacho-oscuro underline underline-offset-2">
          Reclamar la revisión
        </Link>
      )}
      <details className="group mt-1">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-[0.9375rem] font-bold text-monte marker:content-none [&::-webkit-details-marker]:hidden">
          <span className="underline underline-offset-4 group-open:no-underline">Ver condiciones</span>
        </summary>
        <p className="whitespace-pre-line pb-1 text-[0.9375rem] leading-snug [overflow-wrap:anywhere]">{c.condiciones}</p>
      </details>
    </article>
  );
}
