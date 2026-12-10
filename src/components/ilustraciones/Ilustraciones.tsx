// Ilustraciones vectoriales flat, hechas a medida para Paraná Elige.
// Todas son decorativas (aria-hidden): el texto de cada tarjeta ya dice lo que son.

import { useId, type SVGProps } from "react";

type Props = SVGProps<SVGSVGElement>;

const NAVY = "#131e30";
const CORAL = "#f26422";
const SOL = "#f7b32b";

/* ----------------------------------------------------------------------------
   Piezas gráficas sueltas
---------------------------------------------------------------------------- */

/** Corona de 3 puntas (la del logo). */
function Corona({ x = 0, y = 0, s = 1, color = "#fff" }: { x?: number; y?: number; s?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={color}>
      <path d="M-30 18 L-36 -18 L-16 -2 L0 -26 L16 -2 L36 -18 L30 18 Z" strokeLinejoin="round" />
      <rect x="-30" y="21" width="60" height="9" rx="3" />
    </g>
  );
}

/** Pin con corona. `corona` cambia el color de la corona (amarilla en el logo). */
export function PinCorona({ corona = "#fff", className, ...rest }: Props & { corona?: string }) {
  return (
    <svg viewBox="0 0 100 130" aria-hidden="true" className={className} {...rest}>
      <path d="M50 126C26 94 8 72 8 48a42 42 0 1 1 84 0c0 24-18 46-42 78Z" fill={CORAL} />
      <path d="M22 40a30 30 0 0 1 22-27 40 40 0 0 0-22 27Z" fill="#fff" opacity=".22" />
      <Corona x={50} y={46} s={0.78} color={corona} />
    </svg>
  );
}

/** Marca del logo: pin naranja con degradé, círculo blanco y corona dorada atrás (mismo vector que public/icons/marca.svg). */
export function MarcaLogo({ className, ...rest }: Props) {
  const id = useId();
  return (
    <svg viewBox="96 20 320 482" aria-hidden="true" className={className} {...rest}>
      <defs>
        <linearGradient id={`${id}-pin`} x1="0" y1="118" x2="0" y2="492" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ff8a42" />
          <stop offset="1" stopColor="#f2602a" />
        </linearGradient>
        <linearGradient id={`${id}-oro`} x1="0" y1="42" x2="0" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffd54a" />
          <stop offset="1" stopColor="#ffbb14" />
        </linearGradient>
      </defs>
      <path d="M166 64 212 110 256 42 300 110 346 64 340 160H172Z" fill={`url(#${id}-oro)`} stroke="#e69800" strokeWidth="9" strokeLinejoin="round" />
      <g fill="#ffd548" stroke="#f0a800" strokeWidth="4">
        <circle cx="166" cy="64" r="14" />
        <circle cx="256" cy="42" r="14" />
        <circle cx="346" cy="64" r="14" />
      </g>
      <path d="M256 492C300 430 406 340 406 268a150 150 0 0 0-300 0c0 72 106 162 150 224Z" fill={`url(#${id}-pin)`} />
      <circle cx="256" cy="270" r="58" fill="#fff" />
    </svg>
  );
}

/** Tres rayitos naranjas dibujados a mano. */
export function Rayitos({ className, color = CORAL, ...rest }: Props & { color?: string }) {
  return (
    <svg viewBox="0 0 70 70" aria-hidden="true" className={className} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" {...rest}>
      <path d="M8 12 38 24" />
      <path d="M6 36 42 38" />
      <path d="M10 60 38 50" />
    </svg>
  );
}

/** Tres destellos (sobre el pin y las tarjetas). */
export function Destellos({ className, color = SOL, ...rest }: Props & { color?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className} fill="none" stroke={color} strokeWidth="4.5" strokeLinecap="round" {...rest}>
      <path d="M6 22 2 12" />
      <path d="M17 14 16 3" />
      <path d="M28 18 35 9" />
    </svg>
  );
}

/** Flecha curva dibujada a mano. */
export function FlechaCurva({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 90 40" aria-hidden="true" className={className} fill="none" stroke={NAVY} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" {...rest}>
      <path d="M3 30C28 38 56 30 82 10" />
      <path d="M66 8l16 2-4 15" />
    </svg>
  );
}

/** Tres ondas del río (pie de página). */
export function Ondas({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 90 30" aria-hidden="true" className={className} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" {...rest}>
      <path d="M4 8c8-7 14 7 22 0s14 7 22 0 14 7 22 0 10 3 14 0" />
      <path d="M12 16c8-7 14 7 22 0s14 7 22 0 14 7 22 0" />
      <path d="M4 24c8-7 14 7 22 0s14 7 22 0 14 7 22 0 10 3 14 0" />
    </svg>
  );
}

/** Ola oscura orgánica del pie. */
export function OlaPie({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true" className={className} {...rest}>
      <path d="M0 60V34C160 6 300 2 460 14s300 34 480 24 330-36 500-14V60Z" fill={NAVY} />
    </svg>
  );
}

/* ----------------------------------------------------------------------------
   Hero: la costanera y el puente sobre el Paraná
---------------------------------------------------------------------------- */

// Torres del puente (centro x) y anclajes de los cables sobre el tablero: simétricos respecto de cada torre
const TORRE_A = 292;
const TORRE_B = 552;
const CABLES_A = Array.from({ length: 13 }, (_, i) => TORRE_A - 78 + i * 13);
const CABLES_B = Array.from({ length: 13 }, (_, i) => TORRE_B - 78 + i * 13);
const TABLERO_Y = 296; // cara superior del tablero (línea horizontal continua)

// Senda de la costanera: el borde del río es una recta con pendiente fija; baranda y banco la siguen
const PENDIENTE = 0.26;
const bordeSenda = (x: number) => 540 - (x - 400) * PENDIENTE;
const POSTES = Array.from({ length: 9 }, (_, i) => 436 + i * 56);

