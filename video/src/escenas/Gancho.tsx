// Escena 1 · Gancho (0–3,5 s): la pregunta que frena el scroll.
import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame } from "remotion";
import { Rayitos } from "../marca/Ilustraciones";
import { color, fuenteTexto, fuenteTitulo } from "../marca/tema";

/** Signo de pregunta que flota y gira despacio, de fondo. */
const Pregunta: React.FC<{ x: number; y: number; tam: number; tinte: string; desde: number; giro: number }> = ({
  x,
  y,
  tam,
  tinte,
  desde,
  giro,
}) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        fontFamily: fuenteTitulo,
        fontWeight: 800,
        fontSize: tam,
        lineHeight: 1,
        color: tinte,
        opacity: interpolate(frame, [desde, desde + 10], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        scale: interpolate(frame, [desde, desde + 14], [0.3, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 12 }),
          output: "perceptual-scale",
        }),
        rotate: `${giro + Math.sin((frame + desde) / 14) * 8}deg`,
        translate: `0px ${Math.sin((frame + desde * 2) / 18) * 14}px`,
      }}
    >
      ?
    </div>
  );
};

export const Gancho: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill name="Gancho" style={{ backgroundColor: color.cal, overflow: "hidden" }}>
      <Pregunta x={90} y={250} tam={200} tinte={color.durazno2} desde={4} giro={-14} />
      <Pregunta x={820} y={330} tam={150} tinte={color.sol} desde={10} giro={18} />
      <Pregunta x={760} y={1390} tam={240} tinte={color.durazno2} desde={16} giro={12} />
      <Pregunta x={120} y={1480} tam={130} tinte={color.lapacho} desde={22} giro={-20} />

      <AbsoluteFill style={{ justifyContent: "center", padding: "0 90px" }}>
        <Interactive.Div
          name="Etiqueta"
          style={{
            fontFamily: fuenteTexto,
            fontWeight: 700,
            fontSize: 34,
            letterSpacing: "0.28em",
            color: color.lapachoOscuro,
            marginBottom: 36,
            opacity: interpolate(frame, [0, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          PARANÁ · ENTRE RÍOS
        </Interactive.Div>

        <div style={{ fontFamily: fuenteTitulo, fontWeight: 800, fontSize: 138, lineHeight: 0.98, letterSpacing: "-0.045em", color: color.monte }}>
          <Interactive.Div
            name="Línea 1"
            style={{
              opacity: interpolate(frame, [0, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
              translate: interpolate(frame, [0, 14], ["0px 80px", "0px 0px"], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              }),
            }}
          >
            ¿Cansado de
          </Interactive.Div>
          <Interactive.Div
            name="Línea 2"
            style={{
              opacity: interpolate(frame, [6, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
              translate: interpolate(frame, [6, 20], ["0px 80px", "0px 0px"], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              }),
            }}
          >
            no saber
          </Interactive.Div>
          <Interactive.Div
            name="Línea 3"
            style={{
              opacity: interpolate(frame, [12, 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
              translate: interpolate(frame, [12, 26], ["0px 80px", "0px 0px"], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              }),
            }}
          >
            a dónde ir
          </Interactive.Div>
        </div>

        <div style={{ position: "relative", marginTop: 44, width: "fit-content" }}>
          <Interactive.Div
            name="En Paraná"
            style={{
              fontFamily: fuenteTitulo,
              fontWeight: 800,
              fontSize: 96,
              letterSpacing: "-0.03em",
              color: color.hoja,
              backgroundColor: color.lapacho,
              borderRadius: 28,
              padding: "6px 36px 14px",
              rotate: "-2deg",
              scale: interpolate(frame, [30, 44], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 11 }),
                output: "perceptual-scale",
              }),
            }}
          >
            en Paraná?
          </Interactive.Div>
          <Rayitos
            style={{
              position: "absolute",
              left: "100%",
              top: -10,
              width: 110,
              height: 110,
              marginLeft: 14,
              opacity: interpolate(frame, [42, 48], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
              scale: interpolate(frame, [42, 54], [0.4, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 10 }),
              }),
            }}
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
