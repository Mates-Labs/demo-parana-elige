// Mapa de lugares.
// Por ahora es un mapa ILUSTRADO con datos de demostración. El componente
// ExploradorMapa recibe los lugares ya armados; cuando se integre Leaflet +
// OpenStreetMap (Fase 3), sólo cambia la capa del mapa: buscador, filtros,
// marcadores y tarjetas quedan iguales.

import type { Metadata } from "next";
import { categoriaPrincipal, LUGARES, rankingsDeLugar, SECCIONES } from "@/lib/demo/datos";
import { ExploradorMapa, type LugarMapa } from "./ExploradorMapa";

export const metadata: Metadata = {
  title: "Mapa",
  description: "Los lugares más votados de Paraná en un mapa.",
};

export default function PaginaMapa() {
  const lugares: LugarMapa[] = LUGARES.flatMap((lugar) => {
    const categoria = categoriaPrincipal(lugar.slug);
    if (!categoria) return [];
    const mejor = [...rankingsDeLugar(lugar.slug)].sort((a, b) => a.posicion - b.posicion)[0];
    return [{ lugar, categoria, posicion: mejor.posicion, categoriaPosicion: mejor.categoria.nombre }];
  });

  return (
    <main className="flex flex-1 flex-col">
      <h1 className="sr-only">Mapa de lugares</h1>
      <ExploradorMapa lugares={lugares} secciones={SECCIONES} />
    </main>
  );
}
