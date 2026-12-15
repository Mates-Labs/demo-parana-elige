// "Tus datos": descarga y baja de la cuenta (Ley 25.326, acceso y supresión).

import { Suspense } from "react";
import type { UsuarioActual } from "@/lib/auth";
import { obtenerResumenEliminacion } from "@/lib/datos/cuenta";
import { DescargarDatos } from "./DescargarDatos";
import { ZonaEliminar } from "./ZonaEliminar";

export function SeccionDatos({ usuario }: { usuario: UsuarioActual }) {
  return (
    <section id="tus-datos" aria-labelledby="tus-datos-t" className="mt-12 scroll-mt-28">
      <h2 id="tus-datos-t" className="text-[1.25rem]">
        Tus datos
      </h2>
      <div className="mt-3 divide-y divide-linea rounded-tarjeta border border-linea bg-hoja">
        <DescargarDatos />
        <Suspense fallback={<EsqueletoBaja />}>
          <BajaConResumen usuario={usuario} />
        </Suspense>
      </div>
    </section>
  );
}

// El resumen depende de la sesión (cookies): por eso va dentro de <Suspense>.
async function BajaConResumen({ usuario }: { usuario: UsuarioActual }) {
  const resumen = await obtenerResumenEliminacion();
  const bloqueo = resumen?.bloqueo ?? (usuario.esAdmin ? "es_admin" : usuario.baneado ? "cuenta_suspendida" : null);
  return <ZonaEliminar resumen={resumen} bloqueo={bloqueo} />;
}

function EsqueletoBaja() {
  return (
    <div className="px-4 py-5 sm:px-5" aria-busy="true" aria-label="Cargando la baja de cuenta">
      <div className="esqueleto h-5 w-40 rounded-chico" />
      <div className="esqueleto mt-3 h-11 w-52 rounded-full" />
    </div>
  );
}