function Pajaro({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path d="M0 0q9-9 18 0q9-9 18 0" transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke="#2b3550" strokeWidth="3" strokeLinecap="round" />;
}

/** Arbusto con sombra de contacto: la base queda apoyada en el césped. */
function Arbusto({ x, y, w = 1, c = "#6fa05a", d = "#5a9049" }: { x: number; y: number; w?: number; c?: string; d?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${w})`}>
      <ellipse cx="0" cy="22" rx="52" ry="8" fill="#3f7237" opacity=".35" />
      <ellipse cx="0" cy="0" rx="46" ry="26" fill={d} />
      <ellipse cx="-18" cy="-10" rx="30" ry="22" fill={c} />
      <ellipse cx="20" cy="-8" rx="28" ry="20" fill={c} />
      <ellipse cx="-6" cy="-22" rx="22" ry="15" fill="#86b86f" />
    </g>
  );
}

export function IlustracionPuente({ className, ...rest }: Props) {
  const id = useId();
  const clip = `${id}-blob`;
  return (
    <svg viewBox="0 -50 860 590" aria-hidden="true" className={className} {...rest}>
      <defs>
        <clipPath id={clip}>
          <path d="M34 350C10 270 60 212 140 200 150 108 250 64 330 92 372 24 500 22 548 94 612 74 696 92 742 150L828 150Q860 150 860 182V504Q860 540 824 540H96C28 540 58 430 34 350Z" />
        </clipPath>
        <linearGradient id={`${id}-cielo`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9d4f2" />
          <stop offset="1" stopColor="#d9eefb" />
        </linearGradient>
        <linearGradient id={`${id}-rio`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a5d3f0" />
          <stop offset="1" stopColor="#7cb9e4" />
        </linearGradient>
        <linearGradient id={`${id}-pin`} x1="0" y1="118" x2="0" y2="492" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ff8a42" />
          <stop offset="1" stopColor="#f2602a" />
        </linearGradient>
        <linearGradient id={`${id}-oro`} x1="0" y1="42" x2="0" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffd54a" />
          <stop offset="1" stopColor="#ffbb14" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${clip})`}>
        <rect width="860" height="540" fill={`url(#${id}-cielo)`} />
        {/* nubes (lejos del pin y de las torres) */}
        <g fill="#fff" opacity=".95">
          <path d="M230 170c0-22 22-34 40-26 8-20 40-22 52-2 22-4 40 10 38 28Z" transform="translate(-70 -34)" />
          <path d="M470 150c2-16 20-26 36-18 10-16 36-16 44 2 16-2 30 8 28 16Z" opacity=".85" transform="translate(72 -42)" />
          <path d="M120 250c0-12 14-20 26-14 6-12 26-12 32 2 14-2 22 6 20 12Z" opacity=".7" />
        </g>

        {/* orilla lejana: de lado a lado, por detrás del tablero */}
        <path d="M-20 322C30 306 70 308 112 318 150 304 200 306 240 316 300 304 360 308 420 316 500 304 580 308 660 316 740 306 800 308 880 314V346H-20Z" fill="#8bba76" />
        <path d="M-20 336C60 328 140 332 220 337 340 330 460 334 560 337 680 332 780 334 880 336V352H-20Z" fill="#6fa05a" />

        {/* río */}
        <rect x="0" y="344" width="860" height="200" fill={`url(#${id}-rio)`} />
        <g stroke="#d3ebfa" strokeWidth="3" strokeLinecap="round" opacity=".85">
          <path d="M96 376h60M236 396h90M470 372h70M590 392h96M170 428h110M360 444h90" />
        </g>
        {/* reflejos: el tablero y las torres espejados bajo el agua, en la misma vertical que el original */}
        <g stroke="#8d8aa3" strokeLinecap="round" opacity=".3">
          <path d="M20 392h820" strokeWidth="5" strokeDasharray="70 16 44 22" />
          <path d={`M${TORRE_A - 24} 386 ${TORRE_A} 470M${TORRE_A + 24} 386 ${TORRE_A + 2} 470M${TORRE_B - 24} 386 ${TORRE_B} 470M${TORRE_B + 24} 386 ${TORRE_B + 2} 470`} strokeWidth="6" strokeDasharray="26 10 18 10" />
          <path d="M150 366v26M422 366v26M700 366v26" strokeWidth="6" />
        </g>

        {/* puente atirantado: todo apoyado en un tablero horizontal continuo */}
        <g>
          {/* cables: nacen en la cima de cada torre y se anclan sobre el tablero, simétricos */}
          <g stroke="#9490aa" strokeWidth="1.6" strokeLinecap="round">
            {CABLES_A.map((x) => (
              <path key={`a${x}`} d={`M${TORRE_A} 198 L${x} ${TABLERO_Y + 3}`} />
            ))}
            {CABLES_B.map((x) => (
              <path key={`b${x}`} d={`M${TORRE_B} 198 L${x} ${TABLERO_Y + 3}`} />
            ))}
          </g>
          {/* torres en A, con el pie escondido detrás del tablero */}
          <g stroke="#8e8aa3" strokeLinecap="round" fill="none">
            <path d={`M${TORRE_A - 24} 304 ${TORRE_A - 2} 188M${TORRE_A + 24} 304 ${TORRE_A + 2} 188`} strokeWidth="11" />
            <path d={`M${TORRE_B - 24} 304 ${TORRE_B - 2} 188M${TORRE_B + 24} 304 ${TORRE_B + 2} 188`} strokeWidth="11" />
          </g>
          <path d={`M${TORRE_A - 8} 220h16M${TORRE_B - 8} 220h16`} stroke="#8e8aa3" strokeWidth="8" strokeLinecap="round" />
          {/* pilas bajo el tablero, hundidas en el agua */}
          <g fill="#7c7a90">
            <path d="M145 306h10v56h-10ZM417 306h10v56h-10ZM695 306h10v56h-10Z" />
          </g>
          <g stroke="#e3f2fb" strokeWidth="3" strokeLinecap="round" opacity=".9" fill="none">
            <path d="M134 362q16 5 32 0M406 362q16 5 32 0M684 362q16 5 32 0" />
          </g>
          {/* tablero */}
          <path d={`M-20 ${TABLERO_Y}h900v11h-900Z`} fill="#5f5e72" />
          <path d={`M-20 ${TABLERO_Y + 11}h900v4h-900Z`} fill="#4a4a5e" />
          <path d={`M-20 ${TABLERO_Y}h900v2.5h-900Z`} fill="#7c7a90" />
        </g>

        {/* orilla de primer plano: césped que sigue hasta la costanera */}
        <path d="M-20 476C70 430 250 424 380 458 470 482 600 438 880 388V560H-20Z" fill="#78ac64" />
        <path d="M-20 510C90 486 230 486 340 512L372 560H-20Z" fill="#6aa056" />
        <Arbusto x={120} y={462} w={1.15} />
        <Arbusto x={232} y={470} w={1.05} c="#79ac64" d="#5e9650" />
        <Arbusto x={334} y={496} w={0.95} />
        <Arbusto x={70} y={512} w={1.2} c="#5f9a4e" d="#4b8040" />

        {/* costanera: senda en perspectiva, borde recto contra el río */}
        <path d={`M400 560 L400 540 L880 ${bordeSenda(880)} V560Z`} fill="#d9c3b3" />
        <path d={`M400 540 L880 ${bordeSenda(880)}`} stroke="#ece0d2" strokeWidth="7" strokeLinecap="butt" />
        <g stroke="#c9b09f" strokeWidth="2.5" strokeLinecap="round" opacity=".7">
          <path d={`M486 ${bordeSenda(486) + 30} L880 ${bordeSenda(880) + 30}`} />
          <path d={`M580 ${bordeSenda(580) + 66} L880 ${bordeSenda(880) + 66}`} />
        </g>

        {/* baranda: postes verticales apoyados sobre el borde de la senda y rieles con la misma pendiente */}
        <g stroke="#1f2b44" strokeLinecap="round">
          <path d={`M${POSTES[0]} ${bordeSenda(POSTES[0]) - 34} L880 ${bordeSenda(880) - 34}`} strokeWidth="6" />
          <path d={`M${POSTES[0]} ${bordeSenda(POSTES[0]) - 17} L880 ${bordeSenda(880) - 17}`} strokeWidth="3" opacity=".6" />
          {POSTES.map((x) => (
            <path key={x} d={`M${x} ${bordeSenda(x) - 36}V${bordeSenda(x) + 3}`} strokeWidth="6" />
          ))}
        </g>
        {POSTES.map((x) => (
          <ellipse key={`s${x}`} cx={x} cy={bordeSenda(x) + 4} rx="8" ry="2.4" fill="#8a7060" opacity=".35" />
        ))}

        {/* sombra del árbol sobre el césped */}
        <ellipse cx="757" cy="434" rx="60" ry="9" fill="#3f7237" opacity=".3" />
      </g>

      {/* árbol de la derecha (sobresale del recorte), con la base sobre el césped */}
      <path d="M738 438c6-8 6-20 6-32 4-50 2-110-4-166l24-4c2 56 2 110 6 166 0 14 2 26 8 36Z" fill="#7a4a2e" />
      <path d="M744 330c-20-14-34-30-40-52M752 360c18-12 32-28 40-46" stroke="#7a4a2e" strokeWidth="9" strokeLinecap="round" fill="none" />
      <g>
        <circle cx="690" cy="190" r="62" fill="#6fa05a" />
        <circle cx="758" cy="120" r="76" fill="#6a9c55" />
        <circle cx="770" cy="214" r="66" fill="#5f9250" />
        <circle cx="652" cy="262" r="44" fill="#5f9250" />
        <circle cx="724" cy="280" r="50" fill="#6fa05a" />
        <circle cx="736" cy="86" r="42" fill="#86b86f" />
        <circle cx="690" cy="152" r="30" fill="#86b86f" opacity=".85" />
      </g>

      {/* banco de madera: en perspectiva con la senda, patas y sombra sobre el suelo */}
      <g transform={`translate(536 ${bordeSenda(536) - 4}) skewY(-14.6)`}>
        <ellipse cx="82" cy="78" rx="92" ry="6" fill="#8a7060" opacity=".3" />
        <path d="M14 38h8l-4 38h-8ZM138 38h8l-4 38h-8Z" fill="#2a2f45" opacity=".7" transform="translate(10 -2)" />
        <path d="M8 0h140l4 12H4Z" fill="#b46a34" />
        <path d="M0 14h156l4 14H-2Z" fill="#a5612f" />
        <path d="M6 28h148v10H6Z" fill="#8a4f26" />
        <path d="M12 38h8l-6 40h-8ZM136 38h8l6 40h-8Z" fill="#2a2f45" />
        <path d="M2 4h4M2 20h4" stroke="#d6965c" strokeWidth="2" opacity=".6" />
      </g>

      {/* pin con corona: centrado entre las dos torres, clavado sobre el tablero */}
      <ellipse cx="422" cy={TABLERO_Y + 3} rx="16" ry="3.5" fill="#131e30" opacity=".35" />
      <path d={`M419 244h6V${TABLERO_Y + 2}h-6Z`} fill={NAVY} />
      <g transform="translate(422 262)">
        <g className="motion-safe:animate-[flotar_5s_ease-in-out_infinite]">
          <g transform="scale(.58) translate(-256 -492)">
            <path d="M166 64 212 110 256 42 300 110 346 64 340 160H172Z" fill={`url(#${id}-oro)`} stroke="#e69800" strokeWidth="9" strokeLinejoin="round" />
            <g fill="#ffd548" stroke="#f0a800" strokeWidth="4">
              <circle cx="166" cy="64" r="14" />
              <circle cx="256" cy="42" r="14" />
              <circle cx="346" cy="64" r="14" />
            </g>
            <path d="M256 492C300 430 406 340 406 268a150 150 0 0 0-300 0c0 72 106 162 150 224Z" fill={`url(#${id}-pin)`} />
            <circle cx="256" cy="270" r="58" fill="#fff" />
          </g>
        </g>
      </g>
      {/* destellos */}
      <g stroke={SOL} strokeWidth="9" strokeLinecap="round">
        <path d="M350 -2 338 -22" />
        <path d="M422 -24V-42" />
        <path d="M494 -2 506 -22" />
      </g>

      {/* pájaros */}
      <Pajaro x={150} y={92} s={1.2} />
      <Pajaro x={222} y={150} s={0.8} />
      <Pajaro x={580} y={30} s={0.7} />
    </svg>
  );
}

