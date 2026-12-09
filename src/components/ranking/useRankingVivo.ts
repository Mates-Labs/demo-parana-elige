"use client";

// Ranking "en vivo": lo que trajo el servidor (con caché de un minuto) más lo que
// esta persona acaba de hacer (su voto, con los conteos exactos que devolvió el
// servidor), reordenado al instante.

import { useMemo } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { ordenarPuestos } from "@/lib/ranking-orden";
import type { PuestoRanking, RankingCategoria } from "@/lib/tipos";

export type PuestoVivo = PuestoRanking & { votado: boolean; posicionSemana: number };

export function useRankingVivo(ranking: RankingCategoria) {
  const { votos, ajustes, sesion, listo } = useSesion();
  const categoriaId = ranking.categoria.id;
  const miVotoId = sesion ? (votos[categoriaId] ?? null) : null;
  const ajuste = ajustes[categoriaId];

  const puestos = useMemo<PuestoVivo[]>(() => {
    const conAjuste = ranking.puestos.map((p) => {
      const id = p.lugar.id;
      const base = ajuste?.conteos ? (ajuste.conteos[id] ?? 0) : p.votos;
      const delta = ajuste?.deltas[id] ?? 0;
      const suma = Math.max(0, base + delta) - p.votos;
      return {
        ...p,
        votos: p.votos + suma,
        // La tendencia semanal sube con cada voto nuevo de esta persona; no baja al cambiarlo.
        votosSemana: p.votosSemana + Math.max(0, delta),
        votado: miVotoId === id,
      };
    });
    const ordenados = ordenarPuestos(conAjuste);
    const porSemana = [...ordenados].sort(
      (a, b) => b.votosSemana - a.votosSemana || b.votos - a.votos || a.lugar.nombre.localeCompare(b.lugar.nombre, "es"),
    );
    const posSemana = new Map(porSemana.map((p, i) => [p.lugar.id, i + 1]));
    return ordenados.map((p) => ({ ...p, posicionSemana: posSemana.get(p.lugar.id) ?? 0 }));
  }, [ranking.puestos, ajuste, miVotoId]);

  const total = puestos.reduce((s, p) => s + p.votos, 0);
  return { puestos, total, miVoto: miVotoId ? { lugarId: miVotoId } : null, sesion, listo };
}
