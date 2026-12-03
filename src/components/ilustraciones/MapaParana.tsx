// Mapa ilustrado de Paraná (referencial, no a escala).
// Sirve de fondo para el prototipo del mapa; en la fase de desarrollo se
// reemplaza por el mapa real de OpenStreetMap con los mismos marcadores.
// Coordenadas en un lienzo de 1000 × 700.

import { useId } from "react";
import { P } from "./paleta";

// Costa del río (de oeste a este). El río queda arriba.
const COSTA =
  "M0 300C80 268 150 262 230 246c70-14 120 2 190-14 62-14 110-6 170-22 70-18 120-6 180-30 60-24 110-26 160-40";

export function MapaParana({ className }: { className?: string }) {
  // Grilla de calles: líneas cada 46 px, giradas como el damero de la ciudad.
  // Id único: puede haber dos mapas en la misma página (celular y escritorio).
  const idRecorte = `mapa-tierra-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const calles = Array.from({ length: 30 }, (_, i) => -200 + i * 46);

  return (
    <svg viewBox="0 0 1000 700" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <clipPath id={idRecorte}>
          <path d={`${COSTA}V700H0Z`} />
        </clipPath>
      </defs>

      {/* Río */}
      <rect width="1000" height="700" fill={P.celeste} />
      <g fill={P.aguaBrillo}>
        <rect x="80" y="150" width="70" height="7" rx="3.5" />
        <rect x="430" y="140" width="90" height="7" rx="3.5" />
        <rect x="760" y="90" width="60" height="7" rx="3.5" />
      </g>
      {/* Islas */}
      <g fill={P.verdeClaro}>
        <path d="M150 70c60-30 170-34 240-8 30 12 10 36-50 40-80 6-230 6-190-32Z" />
        <path d="M540 52c70-26 190-28 250-4 26 12 0 32-60 34-90 4-230 0-190-30Z" />
        <path d="M850 150c30-14 90-14 120 0 12 8-6 18-40 18-50 0-100-6-80-18Z" />
      </g>
      <text x="64" y="232" fill={P.aguaOscura} fontFamily="var(--font-titulo)" fontWeight="900" fontSize="30" transform="rotate(-8 64 232)">
        Río Paraná
      </text>

      {/* Tierra */}
      <path d={`${COSTA}V700H0Z`} fill="#f6ead8" />

      <g clipPath={`url(#${idRecorte})`}>
        {/* Calles */}
        <g transform="rotate(-8 500 450)" stroke={P.blanco} strokeWidth="9" strokeLinecap="round">
          {calles.map((c) => (
            <path key={`h${c}`} d={`M-200 ${c + 200}H1300`} />
          ))}
          {calles.map((c) => (
            <path key={`v${c}`} d={`M${c + 100} -200V1000`} />
          ))}
        </g>
        {/* Avenidas */}
        <g stroke={P.amarilloPalido} strokeWidth="18" strokeLinecap="round" fill="none">
          <path d="M80 700C220 560 360 470 520 420s280-120 420-210" />
          <path d="M300 700c60-120 120-240 260-330" />
        </g>
        {/* Costanera y Parque Urquiza */}
        <path d="M300 238c50-8 90-2 130-14 60-16 110-6 170-22 40-10 70-8 100-14v56c-40 8-80 6-120 18-60 18-120 10-180 24-40 8-70 8-100 14Z" fill={P.verdeClaro} />
        <g fill={P.verde}>
          <circle cx="360" cy="262" r="9" />
          <circle cx="420" cy="252" r="11" />
          <circle cx="500" cy="240" r="9" />
          <circle cx="560" cy="232" r="12" />
          <circle cx="640" cy="214" r="9" />
          <circle cx="700" cy="206" r="10" />
        </g>
        {/* Plazas */}
        <g>
          <rect x="580" y="480" width="70" height="56" rx="10" fill={P.verdeClaro} transform="rotate(-8 615 508)" />
          <circle cx="604" cy="500" r="9" fill={P.verde} />
          <circle cx="630" cy="516" r="8" fill={P.verde} />
          <rect x="420" y="560" width="58" height="48" rx="10" fill={P.verdeClaro} transform="rotate(-8 449 584)" />
          <circle cx="446" cy="582" r="9" fill={P.verde} />
          <rect x="760" y="420" width="56" height="46" rx="10" fill={P.verdeClaro} transform="rotate(-8 788 443)" />
          <circle cx="788" cy="442" r="8" fill={P.verde} />
        </g>
      </g>

      {/* Borde de la costa */}
      <path d={COSTA} stroke={P.aguaOscura} strokeWidth="5" fill="none" strokeLinecap="round" />

      {/* Barrios */}
      <g fill={P.marinoMedio} fontFamily="var(--font-titulo)" fontWeight="800" fontSize="22" opacity="0.8">
        <text x="70" y="360">Bajada Grande</text>
        <text x="380" y="320">Parque Urquiza</text>
        <text x="610" y="600">Centro</text>
        <text x="790" y="250">Puerto Sánchez</text>
      </g>
    </svg>
  );
}