/* ----------------------------------------------------------------------------
   El siriri pescador de Paraná: la escultura amarilla de la costanera, con su
   caña y su pez colgando. Para la página 404.
---------------------------------------------------------------------------- */

export function IlustracionSiriri({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 320 300" aria-hidden="true" className={className} {...rest}>
      {/* pasto */}
      <ellipse cx="160" cy="284" rx="140" ry="14" fill="#a9d58a" />
      <g stroke="#7fb766" strokeWidth="4" strokeLinecap="round">
        <path d="M44 282l-4-14M56 284l2-12M262 284l4-14M276 282l-2-12" />
      </g>
      {/* pedestal blanco */}
      <path d="M92 246v30c0 8 30 14 68 14s68-6 68-14v-30Z" fill="#f3efe8" />
      <path d="M92 246v30c0 8 30 14 68 14v-44Z" fill="#e4ddd0" />
      <ellipse cx="160" cy="246" rx="68" ry="13" fill="#fffdf9" />
      {/* patas */}
      <g fill="#f26422">
        <rect x="138" y="204" width="9" height="42" rx="3" />
        <rect x="176" y="206" width="9" height="40" rx="3" />
      </g>
      {/* cuerpo */}
      <ellipse cx="160" cy="166" rx="66" ry="58" fill="#f9c91b" />
      <path d="M190 112c34 14 46 52 28 82-14 22-44 32-70 28 40-6 64-30 60-62-2-20-8-34-18-48Z" fill="#eaa911" />
      <ellipse cx="136" cy="190" rx="26" ry="24" fill="#fbd94a" opacity=".55" />
      {/* cuello y cabeza con punta */}
      <path d="M102 120C92 78 110 42 130 14c22 24 38 58 28 106Z" fill="#f9c91b" />
      <path d="M130 14c-6 16-8 30-8 46" stroke="#eaa911" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M130 14c2-8-2-14-6-18M130 14c4-6 8-8 12-8" stroke="#131e30" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M108 118c-2 14 6 26 22 28 16 0 26-10 24-28Z" fill="#f9c91b" />
      {/* antifaz blanco y ojos */}
      <path d="M104 80c0-14 12-22 26-22s24 10 24 24-10 22-24 22-26-10-26-24Z" fill="#fff" stroke="#f26422" strokeWidth="5" />
      <circle cx="120" cy="80" r="7.5" fill="#131e30" />
      <circle cx="141" cy="80" r="7.5" fill="#131e30" />
      <circle cx="122" cy="77" r="2.2" fill="#fff" />
      <circle cx="143" cy="77" r="2.2" fill="#fff" />
      {/* pico grande abierto */}
      <path d="M136 90C106 82 72 90 48 108c6 10 30 12 54 8l34-6Z" fill="#f26422" />
      <path d="M48 110c24 12 56 12 88 0l-2 10c-28 12-60 12-84 0Z" fill="#4a1c0f" />
      <path d="M52 118c24 14 54 14 82 2l-6 14c-24 12-54 8-76-8Z" fill="#f26422" />
      {/* alas */}
      <path d="M126 146C94 138 64 148 48 170c18 12 46 10 80-6Z" fill="#fbd94a" stroke="#eaa911" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M174 146c28-10 56-8 70 8-12 16-44 22-72 12Z" fill="#fbd94a" stroke="#eaa911" strokeWidth="2.5" strokeLinejoin="round" />
      {/* caña de pescar */}
      <path d="M92 188 266 52" stroke="#f6f1e6" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M92 188 266 52" stroke="#c9c1b0" strokeWidth="1" strokeLinecap="round" />
      <circle cx="132" cy="157" r="7" fill="#8d96a6" stroke="#5b6577" strokeWidth="2" />
      {/* hilo y pez */}
      <path d="M266 52v50" stroke="#5b6577" strokeWidth="1.6" strokeLinecap="round" />
      <g transform="rotate(8 266 102)">
        <path d="M266 100c-14 8-18 32-12 52 6 8 18 8 24 0 6-20 2-44-12-52Z" fill="#c9a26b" />
        <path d="M266 100c-4 10-6 30-3 52" stroke="#a98150" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M257 116c10 4 18 4 20 0M255 130c12 5 22 5 25 0M256 144c10 4 18 4 22 0" stroke="#e2c28f" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M262 148l-14 32q16-8 32 0l-12-32Z" fill="#f2693a" />
        <ellipse cx="266" cy="108" rx="9" ry="8" fill="#f2a07a" />
        <circle cx="263" cy="106" r="1.8" fill="#131e30" />
      </g>
      {/* brillos */}
      <g stroke="#f7b32b" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M44 56l8 8M24 84h12M60 30l4 10" />
      </g>
    </svg>
  );
}

