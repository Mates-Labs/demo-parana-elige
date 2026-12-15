"use client";

// Interruptor de avisos por correo. Cambia al instante (sin botón de guardar) y vuelve atrás si falla.
// El correo de la cuenta se usa solo para esto.

import { useState } from "react";
import { cambiarAvisosCorreo } from "@/lib/acciones/avisos";

export function AvisosCorreo({ inicial, email }: { inicial: boolean; email: string }) {
  const [activos, setActivos] = useState(inicial);
  const [pendiente, setPendiente] = useState(false);
  const [estado, setEstado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  async function alternar() {
    if (pendiente) return;
    const deseado = !activos;
    setPendiente(true);
    setActivos(deseado);
    setEstado(null);
    try {
      const r = await cambiarAvisosCorreo(deseado);
      if (r.ok) {
        setActivos(r.datos.activos);
        setEstado({ tipo: "ok", texto: r.mensaje });
      } else {
        setActivos(!deseado);
        setEstado({ tipo: "error", texto: r.mensaje });
      }
    } catch {
      setActivos(!deseado);
      setEstado({ tipo: "error", texto: "No pudimos guardar el cambio. Revisá tu conexión y probá de nuevo." });
    } finally {
      setPendiente(false);
    }
  }

  return (
    <div className="mt-3 rounded-tarjeta border border-linea bg-hoja px-4 py-4 sm:px-5">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p id="avisos-titulo" className="font-bold">
            Avisarme por correo
          </p>
          <p id="avisos-ayuda" className="mt-1 max-w-[54ch] text-[0.9375rem] text-musgo">
            Te escribimos a <strong className="font-bold [overflow-wrap:anywhere]">{email}</strong> cuando revisemos un lugar que propusiste, una foto que subiste o un reclamo que
            enviaste, para contarte si se aprobó o no. No mandamos promociones. Cada correo trae un enlace para darte de baja.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={activos}
          aria-labelledby="avisos-titulo"
          aria-describedby="avisos-ayuda"
          aria-busy={pendiente || undefined}
          onClick={() => void alternar()}
          className="presionable relative -my-1 -mr-1.5 flex h-11 w-[4.25rem] shrink-0 items-center justify-center"
        >
          <span
            className={`relative block h-7 w-[3.0rem] rounded-full transition-colors duration-200 ${activos ? "bg-monte" : "bg-musgo-2"}`}
            aria-hidden="true"
          >
            <span
              className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-suave transition-transform duration-200 ease-[var(--ease-salida)] motion-reduce:transition-none ${activos ? "translate-x-5" : ""}`}
            />
          </span>
        </button>
      </div>
      <p role="status" className={`mt-2 min-h-[1.25rem] text-[0.875rem] ${estado?.tipo === "error" ? "font-bold text-error" : "text-musgo"}`}>
        {estado?.texto ?? (activos ? "Activados." : "Desactivados.")}
      </p>
    </div>
  );
}
