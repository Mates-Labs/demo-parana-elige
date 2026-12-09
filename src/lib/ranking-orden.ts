// Orden y puestos de un ranking. Sin "server-only": lo usan el servidor (al armar
// el ranking) y el navegador (al reordenar tras un voto), así dan el mismo resultado.

/**
 * Ordena por votos (desc) y, ante empate, por nombre: el orden es estable y no
 * salta entre cargas (con 0 votos para todos, queda alfabético). Los empates
 * comparten puesto (rank) y se calcula el porcentaje sobre el total.
 */
export function ordenarPuestos<T extends { votos: number; lugar: { nombre: string } }>(
  lista: T[],
): (T & { posicion: number; porcentaje: number })[] {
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
