// Plantillas JSX de las imágenes Open Graph (1200x630) para ImageResponse (Satori).
// Reglas de Satori: todo contenedor con más de un hijo es flex, solo estilos inline,
// una única fuente (Plus Jakarta Sans 800, cargada en lib/og/fuentes.ts). Sin fotos.
// Contrato fijo (lo usan /api/og/*): plantillaOgRanking y plantillaOgLugar.

import type { CSSProperties, ReactElement } from "react";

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

const CREMA = "#faf6f0";
const MARINO = "#131e30";
const LAPACHO = "#f26422";
const LAPACHO_TEXTO = "#b9430c"; // legible sobre crema/durazno en tamaños chicos
const DURAZNO = "#fcebd9";
const MUSGO = "#565d6e";

const LEMA = "Votá y descubrí lo mejor de Paraná";

const lienzo: CSSProperties = {
  display: "flex",
  width: "100%",
  height: "100%",
  background: CREMA,
  color: MARINO,
  fontFamily: "Plus Jakarta Sans",
  fontWeight: 800,
  position: "relative",
};

/** Pin con corona: el mismo vector que public/icons/marca.svg (marca nueva), con ids propios para Satori. */
export function Pin({ ancho }: { ancho: number }) {
  // `ancho` conserva la escala histórica (alto = ancho * 52 / 44); el vector nuevo es más angosto.
  const alto = Math.round((ancho * 52) / 44);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={Math.round((alto * 320) / 482)} height={alto} viewBox="96 20 320 482">
      <defs>
        <linearGradient id="og-pin" x1="0" y1="118" x2="0" y2="492" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ff8a42" />
          <stop offset="1" stopColor="#f2602a" />
        </linearGradient>
        <linearGradient id="og-oro" x1="0" y1="42" x2="0" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffd54a" />
          <stop offset="1" stopColor="#ffbb14" />
        </linearGradient>
      </defs>
      <path d="M166 64 212 110 256 42 300 110 346 64 340 160H172Z" fill="url(#og-oro)" stroke="#e69800" strokeWidth="9" strokeLinejoin="round" />
      <circle cx="166" cy="64" r="14" fill="#ffd548" stroke="#f0a800" strokeWidth="4" />
      <circle cx="256" cy="42" r="14" fill="#ffd548" stroke="#f0a800" strokeWidth="4" />
      <circle cx="346" cy="64" r="14" fill="#ffd548" stroke="#f0a800" strokeWidth="4" />
      <path d="M256 492C300 430 406 340 406 268a150 150 0 0 0-300 0c0 72 106 162 150 224Z" fill="url(#og-pin)" />
      <circle cx="256" cy="270" r="58" fill="#ffffff" />
    </svg>
  );
}

export function Rayitos({ ancho, color }: { ancho: number; color: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={ancho} height={ancho} viewBox="0 0 70 70" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round">
      <path d="M8 12 38 24" />
      <path d="M6 36 42 38" />
      <path d="M10 60 38 50" />
    </svg>
  );
}

function Marca() {
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <Pin ancho={52} />
      <div style={{ display: "flex", fontSize: 38, letterSpacing: -1.2, marginLeft: 16 }}>Paraná Elige</div>
    </div>
  );
}

function Pie() {
  return (
    <div style={{ display: "flex", alignItems: "center", fontSize: 28, color: MUSGO }}>
      <div style={{ display: "flex", width: 36, height: 8, borderRadius: 4, background: LAPACHO, marginRight: 14 }} />
      <div style={{ display: "flex" }}>{LEMA}</div>
    </div>
  );
}

/** Tamaño del título según el largo, para que nunca desborde. */
function tamanoTitulo(texto: string, grande: number): number {
  const n = texto.length;
  if (n <= 18) return grande;
  if (n <= 30) return Math.round(grande * 0.86);
  if (n <= 46) return Math.round(grande * 0.72);
  return Math.round(grande * 0.6);
}

