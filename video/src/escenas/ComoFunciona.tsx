// Escena 4 · Cómo funciona (12–20 s): elegís una categoría y ves el ranking que votó la gente.
import { AbsoluteFill, Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame } from "remotion";
import { IlustracionAtardecer, IlustracionComida, IlustracionParque, IlustracionSalidas } from "../marca/Ilustraciones";
import { color, fuenteTexto, fuenteTitulo } from "../marca/tema";

// Momento en que se toca "Paisajes" y en que entra el ranking.
const TOQUE = 52;
const RANKING = 78;

const Tarjeta: React.FC<{ nombre: string; desde: number; elegida?: boolean; children: React.ReactNode }> = ({
  nombre,
  desde,
  elegida = false,
  children,
}) => {
  const frame = useCurrentFrame();
  const apretada = elegida
    ? interpolate(frame, [TOQUE, TOQUE + 4, TOQUE + 10], [1, 0.92, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 1;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 18,
        height: 400,
        borderRadius: 48,
        padding: "34px 24px 36px",
        backgroundColor: elegida && frame >= TOQUE ? color.durazno2 : color.durazno,
        outline: elegida && frame >= TOQUE ? `8px solid ${color.lapacho}` : "8px solid transparent",
        opacity: interpolate(frame, [desde, desde + 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        scale:
          apretada *
          interpolate(frame, [desde, desde + 14], [0.6, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 12 }),
          }),
      }}
    >
      <div style={{ width: 360, height: 252 }}>{children}</div>
      <div style={{ fontFamily: fuenteTitulo, fontWeight: 800, fontSize: 58, letterSpacing: "-0.02em", color: color.monte }}>{nombre}</div>
    </div>
  );
};

