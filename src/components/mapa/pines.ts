// Marcadores del mapa (HTML para L.divIcon). Sin imágenes externas.
//   - Pin con el color y el ícono de su sección (comidas, paisajes, lugares, salidas).
//   - Pin con número: lugar en el podio (1°, 2° o 3°) de algún ranking.
//   - Pin lapacho, más grande y con aro: el seleccionado (se marca por CSS, sin rehacer el ícono).
//   - Grupo: círculo monte con la cantidad; el tamaño crece suave con la raíz de la cantidad.
// Los íconos se cachean por contenido: Leaflet solo rehace el DOM si cambia el objeto,
// así un re-render no vuelve a disparar la animación de aparición (sin parpadeos).

import L from "leaflet";

import { seccionPin } from "./secciones";

const cache = new Map<string, L.DivIcon>();
function cacheado(clave: string, crear: () => L.DivIcon): L.DivIcon {
  let icono = cache.get(clave);
  if (!icono) {
    icono = crear();
    cache.set(clave, icono);
  }
  return icono;
}

const ANCHO_PIN = 32;
const ALTO_PIN = 42;

/** Pin de un lugar. El estado seleccionado se aplica por CSS (clase pin-activo en el ícono). */
export function iconoPin({ posicion, seccion }: { posicion: number | null; seccion: string | null }): L.DivIcon {
  const podio = posicion !== null && posicion <= 3 ? posicion : null;
  return cacheado(`pin|${podio}|${seccion ?? ""}`, () => {
    const s = seccionPin(seccion);
    const centro =
      podio !== null
        ? `<text x="20" y="22.6" text-anchor="middle" class="pin-numero" font-size="13.5">${podio}</text>`
        : s.glifo
          ? `<g transform="translate(13 11) scale(.58)" fill="none" stroke="var(--pin)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${s.glifo}"/></g>`
          : `<circle cx="20" cy="18" r="4.5" fill="var(--pin)"/>`;
    const html = `<span class="pin-entrada"><span class="pin-cuerpo" style="--pin:${s.color}"><svg viewBox="0 0 40 52" width="${ANCHO_PIN}" height="${ALTO_PIN}" aria-hidden="true" focusable="false"><ellipse cx="20" cy="49.6" rx="7.5" ry="2" class="pin-sombra"/><path class="pin-gota" d="M20 48C13 39 2 30 2 18.5a18 18 0 0 1 36 0C38 30 27 39 20 48Z"/><circle cx="20" cy="18.5" r="10.5" fill="#fff"/>${centro}</svg></span></span>`;
    return L.divIcon({
      html,
      className: "pin-lugar",
      iconSize: [ANCHO_PIN, ALTO_PIN],
      iconAnchor: [ANCHO_PIN / 2, ALTO_PIN - 3],
    });
  });
}

/** Tamaño del grupo: crece con la raíz de la cantidad, entre 36 y 58 px. */
export function ladoGrupo(cantidad: number) {
  return Math.round(34 + Math.min(24, Math.sqrt(cantidad) * 2.6));
}

/** Grupo de pines cercanos: círculo monte con la cantidad y un halo lapacho. */
export function iconoGrupo(cantidad: number): L.DivIcon {
  return cacheado(`grupo|${cantidad}`, () => {
    const lado = ladoGrupo(cantidad);
    const texto = cantidad > 999 ? "999+" : String(cantidad);
    const fuente = texto.length >= 4 ? 12 : texto.length === 3 ? 14 : 16;
    const html = `<span class="grupo-entrada"><span class="grupo-cuerpo" style="width:${lado}px;height:${lado}px;font-size:${fuente}px">${texto}</span></span>`;
    return L.divIcon({ html, className: "grupo-pines", iconSize: [lado, lado], iconAnchor: [lado / 2, lado / 2] });
  });
}

export const CENTRO_PARANA: [number, number] = [-31.7319, -60.5238];

export const TILES_URL = process.env.NEXT_PUBLIC_MAPA_TILES_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILES_ATRIBUCION =
  process.env.NEXT_PUBLIC_MAPA_TILES_ATRIBUCION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