/* ----------------------------------------------------------------------------
   Tarjetas de categoría (viewBox 200 × 140)
---------------------------------------------------------------------------- */

export function IlustracionComida({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <ellipse cx="100" cy="124" rx="70" ry="8" fill="#131e30" opacity=".1" />
      {/* pan de abajo */}
      <path d="M38 96h124c0 14-10 22-24 22H62c-14 0-24-8-24-22Z" fill="#d58a3a" />
      {/* carne */}
      <path d="M34 82c0-8 8-14 16-14h100c8 0 16 6 16 14s-8 14-16 14H50c-8 0-16-6-16-14Z" fill="#5a3322" />
      {/* queso */}
      <path d="M40 72h120l-6 12-12-6-12 14-12-14-12 8-12-10-12 10-12-8Z" fill="#f7b32b" />
      {/* lechuga */}
      <path d="M30 64c8-8 14 4 22-2s14 6 22 0 14 6 22 0 14 6 22 0 14 6 22-2 8-2 10 4v6H28Z" fill="#78b04f" />
      {/* tomate */}
      <rect x="44" y="66" width="104" height="7" rx="3.5" fill="#e0452b" />
      {/* pan de arriba */}
      <path d="M32 58C32 30 62 14 100 14s68 16 68 44Z" fill="#e9a24a" />
      <path d="M48 40c8-14 24-20 40-22-18 6-30 14-40 22Z" fill="#f6c67a" opacity=".8" />
      <g fill="#fff3d6">
        <ellipse cx="78" cy="30" rx="4.5" ry="2.4" transform="rotate(-20 78 30)" />
        <ellipse cx="104" cy="24" rx="4.5" ry="2.4" transform="rotate(10 104 24)" />
        <ellipse cx="128" cy="34" rx="4.5" ry="2.4" transform="rotate(25 128 34)" />
        <ellipse cx="92" cy="44" rx="4.5" ry="2.4" transform="rotate(-5 92 44)" />
        <ellipse cx="118" cy="48" rx="4.5" ry="2.4" transform="rotate(-25 118 48)" />
      </g>
    </svg>
  );
}

