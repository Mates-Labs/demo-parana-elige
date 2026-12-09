// Ingreso: un solo botón, "Continuar con Google" (y, solo en desarrollo con base local, un ingreso por email).

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BotonGoogle } from "@/components/auth/BotonGoogle";
import { FormularioIngresoDev } from "@/components/auth/FormularioIngresoDev";
import { Contenedor } from "@/components/ui/Varios";
import { obtenerUsuarioActual } from "@/lib/auth";
import { ingresoDevHabilitado } from "@/lib/ingreso-dev";
import { rutaSegura } from "@/lib/rutas";
import { supabaseConfigurado } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Ingresar", robots: { index: false } };

export default function PaginaIngresar({ searchParams }: PageProps<"/ingresar">) {
  return (
    <main className="flex-1 pb-16">
      <Contenedor className="max-w-[440px] pt-10 sm:pt-16">
        <h1 className="text-[1.75rem]">Ingresá a Paraná Elige</h1>
        <p className="mt-2 text-musgo">Un voto por categoría, y lo podés cambiar cuando quieras.</p>
        <div className="mt-6">
          {/* Lee la URL y la sesión: por eso va dentro de <Suspense>. */}
          <Suspense fallback={<div className="esqueleto h-14 rounded-full" />}>
            <ContenidoIngreso searchParams={searchParams} />
          </Suspense>
        </div>
      </Contenedor>
    </main>
  );
}

async function ContenidoIngreso({ searchParams }: { searchParams: PageProps<"/ingresar">["searchParams"] }) {
  const parametros = await searchParams;
  const siguiente = rutaSegura(typeof parametros.siguiente === "string" ? parametros.siguiente : null);
  const huboError = parametros.error === "1";

  if (!supabaseConfigurado()) {
    return (
      <p role="status" className="rounded-tarjeta border border-linea bg-hoja px-5 py-4 text-musgo">
        El ingreso no está disponible en este momento. Volvé a intentar en un rato.
      </p>
    );
  }

  const usuario = await obtenerUsuarioActual();
  if (usuario) {
    return (
      <p className="rounded-tarjeta border border-linea bg-hoja px-5 py-4">
        Ya ingresaste como <strong>{usuario.nombre}</strong>.{" "}
        <Link href={siguiente} className="font-bold text-lapacho-oscuro underline underline-offset-4">
          Seguir
        </Link>
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {huboError && (
        <p role="alert" className="rounded-medio bg-error-claro p-3 text-[0.9375rem] font-semibold text-error">
          No se pudo iniciar sesión con Google. Probá de nuevo.
        </p>
      )}
      <BotonGoogle siguiente={siguiente} />
      {ingresoDevHabilitado() && <FormularioIngresoDev siguiente={siguiente} />}
    </div>
  );
}
