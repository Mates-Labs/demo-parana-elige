"use client";

// Mapa real (Leaflet + mosaicos OpenStreetMap o el proveedor configurado).
// Solo se carga en el navegador: importarlo con next/dynamic y ssr:false.

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import { CENTRO_PARANA, iconoGrupo, iconoPin, TILES_ATRIBUCION, TILES_URL } from "./pines";

export type PuntoMapa = { slug: string; nombre: string; lat: number; lng: number; posicion: number | null; seccion?: string | null };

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

/** Distancia (px de pantalla) por debajo de la cual dos pines se agrupan. */
const RADIO_GRUPO = 66;
/** Desde este zoom se muestran todos los pines sueltos. */
const ZOOM_SIN_GRUPOS = 17;

type Grupo = { clave: string; lat: number; lng: number; puntos: PuntoMapa[] };

/**
 * Agrupa los pines por cercanía en pantalla (grilla en píxeles al zoom actual).
 * Un grupo muestra cuántos lugares tiene; al tocarlo, el mapa se acerca hasta
 * separarlos. El seleccionado nunca se esconde en un grupo.
 */
function CapaPines({
  puntos,
  seleccionado,
  alSeleccionar,
  interactivo,
}: {
  puntos: PuntoMapa[];
  seleccionado: string | null;
  alSeleccionar?: (slug: string | null) => void;
  interactivo: boolean;
}) {
  const mapa = useMap();
  const [zoom, setZoom] = useState(() => mapa.getZoom());
  useMapEvents({ zoomend: () => setZoom(mapa.getZoom()) });

  const { sueltos, grupos } = useMemo(() => {
    if (zoom >= ZOOM_SIN_GRUPOS || puntos.length < 30) return { sueltos: puntos, grupos: [] as Grupo[] };
    // Agrupado voraz por distancia: cada grupo queda anclado en su primer
    // punto, así dos grupos nunca quedan a menos de RADIO_GRUPO px entre sí.
    // Los del podio van primero para que sean los anclajes.
    const ordenados = [...puntos].sort((a, b) => (a.posicion ?? 99) - (b.posicion ?? 99));
    const anclas: { x: number; y: number; lista: PuntoMapa[] }[] = [];
    const sueltos: PuntoMapa[] = [];
    for (const p of ordenados) {
      if (p.slug === seleccionado) {
        sueltos.push(p);
        continue;
      }
      const px = mapa.project([p.lat, p.lng], zoom);
      const cerca = anclas.find((a) => (a.x - px.x) ** 2 + (a.y - px.y) ** 2 < RADIO_GRUPO ** 2);
      if (cerca) cerca.lista.push(p);
      else anclas.push({ x: px.x, y: px.y, lista: [p] });
    }
    const grupos: Grupo[] = [];
    for (const a of anclas) {
      if (a.lista.length === 1) {
        sueltos.push(a.lista[0]);
        continue;
      }
      grupos.push({ clave: a.lista[0].slug, lat: a.lista[0].lat, lng: a.lista[0].lng, puntos: a.lista });
    }
    return { sueltos, grupos };
  }, [puntos, seleccionado, zoom, mapa]);

  function abrirGrupo(g: Grupo) {
    const limites = L.latLngBounds(g.puntos.map((p) => [p.lat, p.lng] as [number, number]));
    const destino = Math.min(mapa.getBoundsZoom(limites, false, L.point(48, 48)), ZOOM_SIN_GRUPOS);
    mapa.flyTo(limites.getCenter(), Math.max(destino, mapa.getZoom() + 1), { duration: 0.5 });
  }

  return (
    <>
      {grupos.map((g) => (
        <MarcadorGrupo key={`g-${g.clave}`} grupo={g} interactivo={interactivo} alAbrir={abrirGrupo} />
      ))}
      {sueltos.map((p) => (
        <MarcadorPin key={p.slug} punto={p} activo={p.slug === seleccionado} interactivo={interactivo} alSeleccionar={alSeleccionar} />
      ))}
    </>
  );
}

/** Quita el aro de foco nativo del contenedor y deja el de la marca (ver globals.css). */
function useMarcador(etiqueta: string, pulsado: boolean | undefined, alActivar?: () => void) {
  const ref = useRef<L.Marker>(null);
  const activar = useRef(alActivar);
  useEffect(() => {
    activar.current = alActivar;
  });
  useEffect(() => {
    const el = ref.current?.getElement();
    if (!el) return;
    el.setAttribute("aria-label", etiqueta);
    el.removeAttribute("title");
    if (pulsado === undefined) el.removeAttribute("aria-pressed");
    else el.setAttribute("aria-pressed", String(pulsado));
    el.classList.toggle("pin-activo", pulsado === true);
  });
  // Leaflet dispara el click con Enter; se suma la barra espaciadora.
  useEffect(() => {
    const el = ref.current?.getElement();
    if (!el) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== " ") return;
      e.preventDefault();
      activar.current?.();
    };
    el.addEventListener("keydown", tecla);
    return () => el.removeEventListener("keydown", tecla);
  }, []);
  return ref;
}

const MarcadorGrupo = memo(function MarcadorGrupo({ grupo, interactivo, alAbrir }: { grupo: Grupo; interactivo: boolean; alAbrir: (g: Grupo) => void }) {
  const n = grupo.puntos.length;
  const ref = useMarcador( `${n} lugares agrupados. Acercar el mapa`, undefined, () => alAbrir(grupo));
  return (
    <Marker
      ref={ref}
      position={[grupo.lat, grupo.lng]}
      icon={iconoGrupo(n)}
      keyboard={interactivo}
      zIndexOffset={n}
      eventHandlers={{ click: () => alAbrir(grupo) }}
    />
  );
});

const MarcadorPin = memo(function MarcadorPin({
  punto,
  activo,
  interactivo,
  alSeleccionar,
}: {
  punto: PuntoMapa;
  activo: boolean;
  interactivo: boolean;
  alSeleccionar?: (slug: string | null) => void;
}) {
  const ref = useMarcador( punto.nombre, alSeleccionar ? activo : undefined, alSeleccionar ? () => alSeleccionar(punto.slug) : undefined);
  return (
    <Marker
      ref={ref}
      position={[punto.lat, punto.lng]}
      icon={iconoPin({ posicion: punto.posicion, seccion: punto.seccion ?? null })}
      keyboard={interactivo}
      zIndexOffset={activo ? 1000 : punto.posicion !== null && punto.posicion <= 3 ? 500 : 0}
      eventHandlers={alSeleccionar ? { click: () => alSeleccionar(punto.slug) } : undefined}
    />
  );
});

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
      zoomControl={false}
      attributionControl
      className={`isolate h-full w-full ${className}`}
      maxBounds={[
        [-32.05, -60.95],
        [-31.45, -60.15],
      ]}
    >
      <TileLayer url={TILES_URL} attribution={TILES_ATRIBUCION} className="mapa-mosaicos" />
      {interactivo && <ZoomControl position="bottomright" />}
      <Encuadre puntos={puntos} seleccionado={seleccionado} zoomSeleccion={zoomSeleccion} />
      <CapaPines puntos={puntos} seleccionado={seleccionado} alSeleccionar={alSeleccionar} interactivo={interactivo} />
    </MapContainer>
  );
}
