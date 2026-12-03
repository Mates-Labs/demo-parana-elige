// Marcador del mapa (HTML sobre el mapa ilustrado o, más adelante, sobre
// Leaflet). Un globo blanco con el ícono de la categoría y una punta.
// Seleccionado: se vuelve naranja y crece.

import { IconoCategoria, type NombreIconoCategoria } from "@/components/ilustraciones/IconosCategoria";

export function PinMapa({
  icono,
  seleccionado = false,
  posicion,
  className = "",
}: {
  icono: NombreIconoCategoria;
  seleccionado?: boolean;
  /** Puesto en el ranking: el 1° lleva corona */
  posicion?: number;
  className?: string;
}) {
  return (
    <span
      className={`relative flex flex-col items-center transition-transform duration-200 ${
        seleccionado ? "z-10 scale-[1.18]" : "hover:scale-110"
      } ${className}`}
    >
      <span
        className={`flex size-11 items-center justify-center rounded-full border-[3px] shadow-tarjeta transition-colors ${
          seleccionado ? "border-naranja-accion bg-naranja-accion" : "border-marino bg-white"
        }`}
      >
        <span className={`flex size-8 items-center justify-center rounded-full ${seleccionado ? "bg-white" : ""}`}>
          <IconoCategoria nombre={icono} className="size-7" />
        </span>
      </span>
      {/* punta */}
      <svg viewBox="0 0 16 10" className="-mt-px h-2.5 w-4" aria-hidden="true">
        <path d="M0 0h16L8 10Z" fill={seleccionado ? "#f25a1d" : "#172943"} />
      </svg>
      {posicion === 1 && (
        <svg viewBox="0 0 24 16" className="absolute -top-3 left-1/2 h-3.5 w-5 -translate-x-1/2" aria-hidden="true">
          <path d="M2 14 1 3l6 5 5-7 5 7 6-5-1 11Z" fill="#ffbd4a" stroke="#172943" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}
