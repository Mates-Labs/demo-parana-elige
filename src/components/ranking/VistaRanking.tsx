// Vista de un ranking (Server Component): arma los datos y monta el selector
// de secciones y el explorador. La usa /ranking/[slug].

import { Contenedor } from "@/components/ui/Varios";
import { obtenerSeccionesConCategorias } from "@/lib/datos/categorias";
import { obtenerCuponesActivos } from "@/lib/datos/cupones";
import { obtenerResumenPorLugares } from "@/lib/datos/resenas";
import type { RankingCategoria } from "@/lib/tipos";
import { ExploradorRanking } from "./ExploradorRanking";
import { SelectorSecciones } from "./SelectorSecciones";

export async function VistaRanking({ ranking }: { ranking: RankingCategoria }) {
  const [secciones, resenas, beneficios] = await Promise.all([
    obtenerSeccionesConCategorias(),
    obtenerResumenPorLugares(ranking.puestos.map((p) => p.lugar.id).sort()),
    obtenerCuponesActivos(),
  ]);
  const lista = secciones ?? [];
  const seccion = lista.find((s) => s.slug === ranking.categoria.seccion_slug);
  const selector = lista.map((s) => ({ slug: s.slug, nombre: s.nombre, href: `/ranking/${s.categorias[0]?.slug ?? ""}` }));

  return (
    <>
      <SelectorSecciones secciones={selector} activa={ranking.categoria.seccion_slug} />
      <main className="flex-1 pb-16">
        <Contenedor>
          <ExploradorRanking
            ranking={ranking}
            resenas={resenas}
            beneficios={beneficios}
            otrasCategorias={(seccion?.categorias ?? []).map((c) => ({ slug: c.slug, nombre: c.nombre }))}
          />
        </Contenedor>
      </main>
    </>
  );
}

/** Esqueleto con la forma del ranking (mientras llega una categoría nueva). */
export function EsqueletoRanking() {
  return (
    <div aria-busy="true" aria-label="Cargando ranking" className="min-h-svh flex-1 pb-16">
      <div className="h-[4.25rem] border-b border-linea" />
      <Contenedor className="pt-5 sm:pt-8">
        <div className="esqueleto h-8 w-72 max-w-full rounded-chico sm:h-10" />
        <div className="esqueleto mt-3 h-4 w-80 max-w-full rounded-chico" />
        <div className="esqueleto mt-6 h-12 rounded-full lg:max-w-[calc(100%-22rem)]" />
        <div className="mt-4 overflow-hidden rounded-tarjeta border border-linea bg-hoja lg:max-w-[calc(100%-22rem)]">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 border-b border-linea px-4 py-4 last:border-b-0">
              <div className="esqueleto size-7 rounded-chico" />
              <div className="flex-1">
                <div className="esqueleto h-4 w-40 rounded-chico" />
                <div className="esqueleto mt-2 h-3.5 w-28 rounded-chico" />
              </div>
              <div className="esqueleto h-11 w-24 rounded-full" />
            </div>
          ))}
        </div>
      </Contenedor>
    </div>
  );
}
