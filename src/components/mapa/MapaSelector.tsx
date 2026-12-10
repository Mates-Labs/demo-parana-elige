"use client";

// Mapa para elegir la ubicación de un lugar tocándolo (formulario de propuesta).
// Solo se carga en el navegador: importarlo con next/dynamic y ssr:false.

import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, TileLayer, ZoomControl, useMapEvents } from "react-leaflet";
import { LIMITES_MAPA } from "@/lib/validacion/propuesta";
import { CENTRO_PARANA, iconoPin, TILES_ATRIBUCION, TILES_URL } from "./pines";

export type Punto = { lat: number; lng: number };

function Toques({ alElegir, alRechazar }: { alElegir: (p: Punto) => void; alRechazar: () => void }) {
  useMapEvents({
    click(e) {
      const { lat, lng } = e.latlng;
      const { latMin, latMax, lngMin, lngMax } = LIMITES_MAPA;
      if (lat < latMin || lat > latMax || lng < lngMin || lng > lngMax) alRechazar();
      else alElegir({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
    },
  });
  return null;
}

export function MapaSelector({
  valor,
  alElegir,
  alRechazar,
}: {
  valor: Punto | null;
  alElegir: (p: Punto) => void;
  alRechazar: () => void;
}) {
  return (
    <MapContainer
      center={valor ? [valor.lat, valor.lng] : CENTRO_PARANA}
      zoom={valor ? 16 : 13}
      minZoom={11}
      maxZoom={19}
      zoomControl={false}
      className="isolate h-full w-full"
      maxBounds={[
        [-32.05, -60.95],
        [-31.45, -60.15],
      ]}
    >
      <TileLayer url={TILES_URL} attribution={TILES_ATRIBUCION} />
      <ZoomControl position="bottomright" />
      <Toques alElegir={alElegir} alRechazar={alRechazar} />
      {valor && <Marker position={[valor.lat, valor.lng]} icon={iconoPin({ posicion: null, seccion: null })} keyboard={false} />}
    </MapContainer>
  );
}
