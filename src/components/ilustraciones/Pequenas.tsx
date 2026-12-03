// Ilustraciones chicas para estados y pantallas secundarias:
// urna (ingreso), pin con "+" (proponer), podio vacío (sin resultados) y la
// marca (pin con corona) que usa el logo.

import { P } from "./paleta";

function Chispas({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={P.naranja} strokeWidth="5" strokeLinecap="round">
      <path d="M0 14 -8 4" />
      <path d="M12 6l-1-12" />
      <path d="M24 10l6-9" />
    </g>
  );
}

/** Urna con un voto entrando. */
export function IlustracionUrna({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 160" aria-hidden="true" className={className}>
      <ellipse cx="100" cy="146" rx="70" ry="8" fill={P.marino} opacity="0.12" />
      <Chispas x={40} y={26} />
      {/* Voto */}
      <g transform="rotate(-8 108 46)">
        <rect x="80" y="14" width="56" height="64" rx="8" fill={P.blanco} />
        <rect x="90" y="26" width="26" height="5" rx="2.5" fill={P.arenaOscura} />
        <rect x="90" y="36" width="36" height="5" rx="2.5" fill={P.arenaOscura} />
        <circle cx="108" cy="58" r="11" fill={P.naranja} />
        <path d="m102.5 58 4 4 7-8" stroke={P.blanco} strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* Urna */}
      <path d="M36 78h128l-10 64H46Z" fill={P.marino} />
      <path d="M130 78h34l-10 64h-30Z" fill={P.marinoMedio} opacity="0.6" />
      <rect x="28" y="66" width="144" height="18" rx="7" fill={P.marinoMedio} />
      <rect x="70" y="72" width="60" height="6" rx="3" fill={P.marino} />
      <path d="M82 112l18-12 18 12-18 12Z" fill={P.naranja} />
    </svg>
  );
}

/** Pin con un "+" entre hojas: proponer un lugar. */
export function IlustracionProponer({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 160" aria-hidden="true" className={className}>
      <ellipse cx="100" cy="146" rx="56" ry="8" fill={P.marino} opacity="0.12" />
      <path d="M40 146c-6-30 8-56 30-64-2 26-12 46-30 64Z" fill={P.verde} />
      <path d="M160 146c6-30-8-56-30-64 2 26 12 46 30 64Z" fill={P.verdeClaro} />
      <path d="M100 142c-18-22-48-50-48-92a48 48 0 0 1 96 0c0 42-30 70-48 92Z" fill={P.naranja} />
      <path d="M100 2a48 48 0 0 1 48 48c0 42-30 70-48 92 10-26 28-56 28-92A48 48 0 0 0 100 2Z" fill={P.naranjaOscuro} opacity="0.5" />
      <circle cx="100" cy="50" r="26" fill={P.blanco} />
      <path d="M100 38v24M88 50h24" stroke={P.naranja} strokeWidth="7" strokeLinecap="round" />
      <Chispas x={156} y={16} />
    </svg>
  );
}

/** Podio vacío con un pajarito: "todavía no hay resultados". */
export function IlustracionPodioVacio({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 150" aria-hidden="true" className={className}>
      <ellipse cx="110" cy="140" rx="96" ry="7" fill={P.marino} opacity="0.1" />
      <rect x="20" y="78" width="60" height="60" rx="8" fill={P.arenaOscura} />
      <rect x="80" y="48" width="60" height="90" rx="8" fill={P.arena} stroke={P.arenaOscura} strokeWidth="3" />
      <rect x="140" y="92" width="60" height="46" rx="8" fill={P.arenaOscura} />
      <g fill={P.blanco} fontFamily="var(--font-titulo)" fontWeight="900" fontSize="26" textAnchor="middle">
        <text x="50" y="118">2</text>
        <text x="170" y="124" >3</text>
      </g>
      <text x="110" y="104" fill={P.arenaOscura} fontFamily="var(--font-titulo)" fontWeight="900" fontSize="34" textAnchor="middle">
        1
      </text>
      {/* Pajarito esperando */}
      <g transform="translate(96 22)">
        <ellipse cx="14" cy="16" rx="14" ry="11" fill={P.celeste} />
        <circle cx="22" cy="8" r="8" fill={P.celeste} />
        <circle cx="24" cy="7" r="1.8" fill={P.marino} />
        <path d="M30 9l6 2-6 2Z" fill={P.amarillo} />
        <path d="M2 14c4 0 8 2 10 6" stroke={P.aguaOscura} strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M12 26v4M18 26v4" stroke={P.marino} strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Marca: pin naranja con corona amarilla arriba (logo). */
export function MarcaPin({ className, claro = false }: { className?: string; claro?: boolean }) {
  return (
    <svg viewBox="0 0 48 60" aria-hidden="true" className={className}>
      <path d="M12 16 10 4l7 5 7-8 7 8 7-5-2 12Z" fill={P.amarillo} />
      <path d="M24 58c-7-9-19-20-19-35a19 19 0 0 1 38 0c0 15-12 26-19 35Z" fill={P.naranja} />
      <path d="M24 4a19 19 0 0 1 19 19c0 15-12 26-19 35 5-11 11-22 11-35A19 19 0 0 0 24 4Z" fill={P.naranjaOscuro} opacity="0.5" />
      <circle cx="24" cy="23" r="8" fill={claro ? P.marino : P.crema} />
    </svg>
  );
}
