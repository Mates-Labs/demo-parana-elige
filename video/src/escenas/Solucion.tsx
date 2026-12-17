// Escena 3 · La solución (8–12 s): aparece Paraná Elige.
import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame } from "remotion";
import { Destellos, IlustracionPuente, MarcaLogo, Rayitos } from "../marca/Ilustraciones";
import { color, fuenteTexto, fuenteTitulo } from "../marca/tema";

export const Solucion: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill name="Solución" style={{ backgroundColor: color.cal, overflow: "hidden" }}>
      <AbsoluteFill style={{ padding: "200px 90px 0" }}>
        <Interactive.Div
          name="Por eso existe"
          style={{
            fontFamily: fuenteTexto,
            fontWeight: 700,
            fontSize: 52,
            color: color.musgo,
            opacity: interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          Por eso existe
        </Interactive.Div>

        <div style={{ display: "flex", alignItems: "center", gap: 36, marginTop: 30 }}>
          <div style={{ position: "relative", width: 190, height: 286, flexShrink: 0 }}>
            <MarcaLogo
              style={{
                width: 190,
                height: 286,
                transformOrigin: "50% 100%",
                scale: interpolate(frame, [6, 22], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.spring({ damping: 9 }),
                  output: "perceptual-scale",
                }),
                translate: interpolate(frame, [6, 22], ["0px -120px", "0px 0px"], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.bezier(0.34, 1.56, 0.64, 1),
                }),
              }}
            />
            <Destellos
              style={{
                position: "absolute",
                right: -50,
                top: -20,
                width: 80,
                height: 80,
                opacity: interpolate(frame, [20, 26], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
              }}
            />
          </div>

          <div
            style={{
              fontFamily: fuenteTitulo,
              fontWeight: 800,
              fontSize: 168,
              lineHeight: 0.9,
              letterSpacing: "-0.045em",
              color: color.monte,
            }}
          >
            <Interactive.Div
              name="Paraná"
              style={{
                opacity: interpolate(frame, [14, 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
                translate: interpolate(frame, [14, 30], ["60px 0px", "0px 0px"], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.bezier(0.16, 1, 0.3, 1),
                }),
              }}
            >
              Paraná
            </Interactive.Div>
            <div style={{ position: "relative", width: "fit-content" }}>
              <Interactive.Div
                name="Elige"
                style={{
                  opacity: interpolate(frame, [20, 28], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
                  translate: interpolate(frame, [20, 36], ["60px 0px", "0px 0px"], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: Easing.bezier(0.16, 1, 0.3, 1),
                  }),
                }}
              >
                Elige
              </Interactive.Div>
              <Rayitos
                style={{
                  position: "absolute",
                  left: "100%",
                  bottom: 10,
                  width: 80,
                  height: 80,
                  marginLeft: 8,
                  opacity: interpolate(frame, [34, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
                }}
              />
            </div>
          </div>
        </div>

        <Interactive.Div
          name="Bajada"
          style={{
            marginTop: 70,
            fontFamily: fuenteTitulo,
            fontWeight: 700,
            fontSize: 64,
            lineHeight: 1.12,
            letterSpacing: "-0.02em",
            color: color.monte,
            opacity: interpolate(frame, [38, 48], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            translate: interpolate(frame, [38, 54], ["0px 40px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          Los lugares favoritos de la ciudad,{" "}
          <span style={{ backgroundColor: color.lapacho, color: color.hoja, borderRadius: 16, padding: "0 14px 4px", boxDecorationBreak: "clone" }}>
            votados por la gente.
          </span>
        </Interactive.Div>
      </AbsoluteFill>

      <IlustracionPuente
        style={{
          position: "absolute",
          left: 40,
          bottom: 80,
          width: 1000,
          height: 686,
          translate: interpolate(frame, [10, 40], ["0px 500px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      />
    </AbsoluteFill>
  );
};
