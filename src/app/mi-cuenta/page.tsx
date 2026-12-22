import type { Metadata } from "next";
import { Suspense } from "react";
import { Contenedor } from "@/components/ui/Varios";
import { requerirUsuario } from "@/lib/auth";
import { obtenerCategorias } from "@/lib/datos/categorias";
import { obtenerMisLugaresResponsable, obtenerMisSolicitudes } from "@/lib/datos/reclamos";
import { obtenerMisLugares, obtenerMisVotos } from "@/lib/datos/usuario";
import { PanelCuenta } from "./PanelCuenta";

export const metadata: Metadata = { title: "Mis votos y propuestas", robots: { index: false } };

export default function PaginaMiCuenta() {
  return (
    <Suspense fallback={<EsqueletoCuenta />}>
      <ContenidoCuenta />
    </Suspense>
  );
}

// Datos de la sesión (cookies): por eso va dentro de <Suspense>. Sin sesión, manda a /ingresar.
async function ContenidoCuenta() {
  const usuario = await requerirUsuario("/mi-cuenta");
  const [votos, lugares, categorias, responsable, solicitudes] = await Promise.all([
    obtenerMisVotos(),
    obtenerMisLugares(),
    obtenerCategorias(),
    obtenerMisLugaresResponsable(),
    obtenerMisSolicitudes(),
  ]);
  return (
    <PanelCuenta
      usuario={usuario}
      votos={votos ?? []}
      lugares={lugares ?? []}
      totalCategorias={categorias.length}
      responsable={responsable}
      solicitudes={solicitudes}
    />
  );
}

function EsqueletoCuenta() {
  return (
    <main className="flex-1 pb-16" aria-busy="true" aria-label="Cargando tu cuenta">
      <Contenedor className="max-w-[720px] pt-8">
        <h1 className="text-[1.75rem] sm:text-[2.25rem]">Mis votos y propuestas</h1>
        <div className="esqueleto mt-6 h-40 rounded-tarjeta" />
      </Contenedor>
    </main>
  );
}