export function IlustracionAtardecer({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <defs>
        <clipPath id="card-sol">
          <rect x="6" y="14" width="188" height="118" rx="30" />
        </clipPath>
        <linearGradient id="card-sol-cielo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6a15b" />
          <stop offset=".55" stopColor="#fbc58a" />
          <stop offset="1" stopColor="#fde2b5" />
        </linearGradient>
      </defs>
      <g clipPath="url(#card-sol)">
        <rect x="6" y="14" width="188" height="118" fill="url(#card-sol-cielo)" />
        <circle cx="100" cy="86" r="30" fill="#fde8a8" opacity=".6" />
        <circle cx="100" cy="86" r="21" fill="#fff6c9" />
        <g stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7">
          <path d="M50 58c6-4 10-4 16 0M136 52c6-4 10-4 16 0" fill="none" />
        </g>
        <path d="M6 92c20-6 36-4 54 0 30-8 52-6 80-2 22-4 38-2 54 2V132H6Z" fill="#3f8a4f" />
        <rect x="6" y="94" width="188" height="40" fill="#4a9ad0" />
        <path d="M70 100h60M82 110h36M60 120h80" stroke="#fde8a8" strokeWidth="4" strokeLinecap="round" />
        <path d="M6 88c16-8 28-8 44-2 8-10 20-12 30-4-10 4-22 8-32 12Z" fill="#2f6f3f" />
        <path d="M150 90c10-10 22-12 32-6l12 2v12h-44Z" fill="#2f6f3f" />
      </g>
      <g stroke="#2b3550" strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M148 40q5-6 10 0q5-6 10 0" />
        <path d="M168 54q4-5 8 0q4-5 8 0" />
      </g>
    </svg>
  );
}

export function IlustracionParque({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <defs>
        <clipPath id="card-parque">
          <rect x="6" y="14" width="188" height="118" rx="30" />
        </clipPath>
      </defs>
      <g clipPath="url(#card-parque)">
        <rect x="6" y="14" width="188" height="118" fill="#cfe8f6" />
        <path d="M120 40c0-10 12-16 22-10 6-8 20-6 22 4 8 0 12 6 10 10h-54Z" fill="#fff" opacity=".9" />
        <path d="M6 104c30-12 60-10 92-6 40-8 64-6 96 0v34H6Z" fill="#8cbc72" />
        <path d="M6 118c40-8 80-6 188-2v16H6Z" fill="#79ac64" />
        {/* árbol izquierdo */}
        <path d="M44 120c2-18 2-30 0-44h6c-2 14-2 26 0 44Z" fill="#7a4a2e" />
        <circle cx="46" cy="62" r="26" fill="#5f9a4e" />
        <circle cx="30" cy="74" r="16" fill="#6fa95a" />
        <circle cx="62" cy="72" r="17" fill="#6fa95a" />
        <circle cx="48" cy="50" r="13" fill="#86b86f" />
        {/* árbol derecho */}
        <path d="M168 112c1-10 1-18 0-28h5c-1 10-1 18 0 28Z" fill="#7a4a2e" />
        <circle cx="170" cy="72" r="19" fill="#5f9a4e" />
        <circle cx="182" cy="80" r="11" fill="#6fa95a" />
        {/* banco */}
        <g transform="translate(88 92)">
          <path d="M0 0h42l2 6H-2Z" fill="#b46a34" />
          <path d="M-2 8h46l2 6H-4Z" fill="#a5612f" />
          <path d="M2 14h3l-2 14H0ZM38 14h3l3 14h-3Z" fill="#2a2f45" />
        </g>
        <path d="M110 112h8M126 116h8" stroke="#a5d08c" strokeWidth="3" strokeLinecap="round" />
        <g stroke="#2b3550" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M104 40q4-5 8 0q4-5 8 0" />
        </g>
      </g>
    </svg>
  );
}

export function IlustracionSalidas({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <ellipse cx="100" cy="126" rx="72" ry="7" fill="#131e30" opacity=".1" />
      {/* vaso de jugo */}
      <path d="M76 22 70 8 62 4" stroke="#f26422" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M44 38h52l-6 82a6 6 0 0 1-6 5H56a6 6 0 0 1-6-5Z" fill="#fff" opacity=".85" />
      <path d="M47 56h46l-4 64a6 6 0 0 1-6 5H57a6 6 0 0 1-6-5Z" fill="#f7a52b" />
      <path d="M47 56h46l-.6 9H47.6Z" fill="#fbc65b" />
      <rect x="40" y="32" width="60" height="9" rx="4.5" fill="#fff" />
      <path d="M58 76v34" stroke="#fde0a0" strokeWidth="4" strokeLinecap="round" opacity=".8" />
      {/* vaso oscuro */}
      <path d="M134 40V8" stroke="#131e30" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M106 44h60l-6 76a7 7 0 0 1-7 6h-34a7 7 0 0 1-7-6Z" fill="#fff" opacity=".85" />
      <path d="M109 62h54l-4 58a7 7 0 0 1-7 6h-32a7 7 0 0 1-7-6Z" fill="#4a2a1d" />
      <path d="M109 62h54l-.7 8H109.7Z" fill="#6b3f2b" />
      <rect x="102" y="38" width="68" height="10" rx="5" fill="#fff" />
      <g fill="#fff" opacity=".25">
        <rect x="118" y="82" width="10" height="10" rx="2" transform="rotate(-10 118 82)" />
        <rect x="136" y="98" width="10" height="10" rx="2" transform="rotate(12 136 98)" />
      </g>
    </svg>
  );
}

