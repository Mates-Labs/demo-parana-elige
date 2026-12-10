// STUB DEL BACKEND (T2) — lo reemplaza `frontend-specialist` con las plantillas de marca
// (fondo crema, marino, acento #f26422, pin de la marca en SVG inline, sin fotos).
// Contrato fijo (lo usan /api/og/*): mismos nombres y props; cada función devuelve el JSX
// para ImageResponse (1200x630; solo flexbox y estilos inline compatibles con Satori).

import type { ReactElement } from "react";

export type ItemOgRanking = { puesto: number; nombre: string; porcentaje: number };

export type PropsOgRanking = {
  /** Frase de la categoría, p. ej. "La mejor pizzería de Paraná". */
  titulo: string;
  /** p. ej. "1.240 votos" o "Votá el tuyo en Paraná Elige" si todavía no hay votos. */
  subtitulo: string;
  /** Top (hasta 5) con votos > 0; vacío si la categoría aún no tiene votos. */
  items: ItemOgRanking[];
};

export type PropsOgLugar = {
  nombre: string;
  /** Mejor categoría donde compite (nombre), o null si no compite en ninguna. */
  categoria: string | null;
  barrio: string | null;
  /** Puesto en esa categoría (null si no hay votos todavía). */
  posicion: number | null;
};

const base = { display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: 64, background: "#faf6f0", color: "#131e30" } as const;

export function plantillaOgRanking({ titulo, subtitulo, items }: PropsOgRanking): ReactElement {
  return (
    <div style={base}>
      <div style={{ display: "flex", fontSize: 64, fontWeight: 800 }}>{titulo}</div>
      <div style={{ display: "flex", fontSize: 32, color: "#f26422", marginTop: 12 }}>{subtitulo}</div>
      {items.map((i) => (
        <div key={i.puesto} style={{ display: "flex", fontSize: 40, marginTop: 16 }}>{`${i.puesto}. ${i.nombre} · ${i.porcentaje}%`}</div>
      ))}
    </div>
  );
}

export function plantillaOgLugar({ nombre, categoria, barrio, posicion }: PropsOgLugar): ReactElement {
  return (
    <div style={base}>
      <div style={{ display: "flex", fontSize: 72, fontWeight: 800 }}>{nombre}</div>
      {categoria ? <div style={{ display: "flex", fontSize: 36, color: "#f26422", marginTop: 12 }}>{posicion ? `n.º ${posicion} en ${categoria}` : categoria}</div> : null}
      {barrio ? <div style={{ display: "flex", fontSize: 30, marginTop: 8 }}>{barrio}</div> : null}
    </div>
  );
}
