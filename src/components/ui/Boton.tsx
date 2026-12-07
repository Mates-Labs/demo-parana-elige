// Botón del sistema. Si recibe `href` se dibuja como link.
//
// Variantes:
//   primario → lapacho: la acción principal de cada pantalla (votar, proponer)
//   monte    → acciones fuertes secundarias (iniciar sesión, explorar)
//   contorno → alternativas
//   suave    → acciones discretas dentro de tarjetas
//   claro    → sobre fotos o fondos oscuros
// "Trabajando" no es "deshabilitado": con `cargando` el botón queda a opacidad
// completa, con spinner, y mantiene su ancho.

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icono, type NombreIcono } from "./Icono";

export type VarianteBoton = "primario" | "monte" | "contorno" | "suave" | "claro" | "peligro";
export type TamanoBoton = "chico" | "medio" | "grande";

const VARIANTES: Record<VarianteBoton, string> = {
  primario:
    "bg-lapacho text-white shadow-[0_1px_0_rgb(255_255_255/0.25)_inset,0_8px_20px_-10px_rgb(242_100_34/0.6)] hover:bg-lapacho-hover",
  monte: "bg-monte text-white hover:bg-monte-2",
  contorno: "bg-transparent text-monte ring-[1.5px] ring-inset ring-monte/25 hover:ring-monte hover:bg-hoja",
  suave: "bg-niebla-2 text-monte hover:bg-linea",
  claro: "bg-white/95 text-monte hover:bg-white shadow-suave",
  peligro: "bg-error text-white hover:bg-[#931f18]",
};

const TAMANOS: Record<TamanoBoton, string> = {
  chico: "h-10 px-4 text-[0.9375rem] gap-1.5",
  medio: "h-12 px-5 text-[1rem] gap-2",
  grande: "h-14 px-7 text-[1.0625rem] gap-2.5",
};

export function clasesBoton(variante: VarianteBoton = "primario", tamano: TamanoBoton = "medio") {
  return [
    "presionable relative inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold whitespace-nowrap",
    "disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:opacity-45",
    "aria-busy:cursor-progress aria-busy:opacity-100",
    VARIANTES[variante],
    TAMANOS[tamano],
  ].join(" ");
}

type PropsComunes = {
  variante?: VarianteBoton;
  tamano?: TamanoBoton;
  icono?: NombreIcono;
  iconoFinal?: NombreIcono;
  cargando?: boolean;
  children: ReactNode;
  className?: string;
};

type PropsBoton = PropsComunes & Omit<ComponentProps<"button">, "children" | "className">;
type PropsLink = PropsComunes & { href: string } & Omit<ComponentProps<typeof Link>, "children" | "className" | "href">;

export function Spinner({ className = "size-[1.1em]" }: { className?: string }) {
  return (
    <span
      className={`inline-block animate-girar rounded-full border-[2.5px] border-current border-r-transparent ${className}`}
      aria-hidden="true"
    />
  );
}

function Contenido({ icono, iconoFinal, cargando, children }: PropsComunes) {
  return (
    <>
      {cargando ? <Spinner /> : icono && <Icono nombre={icono} className="size-[1.15em]" />}
      {children}
      {iconoFinal && <Icono nombre={iconoFinal} className="size-[1.15em]" />}
    </>
  );
}

export function Boton(props: PropsBoton | PropsLink) {
  const { variante, tamano, icono, iconoFinal, cargando, children, className = "", ...resto } = props;
  const clases = `${clasesBoton(variante, tamano)} ${className}`;

  if ("href" in resto && resto.href !== undefined) {
    const { href, ...linkResto } = resto as { href: string } & Omit<ComponentProps<typeof Link>, "href">;
    return (
      <Link href={href} className={clases} {...linkResto}>
        <Contenido icono={icono} iconoFinal={iconoFinal}>
          {children}
        </Contenido>
      </Link>
    );
  }

  const { onClick, ...botonResto } = resto as Omit<ComponentProps<"button">, "children" | "className">;
  return (
    <button
      type="button"
      className={clases}
      aria-busy={cargando || undefined}
      {...botonResto}
      // Mientras trabaja, ignora clicks repetidos sin verse deshabilitado.
      onClick={cargando ? (e) => e.preventDefault() : onClick}
    >
      <Contenido icono={icono} iconoFinal={iconoFinal} cargando={cargando}>
        {children}
      </Contenido>
    </button>
  );
}
