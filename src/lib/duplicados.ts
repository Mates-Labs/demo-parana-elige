// Detección de lugares parecidos (por nombre y por cercanía). Funciones puras,
// sin acceso a datos: las usa el servidor para avisar antes de crear un duplicado.

import { normalizar } from "@/lib/texto";

export type LugarConocido = { slug: string; nombre: string; barrio: string | null; lat: number | null; lng: number | null };

export type Coincidencia = {
  slug: string;
  nombre: string;
  barrio: string | null;
  /** Metros hasta el lugar propuesto; null si alguno de los dos no tiene ubicación. */
  distanciaM: number | null;
  motivo: "nombre" | "cerca";
};

/** Nombres con el mismo texto a menos de esto se consideran el mismo lugar. */
const RADIO_MISMO_NOMBRE_M = 800;
/** Otro nombre pero casi en el mismo punto: se avisa igual. */
const RADIO_MISMO_PUNTO_M = 30;
const MAX_RESULTADOS = 5;

const PALABRAS_VACIAS = new Set(["el", "la", "los", "las", "de", "del", "y", "e", "en", "al"]);

/** Minúscula, sin tildes ni signos, sin artículos: "El Bodegón del Puerto" → "bodegon puerto". */
export function claveNombre(nombre: string): string {
  return normalizar(nombre)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((p) => p && !PALABRAS_VACIAS.has(p))
    .join(" ");
}

function bigramas(texto: string): string[] {
  const t = texto.replace(/\s/g, "");
  const salida: string[] = [];
  for (let i = 0; i < t.length - 1; i++) salida.push(t.slice(i, i + 2));
  return salida;
}

/** Coeficiente de Dice sobre bigramas: 1 = igual, 0 = nada en común. */
export function similitud(a: string, b: string): number {
  if (a === b) return a.length > 0 ? 1 : 0;
  const ba = bigramas(a);
  const bb = bigramas(b);
  if (ba.length === 0 || bb.length === 0) return 0;
  const conteo = new Map<string, number>();
  for (const g of ba) conteo.set(g, (conteo.get(g) ?? 0) + 1);
  let comunes = 0;
  for (const g of bb) {
    const n = conteo.get(g) ?? 0;
    if (n > 0) {
      comunes++;
      conteo.set(g, n - 1);
    }
  }
  return (2 * comunes) / (ba.length + bb.length);
}

/** Distancia en metros entre dos puntos (haversine). */
export function distanciaMetros(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function mismoNombre(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const corto = a.length <= b.length ? a : b;
  const largo = a.length <= b.length ? b : a;
  // "bodegon" dentro de "bodegon puerto": solo si lo contenido tiene peso suficiente.
  if (corto.length >= 6 && largo.includes(corto)) return true;
  return similitud(a, b) >= 0.8;
}

/** Lugares ya cargados que se parecen al propuesto, los más probables primero. */
export function buscarCoincidencias(
  propuesto: { nombre: string; lat?: number | null; lng?: number | null },
  conocidos: LugarConocido[],
): Coincidencia[] {
  const clave = claveNombre(propuesto.nombre);
  if (clave.length < 2) return [];
  const tieneUbicacion = typeof propuesto.lat === "number" && typeof propuesto.lng === "number";

  const salida: Coincidencia[] = [];
  for (const c of conocidos) {
    const distancia =
      tieneUbicacion && c.lat !== null && c.lng !== null
        ? distanciaMetros(propuesto.lat as number, propuesto.lng as number, c.lat, c.lng)
        : null;
    const igualNombre = mismoNombre(clave, claveNombre(c.nombre));
    if (igualNombre && (distancia === null || distancia <= RADIO_MISMO_NOMBRE_M)) {
      salida.push({ slug: c.slug, nombre: c.nombre, barrio: c.barrio, distanciaM: distancia === null ? null : Math.round(distancia), motivo: "nombre" });
    } else if (distancia !== null && distancia <= RADIO_MISMO_PUNTO_M) {
      salida.push({ slug: c.slug, nombre: c.nombre, barrio: c.barrio, distanciaM: Math.round(distancia), motivo: "cerca" });
    }
  }
  return salida
    .sort((a, b) => Number(b.motivo === "nombre") - Number(a.motivo === "nombre") || (a.distanciaM ?? 9e9) - (b.distanciaM ?? 9e9))
    .slice(0, MAX_RESULTADOS);
}
