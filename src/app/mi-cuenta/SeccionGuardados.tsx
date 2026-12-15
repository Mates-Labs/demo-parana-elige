// "Quiero ir" en Mi cuenta. Lee las cookies de la sesión: va dentro de <Suspense>.

import { Suspense } from "react";
import { obtenerMisGuardados } from "@/lib/datos/guardados";
import { ListaGuardados } from "./ListaGuardados";

export function SeccionGuardados() {
  return (
    <section aria-labelledby="mis-guardados" className="mt-10">
      <h2 id="mis-guardados" className="text-[1.25rem]">
        Quiero ir
      </h2>
      <p className="mt-0.5 text-[0.9375rem] text-musgo">Lugares que guardaste para visitar. Solo vos los ves.</p>
      <Suspense fallback={<div className="esqueleto mt-3 h-28 rounded-tarjeta" aria-busy="true" aria-label="Cargando tus lugares guardados" />}>
        <Contenido />
      </Suspense>
    </section>
  );
}

async function Contenido() {
  const guardados = await obtenerMisGuardados();
  return <ListaGuardados inicial={guardados} />;
}
