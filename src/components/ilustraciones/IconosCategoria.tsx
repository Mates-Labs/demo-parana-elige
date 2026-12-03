// Íconos ilustrados de cada categoría (cuadrícula de 64).
// Mismo estilo que las escenas grandes: planos, una sombra por color, sin contornos.

import { P } from "./paleta";

const DIBUJOS = {
  milanesa: (
    <>
      <ellipse cx="32" cy="40" rx="27" ry="14" fill={P.blanco} />
      <ellipse cx="32" cy="41.5" rx="27" ry="12.5" fill="none" stroke={P.arenaOscura} strokeWidth="2" />
      <path d="M12 36c0-7 9-12.5 20-12.5S50 27 50 33s-8 11.5-19 11.5S12 42 12 36Z" fill={P.frito} />
      <path d="M14 39c3 4 9 6 17 6 10 0 17-4.5 19-10-1 7-9 12-19 12-9 0-15-3-17-8Z" fill={P.fritoOscuro} />
      <g fill={P.fritoOscuro}>
        <circle cx="22" cy="32" r="1.3" />
        <circle cx="30" cy="29" r="1.1" />
        <circle cx="38" cy="33" r="1.3" />
        <circle cx="27" cy="37" r="1.1" />
        <circle cx="42" cy="29.5" r="1" />
      </g>
      <path d="M43 25a10 10 0 0 1 15-4.5L49 28Z" fill={P.amarillo} />
      <path d="M45.5 24.6a7 7 0 0 1 10-2.8L49 26.5Z" fill={P.amarilloPalido} />
    </>
  ),
  hamburguesa: (
    <>
      <path d="M11 30c0-10 9.5-16.5 21-16.5S53 20 53 30Z" fill={P.frito} />
      <path d="M11 30c0-2 .4-3.8 1-5.4C15 28 22 29.5 32 29.5S49 28 52 24.6c.6 1.6 1 3.4 1 5.4Z" fill={P.fritoOscuro} />
      <g fill={P.amarilloPalido}>
        <ellipse cx="24" cy="20" rx="1.6" ry="1" />
        <ellipse cx="32" cy="18" rx="1.6" ry="1" />
        <ellipse cx="40" cy="21" rx="1.6" ry="1" />
      </g>
      <path d="M9 31h46l-3.5 4-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3Z" fill={P.verde} />
      <path d="m20 35 6 5 6-5Z" fill={P.amarillo} />
      <rect x="11" y="35" width="42" height="7.5" rx="3.75" fill={P.maderaOscura} />
      <path d="M11 45h42v2.5a5.5 5.5 0 0 1-5.5 5.5h-31a5.5 5.5 0 0 1-5.5-5.5Z" fill={P.frito} />
    </>
  ),
  pizza: (
    <>
      <path d="M32 56 11 16.5Q32 6 53 16.5Z" fill={P.amarilloClaro} />
      <path d="M32 56 41 39 53 16.5Q48 14 43 12.6Z" fill={P.amarillo} />
      <path d="M11 16.5Q32 6 53 16.5l-2.4 4.8Q32 11.5 13.4 21.3Z" fill={P.frito} />
      <g fill={P.naranjaOscuro}>
        <circle cx="31" cy="24" r="4" />
        <circle cx="24" cy="34" r="3.4" />
        <circle cx="38" cy="33" r="3.2" />
        <circle cx="31" cy="44" r="2.6" />
      </g>
      <path d="M44 22.5c1 2.5 1 5.5-.5 7" stroke={P.amarillo} strokeWidth="3" strokeLinecap="round" fill="none" />
    </>
  ),
  helado: (
    <>
      <path d="M21.5 31 32 58l10.5-27Z" fill={P.frito} />
      <path d="M32 58 42.5 31H36Z" fill={P.fritoOscuro} />
      <path d="m24.5 38 13 7M26.5 33.5l14 7.5M27 47l8 4.5M39 37l-12 9" stroke={P.fritoOscuro} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="32" cy="28.5" r="11.5" fill={P.amarilloClaro} />
      <circle cx="32" cy="16.5" r="9.5" fill={P.naranjaClaro} />
      <path d="M22 31.5c3 2 6.5 2.6 10 2.6s7-.6 10-2.6c-.6 1.5-1.4 2.6-2.4 3.5H24.4c-1-.9-1.8-2-2.4-3.5Z" fill={P.amarillo} />
      <circle cx="35" cy="7" r="3" fill={P.naranjaOscuro} />
    </>
  ),
  lomito: (
    <>
      <path d="M7 31c0-6.5 6-11 13-11h24c7 0 13 4.5 13 11Z" fill={P.frito} />
      <path d="M7 31h50v3.5H7Z" fill={P.verde} />
      <rect x="9" y="34.5" width="12" height="4" rx="2" fill={P.naranja} />
      <rect x="24" y="34.5" width="12" height="4" rx="2" fill={P.naranja} />
      <rect x="39" y="34.5" width="15" height="4" rx="2" fill={P.naranja} />
      <rect x="8" y="38.5" width="48" height="5" rx="2.5" fill={P.maderaOscura} />
      <ellipse cx="22" cy="44.5" rx="7" ry="2.6" fill={P.blanco} />
      <circle cx="22" cy="44.3" r="1.8" fill={P.amarillo} />
      <path d="M7 46h50v1a6 6 0 0 1-6 6H13a6 6 0 0 1-6-6Z" fill={P.frito} />
      <g fill={P.amarilloPalido}>
        <ellipse cx="20" cy="25" rx="1.6" ry="1" />
        <ellipse cx="32" cy="23.5" rx="1.6" ry="1" />
        <ellipse cx="44" cy="25.5" rx="1.6" ry="1" />
      </g>
    </>
  ),
  cafe: (
    <>
      <ellipse cx="30" cy="51" rx="23" ry="5" fill={P.arenaOscura} />
      <path d="M46 30.5h3.5a6 6 0 0 1 0 12H45" stroke={P.blanco} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M13 26h34v12.5A12.5 12.5 0 0 1 34.5 51h-9A12.5 12.5 0 0 1 13 38.5Z" fill={P.blanco} />
      <path d="M38 26h9v12.5A12.5 12.5 0 0 1 34.5 51h-2A12.5 12.5 0 0 0 38 41Z" fill={P.arena} />
      <ellipse cx="30" cy="26" rx="17" ry="3.8" fill={P.maderaOscura} />
      <path d="M24 9c-2.5 3 2.5 5 0 8.5M32 7c-2.5 3 2.5 5 0 8.5" stroke={P.gris} strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </>
  ),
  atardecer: (
    <>
      <path d="M12 38a20 20 0 0 1 40 0Z" fill={P.amarillo} />
      <path d="M32 18a20 20 0 0 1 20 20h-8a12 12 0 0 0-12-12Z" fill={P.amarilloClaro} opacity="0.7" />
      <path d="M32 6v5M13 13l3.5 3.5M51 13l-3.5 3.5M6 28h4M54 28h4" stroke={P.naranja} strokeWidth="3" strokeLinecap="round" />
      <rect x="6" y="40" width="52" height="5" rx="2.5" fill={P.agua} />
      <rect x="14" y="48" width="36" height="4.5" rx="2.25" fill={P.aguaOscura} />
      <rect x="22" y="55.5" width="20" height="4" rx="2" fill={P.agua} />
    </>
  ),
  rio: (
    <>
      <path d="M22 18 37 36H22Z" fill={P.blanco} />
      <path d="M24 22v14h11Z" fill={P.celeste} />
      <rect x="21" y="15" width="2.6" height="22" rx="1.3" fill={P.marino} />
      <path d="M12 37h36l-5 7H17Z" fill={P.naranja} />
      <path d="M4 46c5 0 5 3.5 10 3.5S19 46 24 46s5 3.5 10 3.5S39 46 44 46s5 3.5 10 3.5 5-3.5 6-3.5V58H4Z" fill={P.agua} />
      <path d="M4 52c5 0 5 3 10 3s5-3 10-3 5 3 10 3 5-3 10-3 5 3 10 3 5-3 6-3v8H4Z" fill={P.aguaOscura} />
    </>
  ),
  plaza: (
    <>
      <rect x="20" y="34" width="5" height="20" rx="2.5" fill={P.madera} />
      <circle cx="22.5" cy="24" r="13" fill={P.verde} />
      <circle cx="16" cy="29" r="8" fill={P.verde} />
      <circle cx="29.5" cy="29.5" r="8" fill={P.verde} />
      <circle cx="19" cy="20" r="5" fill={P.verdeClaro} />
      <path d="M27 33.5a8 8 0 0 0 10-4" stroke={P.verdeOscuro} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <rect x="34" y="40" width="24" height="3.4" rx="1.7" fill={P.madera} />
      <rect x="34" y="45" width="24" height="3.4" rx="1.7" fill={P.madera} />
      <path d="M37 48v6M55 48v6M37 40v-1M55 40v-1" stroke={P.marino} strokeWidth="2.4" strokeLinecap="round" />
      <rect x="6" y="54" width="54" height="3.5" rx="1.75" fill={P.verdeClaro} />
    </>
  ),
  rincon: (
    <>
      <path d="M8 14 22 9l20 5 14-5v41l-14 5-20-5-14 5Z" fill={P.celeste} />
      <path d="M22 9v41l20 5V14Z" fill={P.aguaBrillo} />
      <path d="M14 44c4-6 8-4 11-9s7-5 11-2 8 0 10-5" stroke={P.marino} strokeWidth="2.2" strokeDasharray="1 4.5" strokeLinecap="round" fill="none" />
      <path d="m43 19 7 7M50 19l-7 7" stroke={P.naranja} strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="14" cy="44" r="3" fill={P.verde} />
    </>
  ),
  bar: (
    <>
      <path d="M43 27h4a6 6 0 0 1 6 6v6a6 6 0 0 1-6 6h-4" stroke={P.aguaBrillo} strokeWidth="5" fill="none" />
      <rect x="15" y="22" width="29" height="34" rx="5" fill={P.amarillo} />
      <path d="M34 22h5a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5h-5Z" fill={P.frito} opacity="0.55" />
      <circle cx="16" cy="20" r="6" fill={P.blanco} />
      <circle cx="25" cy="16" r="7" fill={P.blanco} />
      <circle cx="35" cy="17.5" r="6.5" fill={P.blanco} />
      <circle cx="43" cy="21" r="4.5" fill={P.blanco} />
      <rect x="13" y="19" width="32" height="6" rx="3" fill={P.blanco} />
      <g fill={P.amarilloPalido}>
        <circle cx="22" cy="34" r="1.6" />
        <circle cx="26" cy="42" r="1.3" />
        <circle cx="21" cy="47" r="1.1" />
      </g>
    </>
  ),
  cita: (
    <>
      <path d="M17 22h16l-1.5 11a6.5 6.5 0 0 1-13 0Z" fill={P.naranjaClaro} transform="rotate(-14 25 30)" />
      <path d="M31 22h16l-1.5 11a6.5 6.5 0 0 1-13 0Z" fill={P.amarilloClaro} transform="rotate(14 39 30)" />
      <path d="M23 40v12M41 40v12M17 54h12M35 54h12" stroke={P.marinoMedio} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M32 15.5S25 11 25 7.2a3.6 3.6 0 0 1 7-1.4 3.6 3.6 0 0 1 7 1.4c0 3.8-7 8.3-7 8.3Z" fill={P.naranja} />
    </>
  ),
} as const;

export type NombreIconoCategoria = keyof typeof DIBUJOS;

export function IconoCategoria({
  nombre,
  className = "size-12",
}: {
  nombre: NombreIconoCategoria;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      {DIBUJOS[nombre]}
    </svg>
  );
}
