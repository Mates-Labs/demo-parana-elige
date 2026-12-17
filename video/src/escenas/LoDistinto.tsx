// Escena 5 · Lo distinto (20–25 s): hay ranking para cada plan, y ves qué está abierto ahora.
import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame } from "remotion";
import { IlustracionRio, IlustracionSalidas } from "../marca/Ilustraciones";
import { color, fuenteTexto, fuenteTitulo } from "../marca/tema";

const Caso: React.FC<{ pregunta: string; etiqueta: string; desde: number; giro: number; children: React.ReactNode }> = ({
  pregunta,
  etiqueta,
  desde,
  giro,
  children,
}) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 32,
        backgroundColor: color.hoja,
        borderRadius: 48,
        padding: "34px 40px",
        boxShadow: "0 30px 60px -30px rgba(19,30,48,0.55)",
        opacity: interpolate(frame, [desde, desde + 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        rotate: `${interpolate(frame, [desde, desde + 18], [giro * 4, giro], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 14 }),
        })}deg`,
        translate: `${interpolate(frame, [desde, desde + 18], [900, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 16 }),
        })}px 0px`,
      }}
    >
      <div style={{ width: 200, height: 140, flexShrink: 0, borderRadius: 28, backgroundColor: color.durazno, overflow: "hidden" }}>{children}</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: fuenteTitulo, fontWeight: 800, fontSize: 58, lineHeight: 1.04, letterSpacing: "-0.03em", color: color.monte }}>
          {pregunta}
        </div>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            marginTop: 16,
            padding: "8px 24px 10px",
            borderRadius: 999,
            backgroundColor: color.durazno,
            fontFamily: fuenteTexto,
            fontWeight: 700,
            fontSize: 36,
            color: color.lapachoOscuro,
          }}
        >
          {etiqueta}
        </div>
      </div>
    </div>
  );
};

export const LoDistinto: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill name="Lo distinto" style={{ backgroundColor: color.lapacho, padding: "200px 70px 0", overflow: "hidden" }}>
      <Interactive.Div
        name="Título"
        style={{
          fontFamily: fuenteTitulo,
          fontWeight: 800,
          fontSize: 118,
          lineHeight: 0.96,
          letterSpacing: "-0.045em",
          color: color.hoja,
          opacity: interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          translate: interpolate(frame, [0, 16], ["0px 50px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Hay ranking para cada plan.
      </Interactive.Div>

      <div style={{ display: "flex", flexDirection: "column", gap: 40, marginTop: 80 }}>
        <Caso pregunta="¿Primera cita?" etiqueta="Para una cita" desde={16} giro={-2}>
          <IlustracionSalidas style={{ width: "100%", height: "100%" }} />
        </Caso>
        <Caso pregunta="¿Viene alguien de afuera?" etiqueta="Para llevar visitas" desde={48} giro={1.5}>
          <IlustracionRio style={{ width: "100%", height: "100%" }} />
        </Caso>
        <Caso pregunta="¿Qué está abierto ahora?" etiqueta="Abierto ahora · en el mapa" desde={80} giro={-1.5}>
          {/* Mini mapa con pines */}
          <svg viewBox="0 0 200 140" style={{ width: "100%", height: "100%" }}>
            <rect width="200" height="140" fill={color.okClaro} />
            <path d="M-10 108C40 90 80 120 130 96S190 70 210 76V150H-10Z" fill={color.cielo} />
            <path d="M0 40H200M60 0V140M140 0V100" stroke={color.hoja} strokeWidth="8" />
            <g>
              <path d="M60 64c-12-16-20-24-20-34a20 20 0 0 1 40 0c0 10-8 18-20 34Z" fill={color.lapacho} />
              <circle cx="60" cy="30" r="8" fill={color.hoja} />
            </g>
            <g>
              <path d="M140 84c-10-13-16-20-16-28a16 16 0 0 1 32 0c0 8-6 15-16 28Z" fill={color.ok} />
              <circle cx="140" cy="56" r="6" fill={color.hoja} />
            </g>
          </svg>
        </Caso>
      </div>
    </AbsoluteFill>
  );
};
