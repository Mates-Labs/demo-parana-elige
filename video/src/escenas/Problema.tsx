// Escena 2 · El problema (3,5–8 s): el chat de siempre que no se decide nunca.
import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame } from "remotion";
import { color, fuenteTexto, fuenteTitulo } from "../marca/tema";

const Burbuja: React.FC<{ texto: string; autor?: string; mia?: boolean; desde: number }> = ({ texto, autor, mia = false, desde }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        alignSelf: mia ? "flex-end" : "flex-start",
        maxWidth: 680,
        backgroundColor: mia ? "#d9fdd3" : color.hoja,
        color: color.monte,
        borderRadius: 34,
        borderBottomLeftRadius: mia ? 34 : 8,
        borderBottomRightRadius: mia ? 8 : 34,
        padding: "20px 32px 22px",
        boxShadow: "0 2px 0 rgba(19,30,48,0.08)",
        transformOrigin: mia ? "100% 100%" : "0% 100%",
        opacity: interpolate(frame, [desde, desde + 5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        scale: interpolate(frame, [desde, desde + 12], [0.5, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 13 }),
          output: "perceptual-scale",
        }),
      }}
    >
      {autor ? (
        <div style={{ fontFamily: fuenteTexto, fontWeight: 700, fontSize: 30, color: color.lapachoOscuro, marginBottom: 4 }}>{autor}</div>
      ) : null}
      <div style={{ fontFamily: fuenteTexto, fontSize: 50, lineHeight: 1.18 }}>{texto}</div>
    </div>
  );
};

export const Problema: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill name="Problema" style={{ backgroundColor: color.monte, padding: "190px 80px 0" }}>
      <Interactive.Div
        name="Título"
        style={{
          fontFamily: fuenteTitulo,
          fontWeight: 800,
          fontSize: 92,
          lineHeight: 1.02,
          letterSpacing: "-0.04em",
          color: color.hoja,
          opacity: interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          translate: interpolate(frame, [0, 14], ["0px 40px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Siempre la misma pregunta…
      </Interactive.Div>

      {/* El chat del grupo */}
      <div
        style={{
          marginTop: 70,
          backgroundColor: "#efe7dc",
          borderRadius: 48,
          padding: "0 0 40px",
          overflow: "hidden",
          opacity: interpolate(frame, [4, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24, backgroundColor: color.monte2, padding: "26px 36px" }}>
          <div style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: color.sol }} />
          <div>
            <div style={{ fontFamily: fuenteTexto, fontWeight: 700, fontSize: 40, color: color.hoja }}>Los de siempre</div>
            <div style={{ fontFamily: fuenteTexto, fontSize: 28, color: "#b8c0cf" }}>Juli, Fede, Caro, vos</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22, padding: "36px 32px 0" }}>
          <Burbuja autor="Juli" texto="¿Y dónde vamos hoy?" desde={14} />
          <Burbuja autor="Fede" texto="Ni idea, elegí vos" desde={32} />
          <Burbuja mia texto="¿Lo de siempre?" desde={50} />
          <Burbuja autor="Caro" texto="Otra vez…" desde={66} />
        </div>
      </div>

      <Interactive.Div
        name="Remate"
        style={{
          marginTop: 64,
          fontFamily: fuenteTitulo,
          fontWeight: 800,
          fontSize: 70,
          lineHeight: 1.08,
          letterSpacing: "-0.03em",
          color: color.hoja,
          opacity: interpolate(frame, [84, 94], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          translate: interpolate(frame, [84, 100], ["0px 40px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        …y siempre terminás en <span style={{ color: color.lapacho }}>el mismo lugar.</span>
      </Interactive.Div>
    </AbsoluteFill>
  );
};
