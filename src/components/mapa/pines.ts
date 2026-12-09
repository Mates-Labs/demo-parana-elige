// Marcadores del mapa (HTML para L.divIcon). Sin imágenes externas.
//   - Pin monte con punto: lugar común.
//   - Pin monte con número: lugar en el podio (1°, 2° o 3°) de algún ranking.
//   - Pin lapacho, más grande: el seleccionado.

import type { DivIconOptions } from "leaflet";

export function opcionesPin({
  posicion,
  seleccionado,
  nombre,
}: {
  posicion: number | null;
  seleccionado: boolean;
  nombre: string;
}): DivIconOptions {
  const podio = posicion !== null && posicion <= 3;
  const ancho = seleccionado ? 40 : 32;
  const alto = Math.round(ancho * 1.25);
  const fondo = seleccionado ? "#f26422" : "#131e30";
  const interior = podio
    ? `<text x="20" y="22.5" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="13" fill="${fondo}">${posicion}</text>`
    : "";
  const html = `
    <span class="pin-cuerpo" style="display:block;width:${ancho}px;height:${alto}px;filter:drop-shadow(0 1px 2px rgb(19 30 48 / .3))" aria-label="${nombre.replace(/"/g, "&quot;")}">
      <svg viewBox="0 0 40 50" width="${ancho}" height="${alto}" aria-hidden="true">
        <path d="M20 49C13 40 2 30.5 2 18.5a18 18 0 0 1 36 0C38 30.5 27 40 20 49Z" fill="${fondo}" stroke="#ffffff" stroke-width="2.5"/>
        <circle cx="20" cy="18" r="${podio ? 9.5 : 5}" fill="#ffffff"/>
        ${interior}
      </svg>
    </span>`;
  return {
    html,
    className: "pin-lugar",
    iconSize: [ancho, alto],
    iconAnchor: [ancho / 2, alto - 1],
    popupAnchor: [0, -alto],
  };
}

/** Grupo de pines cercanos: círculo monte con la cantidad y un halo lapacho. */
export function opcionesGrupo(cantidad: number): DivIconOptions {
  const lado = cantidad < 10 ? 34 : cantidad < 50 ? 40 : 46;
  const texto = cantidad > 999 ? "999+" : String(cantidad);
  const html = `
    <span class="grupo-cuerpo" style="width:${lado}px;height:${lado}px;font-size:${cantidad < 100 ? 14 : 13}px">${texto}</span>`;
  return {
    html,
    className: "grupo-pines",
    iconSize: [lado, lado],
    iconAnchor: [lado / 2, lado / 2],
  };
}

export const CENTRO_PARANA: [number, number] = [-31.7319, -60.5238];

export const TILES_URL = process.env.NEXT_PUBLIC_MAPA_TILES_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILES_ATRIBUCION =
  process.env.NEXT_PUBLIC_MAPA_TILES_ATRIBUCION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