export function IlustracionCafe({ className, ...rest }: Props) {
  return (
    <svg viewBox="22 10 156 124" aria-hidden="true" className={className} {...rest}>
      <ellipse cx="100" cy="124" rx="74" ry="8" fill="#131e30" opacity=".1" />
      <g stroke="#f26422" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".85">
        <path d="M80 54c-8-10 8-16 0-28M104 50c-8-10 8-16 0-30M128 54c-8-10 8-16 0-28" />
      </g>
      {/* taza */}
      <path d="M52 66h96v22c0 22-16 36-38 36h-20c-22 0-38-14-38-36Z" fill="#fff" />
      <path d="M148 74h8c12 0 18 8 18 16s-6 16-18 16h-12" stroke="#fff" strokeWidth="9" strokeLinecap="round" fill="none" />
      <ellipse cx="100" cy="66" rx="48" ry="9" fill="#e8d4bf" />
      <ellipse cx="100" cy="67" rx="42" ry="6.5" fill="#6b3f2b" />
      <path d="M62 92c0 14 8 22 22 26" stroke="#fcebd9" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M92 66c4-3 12-3 16 0" stroke="#f6c67a" strokeWidth="3" strokeLinecap="round" fill="none" />
      {/* plato */}
      <ellipse cx="100" cy="124" rx="62" ry="9" fill="#fcd8b0" />
    </svg>
  );
}

export function IlustracionHelado({ className, ...rest }: Props) {
  return (
    <svg viewBox="40 -8 120 144" aria-hidden="true" className={className} {...rest}>
      <ellipse cx="100" cy="128" rx="40" ry="5" fill="#131e30" opacity=".1" />
      {/* cono */}
      <path d="M72 72h56L100 128Z" fill="#e9a24a" />
      <path d="M80 72l20 56M96 72l4 56M112 72 100 128M120 72 100 128M72 90h56M80 106h40" stroke="#c9822f" strokeWidth="2.2" fill="none" opacity=".8" />
      {/* bochas */}
      <circle cx="100" cy="58" r="30" fill="#f7a8b8" />
      <path d="M74 66c4 8 8 8 12 0 4 8 8 8 12 0 4 8 8 8 12 0 4 8 8 8 12 0 4 8 8 8 12 0v6c-8 8-16 4-22 0-6 4-14 8-24 4-10 4-18 0-26-4Z" fill="#f7a8b8" />
      <circle cx="100" cy="32" r="24" fill="#fff0d8" />
      <path d="M86 24a16 16 0 0 1 14-10" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="100" cy="10" r="7" fill="#e0452b" />
      <path d="M100 4c0-6 4-8 8-8" stroke="#3f8a4f" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <g fill="#fff" opacity=".7">
        <circle cx="84" cy="52" r="2.4" />
        <circle cx="108" cy="62" r="2.4" />
        <circle cx="116" cy="48" r="2.4" />
      </g>
    </svg>
  );
}

export function IlustracionParrilla({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <ellipse cx="100" cy="128" rx="72" ry="7" fill="#131e30" opacity=".1" />
      {/* humo */}
      <g stroke="#f26422" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".85">
        <path d="M70 40c-8-10 8-16 0-28M128 36c-8-10 8-16 0-28" />
      </g>
      {/* patas */}
      <path d="M50 104 42 126M150 104l8 22" stroke="#2a2f45" strokeWidth="6" strokeLinecap="round" />
      {/* batea con brasas */}
      <path d="M30 76h140l-8 26a8 8 0 0 1-8 6H46a8 8 0 0 1-8-6Z" fill="#4a2a1d" />
      <path d="M36 76h128l-2 7H38Z" fill="#6b3f2b" />
      <g fill="#f7b32b">
        <circle cx="56" cy="80" r="3" />
        <circle cx="88" cy="81" r="2.6" />
        <circle cx="120" cy="80" r="3" />
        <circle cx="146" cy="81" r="2.6" />
      </g>
      {/* parrilla */}
      <rect x="24" y="70" width="152" height="6" rx="3" fill="#2a2f45" />
      {/* bife */}
      <path d="M44 66c-4-14 8-24 26-24 16 0 30 6 30 16 0 8-6 12-16 12H52c-4 0-7-1-8-4Z" fill="#a0452c" />
      <path d="M46 62c2 4 6 6 12 6h26c8 0 14-3 15-9-2 9-8 13-17 13H52c-4 0-7-2-6-10Z" fill="#f3d3b0" />
      <path d="M58 50l10 14M72 46l12 16M86 48l8 12" stroke="#5a2418" strokeWidth="3.4" strokeLinecap="round" />
      {/* chorizos */}
      <rect x="108" y="52" width="58" height="15" rx="7.5" fill="#b8442c" />
      <rect x="112" y="38" width="52" height="14" rx="7" fill="#c9553a" />
      <path d="M118 42h30M114 56h34" stroke="#e98a6c" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <path d="M126 52v14M146 38v14" stroke="#5a2418" strokeWidth="3" strokeLinecap="round" opacity=".6" />
    </svg>
  );
}

export function IlustracionPizza({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <ellipse cx="100" cy="128" rx="74" ry="7" fill="#131e30" opacity=".1" />
      {/* tabla */}
      <path d="M160 64h26a6 6 0 0 1 0 12h-26Z" fill="#b46a34" />
      <circle cx="96" cy="70" r="60" fill="#d58a3a" />
      <circle cx="96" cy="70" r="60" fill="none" stroke="#b46a34" strokeWidth="3" opacity=".5" />
      {/* masa, salsa y queso */}
      <circle cx="96" cy="70" r="50" fill="#e9a24a" />
      <circle cx="96" cy="70" r="42" fill="#e0452b" />
      <path d="M62 64c4-18 22-30 40-28 20 2 34 18 32 36-2 20-20 32-40 30-20-2-36-18-32-38Z" fill="#f7b32b" />
      {/* cortes */}
      <path d="M96 20v100M54 46l84 48M54 94l84-48" stroke="#d58a3a" strokeWidth="2.6" strokeLinecap="round" opacity=".75" />
      {/* pepperoni */}
      <g fill="#b8332a">
        <circle cx="78" cy="54" r="7" />
        <circle cx="114" cy="56" r="7" />
        <circle cx="84" cy="88" r="7" />
        <circle cx="118" cy="86" r="6" />
      </g>
      {/* aceitunas y albahaca */}
      <g fill="#131e30">
        <circle cx="98" cy="70" r="3.4" />
        <circle cx="70" cy="72" r="3" />
      </g>
      <g fill="#3f8a4f">
        <ellipse cx="104" cy="42" rx="6" ry="3.4" transform="rotate(-20 104 42)" />
        <ellipse cx="128" cy="72" rx="6" ry="3.4" transform="rotate(30 128 72)" />
        <ellipse cx="100" cy="98" rx="6" ry="3.4" transform="rotate(10 100 98)" />
      </g>
      <path d="M58 52a46 46 0 0 1 22-22" stroke="#fde0a0" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".8" />
    </svg>
  );
}

