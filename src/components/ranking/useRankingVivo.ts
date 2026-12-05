"use client";

// Ranking "en vivo": los votos base + el voto de esta persona, reordenado al
// instante. Con el backend real, este cálculo lo hace la base (y la UI hace lo
// mismo de forma optimista mientras responde la Server Action).

import { useMemo } from "react";
import { ordenarPuestos, type PuestoSim, type RankingSim } from "@/lib/simulacion/consultas";
import { useSimulacion } from "@/lib/simulacion/store";

export type PuestoVivo = PuestoSim & { votado: boolean; posicionSemana: number };

export function useRankingVivo(ranking: RankingSim) {
  const { votos, sesion, listo } = useSimulacion();
  const miVoto = votos[ranking.categoria.id] ?? null;

  const puestos = useMemo<PuestoVivo[]>(() => {
    const conVoto = ranking.puestos.map((p) => {
      const suma = miVoto?.lugarId === p.lugar.id ? 1 : 0;
      return { ...p, votos: p.votos + suma, votosSemana: p.votosSemana + suma, votado: Boolean(sesion) && suma === 1 };
    });
    const ordenados = ordenarPuestos(conVoto);
    const porSemana = [...ordenados].sort((a, b) => b.votosSemana - a.votosSemana || a.posicion - b.posicion);
    const posSemana = new Map(porSemana.map((p, i) => [p.lugar.id, i + 1]));
    return ordenados.map((p) => ({ ...p, posicionSemana: posSemana.get(p.lugar.id) ?? 0 }));
  }, [ranking.puestos, miVoto, sesion]);

  const total = puestos.reduce((s, p) => s + p.votos, 0);
  return { puestos, total, miVoto: sesion ? miVoto : null, sesion, listo };
}
