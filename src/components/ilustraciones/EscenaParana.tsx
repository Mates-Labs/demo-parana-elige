// Ilustración principal: la costanera de Paraná desde la barranca del Parque
// Urquiza. El río con sus islas, el sol bajando, la baranda, un farol, un banco,
// una familia paseando y el pin naranja con corona: "acá está lo mejor".
// La escena va recortada en una forma orgánica; el árbol y el pin la desbordan
// a propósito para dar profundidad.

import { useId } from "react";
import { P } from "./paleta";

// Puntos de una curva cuadrática (para ubicar los postes de la baranda).
function puntoCuadratica(t: number, p0: number[], p1: number[], p2: number[]) {
  const a = (1 - t) ** 2;
  const b = 2 * (1 - t) * t;
  const c = t ** 2;
  return [a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]];
}

const BARANDA = { p0: [64, 414], p1: [380, 380], p2: [720, 368] };
const POSTES = Array.from({ length: 17 }, (_, i) =>
  puntoCuadratica(i / 16, BARANDA.p0, BARANDA.p1, BARANDA.p2),
);

function Nube({ x, y, escala = 1 }: { x: number; y: number; escala?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${escala})`} fill={P.blanco}>
      <circle cx="0" cy="0" r="17" />
      <circle cx="24" cy="-11" r="22" />
      <circle cx="50" cy="-2" r="16" />
      <rect x="-17" y="-2" width="83" height="19" rx="9.5" />
    </g>
  );
}

function Pajaro({ x, y, escala = 1 }: { x: number; y: number; escala?: number }) {
  return (
    <path
      d="M0 0q6-6 12 0q6-6 12 0"
      transform={`translate(${x} ${y}) scale(${escala})`}
      stroke={P.marino}
      strokeWidth={2.6 / escala}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
}

export function EscenaParana({ className }: { className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg
      viewBox="0 0 760 500"
      className={className}
      role="img"
      aria-labelledby={`escena-titulo-${id}`}
    >
      <title id={`escena-titulo-${id}`}>
        Ilustración de la costanera de Paraná: el río con islas al atardecer, una familia paseando y un
        pin naranja con una corona.
      </title>
      <defs>
        <clipPath id={`escena-forma-${id}`}>
          <path d="M62 318C40 236 92 160 172 150c40-62 124-90 196-62 58-44 152-40 198 14 76 4 138 66 140 146V462q0 18-18 18H112c-44 0-58-42-50-96Z" />
        </clipPath>
      </defs>

      <g clipPath={`url(#escena-forma-${id})`}>
        {/* Cielo */}
        <rect width="760" height="500" fill={P.cielo} />

        {/* Sol bajando detrás de las islas */}
        <circle cx="300" cy="262" r="70" fill={P.amarilloPalido} />
        <circle cx="300" cy="262" r="46" fill={P.amarilloClaro} />

        <Nube x={176} y={196} escala={0.9} />
        <Nube x={430} y={150} escala={1.15} />
        <Nube x={600} y={210} escala={0.7} />

        <Pajaro x={350} y={168} />
        <Pajaro x={392} y={146} escala={0.75} />
        <Pajaro x={318} y={190} escala={0.6} />

        {/* Islas del otro lado del río */}
        <path d="M40 270c80-14 150-6 210-10 70-5 150 6 250-3 80-7 160 2 260-6v30H40Z" fill={P.verdeClaro} />
        <g fill={P.verdeClaro}>
          <circle cx="96" cy="262" r="10" />
          <circle cx="118" cy="258" r="13" />
          <circle cx="410" cy="260" r="11" />
          <circle cx="432" cy="255" r="14" />
          <circle cx="456" cy="261" r="9" />
          <circle cx="640" cy="254" r="12" />
        </g>
        <path d="M40 280c140-8 270-2 410-8 120-5 210 2 310-4v14H40Z" fill={P.verde} />

        {/* Río */}
        <rect x="0" y="286" width="760" height="214" fill={P.agua} />
        <path d="M0 286h760v10c-90 6-190-4-300 2S150 292 0 298Z" fill={P.aguaOscura} opacity="0.55" />
        {/* Reflejo del sol */}
        <g stroke={P.amarilloPalido} strokeWidth="4.5" strokeLinecap="round">
          <path d="M268 306h64" />
          <path d="M280 320h40" />
          <path d="M290 334h20" />
        </g>
        {/* Brillos del agua */}
        <g stroke={P.aguaBrillo} strokeWidth="4" strokeLinecap="round">
          <path d="M120 316h34" />
          <path d="M430 312h46" />
          <path d="M190 350h24" />
          <path d="M520 340h30" />
          <path d="M380 362h22" />
        </g>

        {/* Lancha */}
        <g transform="translate(150 330)">
          <path d="M-14 13c10 0 18 4 28 4" stroke={P.aguaBrillo} strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <rect x="16" y="-11" width="22" height="12" rx="3" fill={P.marino} />
          <rect x="20" y="-8" width="6" height="5" rx="1.5" fill={P.celeste} />
          <path d="M0 0h62l-9 13H8Z" fill={P.blanco} />
          <path d="M3 5h56l-2.6 3.6H6Z" fill={P.naranja} />
        </g>

        {/* Barranca con pasto */}
        <path d="M486 500c8-60 50-108 120-128 50-14 98-20 154-24V500Z" fill={P.verde} />
        <path d="M520 500c14-36 44-62 92-76 44-12 92-16 148-18V500Z" fill={P.verdeOscuro} opacity="0.35" />
        <g stroke={P.verdeOscuro} strokeWidth="3" strokeLinecap="round">
          <path d="M560 392l-3-9M566 392l2-10M572 392l4-7" />
          <path d="M690 370l-3-9M696 370l2-10M702 370l4-7" />
        </g>

        {/* Costanera (vereda) */}
        <path d="M40 446c160-26 330-34 480-42 90-5 170-14 240-20V500H40Z" fill={P.vereda} />
        <path d="M40 446c160-26 330-34 480-42 90-5 170-14 240-20" stroke={P.veredaBorde} strokeWidth="4" fill="none" />
        <g stroke={P.veredaBorde} strokeWidth="3" strokeLinecap="round" opacity="0.8">
          <path d="M160 470h40M330 458h46M520 446h40M650 436h30" />
        </g>

        {/* Baranda: postes calculados sobre la curva */}
        <g stroke={P.marinoMedio} strokeLinecap="round">
          {POSTES.map(([x, y], i) => (
            <path key={i} d={`M${x} ${y}v24`} strokeWidth="3.2" />
          ))}
          <path
            d={`M${BARANDA.p0.join(" ")}Q${BARANDA.p1.join(" ")} ${BARANDA.p2.join(" ")}`}
            strokeWidth="3.6"
            fill="none"
          />
          <path
            d={`M${BARANDA.p0[0]} ${BARANDA.p0[1] + 12}Q${BARANDA.p1[0]} ${BARANDA.p1[1] + 12} ${BARANDA.p2[0]} ${BARANDA.p2[1] + 12}`}
            strokeWidth="2.4"
            fill="none"
          />
        </g>

        {/* Farol */}
        <g>
          <rect x="114" y="340" width="6" height="96" rx="3" fill={P.marino} />
          <rect x="104" y="326" width="26" height="18" rx="6" fill={P.marino} />
          <rect x="109" y="330" width="16" height="10" rx="3" fill={P.amarilloClaro} />
          <path d="M108 326l9-8 9 8" fill={P.marino} />
        </g>

        {/* Familia paseando */}
        <g>
          {/* Adulto */}
          <path d="M246 452v-22M256 452v-22" stroke={P.marino} strokeWidth="5" strokeLinecap="round" />
          <rect x="238" y="398" width="26" height="36" rx="11" fill={P.naranja} />
          <circle cx="251" cy="386" r="10" fill={P.piel} />
          <path d="M241 384a10 10 0 0 1 20-2c-6-2-12-1-20 2Z" fill={P.maderaOscura} />
          {/* Mano con mano */}
          <path d="M262 414c6 6 10 9 16 11" stroke={P.piel} strokeWidth="4.5" strokeLinecap="round" fill="none" />
          {/* Chico */}
          <path d="M281 452v-14M290 452v-14" stroke={P.marino} strokeWidth="4.5" strokeLinecap="round" />
          <rect x="275" y="414" width="21" height="27" rx="9" fill={P.amarillo} />
          <circle cx="285.5" cy="404" r="8" fill={P.piel} />
          <path d="M277.5 402a8 8 0 0 1 16-1.5c-5-1.5-10-1-16 1.5Z" fill={P.marino} />
        </g>

        {/* Banco */}
        <g>
          <path d="M556 420v14M612 416v14" stroke={P.marino} strokeWidth="4" strokeLinecap="round" />
          <rect x="544" y="402" width="80" height="8" rx="4" fill={P.madera} />
          <rect x="544" y="386" width="80" height="8" rx="4" fill={P.madera} />
          <rect x="544" y="410" width="80" height="4" rx="2" fill={P.maderaOscura} />
          <path d="M552 394v8M616 394v8" stroke={P.marino} strokeWidth="3" />
        </g>
      </g>

      {/* Árbol: desborda la forma */}
      <g>
        <path d="M664 372c4-50 2-96-6-140M660 280c18-14 30-30 34-52M656 300c-16-10-26-26-30-44" stroke={P.madera} strokeWidth="13" strokeLinecap="round" fill="none" />
        <circle cx="660" cy="170" r="64" fill={P.verde} />
        <circle cx="604" cy="210" r="42" fill={P.verde} />
        <circle cx="716" cy="214" r="40" fill={P.verde} />
        <circle cx="690" cy="122" r="40" fill={P.verde} />
        <circle cx="632" cy="140" r="30" fill={P.verdeClaro} />
        <circle cx="690" cy="236" r="26" fill={P.verdeOscuro} opacity="0.45" />
        <path d="M600 186a24 24 0 0 0 30 12M674 158a22 22 0 0 0 26 10" stroke={P.verdeOscuro} strokeWidth="4" strokeLinecap="round" fill="none" />
      </g>

      {/* Pin con corona: el símbolo de la marca */}
      <g>
        <ellipse cx="560" cy="372" rx="30" ry="7" fill={P.marino} opacity="0.18" />
        <path d="M560 370c-24-30-66-70-66-130a66 66 0 0 1 132 0c0 60-42 100-66 130Z" fill={P.naranja} />
        <path d="M560 174a66 66 0 0 1 66 66c0 60-42 100-66 130 14-34 40-76 40-130a66 66 0 0 0-40-66Z" fill={P.naranjaOscuro} opacity="0.55" />
        <path d="M526 262l-5-44 22 16 17-28 17 28 22-16-5 44Z" fill={P.blanco} />
        <rect x="526" y="264" width="68" height="9" rx="4.5" fill={P.blanco} />
        {/* Chispas */}
        <g stroke={P.naranja} strokeWidth="7" strokeLinecap="round">
          <path d="M486 150l-14-16" />
          <path d="M520 128l-3-22" />
          <path d="M558 124l7-21" />
        </g>
      </g>
    </svg>
  );
}
