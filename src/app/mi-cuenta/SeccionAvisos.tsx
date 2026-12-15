// Preferencia de avisos por correo. Lee las cookies de la sesión: va dentro de <Suspense>.
// Si la preferencia todavía no existe en la base (migración sin aplicar) no muestra nada.

import { Suspense } from "react";
import { obtenerMisAvisos } from "@/lib/datos/avisos";
import { AvisosCorreo } from "./AvisosCorreo";

export function SeccionAvisos({ email }: { email: string }) {
  return (
    <Suspense fallback={null}>
      <Contenido email={email} />
    </Suspense>
  );
}

async function Contenido({ email }: { email: string }) {
  const avisos = await obtenerMisAvisos();
  if (!avisos) return null;
  return (
    <section aria-labelledby="mis-avisos" className="mt-12">
      <h2 id="mis-avisos" className="text-[1.25rem]">
        Avisos
      </h2>
      <AvisosCorreo inicial={avisos.activos} email={email} />
    </section>
  );
}