export function IlustracionLomito({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <ellipse cx="100" cy="126" rx="80" ry="7" fill="#131e30" opacity=".1" />
      {/* palillo con banderita */}
      <path d="M100 74V14" stroke="#c9822f" strokeWidth="3" strokeLinecap="round" />
      <path d="M100 14h22l-6 7 6 7h-22Z" fill="#f26422" />
      {/* pan de abajo */}
      <path d="M18 98h164c0 12-10 20-24 20H42c-14 0-24-8-24-20Z" fill="#d58a3a" />
      {/* carne */}
      <path d="M16 88c0-6 6-10 12-10h144c6 0 12 4 12 10s-6 10-12 10H28c-6 0-12-4-12-10Z" fill="#5a3322" />
      {/* huevo */}
      <path d="M36 80c2-10 18-14 34-10 14-6 30-2 32 8Z" fill="#fff" />
      <circle cx="66" cy="76" r="7" fill="#f7b32b" />
      {/* tomate y lechuga */}
      <rect x="104" y="72" width="66" height="7" rx="3.5" fill="#e0452b" />
      <path d="M12 70c8-8 14 4 22-2s14 6 22 0 14 6 22 0 14 6 22 0 14 6 22 0 14 6 22 0 14 6 22-2 8-2 10 4v6H10Z" fill="#78b04f" />
      {/* pan de arriba (largo) */}
      <path d="M14 64C14 40 52 30 100 30s86 10 86 34Z" fill="#e9a24a" />
      <path d="M30 50c14-10 36-14 58-14-22 4-42 8-58 14Z" fill="#f6c67a" opacity=".8" />
      <g stroke="#c9822f" strokeWidth="3" strokeLinecap="round" opacity=".7">
        <path d="M60 46l8-8M100 44l8-8M140 46l8-8" />
      </g>
    </svg>
  );
}

export function IlustracionRotiseria({ className, ...rest }: Props) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <ellipse cx="100" cy="126" rx="76" ry="7" fill="#131e30" opacity=".1" />
      {/* vapor */}
      <g stroke="#f26422" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".85">
        <path d="M76 34c-8-10 8-16 0-28M104 30c-8-10 8-16 0-28" />
      </g>
      {/* bandeja */}
      <ellipse cx="100" cy="112" rx="78" ry="12" fill="#fcd8b0" />
      <ellipse cx="100" cy="108" rx="70" ry="8" fill="#fde8cf" />
      {/* pollo al spiedo */}
      <path d="M48 96c-6-28 16-50 42-52 30-2 54 16 52 44-1 10-8 16-18 18H66c-10 0-16-4-18-10Z" fill="#d58a3a" />
      <path d="M62 66c8-10 20-16 34-16-12 4-24 10-34 16Z" fill="#f6c67a" opacity=".85" />
      <path d="M70 96c6-6 16-8 24-4M108 98c6-6 14-6 20-2" stroke="#b46a34" strokeWidth="3.4" strokeLinecap="round" fill="none" />
      {/* patitas */}
      <path d="M128 66c10-8 22-10 30-4 4 6-2 12-10 12l-16 2Z" fill="#c9822f" />
      <circle cx="160" cy="60" r="5" fill="#fff3d6" />
      <circle cx="164" cy="66" r="4.4" fill="#fff3d6" />
      {/* empanadas */}
      <g transform="translate(150 100)">
        <path d="M-18 6c0-14 10-22 20-22s20 8 20 22Z" fill="#e9a24a" />
        <path d="M-18 6h40" stroke="#c9822f" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 6" />
      </g>
      <g transform="translate(36 104) rotate(-8)">
        <path d="M-16 4c0-12 8-20 18-20s18 8 18 20Z" fill="#e9a24a" />
        <path d="M-16 4h36" stroke="#c9822f" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 6" />
      </g>
    </svg>
  );
}

export function IlustracionRestaurante({ className, ...rest }: Props) {
  // Mesa servida: plato con milanesa, papas y limón, tenedor y cuchillo.
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <ellipse cx="100" cy="126" rx="80" ry="7" fill="#131e30" opacity=".1" />
      {/* vapor */}
      <g stroke="#f26422" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".85">
        <path d="M88 30c-8-10 8-16 0-26M114 28c-8-10 8-16 0-26" />
      </g>
      {/* tenedor */}
      <g fill="#131e30">
        <rect x="16" y="52" width="6" height="66" rx="3" />
        <path d="M10 26h3v20c0 4 2 6 6 6s6-2 6-6V26h3v22c0 7-4 11-9 11s-9-4-9-11Z" />
        <rect x="17.5" y="26" width="3" height="20" rx="1.5" />
      </g>
      {/* cuchillo */}
      <g fill="#131e30">
        <rect x="178" y="64" width="6" height="54" rx="3" />
        <path d="M178 66V30c0-4 3-6 6-4 4 3 6 14 6 26 0 8-3 14-6 14Z" />
      </g>
      {/* plato */}
      <ellipse cx="100" cy="88" rx="68" ry="34" fill="#fff" />
      <ellipse cx="100" cy="88" rx="68" ry="34" fill="none" stroke="#eadfd0" strokeWidth="3" />
      <ellipse cx="100" cy="86" rx="50" ry="23" fill="#fcebd9" />
      {/* milanesa */}
      <path d="M58 86c-2-12 12-22 34-22 20 0 34 6 34 16 0 12-16 20-36 20-18 0-30-4-32-14Z" fill="#d58a3a" />
      <path d="M66 82c6-8 18-12 30-12-12 3-22 7-30 12Z" fill="#f6c67a" opacity=".85" />
      <g fill="#b46a34" opacity=".7">
        <circle cx="80" cy="90" r="1.8" />
        <circle cx="96" cy="94" r="1.8" />
        <circle cx="110" cy="84" r="1.8" />
        <circle cx="92" cy="80" r="1.8" />
      </g>
      {/* limón */}
      <path d="M104 74a12 12 0 0 1 22 4Z" fill="#f7b32b" />
      <path d="M108 74a8 8 0 0 1 14 3" stroke="#fde8a8" strokeWidth="2" fill="none" />
      {/* papas */}
      <g fill="#f7b32b" stroke="#e9a24a" strokeWidth="1.2">
        <rect x="124" y="84" width="20" height="6" rx="3" transform="rotate(-18 124 84)" />
        <rect x="128" y="92" width="18" height="6" rx="3" transform="rotate(8 128 92)" />
        <rect x="120" y="98" width="18" height="6" rx="3" transform="rotate(-6 120 98)" />
      </g>
      {/* perejil */}
      <g fill="#78b04f">
        <circle cx="70" cy="98" r="3" />
        <circle cx="75" cy="101" r="2.6" />
      </g>
    </svg>
  );
}

