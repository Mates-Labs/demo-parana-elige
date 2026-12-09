// MODO SIMULACIÓN · Consultas de lectura.
//
// Devuelven los MISMOS tipos que `src/lib/datos/*` (RankingCategoria,
// PuestoRanking, LugarDetalle, RankingDeLugar…), más dos extras que la base
// todavía no calcula: `votosSemana` y `etiquetas`. Para volver a lo real, cada
// página cambia el import por la función equivalente de `@/lib/datos/*`
// (ver README, "Modo simulación").

import type { CategoriaConSeccion, LugarDetalle, LugarResumen, PuestoRanking, RankingCategoria, RankingDeLugar, TemporadaActual } from "@/lib/tipos";
import { LUGARES_SIM, SECCIONES_SIM, VOTOS_SIM, type Etiqueta, type LugarSim } from "./datos";

/** Puesto con los datos extra de la simulación. */
export type PuestoSim = PuestoRanking & { votosSemana: number; etiquetas: Etiqueta[] };
export type RankingSim = Omit<RankingCategoria, "puestos"> & { puestos: PuestoSim[] };

const TEMPORADA: TemporadaActual = {
  id: "temp-2026",
  slug: "2026",
  nombre: "Temporada 2026",
  inicia_en: null,
  termina_en: null,
  activa: true,
  abierta: true,
};

const POR_SLUG = new Map(LUGARES_SIM.map((l) => [l.slug, l]));
const CATEGORIAS: CategoriaConSeccion[] = SECCIONES_SIM.flatMap((s) => s.categorias);

export function obtenerSecciones() {
  return SECCIONES_SIM;
}

export function obtenerCategorias(): CategoriaConSeccion[] {
  return CATEGORIAS;
}

export function obtenerCategoria(slug: string): CategoriaConSeccion | null {
  return CATEGORIAS.find((c) => c.slug === slug) ?? null;
}

export function categoriaPortada(): CategoriaConSeccion {
  return CATEGORIAS.find((c) => c.es_portada) ?? CATEGORIAS[0];
}

export function resumenLugar(l: LugarSim): LugarResumen {
  return {
    id: l.id,
    slug: l.slug,
    nombre: l.nombre,
    barrio: l.barrio,
    direccion: l.direccion,
    lat: l.lat,
    lng: l.lng,
    es_ejemplo: l.es_ejemplo,
    ratingGoogle: l.ratingGoogle,
    resenasGoogle: l.resenasGoogle,
    mapsUrl: l.mapsUrl,
    foto: l.foto,
  };
}

/** Asigna puestos con empates (rank) y porcentaje, ordenando por votos. */
export function ordenarPuestos<T extends { votos: number; lugar: { nombre: string } }>(lista: T[]): (T & { posicion: number; porcentaje: number })[] {
  const total = lista.reduce((s, p) => s + p.votos, 0);
  const orden = [...lista].sort((a, b) => b.votos - a.votos || a.lugar.nombre.localeCompare(b.lugar.nombre, "es"));
  let anterior = -1;
  let posicion = 0;
  return orden.map((p, i) => {
    if (p.votos !== anterior) {
      posicion = i + 1;
      anterior = p.votos;
    }
    return { ...p, posicion, porcentaje: total ? Math.round((p.votos / total) * 100) : 0 };
  });
}

// Los votos de la simulación son fijos en el servidor: cada ranking se arma una vez.
const RANKINGS = new Map<string, RankingSim | null>();

export function obtenerRanking(slugCategoria: string): RankingSim | null {
  if (!RANKINGS.has(slugCategoria)) RANKINGS.set(slugCategoria, armarRanking(slugCategoria));
  return RANKINGS.get(slugCategoria) ?? null;
}

function armarRanking(slugCategoria: string): RankingSim | null {
  const categoria = obtenerCategoria(slugCategoria);
  const entradas = VOTOS_SIM[slugCategoria];
  if (!categoria || !entradas) return null;
  const base = entradas.flatMap(([slug, votos, semana]) => {
    const l = POR_SLUG.get(slug);
    return l ? [{ lugar: resumenLugar(l), votos, votosSemana: semana, etiquetas: l.etiquetas }] : [];
  });
  const puestos = ordenarPuestos(base);
  return {
    categoria,
    temporada: TEMPORADA,
    puestos,
    totalVotos: puestos.reduce((s, p) => s + p.votos, 0),
  };
}

export function obtenerSlugsLugares(): string[] {
  return LUGARES_SIM.map((l) => l.slug);
}

export function obtenerLugarSim(slug: string): LugarSim | null {
  return POR_SLUG.get(slug) ?? null;
}

/** Detalle de un lugar con sus rankings (misma forma que `obtenerLugar` real). */
export function obtenerLugar(slug: string): (LugarDetalle & { etiquetas: Etiqueta[] }) | null {
  const l = POR_SLUG.get(slug);
  if (!l) return null;
  const rankings: (RankingDeLugar & { votosSemana: number })[] = [];
  for (const c of CATEGORIAS) {
    const r = obtenerRanking(c.slug);
    const p = r?.puestos.find((x) => x.lugar.slug === slug);
    if (r && p) {
      rankings.push({ categoria: c, posicion: p.posicion, votos: p.votos, porcentaje: p.porcentaje, total: r.puestos.length, votosSemana: p.votosSemana });
    }
  }
  const { foto, etiquetas, ...resto } = l;
  return { ...resto, fotos: foto ? [foto] : [], rankings, etiquetas };
}

/** Índice plano para el buscador: cada lugar en cada categoría donde compite. */
export type EntradaIndice = {
  lugarId: string;
  slug: string;
  nombre: string;
  barrio: string | null;
  categoriaSlug: string;
  categoriaNombre: string;
  posicion: number;
};

export function obtenerIndiceBusqueda(): EntradaIndice[] {
  return CATEGORIAS.flatMap((c) =>
    (obtenerRanking(c.slug)?.puestos ?? []).map((p) => ({
      lugarId: p.lugar.id,
      slug: p.lugar.slug,
      nombre: p.lugar.nombre,
      barrio: p.lugar.barrio,
      categoriaSlug: c.slug,
      categoriaNombre: c.nombre,
      posicion: p.posicion,
    })),
  );
}

/** Lugares con coordenadas (los públicos reales), para el mapa. */
export function obtenerLugaresMapa() {
  return LUGARES_SIM.filter((l) => l.lat !== null && l.lng !== null).map((l) => {
    const detalle = obtenerLugar(l.slug);
    const mejorRanking = [...(detalle?.rankings ?? [])].sort((a, b) => a.posicion - b.posicion)[0] ?? null;
    return {
      ...resumenLugar(l),
      lat: l.lat as number,
      lng: l.lng as number,
      mejorPosicion: mejorRanking?.posicion ?? null,
      mejorCategoria: mejorRanking?.categoria.nombre ?? null,
      categorias: (detalle?.rankings ?? []).map((r) => ({ slug: r.categoria.slug, nombre: r.categoria.nombre, seccion_slug: r.categoria.seccion_slug })),
    };
  });
}

/** Barrios conocidos (para el formulario de propuesta). */
export const BARRIOS = ["Centro", "Costanera", "Parque Urquiza", "Puerto Sánchez", "Bajada Grande", "San Agustín", "Barrio Parque", "Los Arenales", "Paraná Sur"];

/** Texto sin acentos y en minúscula, para comparar búsquedas. */
export function normalizar(t: string) {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}
