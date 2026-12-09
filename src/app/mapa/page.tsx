// Mapa de los lugares públicos que compiten (los que tienen ubicación real).

import type { Metadata } from "next";
import { obtenerLugaresMapa } from "@/lib/simulacion/consultas";
import { metadatosPagina } from "@/lib/seo";
import { ExploradorMapa } from "./ExploradorMapa";

export const metadata: Metadata = metadatosPagina({
  titulo: "Mapa",
  descripcion: "Los lugares de Paraná que se votan, en un mapa, con cómo llegar.",
  ruta: "/mapa",
});

export default function PaginaMapa() {
  const lugares = obtenerLugaresMapa().map((l) => ({
    slug: l.slug,
    nombre: l.nombre,
    barrio: l.barrio,
    lat: l.lat,
    lng: l.lng,
    mejorPosicion: l.mejorPosicion,
    mejorCategoria: l.mejorCategoria,
    ratingGoogle: l.ratingGoogle,
    resenasGoogle: l.resenasGoogle,
    mapsUrl: l.mapsUrl,
  }));
  return <ExploradorMapa lugares={lugares} />;
}