export function plantillaOgRanking({ titulo, subtitulo, items }: PropsOgRanking): ReactElement {
  const lista = items.slice(0, 5);
  const tam = tamanoTitulo(titulo, 78);
  return (
    <div style={lienzo}>
      {/* Izquierda: marca, título, lema */}
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 610, height: "100%", padding: "56px 0 52px 64px" }}>
        <Marca />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: tam, lineHeight: 1.04, letterSpacing: -tam * 0.035, lineClamp: 4 }}>{titulo}</div>
          <div style={{ display: "flex", fontSize: 34, color: LAPACHO_TEXTO, marginTop: 22 }}>{subtitulo}</div>
        </div>
        <Pie />
      </div>

      {/* Derecha: podio */}
      <div style={{ display: "flex", flex: 1, padding: "48px 56px 48px 24px" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: "100%", height: "100%", background: DURAZNO, borderRadius: 44, padding: "0 36px", position: "relative" }}>
          {lista.length > 0 ? (
            lista.map((it, i) => (
              <div key={it.puesto + it.nombre} style={{ display: "flex", alignItems: "center", height: lista.length > 3 ? 84 : 112, borderBottom: i < lista.length - 1 ? "2px solid #f0d6b8" : "none" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: i === 0 ? 64 : 54,
                    height: i === 0 ? 64 : 54,
                    borderRadius: 40,
                    background: i === 0 ? LAPACHO : MARINO,
                    color: "#ffffff",
                    fontSize: i === 0 ? 36 : 30,
                    flexShrink: 0,
                  }}
                >
                  {it.puesto}
                </div>
                <div style={{ display: "flex", flex: 1, minWidth: 0, fontSize: lista.length > 3 ? 30 : 34, marginLeft: 20, lineHeight: 1.1, lineClamp: 2 }}>{it.nombre}</div>
                <div style={{ display: "flex", fontSize: lista.length > 3 ? 32 : 38, color: LAPACHO_TEXTO, marginLeft: 14, flexShrink: 0 }}>{`${it.porcentaje}%`}</div>
              </div>
            ))
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
              <Pin ancho={118} />
              <div style={{ display: "flex", fontSize: 40, lineHeight: 1.1, marginTop: 26, textAlign: "center" }}>Todavía nadie votó</div>
              <div style={{ display: "flex", fontSize: 32, color: LAPACHO_TEXTO, marginTop: 10 }}>Sé el primero</div>
            </div>
          )}
          {lista.length > 0 && lista.length <= 3 ? (
            <div style={{ display: "flex", alignItems: "center", marginTop: 30, fontSize: 30, color: LAPACHO_TEXTO }}>
              <Pin ancho={34} />
              <div style={{ display: "flex", marginLeft: 14 }}>Sumá tu voto</div>
            </div>
          ) : null}
          <div style={{ display: "flex", position: "absolute", top: 14, right: 18 }}>
            <Rayitos ancho={46} color={LAPACHO} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function plantillaOgLugar({ nombre, categoria, barrio, posicion }: PropsOgLugar): ReactElement {
  const tam = tamanoTitulo(nombre, 92);
  const conPuesto = posicion !== null && posicion > 0;
  return (
    <div style={lienzo}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 740, height: "100%", padding: "56px 0 52px 64px" }}>
        <Marca />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: tam, lineHeight: 1.03, letterSpacing: -tam * 0.035, lineClamp: 3 }}>{nombre}</div>
          {barrio ? (
            <div style={{ display: "flex", alignItems: "center", fontSize: 36, color: MUSGO, marginTop: 24 }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="26" height="30" viewBox="0 0 44 52" style={{ marginRight: 12 }}>
                <path d="M22 50C12 37 4 29 4 21a18 18 0 1 1 36 0c0 8-8 16-18 29Z" fill={MUSGO} />
                <circle cx="22" cy="22" r="7.5" fill={CREMA} />
              </svg>
              <div style={{ display: "flex", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 620 }}>{barrio}</div>
            </div>
          ) : null}
        </div>
        <Pie />
      </div>

      <div style={{ display: "flex", flex: 1, padding: "48px 56px 48px 12px" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: DURAZNO, borderRadius: 44, padding: "0 28px", position: "relative", textAlign: "center" }}>
          {conPuesto ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
              <div style={{ display: "flex", alignItems: "flex-start", color: LAPACHO, lineHeight: 1 }}>
                <div style={{ display: "flex", fontSize: 64, marginTop: 30 }}>n.º</div>
                <div style={{ display: "flex", fontSize: 240, letterSpacing: -8, marginLeft: 6 }}>{posicion}</div>
              </div>
              {categoria ? <div style={{ display: "flex", fontSize: 34, lineHeight: 1.12, marginTop: 10, lineClamp: 2, justifyContent: "center", textAlign: "center" }}>{`en ${categoria}`}</div> : null}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
              <Pin ancho={150} />
              {categoria ? <div style={{ display: "flex", fontSize: 34, lineHeight: 1.12, marginTop: 28, lineClamp: 2, justifyContent: "center", textAlign: "center" }}>{categoria}</div> : null}
              <div style={{ display: "flex", fontSize: 28, color: LAPACHO_TEXTO, marginTop: 14 }}>Votalo en Paraná Elige</div>
            </div>
          )}
          <div style={{ display: "flex", position: "absolute", top: 14, right: 18 }}>
            <Rayitos ancho={46} color={LAPACHO} />
          </div>
        </div>
      </div>
    </div>
  );
}
