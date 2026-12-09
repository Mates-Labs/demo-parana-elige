"use client";

// Acceso a la cuenta. Sin sesión: "Ingresar". Con sesión: inicial en un
// círculo que abre un menú con "Mis votos" y "Cerrar sesión".

import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { LogoGoogle } from "@/components/ui/Icono";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { useParticipacion } from "@/components/participacion/Participacion";
import { useToast } from "@/components/ui/Toasts";

export function MenuCuenta() {
  const { sesion, listo, sinConfigurar, cerrarSesion } = useSesion();
  const { pedirIngreso } = useParticipacion();
  const router = useRouter();
  const toast = useToast();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  if (!listo) return <span className="block h-12 w-[7.5rem] sm:w-[10.5rem]" aria-hidden="true" />;
  if (sinConfigurar) return null;

  if (!sesion) {
    return (
      <button
        type="button"
        onClick={() => pedirIngreso()}
        className="presionable inline-flex h-12 items-center gap-1.5 rounded-full bg-monte pr-3 pl-2 text-[0.9375rem] min-[380px]:gap-2.5 min-[380px]:pr-4 font-bold text-white hover:bg-monte-2 sm:pr-6 sm:pl-3 sm:text-[1rem]"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-white">
          <LogoGoogle className="size-[1.125rem]" />
        </span>
        <span className="hidden sm:inline">Iniciar sesión</span>
        <span className="sm:hidden">Ingresar</span>
      </button>
    );
  }

  const inicial = sesion.nombre.charAt(0).toUpperCase();
  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        aria-haspopup="menu"
        aria-label={`Tu cuenta: ${sesion.nombre}`}
        className="presionable flex h-12 items-center gap-1 rounded-full border border-linea bg-hoja py-1 pr-2.5 pl-1 hover:border-linea-2"
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-lapacho text-[1rem] font-bold text-white">{inicial}</span>
        <ChevronDown className={`size-4 text-musgo transition-transform duration-150 ${abierto ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {abierto && (
        <div
          role="menu"
          className="absolute top-14 right-0 z-50 w-64 origin-top-right rounded-tarjeta border border-linea bg-hoja p-1.5 shadow-flotante motion-safe:animate-[aparecer_140ms_var(--ease-salida)]"
        >
          <div className="px-3 pt-2 pb-2.5">
            <p className="truncate font-bold">{sesion.nombre}</p>
            <p className="truncate text-[0.875rem] text-musgo">{sesion.email}</p>
          </div>
          <div className="my-1 h-px bg-linea" />
          <Link
            role="menuitem"
            href="/mi-cuenta"
            onClick={() => setAbierto(false)}
            className="flex h-11 items-center gap-2.5 rounded-medio px-3 hover:bg-cal"
          >
            <UserRound className="size-[1.125rem] text-musgo" aria-hidden="true" />
            Mis votos y propuestas
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={async () => {
              setAbierto(false);
              await cerrarSesion();
              toast.info("Cerraste la sesión.");
              router.refresh();
            }}
            className="flex h-11 w-full items-center gap-2.5 rounded-medio px-3 text-left hover:bg-cal"
          >
            <LogOut className="size-[1.125rem] text-musgo" aria-hidden="true" />
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}
