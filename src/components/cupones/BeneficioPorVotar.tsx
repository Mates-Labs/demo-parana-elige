"use client";

// Etiqueta "Beneficio por votar" con sus condiciones en un panel desplegable. Solo se pinta si el lugar
// tiene un beneficio que HOY se entrega (obtenerCuponesActivos). Ley 24.240: se muestra quién lo ofrece,
// condiciones, vigencia, cantidad que queda, que no se canjea por dinero y qué hacer si no lo cumplen.

import { ChevronDown, Ticket } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { cuponSeEntrega, CUENTA_MIN_HORAS_CUPON, CUPONES_POR_SEMANA } from "@/lib/cupones";
import { useAhora } from "@/lib/cliente/useAhora";
import { formatearNumero } from "@/lib/visual";
import type { CuponPublico } from "@/lib/tipos";
import { fechaLarga } from "./formato";

export function DetalleBeneficio({ cupon, lugarNombre }: { cupon: CuponPublico; lugarNombre: string }) {
  return (
    <div className="flex flex-col gap-2.5 text-[0.9375rem] leading-snug">
      <p className="font-bold">{cupon.titulo}</p>
      <p className="whitespace-pre-line text-monte [overflow-wrap:anywhere]">{cupon.condiciones}</p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-musgo">
        <dt className="font-bold text-monte">Lo ofrece</dt>
        <dd className="[overflow-wrap:anywhere]">{lugarNombre}</dd>
        <dt className="font-bold text-monte">Se entrega hasta</dt>
        <dd>{fechaLarga(cupon.hasta)}</dd>
        <dt className="font-bold text-monte">Se puede usar hasta</dt>
        <dd>{fechaLarga(cupon.canjeHasta)}</dd>
        <dt className="font-bold text-monte">Quedan</dt>
        <dd className="num">
          {formatearNumero(cupon.restantes)} de {formatearNumero(cupon.tope)}
        </dd>
      </dl>
      <ul className="list-disc space-y-1 pl-5 text-musgo marker:text-musgo-2">
        <li>Lo recibe quien vota a este lugar mientras haya cupos. Un código por persona.</li>
        <li>
          Hace falta una cuenta con más de {CUENTA_MIN_HORAS_CUPON} horas. Máximo {CUPONES_POR_SEMANA} beneficios cada 7 días.
        </li>
        <li>No se canjea por dinero.</li>
        <li>
          El beneficio lo ofrece y lo cumple el local; Paraná Elige no lo garantiza. Si no te lo respetan,{" "}
          <Link href="/contacto" className="font-bold text-lapacho-oscuro underline underline-offset-2">
            escribinos
          </Link>
          .
        </li>
      </ul>
    </div>
  );
}

export function BeneficioPorVotar({
  cupon,
  lugarNombre,
  className = "",
  abiertoInicial = false,
  vistaPrevia = false,
}: {
  cupon: CuponPublico;
  lugarNombre: string;
  className?: string;
  abiertoInicial?: boolean;
  /** Panel de admin: se muestra aunque las fechas no estén vigentes. */
  vistaPrevia?: boolean;
}) {
  const [abierto, setAbierto] = useState(abiertoInicial);
  const id = useId();
  const ahora = useAhora();
  // En el servidor y al hidratar `ahora` es null: se pinta igual. Si ya venció, desaparece al montar.
  if (!vistaPrevia && ahora && !cuponSeEntrega(cupon, ahora)) return null;

  return (
    <div className={`relative z-10 ${className}`}>
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={id}
        onClick={() => setAbierto((v) => !v)}
        className="presionable group inline-flex max-w-full min-h-11 items-center rounded-full text-left"
      >
        <span className="inline-flex max-w-full items-start gap-2 rounded-[0.875rem] bg-lapacho-claro px-3 py-1.5 text-[0.8125rem] leading-tight text-lapacho-oscuro transition-colors group-hover:bg-durazno-2">
          <Ticket className="mt-px size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-bold">Beneficio por votar</span>
              <span className="num font-semibold">
                <span className="sr-only">. </span>quedan {formatearNumero(cupon.restantes)} de {formatearNumero(cupon.tope)}
              </span>
            </span>
            <span className="mt-0.5 block font-semibold [overflow-wrap:anywhere]">
              <span className="sr-only">: </span>
              {cupon.titulo}
            </span>
          </span>
          <ChevronDown className={`mt-px size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${abierto ? "rotate-180" : ""}`} aria-hidden="true" />
        </span>
      </button>
      {abierto && (
        <div
          id={id}
          className="mt-1 rounded-medio border border-lapacho/25 bg-hoja p-3.5 motion-safe:animate-[aparecer_200ms_var(--ease-salida)]"
        >
          <DetalleBeneficio cupon={cupon} lugarNombre={lugarNombre} />
        </div>
      )}
    </div>
  );
}
