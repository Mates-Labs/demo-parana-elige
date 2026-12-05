"use client";

// Botón "Continuar con Google". Inicia el flujo OAuth de Supabase y, al volver,
// /auth/callback crea la sesión y redirige a `siguiente`.

import { useState } from "react";
import { Icono, LogoGoogle } from "@/components/ui/Icono";
import { crearClienteNavegador } from "@/lib/supabase/navegador";

export function BotonGoogle({ siguiente = "/" }: { siguiente?: string }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function entrar() {
    setCargando(true);
    setError(null);
    try {
      const supabase = crearClienteNavegador();
      const vuelta = new URL("/auth/callback", window.location.origin);
      vuelta.searchParams.set("siguiente", siguiente);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: vuelta.toString(),
          // Siempre deja elegir cuenta (útil en celulares compartidos).
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
      // Si salió bien, el navegador ya se está yendo a Google.
    } catch {
      setError("No se pudo abrir Google. Revisá tu conexión y probá de nuevo.");
      setCargando(false);
    }
  }

  return (
    <div className="flex flex-col items-stretch gap-3">
      <BotonGoogleVisual onClick={entrar} cargando={cargando} />
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
          <Icono nombre="alerta" className="mt-0.5 size-5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

/** Sólo el aspecto del botón (también lo usa el modal de ingreso de la demo). */
export function BotonGoogleVisual({
  onClick,
  cargando = false,
  href,
}: {
  onClick?: () => void;
  cargando?: boolean;
  href?: string;
}) {
  const clases =
    "presionable flex h-14 w-full items-center justify-center gap-3 rounded-full bg-white px-6 text-[1.0625rem] font-semibold text-monte shadow-suave ring-1 ring-inset ring-linea-2 hover:ring-monte disabled:cursor-progress";
  const contenido = (
    <>
      {cargando ? (
        <span className="size-5 animate-girar rounded-full border-[3px] border-monte border-r-transparent" aria-hidden="true" />
      ) : (
        <LogoGoogle className="size-5" />
      )}
      {cargando ? "Abriendo Google…" : "Continuar con Google"}
    </>
  );
  if (href) {
    return (
      <a href={href} className={clases}>
        {contenido}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={cargando} className={clases}>
      {contenido}
    </button>
  );
}
