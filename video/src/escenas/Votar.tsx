// Escena 6 · Votar (25–30 s): votás y lo compartís en tu historia.
import { AbsoluteFill, Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Destellos, MarcaLogo } from "../marca/Ilustraciones";
import { color, fuenteTexto, fuenteTitulo } from "../marca/tema";

const TOQUE = 40;
const HISTORIA = 80;

export const Votar: React.FC = () => {
  const frame = useCurrentFrame();
  const votado = frame >= TOQUE + 4;

  return (
    <AbsoluteFill name="Votar" style={{ backgroundColor: color.cal, overflow: "hidden" }}>
      <AbsoluteFill style={{ padding: "190px 80px 0" }}>
        <Interactive.Div
          name="Título"
          style={{
            fontFamily: fuenteTitulo,
            fontWeight: 800,
            fontSize: 112,
            lineHeight: 0.96,
            letterSpacing: "-0.045em",
            color: color.monte,
            opacity: interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          Y lo mejor: <span style={{ color: color.lapacho }}>vos votás.</span>
        </Interactive.Div>
      </AbsoluteFill>

      {/* Tarjeta del lugar con el botón Votar */}
      <div
        style={{
          position: "absolute",
          left: 80,
          top: 520,
          width: 920,
          backgroundColor: color.hoja,
          borderRadius: 56,
          overflow: "hidden",
          boxShadow: "0 1px 3px rgba(19,30,48,0.08), 0 30px 60px -30px rgba(19,30,48,0.4)",
          opacity: interpolate(frame, [4, 12, HISTORIA, HISTORIA + 12], [0, 1, 1, 0.35], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: interpolate(frame, [4, 18, HISTORIA, HISTORIA + 16], [0.9, 1, 1, 0.86], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        <Img src={staticFile("fotos/costanera-muelle-atardecer.webp")} style={{ width: 920, height: 480, objectFit: "cover", display: "block" }} />
        <div style={{ padding: "36px 44px 44px" }}>
          <div
            style={{
              display: "inline-block",
              padding: "6px 22px 8px",
              borderRadius: 999,
              backgroundColor: color.durazno,
              fontFamily: fuenteTexto,
              fontWeight: 700,
              fontSize: 32,
              color: color.lapachoOscuro,
            }}
          >
            Atardeceres
          </div>
          <div style={{ fontFamily: fuenteTitulo, fontWeight: 800, fontSize: 66, letterSpacing: "-0.03em", color: color.monte, marginTop: 14 }}>
            Mirador de Puerto Nuevo
          </div>
          <div style={{ position: "relative", marginTop: 34 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 20,
                height: 130,
                borderRadius: 999,
                backgroundColor: votado ? color.ok : color.lapacho,
                fontFamily: fuenteTitulo,
                fontWeight: 800,
                fontSize: 60,
                color: color.hoja,
                scale: interpolate(frame, [TOQUE - 2, TOQUE + 3, TOQUE + 12], [1, 0.93, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.spring({ damping: 10 }),
                }),
              }}
            >
              {votado ? (
                <>
                  <svg viewBox="0 0 24 24" style={{ width: 64, height: 64 }} fill="none" stroke={color.hoja} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <path
                      d="M4 12.5 9.5 18 20 6.5"
                      strokeDasharray="26"
                      strokeDashoffset={interpolate(frame, [TOQUE + 4, TOQUE + 14], [26, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
                    />
                  </svg>
                  ¡Votaste!
                </>
              ) : (
                "Votar"
              )}
            </div>
            <Destellos
              style={{
                position: "absolute",
                right: 30,
                top: 25,
                width: 80,
                height: 80,
                opacity: interpolate(frame, [TOQUE + 4, TOQUE + 8, TOQUE + 30, TOQUE + 38], [0, 1, 1, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
                scale: interpolate(frame, [TOQUE + 4, TOQUE + 16], [0.4, 1.1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.spring({ damping: 10 }),
                }),
              }}
            />
          </div>
        </div>
      </div>

      {/* Dedo que toca el botón */}
      <div
        style={{
          position: "absolute",
          left: 480,
          top: 1220,
          width: 120,
          height: 120,
          borderRadius: 60,
          backgroundColor: "rgba(19,30,48,0.25)",
          border: `6px solid ${color.hoja}`,
          opacity: interpolate(frame, [TOQUE - 14, TOQUE - 6, TOQUE + 8, TOQUE + 16], [0, 1, 1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: interpolate(frame, [TOQUE - 4, TOQUE, TOQUE + 8], [1, 0.8, 1.3], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          translate: `0px ${interpolate(frame, [TOQUE - 14, TOQUE - 2], [160, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          })}px`,
        }}
      />

      {/* La historia de Instagram que se genera al votar */}
      <div
        style={{
          position: "absolute",
          left: 250,
          top: 470,
          width: 580,
          height: 1031,
          borderRadius: 40,
          overflow: "hidden",
          backgroundColor: color.monte,
          boxShadow: "0 40px 80px -30px rgba(19,30,48,0.7)",
          opacity: interpolate(frame, [HISTORIA, HISTORIA + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          rotate: `${interpolate(frame, [HISTORIA, HISTORIA + 22], [10, 3], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 14 }),
          })}deg`,
          translate: `0px ${interpolate(frame, [HISTORIA, HISTORIA + 22], [1100, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 16 }),
          })}px`,
        }}
      >
        <Img src={staticFile("fotos/costanera-muelle-atardecer.webp")} style={{ position: "absolute", inset: 0, width: 580, height: 1031, objectFit: "cover" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(19,30,48,0.1) 30%, rgba(19,30,48,0.92) 78%)" }} />
        {/* Barritas de progreso de la historia */}
        <div style={{ position: "absolute", left: 20, right: 20, top: 20, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.4)" }}>
          <div
            style={{
              height: 6,
              borderRadius: 3,
              backgroundColor: color.hoja,
              width: `${interpolate(frame, [HISTORIA + 10, HISTORIA + 85], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}%`,
            }}
          />
        </div>
        <div style={{ position: "absolute", left: 40, right: 40, bottom: 50 }}>
          <div style={{ fontFamily: fuenteTexto, fontWeight: 700, fontSize: 26, letterSpacing: "0.2em", color: color.sol }}>MI VOTO</div>
          <div style={{ fontFamily: fuenteTitulo, fontWeight: 800, fontSize: 40, lineHeight: 1.05, color: color.hoja, marginTop: 10 }}>
            El mejor atardecer de Paraná es
          </div>
          <div
            style={{
              display: "inline-block",
              marginTop: 14,
              padding: "6px 18px 10px",
              borderRadius: 16,
              backgroundColor: color.lapacho,
              fontFamily: fuenteTitulo,
              fontWeight: 800,
              fontSize: 46,
              lineHeight: 1.05,
              color: color.hoja,
            }}
          >
            Mirador de Puerto Nuevo
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 34 }}>
            <MarcaLogo style={{ width: 40, height: 60 }} />
            <div style={{ fontFamily: fuenteTitulo, fontWeight: 800, fontSize: 34, color: color.hoja }}>Paraná Elige</div>
          </div>
        </div>
      </div>

      <Interactive.Div
        name="Bajada"
        style={{
          position: "absolute",
          left: 80,
          right: 80,
          top: 1560,
          textAlign: "center",
          fontFamily: fuenteTitulo,
          fontWeight: 800,
          fontSize: 54,
          lineHeight: 1.12,
          letterSpacing: "-0.02em",
          color: color.monte,
          opacity: interpolate(frame, [HISTORIA + 20, HISTORIA + 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      >
        Un voto por categoría.
        <br />Y lo compartís en tu historia.
      </Interactive.Div>
    </AbsoluteFill>
  );
};
