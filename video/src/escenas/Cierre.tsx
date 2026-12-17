// Escena 7 · Cierre (30–35 s): "Paraná ya eligió. ¿Y vos?" + link en la bio.
import { AbsoluteFill, Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame } from "remotion";
import { MarcaLogo } from "../marca/Ilustraciones";
import { color, fuenteTexto, fuenteTitulo } from "../marca/tema";

export const Cierre: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill name="Cierre" style={{ backgroundColor: color.monte, overflow: "hidden" }}>
      <Img
        name="Foto atardecer"
        src={staticFile("fotos/atardecer-rio.webp")}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          scale: interpolate(frame, [0, 150], [1.05, 1.2], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(19,30,48,0.35) 0%, rgba(19,30,48,0.55) 40%, rgba(19,30,48,0.92) 100%)" }} />

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 80px", textAlign: "center" }}>
        <Interactive.Div
          name="Ya eligió"
          style={{
            fontFamily: fuenteTitulo,
            fontWeight: 800,
            fontSize: 120,
            lineHeight: 0.98,
            letterSpacing: "-0.045em",
            color: color.hoja,
            opacity: interpolate(frame, [4, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            translate: interpolate(frame, [4, 20], ["0px 50px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          Paraná ya eligió.
        </Interactive.Div>
        <Interactive.Div
          name="Y vos"
          style={{
            marginTop: 30,
            fontFamily: fuenteTitulo,
            fontWeight: 800,
            fontSize: 210,
            lineHeight: 1,
            letterSpacing: "-0.05em",
            color: color.lapacho,
            scale: interpolate(frame, [22, 38], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 9 }),
              output: "perceptual-scale",
            }),
          }}
        >
          ¿Y vos?
        </Interactive.Div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 26,
            marginTop: 110,
            opacity: interpolate(frame, [44, 54], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          <MarcaLogo style={{ width: 92, height: 138 }} />
          <div style={{ fontFamily: fuenteTitulo, fontWeight: 800, fontSize: 92, letterSpacing: "-0.04em", color: color.hoja }}>Paraná Elige</div>
        </div>

        <Interactive.Div
          name="Link en la bio"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            marginTop: 50,
            padding: "22px 50px 26px",
            borderRadius: 999,
            backgroundColor: color.hoja,
            fontFamily: fuenteTitulo,
            fontWeight: 800,
            fontSize: 58,
            color: color.monte,
            opacity: interpolate(frame, [56, 64], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            scale: interpolate(frame, [56, 70], [0.6, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 11 }),
            }),
          }}
        >
          Votá · link en la bio
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke={color.lapacho}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ width: 58, height: 58, translate: `0px ${Math.sin(frame / 5) * 6}px` }}
          >
            <path d="M12 20V4M5 11l7-7 7 7" />
          </svg>
        </Interactive.Div>
      </AbsoluteFill>

      <Interactive.Div
        name="Créditos fotos"
        style={{
          position: "absolute",
          left: 80,
          right: 80,
          bottom: 110,
          textAlign: "center",
          fontFamily: fuenteTexto,
          fontSize: 24,
          lineHeight: 1.35,
          color: "rgba(255,255,255,0.7)",
        }}
      >
        Fotos: Argenz, Claudeo3000 y ANDY ABIR ALAN · Wikimedia Commons · CC BY-SA
      </Interactive.Div>
    </AbsoluteFill>
  );
};