const Fila: React.FC<{ puesto: number; nombre: string; barrio: string; foto: string; barra: number; desde: number }> = ({
  puesto,
  nombre,
  barrio,
  foto,
  barra,
  desde,
}) => {
  const frame = useCurrentFrame();
  const medalla = puesto === 1 ? color.sol : puesto === 2 ? "#c9ced8" : "#e0a16f";
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 30,
        backgroundColor: color.hoja,
        borderRadius: 40,
        padding: 24,
        boxShadow: "0 1px 3px rgba(19,30,48,0.08), 0 20px 40px -24px rgba(19,30,48,0.35)",
        opacity: interpolate(frame, [desde, desde + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        translate: `${interpolate(frame, [desde, desde + 16], [160, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.16, 1, 0.3, 1),
        })}px 0px`,
      }}
    >
      <div style={{ position: "relative", flexShrink: 0 }}>
        <Img src={staticFile(`fotos/${foto}`)} style={{ width: 190, height: 190, borderRadius: 28, objectFit: "cover", display: "block" }} />
        <div
          style={{
            position: "absolute",
            left: -14,
            top: -14,
            width: 76,
            height: 76,
            borderRadius: 38,
            backgroundColor: medalla,
            border: `6px solid ${color.hoja}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: fuenteTitulo,
            fontWeight: 800,
            fontSize: 40,
            color: color.monte,
          }}
        >
          {puesto}
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: fuenteTitulo, fontWeight: 800, fontSize: 50, lineHeight: 1.05, letterSpacing: "-0.02em", color: color.monte }}>
          {nombre}
        </div>
        <div style={{ fontFamily: fuenteTexto, fontSize: 34, color: color.musgo, marginTop: 6 }}>{barrio}</div>
        <div style={{ marginTop: 18, height: 20, borderRadius: 10, backgroundColor: color.cal }}>
          <div
            style={{
              height: 20,
              borderRadius: 10,
              backgroundColor: puesto === 1 ? color.lapacho : color.linea,
              width: `${interpolate(frame, [desde + 8, desde + 34], [0, barra], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              })}%`,
            }}
          />
        </div>
      </div>
    </div>
  );
};

export const ComoFunciona: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill name="Cómo funciona" style={{ backgroundColor: color.cal, overflow: "hidden" }}>
      {/* Parte 1: las cuatro secciones */}
      <AbsoluteFill
        style={{
          padding: "200px 80px 0",
          opacity: interpolate(frame, [RANKING, RANKING + 10], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          translate: `0px ${interpolate(frame, [RANKING, RANKING + 14], [0, -200], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.7, 0, 0.84, 0),
          })}px`,
        }}
      >
        <Interactive.Div
          name="Título categorías"
          style={{
            fontFamily: fuenteTitulo,
            fontWeight: 800,
            fontSize: 96,
            lineHeight: 1,
            letterSpacing: "-0.04em",
            color: color.monte,
            opacity: interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          Elegí qué tenés ganas de hacer
        </Interactive.Div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32, marginTop: 70 }}>
          <Tarjeta nombre="Comidas" desde={8}>
            <IlustracionComida style={{ width: "100%", height: "100%" }} />
          </Tarjeta>
          <Tarjeta nombre="Paisajes" desde={13} elegida>
            <IlustracionAtardecer style={{ width: "100%", height: "100%" }} />
          </Tarjeta>
          <Tarjeta nombre="Lugares" desde={18}>
            <IlustracionParque style={{ width: "100%", height: "100%" }} />
          </Tarjeta>
          <Tarjeta nombre="Salidas" desde={23}>
            <IlustracionSalidas style={{ width: "100%", height: "100%" }} />
          </Tarjeta>
        </div>
      </AbsoluteFill>

      {/* El dedo que toca "Paisajes" */}
      <div
        style={{
          position: "absolute",
          left: 760,
          top: 600,
          width: 120,
          height: 120,
          borderRadius: 60,
          backgroundColor: "rgba(19,30,48,0.25)",
          border: `6px solid ${color.hoja}`,
          opacity: interpolate(frame, [TOQUE - 14, TOQUE - 6, TOQUE + 10, TOQUE + 18], [0, 1, 1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: interpolate(frame, [TOQUE - 4, TOQUE, TOQUE + 8], [1, 0.8, 1.3], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          translate: `${interpolate(frame, [TOQUE - 14, TOQUE - 2], [80, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          })}px ${interpolate(frame, [TOQUE - 14, TOQUE - 2], [120, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          })}px`,
        }}
      />

      {/* Parte 2: el ranking de Atardeceres */}
      <AbsoluteFill
        style={{
          padding: "180px 80px 0",
          opacity: interpolate(frame, [RANKING + 12, RANKING + 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          translate: `0px ${interpolate(frame, [RANKING + 12, RANKING + 30], [220, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          })}px`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div style={{ width: 170, height: 119, borderRadius: 30, backgroundColor: color.durazno, padding: 8, flexShrink: 0 }}>
            <IlustracionAtardecer style={{ width: "100%", height: "100%" }} />
          </div>
          <div>
            <div style={{ fontFamily: fuenteTexto, fontWeight: 700, fontSize: 30, letterSpacing: "0.22em", color: color.lapachoOscuro }}>
              RANKING
            </div>
            <Interactive.Div
              name="Título ranking"
              style={{ fontFamily: fuenteTitulo, fontWeight: 800, fontSize: 92, lineHeight: 1, letterSpacing: "-0.04em", color: color.monte }}
            >
              Atardeceres
            </Interactive.Div>
          </div>
        </div>
        <Interactive.Div
          name="Pregunta ranking"
          style={{ fontFamily: fuenteTexto, fontSize: 44, color: color.musgo, marginTop: 24 }}
        >
          El mejor lugar para ver el atardecer
        </Interactive.Div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28, marginTop: 50 }}>
          <Fila puesto={1} nombre="Mirador de Puerto Nuevo" barrio="Costanera" foto="costanera-muelle-atardecer.webp" barra={92} desde={RANKING + 16} />
          <Fila puesto={2} nombre="Puerto Sánchez" barrio="Puerto Sánchez" foto="atardecer-rio.webp" barra={74} desde={RANKING + 24} />
          <Fila puesto={3} nombre="Mirador de Bajada Grande" barrio="Bajada Grande" foto="bajada-grande-playa-muelle.webp" barra={61} desde={RANKING + 32} />
        </div>

        <Interactive.Div
          name="Remate ranking"
          style={{
            marginTop: 64,
            fontFamily: fuenteTitulo,
            fontWeight: 800,
            fontSize: 64,
            lineHeight: 1.1,
            letterSpacing: "-0.03em",
            color: color.monte,
            opacity: interpolate(frame, [RANKING + 60, RANKING + 72], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            translate: interpolate(frame, [RANKING + 60, RANKING + 76], ["0px 30px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          Lo eligen los que viven acá.{" "}
          <span style={{ color: color.lapacho }}>No un algoritmo.</span>
        </Interactive.Div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
