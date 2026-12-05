"use client";

// Botón "Continuar con Google" según las pautas de marca de Google (fondo
// blanco, borde #747775, logo "G" a color, Roboto Medium). En modo simulación
// inicia una sesión de prueba; el real es src/components/auth/BotonGoogle.tsx.

import { LogoGoogle } from "@/components/ui/Icono";

export function BotonGoogleSim({ onClick, cargando = false }: { onClick: () => void; cargando?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-busy={cargando || undefined}
      className="presionable flex h-12 w-full items-center justify-center gap-3 rounded-full border border-[#747775] bg-white px-5 font-[family-name:var(--font-google)] text-[0.9375rem] font-medium text-[#1f1f1f] hover:bg-[#f7f8f8] aria-busy:cursor-progress"
    >
      {cargando ? (
        <span className="size-5 animate-girar rounded-full border-2 border-[#1f1f1f] border-r-transparent" aria-hidden="true" />
      ) : (
        <LogoGoogle className="size-5" />
      )}
      {cargando ? "Conectando…" : "Continuar con Google"}
    </button>
  );
}
