// Mapa de los lugares públicos que compiten (los que tienen ubicación real).

import type { Metadata } from "next";
import { obtenerLugaresMapa } from "@/lib/datos/lugares";
import { metadatosPagina } from "@/lib/seo";
import { ExploradorMapa } from "./ExploradorMapa";

export const metadata: Metadata = metadatosPagina({
  titulo: "Mapa",
  descripcion: "Los lugares de Paraná que se votan, en un mapa, con cómo llegar.",
  ruta: "/mapa",
});

export default async function PaginaMapa() {
  const lugares = (await obtenerLugaresMapa()).map((l) => ({
    slug: l.slug,
    nombre: l.nombre,
    barrio: l.barrio,
    lat: l.lat,
    lng: l.lng,
    mejorPosicion: l.mejorPosicion,
    mejorCategoria: l.mejorCategoria,
    horarios: l.horarios,
    seccion: l.categorias[0]?.seccion_slug ?? null,
  }));
  return <ExploradorMapa lugares={lugares} />;
}
