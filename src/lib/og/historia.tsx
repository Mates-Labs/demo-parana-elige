// Plantilla de la imagen para historias (1080x1920, Satori). Márgenes seguros de Instagram:
// nada importante en los primeros 250 px ni en los últimos 340 px (ahí solo hay decoración).

import type { ReactElement } from "react";
import { Pin, Rayitos } from "@/lib/og/plantillas";

export type PropsHistoria = {
  nombre: string;
  categoria: string;
  /** null = todavía no es un dato significativo. */
  puesto: number | null;
  dominio: string;
  foto: { src: string; credito: string | null } | null;
};

const CREMA = "#faf6f0";
const MARINO = "#131e30";
const LAPACHO = "#f26422";
const LAPACHO_TEXTO = "#b9430c";
const DURAZNO = "#fcebd9";
const MUSGO = "#565d6e";

const ARRIBA = 250;
const ABAJO = 340;
const MARGEN = 72;
export const ANCHO_FOTO = 1080 - MARGEN * 2;

/** Tamaño del nombre según el largo, para que entre en 3 líneas como mucho. */
function tamanoNombre(n: number): number {
  if (n <= 14) return 112;
  if (n <= 28) return 96;
  if (n <= 44) return 80;
  if (n <= 70) return 66;
  return 54;
}

/** Alto del bloque de la foto: lo que sobra de la zona segura después del texto. */
export function altoFotoHistoria(nombre: string, categoria: string, conPuesto: boolean): number {
  const tam = tamanoNombre(nombre.length);
  const lineas = Math.min(3, Math.max(1, Math.ceil((nombre.length * tam * 0.56) / ANCHO_FOTO)));
  const lineasCategoria = categoria.length > 30 ? 2 : 1;
  const texto = 110 + 76 + lineas * tam * 1.06 + lineasCategoria * 52 + (conPuesto ? 100 : 0) + 150 + 140;
  return Math.round(Math.min(720, Math.max(360, 1920 - ARRIBA - ABAJO - texto)));
}

export function plantillaHistoria({ nombre, categoria, puesto, dominio, foto }: PropsHistoria): ReactElement {
  const tam = tamanoNombre(nombre.length);
  const alto = altoFotoHistoria(nombre, categoria, puesto !== null);
  return (
    <div style={{ display: "flex", width: "100%", height: "100%", background: CREMA, color: MARINO, fontFamily: "Plus Jakarta Sans", fontWeight: 800, position: "relative" }}>
      {/* Decoración en las zonas que Instagram tapa */}
      <div style={{ display: "flex", position: "absolute", top: -330, right: -210, width: 620, height: 540, borderRadius: 310, background: DURAZNO }} />
      <div style={{ display: "flex", position: "absolute", left: -140, bottom: -420, width: 1360, height: 620, borderRadius: 680, background: LAPACHO }} />
      <div style={{ display: "flex", position: "absolute", top: ARRIBA - 20, right: 56 }}>
        <Rayitos ancho={96} color={LAPACHO} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", position: "absolute", top: ARRIBA, bottom: ABAJO, left: MARGEN, width: ANCHO_FOTO }}>
        <div style={{ display: "flex", alignItems: "center", height: 80, marginBottom: 30 }}>
          <Pin ancho={64} />
          <div style={{ display: "flex", fontSize: 48, letterSpacing: -1.5, marginLeft: 20 }}>Paraná Elige</div>
        </div>

        {foto ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
            <img src={foto.src} width={ANCHO_FOTO} height={alto} style={{ borderRadius: 48 }} />
            <div style={{ display: "flex", minHeight: 44, marginTop: 12, fontSize: 24, lineHeight: 1.25, color: MUSGO }}>{foto.credito ?? ""}</div>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: ANCHO_FOTO, height: alto + 56, borderRadius: 48, background: MARINO, position: "relative", overflow: "hidden" }}>
            <div style={{ display: "flex", position: "absolute", width: alto * 0.86, height: alto * 0.86, borderRadius: alto, background: DURAZNO }} />
            <div style={{ display: "flex", position: "absolute" }}>
              <Pin ancho={Math.round(alto * 0.54)} />
            </div>
            <div style={{ display: "flex", position: "absolute", top: 40, right: 40 }}>
              <Rayitos ancho={90} color={LAPACHO} />
            </div>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
          <div style={{ display: "flex", fontSize: 52, color: LAPACHO_TEXTO }}>Voté por</div>
          <div style={{ display: "block", fontSize: tam, lineHeight: 1.06, letterSpacing: -tam * 0.03, lineClamp: 3 }}>{nombre}</div>
          <div style={{ display: "block", marginTop: 16, fontSize: 42, lineHeight: 1.2, color: MUSGO, lineClamp: 2 }}>{`${categoria} en\u00a0Paraná`}</div>
          {puesto !== null ? (
            <div style={{ display: "flex", marginTop: 24 }}>
              <div style={{ display: "flex", padding: "12px 34px", borderRadius: 60, background: DURAZNO, color: LAPACHO_TEXTO, fontSize: 40 }}>{`Hoy va n.º ${puesto}`}</div>
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 150, borderRadius: 44, background: MARINO, color: "#ffffff" }}>
          <div style={{ display: "flex", fontSize: 52, letterSpacing: -1 }}>Votá el tuyo</div>
          <div style={{ display: "flex", marginTop: 4, fontSize: dominio.length > 34 ? 26 : 32, color: "#ffc9a3" }}>{dominio}</div>
        </div>
      </div>
    </div>
  );
}
