// Ilustraciones de las cuatro secciones (Comida, Paisajes, Lugares, Salidas).
// Los objetos (comida, bebidas) flotan sobre la tarjeta; los paisajes van
// enmarcados en una "ventana" redondeada. Todas llevan las chispas de marca.

import type { JSX } from "react";
import type { SlugSeccion } from "@/lib/demo/datos";
import { P } from "./paleta";

function Chispas({ x, y, escala = 1 }: { x: number; y: number; escala?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${escala})`} stroke={P.naranja} strokeWidth="5" strokeLinecap="round">
      <path d="M0 14 -8 4" />
      <path d="M12 6l-1-12" />
      <path d="M24 10l6-9" />
    </g>
  );
}

function Comida() {
  return (
    <>
      <Chispas x={28} y={30} />
      {/* Plato con milanesa y limón */}
      <ellipse cx="112" cy="104" rx="76" ry="30" fill={P.blanco} />
      <ellipse cx="112" cy="108" rx="76" ry="26" fill="none" stroke={P.arenaOscura} strokeWidth="3" />
      <path d="M58 96c0-16 24-28 52-28s50 9 50 23-20 26-50 26-52-7-52-21Z" fill={P.frito} />
      <path d="M62 104c8 9 26 14 48 14 26 0 44-9 50-22-2 16-22 28-50 28-24 0-42-7-48-20Z" fill={P.fritoOscuro} />
      <g fill={P.fritoOscuro}>
        <circle cx="86" cy="88" r="2.6" />
        <circle cx="106" cy="82" r="2.2" />
        <circle cx="128" cy="90" r="2.6" />
        <circle cx="98" cy="98" r="2.2" />
        <circle cx="140" cy="82" r="2" />
      </g>
      <path d="M150 80a20 20 0 0 1 30-9l-17 15Z" fill={P.amarillo} />
      <path d="M155 79a14 14 0 0 1 20-6l-12 10Z" fill={P.amarilloPalido} />
      {/* Papas fritas */}
      <g>
        <rect x="170" y="44" width="7" height="34" rx="3" fill={P.amarillo} transform="rotate(-10 173 60)" />
        <rect x="180" y="40" width="7" height="36" rx="3" fill={P.amarilloClaro} transform="rotate(6 183 58)" />
        <rect x="190" y="46" width="7" height="32" rx="3" fill={P.amarillo} transform="rotate(16 193 62)" />
        <path d="M164 64h40l-6 32h-28Z" fill={P.naranja} />
        <path d="M188 64h16l-6 32h-10Z" fill={P.naranjaOscuro} opacity="0.6" />
      </g>
    </>
  );
}

function Paisajes() {
  return (
    <>
      <defs>
        <clipPath id="ventana-paisajes">
          <rect x="22" y="18" width="176" height="120" rx="20" />
        </clipPath>
      </defs>
      <g clipPath="url(#ventana-paisajes)">
        <rect x="0" y="0" width="220" height="150" fill={P.amarilloPalido} />
        <rect x="0" y="0" width="220" height="52" fill="#ffd9b0" />
        <circle cx="110" cy="92" r="36" fill={P.amarillo} />
        <circle cx="110" cy="92" r="24" fill={P.amarilloClaro} />
        <path d="M0 92c40-8 70 0 100-3s70-6 120 0v10H0Z" fill={P.verde} />
        <rect x="0" y="98" width="220" height="60" fill={P.agua} />
        <g stroke={P.amarilloPalido} strokeWidth="4" strokeLinecap="round">
          <path d="M86 108h48M96 118h28M104 128h12" />
        </g>
        <g stroke={P.aguaBrillo} strokeWidth="3.5" strokeLinecap="round">
          <path d="M36 114h20M160 120h22" />
        </g>
        <path d="M44 40q5-5 10 0q5-5 10 0" stroke={P.marino} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </g>
      <Chispas x={14} y={6} escala={0.9} />
    </>
  );
}

function Lugares() {
  return (
    <>
      <defs>
        <clipPath id="ventana-lugares">
          <rect x="22" y="18" width="176" height="120" rx="20" />
        </clipPath>
      </defs>
      <g clipPath="url(#ventana-lugares)">
        <rect x="0" y="0" width="220" height="150" fill={P.cielo} />
        <circle cx="168" cy="44" r="14" fill={P.amarilloClaro} />
        <rect x="0" y="104" width="220" height="50" fill={P.verdeClaro} />
        <path d="M0 116c60-8 120-6 220-2v40H0Z" fill={P.verde} />
        {/* Árbol grande */}
        <rect x="64" y="70" width="8" height="42" rx="4" fill={P.madera} />
        <circle cx="68" cy="58" r="26" fill={P.verde} />
        <circle cx="50" cy="72" r="15" fill={P.verde} />
        <circle cx="88" cy="70" r="16" fill={P.verde} />
        <circle cx="60" cy="50" r="10" fill={P.verdeClaro} />
        {/* Árbol chico */}
        <rect x="160" y="84" width="6" height="26" rx="3" fill={P.madera} />
        <circle cx="163" cy="76" r="16" fill={P.verdeOscuro} />
        <circle cx="157" cy="72" r="6" fill={P.verde} />
        {/* Banco */}
        <rect x="100" y="98" width="44" height="5" rx="2.5" fill={P.madera} />
        <rect x="100" y="106" width="44" height="5" rx="2.5" fill={P.madera} />
        <path d="M105 111v8M139 111v8" stroke={P.marino} strokeWidth="3" strokeLinecap="round" />
        <path d="M112 36q5-5 10 0q5-5 10 0M134 28q4-4 8 0q4-4 8 0" stroke={P.marino} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </g>
      <Chispas x={14} y={6} escala={0.9} />
    </>
  );
}

function Salidas() {
  return (
    <>
      <Chispas x={34} y={22} />
      {/* Vaso de cerveza */}
      <path d="M58 52h50l-6 82H64Z" fill={P.amarillo} />
      <path d="M92 52h16l-6 82H92Z" fill={P.frito} opacity="0.5" />
      <path d="M56 46c0-10 8-14 14-12 4-8 16-8 20 0 6-4 18-2 18 10v8H56Z" fill={P.blanco} />
      <g fill={P.amarilloPalido}>
        <circle cx="74" cy="80" r="3" />
        <circle cx="80" cy="100" r="2.4" />
        <circle cx="70" cy="114" r="2" />
      </g>
      {/* Fernet con coca, con hielo y sorbete */}
      <path d="M150 30l-12 50" stroke={P.naranja} strokeWidth="6" strokeLinecap="round" />
      <path d="M118 62h58l-5 72h-48Z" fill={P.maderaOscura} />
      <path d="M118 62h58l-1 12h-56Z" fill={P.arenaOscura} />
      <path d="M155 62h21l-5 72h-14Z" fill={P.marino} opacity="0.25" />
      <rect x="128" y="80" width="16" height="14" rx="3" fill={P.aguaBrillo} opacity="0.85" transform="rotate(-12 136 87)" />
      <rect x="148" y="90" width="14" height="13" rx="3" fill={P.aguaBrillo} opacity="0.8" transform="rotate(10 155 96)" />
    </>
  );
}

const ESCENAS: Record<SlugSeccion, () => JSX.Element> = {
  comida: Comida,
  paisajes: Paisajes,
  lugares: Lugares,
  salidas: Salidas,
};

export function IlustracionSeccion({ seccion, className }: { seccion: SlugSeccion; className?: string }) {
  const Escena = ESCENAS[seccion];
  return (
    <svg viewBox="0 0 220 150" aria-hidden="true" className={className}>
      <Escena />
    </svg>
  );
}
