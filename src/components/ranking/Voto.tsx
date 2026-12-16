"use client";

// Botón de voto y contador. El botón cambia de estado sólido al votar
// ("Votar" con borde → "Votado" relleno con check) y el número rueda una
// posición. Ancho fijo: nada de alrededor se mueve.

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { formatearNumero } from "@/lib/visual";

export function BotonVoto({
  votado,
  nombre,
  onClick,
  enPortada = false,
  className = "",
}: {
  votado: boolean;
  nombre: string;
  onClick: () => void;
  /** En la portada manda "Votar" (relleno); el ya votado queda discreto, en contorno. */
  enPortada?: boolean;
  className?: string;
}) {
  const reducir = useReducedMotion();
  // Texto grande y pesado en el relleno de portada: blanco sobre naranja llega al contraste AA.
  const estilo = enPortada
    ? votado
      ? "border-lapacho/40 bg-transparent text-[0.9375rem] font-bold text-lapacho-oscuro hover:border-lapacho hover:bg-lapacho-claro"
      : "border-lapacho bg-lapacho text-[1.1875rem] font-extrabold text-white hover:border-lapacho-hover hover:bg-lapacho-hover"
    : votado
      ? "border-lapacho bg-lapacho text-[0.9375rem] font-bold text-white hover:border-lapacho-hover hover:bg-lapacho-hover"
      : "border-lapacho/45 bg-hoja text-[0.9375rem] font-bold text-lapacho-oscuro hover:border-lapacho hover:bg-lapacho-claro";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={votado}
      aria-label={votado ? `Tu voto es para ${nombre}` : `Votar por ${nombre}`}
      className={`presionable relative z-10 inline-flex h-11 w-[5.875rem] sm:w-[6.5rem] shrink-0 items-center justify-center gap-1.5 rounded-full border ${estilo} ${className}`}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {votado && (
          <motion.span
            key="check"
            initial={reducir ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.1 } }}
            transition={{ type: "spring", duration: 0.35, bounce: 0.25 }}
            className="-ml-1 inline-flex"
          >
            <Check className="size-4 [stroke-width:2.5px]" aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
      <span>{votado ? "Votado" : "Votar"}</span>
    </button>
  );
}

/** Número que rueda al cambiar (sube al sumar, baja al restar). */
export function Contador({ valor, className = "" }: { valor: number; className?: string }) {
  const reducir = useReducedMotion();
  return (
    <span className={`relative inline-flex overflow-hidden align-bottom num ${className}`}>
      <AnimatePresence initial={false} mode="popLayout" custom={valor}>
        <motion.span
          key={valor}
          initial={reducir ? { opacity: 0 } : { y: "70%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reducir ? { opacity: 0 } : { y: "-70%", opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="inline-block"
        >
          {formatearNumero(valor)}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
