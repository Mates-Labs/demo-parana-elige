// Sección "Reseñas" de la ficha: resumen y lista públicos (cacheados) más la parte propia, que llega
// como `propia` (lee cookies, va dentro de <Suspense>).

import type { ReactNode } from "react";
import type { PaginaResenas } from "@/lib/cliente/useResenas";
import type { ResumenResenas } from "@/lib/resenas";
import { ProveedorResenaPropia } from "./ContextoResenaPropia";
import { ListaResenas } from "./ListaResenas";
import { ResumenRecomendacion } from "./ResumenRecomendacion";

export function SeccionResenas({
  slug,
  resumen,
  inicial,
  propia,
}: {
  slug: string;
  resumen: ResumenResenas;
  /** undefined: la lectura del servidor falló y se pide desde el navegador. */
  inicial: PaginaResenas | undefined;
  propia: ReactNode;
}) {
  // Si cambian las reseñas publicadas (borré la mía, moderaron una), la lista se vuelve a armar.
  const huella = inicial?.items.map((r) => `${r.id}:${r.texto.length}:${r.recomienda}`).join("|") ?? "sin-inicial";
  return (
    <section id="resenas" aria-labelledby="titulo-resenas" className="mt-2 border-t border-linea pt-6">
      <h2 id="titulo-resenas" className="text-[1.25rem]">
        Reseñas
      </h2>
      <ResumenRecomendacion resumen={resumen} />
      <ProveedorResenaPropia>
        {propia}
        <ListaResenas key={huella} slug={slug} inicial={inicial} />
      </ProveedorResenaPropia>
    </section>
  );
}
