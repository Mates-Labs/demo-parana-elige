// Panel admin: todo lo que cuelga de /admin exige rol admin.
// El proxy ya manda a /ingresar a quien no tiene sesión; acá se chequea el rol
// (a quien no es admin se le muestra un 404). Va dentro de <Suspense> porque lee
// la sesión (Cache Components).

import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Contenedor } from "@/components/ui/Varios";
import { requerirAdmin } from "@/lib/auth";
import { contarErroresNuevos } from "@/lib/datos/admin-errores";
import { NavAdmin } from "./_ui/NavAdmin";

export const metadata: Metadata = {
  title: { default: "Panel de administración", template: "%s · Admin · Lo Mejor de Paraná" },
  robots: { index: false, follow: false },
};

export default function LayoutAdmin({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      <GuardiaAdmin>{children}</GuardiaAdmin>
    </Suspense>
  );
}

async function GuardiaAdmin({ children }: { children: ReactNode }) {
  const [admin, erroresNuevos] = await Promise.all([requerirAdmin(), contarErroresNuevos()]);
  return (
    <div className="flex flex-1 flex-col pb-20">
      <div className="border-b border-linea bg-hoja">
        <Contenedor className="flex flex-col gap-3 pt-5 lg:flex-row lg:items-center lg:justify-between lg:pt-6">
          <div className="flex items-baseline gap-3">
            <p className="font-titulo text-[1.5rem] font-extrabold tracking-[-0.03em]">Panel</p>
            <p className="truncate text-[0.875rem] text-tinta-2">{admin.email}</p>
          </div>
          <NavAdmin erroresNuevos={erroresNuevos ?? 0} />
        </Contenedor>
      </div>
      <Contenedor className="flex flex-col gap-8 pt-6 lg:pt-10">{children}</Contenedor>
    </div>
  );
}

function EsqueletoAdmin() {
  return (
    <div aria-busy="true" className="pb-20">
      <div className="h-[7.5rem] border-b border-linea bg-hoja lg:h-[5.5rem]" />
      <Contenedor className="flex flex-col gap-4 pt-6 lg:pt-10">
        <div className="esqueleto h-10 w-72 rounded-full" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="esqueleto h-28 rounded-tarjeta" />
          ))}
        </div>
        <div className="esqueleto h-64 rounded-tarjeta" />
      </Contenedor>
    </div>
  );
}
