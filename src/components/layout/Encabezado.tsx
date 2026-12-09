"use client";

// Encabezado: logo a la izquierda, navegación centrada con píldora activa y la
// cuenta a la derecha. En el celular, los links van en un panel desplegable.

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Contenedor } from "@/components/ui/Varios";
import { Logo } from "./Logo";
import { MenuCuenta } from "./MenuCuenta";

const LINKS = [
  { href: "/", texto: "Inicio", activo: (p: string) => p === "/" },
  { href: "/categorias", texto: "Categorías", activo: (p: string) => p.startsWith("/categorias") || p.startsWith("/ranking") || p.startsWith("/lugar") },
  { href: "/mapa", texto: "Mapa", activo: (p: string) => p.startsWith("/mapa") },
  { href: "/proponer", texto: "Proponer un lugar", activo: (p: string) => p.startsWith("/proponer") },
  { href: "/sobre", texto: "Sobre el proyecto", activo: (p: string) => p.startsWith("/sobre") },
];

export function Encabezado() {
  const pathname = usePathname();
  // El panel móvil guarda en qué ruta se abrió: al navegar queda cerrado solo.
  const [abiertoEn, setAbiertoEn] = useState<string | null>(null);
  const abierto = abiertoEn === pathname;
  const setAbierto = (v: boolean | ((a: boolean) => boolean)) => setAbiertoEn((prev) => ((typeof v === "function" ? v(prev === pathname) : v) ? pathname : null));

  // Escape cierra el panel.
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbiertoEn(null);
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [abierto]);

  return (
    <header className="relative z-40 bg-cal">
      <Contenedor className="flex h-[4.5rem] items-center justify-between gap-2 border-b min-[380px]:gap-3 border-linea/70 lg:h-24">
        <Link href="/" aria-label="Paraná Elige, ir al inicio" className="-m-1 shrink-0 rounded-medio p-1">
          <Logo />
        </Link>

        <nav aria-label="Principal" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {LINKS.map((l) => {
              const activo = l.activo(pathname);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={activo ? "page" : undefined}
                    className={`flex h-11 items-center rounded-full px-5 text-[1rem] transition-colors duration-150 ${
                      activo ? "bg-monte font-bold text-white" : "text-monte hover:bg-durazno"
                    }`}
                  >
                    {l.texto}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-1.5 min-[380px]:gap-2">
          <MenuCuenta />
          <button
            type="button"
            onClick={() => setAbierto((a) => !a)}
            aria-expanded={abierto}
            aria-controls="menu-movil"
            aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
            className="presionable flex size-12 items-center justify-center rounded-full bg-durazno text-monte hover:bg-durazno-2 lg:hidden"
          >
            {abierto ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
          </button>
        </div>
      </Contenedor>

      {abierto && (
        <nav
          id="menu-movil"
          aria-label="Principal"
          className="absolute inset-x-0 top-full border-b border-linea bg-cal px-4 pt-2 pb-5 shadow-flotante motion-safe:animate-[aparecer_160ms_var(--ease-salida)] lg:hidden"
        >
          <ul className="mx-auto flex max-w-[1180px] flex-col gap-1.5">
            {LINKS.map((l) => {
              const activo = l.activo(pathname);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={activo ? "page" : undefined}
                    className={`flex min-h-14 items-center rounded-full px-6 text-[1.0625rem] ${activo ? "bg-monte font-bold text-white" : "bg-durazno/60 text-monte active:bg-durazno"}`}
                  >
                    {l.texto}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
  );
}
