"use client";

// Mapa real (Leaflet + mosaicos OpenStreetMap o el proveedor configurado).
// Solo se carga en el navegador: importarlo con next/dynamic y ssr:false.

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import { CENTRO_PARANA, opcionesPin, TILES_ATRIBUCION, TILES_URL } from "./pines";

export type PuntoMapa = { slug: string; nombre: string; lat: number; lng: number; posicion: number | null };

function Encuadre({ puntos, seleccionado, zoomSeleccion }: { puntos: PuntoMapa[]; seleccionado: string | null; zoomSeleccion: number }) {
  const mapa = useMap();
  const claveEncuadre = puntos.map((p) => p.slug).join(",");

  // Encuadra todos los puntos visibles cuando cambian los filtros.
  useEffect(() => {
    if (puntos.length === 0) return;
    if (puntos.length === 1) {
      mapa.flyTo([puntos[0].lat, puntos[0].lng], 15, { duration: 0.6 });
      return;
    }
    const limites = L.latLngBounds(puntos.map((p) => [p.lat, p.lng] as [number, number]));
    mapa.flyToBounds(limites, { padding: [48, 48], maxZoom: 15, duration: 0.6 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveEncuadre, mapa]);

  // Lleva el seleccionado a la vista (un poco arriba del centro, por la tarjeta).
  useEffect(() => {
    if (!seleccionado) return;
    const p = puntos.find((x) => x.slug === seleccionado);
    if (!p) return;
    const zoom = Math.max(mapa.getZoom(), zoomSeleccion);
    const punto = mapa.project([p.lat, p.lng], zoom).add([0, mapa.getSize().y * 0.18]);
    mapa.flyTo(mapa.unproject(punto, zoom), zoom, { duration: 0.5 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seleccionado, mapa]);

  return null;
}

export function MapaLeaflet({
  puntos,
  seleccionado = null,
  alSeleccionar,
  interactivo = true,
  className = "",
  zoomInicial = 13,
  zoomSeleccion = 15,
}: {
  puntos: PuntoMapa[];
  seleccionado?: string | null;
  alSeleccionar?: (slug: string | null) => void;
  interactivo?: boolean;
  className?: string;
  zoomInicial?: number;
  zoomSeleccion?: number;
}) {
  const iconos = useMemo(() => {
    const m = new Map<string, L.DivIcon>();
    for (const p of puntos) {
      m.set(p.slug, L.divIcon(opcionesPin({ posicion: p.posicion, seleccionado: p.slug === seleccionado, nombre: p.nombre })));
    }
    return m;
  }, [puntos, seleccionado]);

  return (
    <MapContainer
      center={CENTRO_PARANA}
      zoom={zoomInicial}
      minZoom={11}
      maxZoom={18}
      scrollWheelZoom={interactivo}
      dragging={interactivo}
      touchZoom={interactivo}
      doubleClickZoom={interactivo}
      keyboard={interactivo}
      zoomControl={interactivo}
      attributionControl
      className={`h-full w-full ${className}`}
      maxBounds={[
        [-32.05, -60.95],
        [-31.45, -60.15],
      ]}
    >
      <TileLayer url={TILES_URL} attribution={TILES_ATRIBUCION} className="mapa-mosaicos" />
      <Encuadre puntos={puntos} seleccionado={seleccionado} zoomSeleccion={zoomSeleccion} />
      {puntos.map((p) => (
        <Marker
          key={p.slug}
          position={[p.lat, p.lng]}
          icon={iconos.get(p.slug)}
          title={p.nombre}
          alt={p.nombre}
          keyboard={interactivo}
          zIndexOffset={p.slug === seleccionado ? 1000 : p.posicion !== null && p.posicion <= 3 ? 500 : 0}
          eventHandlers={alSeleccionar ? { click: () => alSeleccionar(p.slug) } : undefined}
        />
      ))}
    </MapContainer>
  );
}