export function IlustracionRio({ className, ...rest }: Props) {
  // El río Paraná: agua con brillos, una lancha y la costa con un sauce.
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <defs>
        <clipPath id="card-rio">
          <rect x="6" y="14" width="188" height="118" rx="30" />
        </clipPath>
      </defs>
      <g clipPath="url(#card-rio)">
        <rect x="6" y="14" width="188" height="118" fill="#cfe8f6" />
        <circle cx="152" cy="42" r="13" fill="#fff6c9" />
        <path d="M30 44c0-8 10-12 18-8 4-6 16-4 18 4 6 0 10 4 8 8H30Z" fill="#fff" opacity=".9" />
        {/* isla del fondo */}
        <path d="M6 72c26-8 54-8 84-2 30-6 60-6 104 0v8H6Z" fill="#5f9a4e" />
        {/* agua */}
        <rect x="6" y="76" width="188" height="60" fill="#4a9ad0" />
        <path d="M24 90h34M118 94h40M46 108h28M128 116h36M70 124h44" stroke="#bfe0f5" strokeWidth="4" strokeLinecap="round" />
        {/* lancha */}
        <g transform="translate(92 92)">
          <path d="M-26 0h56l-8 12h-40Z" fill="#fff" />
          <path d="M-26 0h56l-2 3h-52Z" fill="#f26422" />
          <path d="M-8 0v-10h18l6 10Z" fill="#131e30" />
          <path d="M-4-7h8v5h-8Z" fill="#bfe0f5" />
        </g>
        {/* costa y arena */}
        <path d="M6 112c22-4 42 0 56 10 6 4 8 10 8 14H6Z" fill="#f4d9a8" />
        {/* sauce */}
        <path d="M28 116c2-16 2-28-2-40h6c2 12 2 24 0 40Z" fill="#7a4a2e" />
        <circle cx="30" cy="70" r="18" fill="#6fa95a" />
        <path d="M14 72c0 16 2 24 4 30M22 78c0 14 2 20 2 26M40 76c0 14-2 22-4 28M46 70c2 12 0 20-2 26" stroke="#5f9a4e" strokeWidth="4" strokeLinecap="round" fill="none" />
      </g>
      <g stroke="#2b3550" strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M96 36q5-6 10 0q5-6 10 0" />
      </g>
    </svg>
  );
}

export function IlustracionMuseo({ className, ...rest }: Props) {
  // Edificio histórico con columnas, frontón y escalinata.
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className} {...rest}>
      <ellipse cx="100" cy="128" rx="82" ry="7" fill="#131e30" opacity=".1" />
      {/* frontón */}
      <path d="M100 8 176 44H24Z" fill="#fcd8b0" />
      <path d="M100 20 152 40H48Z" fill="#fde8cf" />
      <circle cx="100" cy="32" r="5" fill="#f26422" />
      <rect x="20" y="44" width="160" height="9" rx="3" fill="#e9c39a" />
      {/* columnas */}
      <g fill="#fff">
        <rect x="34" y="56" width="16" height="52" rx="2" />
        <rect x="64" y="56" width="16" height="52" rx="2" />
        <rect x="120" y="56" width="16" height="52" rx="2" />
        <rect x="150" y="56" width="16" height="52" rx="2" />
      </g>
      <g stroke="#eadfd0" strokeWidth="2">
        <path d="M40 60v44M44 60v44M70 60v44M74 60v44M126 60v44M130 60v44M156 60v44M160 60v44" />
      </g>
      {/* puerta */}
      <path d="M88 108V74a12 12 0 0 1 24 0v34Z" fill="#131e30" />
      <path d="M100 66v42" stroke="#24324b" strokeWidth="2" />
      {/* escalinata */}
      <rect x="22" y="108" width="156" height="7" rx="2" fill="#e9c39a" />
      <rect x="14" y="115" width="172" height="8" rx="2" fill="#d6b38c" />
    </svg>
  );
}

const POR_SECCION = {
  comidas: IlustracionComida,
  paisajes: IlustracionAtardecer,
  lugares: IlustracionParque,
  salidas: IlustracionSalidas,
} as const;

const POR_CATEGORIA = {
  restaurantes: IlustracionRestaurante,
  cafeterias: IlustracionCafe,
  panaderias: IlustracionCafe,
  "teatro-y-cine": IlustracionSalidas,
  heladerias: IlustracionHelado,
  parrillas: IlustracionParrilla,
  pizzerias: IlustracionPizza,
  hamburgueserias: IlustracionLomito,
  rotiserias: IlustracionRotiseria,
  atardeceres: IlustracionAtardecer,
  miradores: IlustracionAtardecer,
  "rio-y-playas": IlustracionRio,
  "plazas-y-parques": IlustracionParque,
  "para-las-visitas": IlustracionRio,
  patrimonio: IlustracionMuseo,
  bares: IlustracionSalidas,
  "para-una-cita": IlustracionSalidas,
} as const;

/**
 * Ilustración de una sección (o categoría) por su slug. `seccion` es el respaldo
 * cuando `slug` es una categoría sin ilustración propia.
 */
export function IlustracionSeccion({ slug, seccion, className }: { slug: string; seccion?: string; className?: string }) {
  const porCategoria = POR_CATEGORIA as Record<string, (p: Props) => React.JSX.Element>;
  const porSeccion = POR_SECCION as Record<string, (p: Props) => React.JSX.Element>;
  const Comp = porCategoria[slug] ?? porSeccion[slug] ?? (seccion ? porSeccion[seccion] : undefined) ?? IlustracionParque;
  return <Comp className={className} />;
}
