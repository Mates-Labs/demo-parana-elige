// "Los más votados de Paraná" (portada). Suma los votos vigentes (conteo_votos ya excluye
// los anulados) de cada lugar en todas las categorías activas de la temporada activa.
// Sin SQL nuevo: lee la vista "ranking". Con pocos votos no se inventa nada: se informa el
// estado y se ofrecen lugares reales con foto para estrenar el ranking.

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { obtenerCategorias, TAG_CATEGORIAS } from "@/lib/datos/categorias";
import { TAG_LUGARES } from "@/lib/datos/lugares";
import { lugaresPorId, TAG_RANKINGS } from "@/lib/datos/ranking";
import { obtenerTemporadaActual } from "@/lib/datos/temporada";
import {
  aLugarResumen,
  COLUMNAS_FOTO,
  COLUMNAS_HORARIOS,
  COLUMNAS_LUGAR_RESUMEN,
  type FilaFoto,
  type FilaLugarResumen,
} from "@/lib/datos/mapeos";
import { ordenarPuestos } from "@/lib/ranking-orden";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { crearClientePublico } from "@/lib/supabase/publico";
import type { CategoriaConSeccion, EstadoMasVotados, LugarResumen, LugarSugerido, MasVotados } from "@/lib/tipos";

/** Con menos votos o menos lugares votados que esto, todavía no hay un "top" que mostrar. */
const MINIMO_VOTOS = 10;
const MINIMO_LUGARES = 3;
const MAXIMO_SUGERIDOS = 6;
const POR_PAGINA = 1000;

type FilaVotada = { categoria_id: string; lugar_id: string; votos: number; posicion: number };

async function leerFilasConVotos(temporadaId: string, categoriaIds: string[]): Promise<FilaVotada[] | null> {
  const filas: FilaVotada[] = [];
  for (let desde = 0; ; desde += POR_PAGINA) {
    const { data, error } = await crearClientePublico()
      .from("ranking")
      .select("categoria_id, lugar_id, votos, posicion")
      .eq("temporada_id", temporadaId)
      .in("categoria_id", categoriaIds)
      .gt("votos", 0)
      .order("categoria_id")
      .order("lugar_id")
      .range(desde, desde + POR_PAGINA - 1);
    if (error) {
      console.error("[datos/portada] Error leyendo los votos:", error.message);
      return null;
    }
    filas.push(...(data as FilaVotada[]));
    if (data.length < POR_PAGINA) return filas;
  }
}

type FilaSugerida = FilaLugarResumen & {
  fotos: FilaFoto[] | null;
  lugar_categorias: { categoria_id: string; estado: string }[] | null;
};

/** Lugares reales con foto, repartidos entre categorías (primero las destacadas), un lugar por categoría. */
async function leerSugeridos(categorias: CategoriaConSeccion[], excluir: Set<string>): Promise<LugarSugerido[]> {
  const { data, error } = await crearClientePublico()
    .from("lugares")
    .select(`${COLUMNAS_LUGAR_RESUMEN}, fotos!inner (${COLUMNAS_FOTO}), lugar_categorias (categoria_id, estado), ${COLUMNAS_HORARIOS}`)
    .eq("estado", "aprobado")
    .eq("es_ejemplo", false)
    .eq("fotos.estado", "aprobado")
    .order("nombre")
    .limit(200);
  if (error) {
    console.error("[datos/portada] Error leyendo sugeridos:", error.message);
    return [];
  }

  const disponibles = (data as unknown as FilaSugerida[]).filter((f) => !excluir.has(f.id));
  const enOrden = [...categorias.filter((c) => c.destacada), ...categorias.filter((c) => !c.destacada)];
  const usados = new Set<string>();
  const sugeridos: LugarSugerido[] = [];
  let agrego = true;
  // Vueltas: una categoría por vez, hasta completar o quedarse sin lugares.
  while (agrego && sugeridos.length < MAXIMO_SUGERIDOS) {
    agrego = false;
    for (const categoria of enOrden) {
      if (sugeridos.length >= MAXIMO_SUGERIDOS) break;
      const fila = disponibles.find(
        (f) => !usados.has(f.id) && (f.lugar_categorias ?? []).some((lc) => lc.categoria_id === categoria.id && lc.estado === "aprobado"),
      );
      if (!fila) continue;
      usados.add(fila.id);
      sugeridos.push({ lugar: aLugarResumen(fila, fila.fotos), categoria: { slug: categoria.slug, nombre: categoria.nombre } });
      agrego = true;
    }
  }
  return sugeridos;
}

/**
 * Top de lugares de la temporada activa sumando todas las categorías.
 * null = no hay temporada activa, no hay base o falló la lectura: no mostrar el bloque.
 * Votar invalida TAG_RANKINGS, así que se renueva solo.
 */
export async function obtenerMasVotados(limite = 8): Promise<MasVotados | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(TAG_RANKINGS, TAG_LUGARES, TAG_CATEGORIAS);

  if (!supabaseConfigurado()) return null;
  const [categorias, temporada] = await Promise.all([obtenerCategorias(), obtenerTemporadaActual()]);
  if (!temporada || categorias.length === 0) return null;

  const filas = await leerFilasConVotos(temporada.id, categorias.map((c) => c.id));
  if (!filas) return null;

  const orden = new Map(categorias.map((c, i) => [c.id, i]));
  const porLugar = new Map<string, { votos: number; mejor: FilaVotada }>();
  for (const f of filas) {
    const actual = porLugar.get(f.lugar_id);
    if (!actual) {
      porLugar.set(f.lugar_id, { votos: f.votos, mejor: f });
      continue;
    }
    actual.votos += f.votos;
    const m = actual.mejor;
    const diferencia =
      f.votos - m.votos || Number(m.posicion) - Number(f.posicion) || (orden.get(m.categoria_id) ?? 0) - (orden.get(f.categoria_id) ?? 0);
    if (diferencia > 0) actual.mejor = f;
  }

  const lugares = await lugaresPorId([...porLugar.keys()]);
  const base: { votos: number; lugar: LugarResumen; mejor: FilaVotada }[] = [];
  for (const [id, dato] of porLugar) {
    const l = lugares.get(id);
    if (l) base.push({ votos: dato.votos, lugar: l.resumen, mejor: dato.mejor });
  }

  const totalVotos = base.reduce((s, b) => s + b.votos, 0);
  const cantidad = Math.min(Math.max(Math.trunc(limite) || 8, 1), 10);
  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));
  const items = ordenarPuestos(base)
    .slice(0, cantidad)
    .flatMap((p) => {
      const categoria = categoriaPorId.get(p.mejor.categoria_id);
      if (!categoria) return [];
      return [
        {
          lugar: p.lugar,
          puesto: p.posicion,
          votos: p.votos,
          categoria: { slug: categoria.slug, nombre: categoria.nombre },
          posicionEnCategoria: Number(p.mejor.posicion),
          votosEnCategoria: p.mejor.votos,
        },
      ];
    });

  const estado: EstadoMasVotados =
    totalVotos === 0 ? "sin_votos" : totalVotos < MINIMO_VOTOS || base.length < MINIMO_LUGARES ? "pocos_votos" : "con_votos";
  const sugeridos = estado === "con_votos" ? [] : await leerSugeridos(categorias, new Set(items.map((i) => i.lugar.id)));

  return { estado, temporada: { nombre: temporada.nombre, abierta: temporada.abierta }, totalVotos, items, sugeridos };
}
