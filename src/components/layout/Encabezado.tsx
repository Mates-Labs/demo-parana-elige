// Encabezado: logo, navegación (en escritorio) y acceso a la cuenta.
// La parte de la sesión va en <Suspense> para no frenar el resto de la página.

import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "./Logo";
import { MenuUsuario } from "./MenuUsuario";
import { NavEscritorio } from "./NavEscritorio";

export function Encabezado() {
  return (
    <header className="sticky top-0 z-30 border-b border-linea/70 bg-crema/95 backdrop-blur-[2px] supports-[backdrop-filter]:bg-crema/90">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:h-[4.5rem] lg:px-8">
        <Link href="/" aria-label="Lo Mejor de Paraná, ir al inicio" className="shrink-0 rounded-medio">
          <Logo />
        </Link>

        {/* usePathname puede suspender en rutas con parámetros desconocidos. */}
        <Suspense fallback={<div className="hidden flex-1 lg:block" />}>
          <NavEscritorio />
        </Suspense>

        <Suspense fallback={<div className="h-10 w-28 rounded-full bg-arena lg:h-11 lg:w-36" />}>
          <MenuUsuario />
        </Suspense>
      </div>
    </header>
  );
}
