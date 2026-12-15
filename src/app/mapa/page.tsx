// Mapa de los lugares públicos que compiten (los que tienen ubicación real).

import type { Metadata } from "next";
import { preconnect } from "react-dom";
import { obtenerLugaresMapa } from "@/lib/datos/lugares";
import { metadatosPagina } from "@/lib/seo";
import { ExploradorMapa } from "./ExploradorMapa";

export const metadata: Metadata = metadatosPagina({
  titulo: "Mapa de lugares de Paraná",
  descripcion: "Los lugares de Paraná que compiten en los rankings, en un mapa: mirá cuáles están abiertos ahora y cómo llegar a cada uno.",
  ruta: "/mapa",
});

/** Servidor de mosaicos del mapa (sin el subdominio {s} de la plantilla). */
function origenTiles(): string | null {
  try {
    // Mismo valor por defecto que TILES_URL en components/mapa/pines.ts (que no se puede importar acá: arrastra Leaflet).
    return new URL((process.env.NEXT_PUBLIC_MAPA_TILES_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png").replace("{s}", "a")).origin;
  } catch {
    return null;
  }
}

export default async function PaginaMapa() {
  // Abre la conexión a los mosaicos mientras se descarga el JS del mapa (los mosaicos son lo más pesado de la página).
  const tiles = origenTiles();
  if (tiles) preconnect(tiles);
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
