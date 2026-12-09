// Valoración de Google Maps: 5 estrellas con relleno parcial exacto, el número
// con coma decimal y la cantidad de reseñas. Sin estado: sirve en server y client.

import { FECHA_CONSULTA_GOOGLE } from "@/lib/google";
import { formatearNumero } from "@/lib/visual";

export type VarianteEstrellas = "compacta" | "completa";

export type EstrellasGoogleProps = {
  /** Valoración de 0 a 5 (se redondea a un decimal). null = no se renderiza nada. */
  rating: number | null;
  /** Cantidad de reseñas en Google Maps. null = no se muestra el número entre paréntesis. */
  resenas: number | null;
  /** "compacta" (tarjetas, pop-up del mapa) o "completa" (con la fuente y la fecha de consulta). */
  variante?: VarianteEstrellas;
  className?: string;
};

const FORMATO_RATING = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Estrella de 5 puntas en una caja de 20x20.
const TRAZO_ESTRELLA =
  "M10 1.6l2.47 5.3 5.8.68-4.29 3.96 1.15 5.73L10 14.4l-5.13 2.87 1.15-5.73L1.73 7.58l5.8-.68L10 1.6z";

function Estrella({ relleno, tamano }: { relleno: number; tamano: string }) {
  return (
    <span className={`relative inline-block shrink-0 ${tamano}`}>
      <svg viewBox="0 0 20 20" className="absolute inset-0 size-full" focusable="false">
        <path d={TRAZO_ESTRELLA} className="fill-linea-2" />
      </svg>
      {relleno > 0 && (
        <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${Math.round(relleno * 1000) / 10}%` }}>
          <svg viewBox="0 0 20 20" className={`h-full ${tamano}`} focusable="false">
            <path d={TRAZO_ESTRELLA} className="fill-sol stroke-aviso/40" strokeWidth={0.75} strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </span>
  );
}

export function EstrellasGoogle({ rating, resenas, variante = "compacta", className = "" }: EstrellasGoogleProps) {
  if (rating === null || !Number.isFinite(rating)) return null;

  const valor = Math.min(5, Math.max(0, Math.round(rating * 10) / 10));
  const ratingTexto = FORMATO_RATING.format(valor);
  const resenasTexto = resenas !== null && Number.isFinite(resenas) ? formatearNumero(Math.max(0, Math.round(resenas))) : null;
  const etiqueta =
    `${ratingTexto} de 5 estrellas en Google Maps` +
    (resenasTexto !== null ? `, ${resenasTexto} ${resenas === 1 ? "reseña" : "reseñas"}` : "");

  const completa = variante === "completa";
  const tamano = completa ? "size-[1.125rem]" : "size-3.5";

  return (
    <span
      className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 leading-none ${completa ? "text-[0.9375rem]" : "text-[0.8125rem]"} ${className}`}
    >
      <span role="img" aria-label={etiqueta} className="inline-flex items-center gap-1.5">
        <span className="font-semibold text-monte tabular-nums" aria-hidden="true">{ratingTexto}</span>
        <span className="inline-flex items-center gap-px" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <Estrella key={i} relleno={Math.min(1, Math.max(0, valor - i))} tamano={tamano} />
          ))}
        </span>
        {resenasTexto !== null && <span className="text-musgo tabular-nums" aria-hidden="true">({resenasTexto})</span>}
      </span>
      {completa && (
        <span className="text-[0.8125rem] leading-snug text-musgo">
          Valoración de Google Maps, consultada el {FECHA_CONSULTA_GOOGLE}
        </span>
      )}
    </span>
  );
}
