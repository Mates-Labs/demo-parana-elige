// Medalla de oro, plata o bronce para el top 3 (con sus cintas).

const COLORES = {
  1: { fondo: "#ffbd4a", borde: "#e09a1e", nombre: "Oro" },
  2: { fondo: "#d3dae3", borde: "#9aa6b4", nombre: "Plata" },
  3: { fondo: "#eba36a", borde: "#b96d32", nombre: "Bronce" },
} as const;

const TAMANOS = { chica: "size-9", media: "size-12", grande: "size-16" } as const;

export function Medalla({
  posicion,
  tamano = "media",
  className = "",
}: {
  posicion: 1 | 2 | 3;
  tamano?: keyof typeof TAMANOS;
  className?: string;
}) {
  const color = COLORES[posicion];
  return (
    <svg
      viewBox="0 0 48 52"
      className={`${TAMANOS[tamano]} shrink-0 ${className}`}
      role="img"
      aria-label={`Medalla de ${color.nombre.toLowerCase()}, puesto ${posicion}`}
    >
      <path d="M14 30 8 50l9-4 5 6 4-18Z" fill="#ff6b35" />
      <path d="M34 30l6 20-9-4-5 6-4-18Z" fill="#e0531f" />
      <circle cx="24" cy="22" r="20" fill={color.borde} />
      <circle cx="24" cy="22" r="15.5" fill={color.fondo} />
      <text
        x="24"
        y="29.5"
        textAnchor="middle"
        fontFamily="var(--font-titulo)"
        fontWeight="900"
        fontSize="21"
        fill="#172943"
      >
        {posicion}
      </text>
    </svg>
  );
}
