// Contenido de la pantalla / modal de ingreso: marca, ilustración chica,
// por qué pedimos cuenta y el botón de Google (que recibe como hijo).

import Link from "next/link";
import type { ReactNode } from "react";
import { IlustracionUrna } from "@/components/ilustraciones/Pequenas";
import { Icono } from "@/components/ui/Icono";

export function PanelIngreso({
  titulo = "Iniciá sesión para votar",
  children,
}: {
  titulo?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <IlustracionUrna className="h-auto w-40" />
      <div className="flex flex-col gap-2">
        <h2 className="text-[1.75rem] leading-tight font-black">{titulo}</h2>
        <p className="mx-auto max-w-[34ch] text-gris">
          Con tu cuenta de Google nos aseguramos de que cada persona vote una sola vez por categoría.
        </p>
      </div>
      <ul className="flex w-full flex-col gap-2 rounded-tarjeta bg-white p-4 text-left text-[0.9375rem] ring-1 ring-linea">
        {[
          "No publicamos nada en tu nombre.",
          "Tu email no se muestra en ningún lado.",
          "Podés cambiar tu voto mientras dure la temporada.",
        ].map((texto) => (
          <li key={texto} className="flex items-start gap-2.5">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-verde-claro text-verde-oscuro">
              <Icono nombre="check" className="size-3.5" />
            </span>
            {texto}
          </li>
        ))}
      </ul>
      <div className="w-full">{children}</div>
      <p className="text-[0.8125rem] text-gris">
        Al continuar aceptás la{" "}
        <Link href="/privacidad" className="font-semibold text-marino underline underline-offset-2">
          política de privacidad
        </Link>
        .
      </p>
    </div>
  );
}
