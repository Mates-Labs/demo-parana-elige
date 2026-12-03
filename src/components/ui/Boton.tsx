// Botón del sistema. Si recibe `href` se dibuja como link.
//
// Variantes:
//   primario → naranja: la acción principal de cada pantalla (votar, proponer)
//   marino   → acciones fuertes secundarias (iniciar sesión, explorar)
//   contorno → acciones alternativas
//   suave    → acciones discretas dentro de tarjetas
// El texto del primario es de 19px o más: con ese tamaño el naranja con texto
// blanco cumple el contraste para texto grande.

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icono, type NombreIcono } from "./Icono";

type Variante = "primario" | "marino" | "contorno" | "suave";
type Tamano = "chico" | "medio" | "grande";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-naranja-accion text-white hover:bg-naranja-hover",
  marino: "bg-marino text-white hover:bg-marino-suave",
  contorno: "border-2 border-marino text-marino hover:bg-marino hover:text-white",
  suave: "bg-arena text-marino hover:bg-arena-oscura",
};

const TAMANOS: Record<Tamano, string> = {
  chico: "h-10 px-4 text-[0.9375rem] gap-1.5",
  medio: "h-12 px-5 text-[1.1875rem] gap-2",
  grande: "h-14 px-7 text-[1.1875rem] gap-2.5",
};

export function clasesBoton(variante: Variante = "primario", tamano: Tamano = "medio") {
  return [
    "inline-flex shrink-0 items-center justify-center rounded-full font-bold whitespace-nowrap",
    "transition-[background-color,color,transform] duration-150 active:translate-y-px",
    "disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:opacity-45",
    VARIANTES[variante],
    // El primario nunca va en tamaño chico (ver nota de contraste arriba).
    TAMANOS[variante === "primario" && tamano === "chico" ? "medio" : tamano],
  ].join(" ");
}

type PropsComunes = {
  variante?: Variante;
  tamano?: Tamano;
  icono?: NombreIcono;
  iconoFinal?: NombreIcono;
  cargando?: boolean;
  children: ReactNode;
  className?: string;
};

type PropsBoton = PropsComunes & Omit<ComponentProps<"button">, "children" | "className">;
type PropsLink = PropsComunes & { href: string } & Omit<ComponentProps<typeof Link>, "children" | "className" | "href">;

function Contenido({ icono, iconoFinal, cargando, children }: PropsComunes) {
  return (
    <>
      {cargando ? (
        <span className="size-5 animate-spin rounded-full border-[3px] border-current border-r-transparent" aria-hidden="true" />
      ) : (
        icono && <Icono nombre={icono} className="size-5" />
      )}
      {children}
      {iconoFinal && <Icono nombre={iconoFinal} className="size-5" />}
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

  const botonResto = resto as Omit<ComponentProps<"button">, "children" | "className">;
  return (
    <button
      type="button"
      className={clases}
      aria-busy={cargando || undefined}
      {...botonResto}
      disabled={botonResto.disabled || cargando}
    >
      <Contenido icono={icono} iconoFinal={iconoFinal} cargando={cargando}>
        {children}
      </Contenido>
    </button>
  );
}
