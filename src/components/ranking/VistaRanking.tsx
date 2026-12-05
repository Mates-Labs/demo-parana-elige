// Vista de un ranking (Server Component): arma los datos y monta el selector
// de secciones y el explorador. La usan la portada (/) y /ranking/[slug].

import { Contenedor } from "@/components/ui/Varios";
import { obtenerIndiceBusqueda, obtenerRanking, obtenerSecciones, type RankingSim } from "@/lib/simulacion/consultas";
import { ExploradorRanking } from "./ExploradorRanking";
import { SelectorSecciones } from "./SelectorSecciones";

export function VistaRanking({ ranking }: { ranking: RankingSim }) {
  const secciones = obtenerSecciones();
  const seccion = secciones.find((s) => s.slug === ranking.categoria.seccion_slug);
  const selector = secciones.map((s) => ({ slug: s.slug, nombre: s.nombre, href: `/ranking/${s.categorias[0]?.slug ?? ""}` }));

  return (
    <>
      <SelectorSecciones secciones={selector} activa={ranking.categoria.seccion_slug} />
      <main className="flex-1 pb-16">
        <Contenedor>
          <ExploradorRanking
            ranking={ranking}
            indice={obtenerIndiceBusqueda()}
            otrasCategorias={(seccion?.categorias ?? []).map((c) => ({ slug: c.slug, nombre: c.nombre }))}
          />
        </Contenedor>
      </main>
    </>
  );
}

/** Ranking para un slug, o null (la página decide el 404). */
export function rankingPara(slug: string) {
  return obtenerRanking(slug);
}

/** Esqueleto con la forma del ranking (mientras llega una categoría nueva). */
export function EsqueletoRanking() {
  return (
    <div aria-busy="true" aria-label="Cargando ranking" className="flex-1 pb-16">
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
