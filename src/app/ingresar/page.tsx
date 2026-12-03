// Página de ingreso: un solo botón, "Continuar con Google".
// (La lógica es la real de la Fase 1; sólo cambió el diseño.)

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BotonGoogle } from "@/components/auth/BotonGoogle";
import { PanelIngreso } from "@/components/auth/PanelIngreso";
import { Logo } from "@/components/layout/Logo";
import { Icono } from "@/components/ui/Icono";
import { clasesBoton } from "@/components/ui/Boton";
import { obtenerUsuarioActual } from "@/lib/auth";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { rutaSegura } from "@/lib/rutas";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  description: "Iniciá sesión con tu cuenta de Google para votar lo mejor de Paraná.",
};

export default function PaginaIngresar({ searchParams }: PageProps<"/ingresar">) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-md rounded-grande bg-crema p-6 sm:bg-white sm:p-10 sm:shadow-tarjeta sm:ring-1 sm:ring-linea">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <PanelIngreso>
          <Suspense fallback={<div className="esqueleto h-14 rounded-full" />}>
            <ContenidoIngreso searchParams={searchParams} />
          </Suspense>
        </PanelIngreso>
      </div>
    </main>
  );
}

// Lee la URL y la sesión: por eso va dentro de <Suspense>.
async function ContenidoIngreso({
  searchParams,
}: {
  searchParams: PageProps<"/ingresar">["searchParams"];
}) {
  const parametros = await searchParams;
  const siguiente = rutaSegura(
    typeof parametros.siguiente === "string" ? parametros.siguiente : null,
  );
  const huboError = parametros.error === "1";

  if (!supabaseConfigurado()) {
    return (
      <p className="flex items-start gap-2 rounded-medio bg-amarillo-claro p-3 text-left text-[0.9375rem] font-medium text-amarillo-oscuro">
        <Icono nombre="info" className="mt-0.5 size-5 shrink-0" />
        El ingreso todavía no está configurado. Seguí los pasos del README para conectar Supabase.
      </p>
    );
  }

  const usuario = await obtenerUsuarioActual();
  if (usuario) {
    return (
      <div className="flex flex-col items-center gap-4">
        <p className="text-[1.125rem] font-bold">Ya iniciaste sesión, {usuario.nombre.split(" ")[0]}.</p>
        <Link href={siguiente} className={clasesBoton("primario", "medio")}>
          Seguir
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {huboError && (
        <p role="alert" className="flex items-start gap-2 rounded-medio bg-error-claro p-3 text-left text-[0.9375rem] font-semibold text-error">
          <Icono nombre="alerta" className="mt-0.5 size-5 shrink-0" />
          No se pudo iniciar sesión con Google. Probá de nuevo.
        </p>
      )}
      <BotonGoogle siguiente={siguiente} />
    </div>
  );
}
