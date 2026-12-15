"use client";

// "Quiero ir": guarda el lugar en la lista privada de la persona. Optimista (lo marca al instante y vuelve
// atrás si el servidor lo rechaza). Sin sesión abre el ingreso; sin Términos los pide y reintenta.
// Los errores van por toast; el éxito se anuncia en una región aria-live propia.

import { Bookmark } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { useParticipacion } from "@/components/participacion/Participacion";
import { useToast } from "@/components/ui/Toasts";
import { useGuardados } from "@/lib/cliente/useGuardados";

const BASE = "presionable relative z-10 inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full font-bold";

export function BotonQuieroIr({
  lugarId,
  nombre,
  variante = "tarjeta",
  className = "",
}: {
  lugarId: string;
  nombre: string;
  /** "ficha": botón con borde junto a las demás acciones. "tarjeta": discreto, dentro de las filas de lista. */
  variante?: "ficha" | "tarjeta";
  className?: string;
}) {
  const { sesion, listo, guardadosDisponibles } = useSesion();
  const guardados = useGuardados();
  const { pedirIngreso, pedirConsentimiento } = useParticipacion();
  const toast = useToast();
  const [anuncio, setAnuncio] = useState("");
  const [rebote, setRebote] = useState(false);

  const activo = guardados.estaGuardado(lugarId);
  const pendiente = guardados.pendientes.has(lugarId);

  async function alTocar(): Promise<void> {
    if (!listo || pendiente) return;
    const r = await guardados.alternar(lugarId);
    if (r.ok) {
      setRebote(r.guardado);
      setAnuncio(r.guardado ? `${nombre} guardado en Quiero ir.` : `${nombre} quitado de Quiero ir.`);
      return;
    }
    setAnuncio("");
    if (r.codigo === "sin_sesion") pedirIngreso({ para: "guardar" });
    else if (r.codigo === "sin_consentimiento") pedirConsentimiento(() => window.setTimeout(() => void ultimo.current(), 60));
    else if (r.codigo !== "ocupado") toast.error(r.mensaje);
  }

  // Tras aceptar los Términos se reintenta con el estado ya actualizado, no con el de este render.
  const ultimo = useRef(alTocar);
  useEffect(() => {
    ultimo.current = alTocar;
  });

  // Con sesión pero sin la tabla (migración sin aplicar) la función no existe: no se ofrece.
  if (sesion && !guardadosDisponibles) return null;

  const clases =
    variante === "ficha"
      ? `${BASE} border px-4 text-[0.9375rem] ${activo ? "border-lapacho bg-lapacho-claro text-lapacho-oscuro hover:bg-durazno-2" : "border-linea-2 bg-hoja hover:border-monte"}`
      : `${BASE} -my-1 w-11 text-[0.875rem] sm:w-auto sm:px-3 ${activo ? "text-lapacho-oscuro hover:bg-lapacho-claro" : "text-musgo hover:bg-cal-2 hover:text-monte"}`;

  return (
    <>
      <button
        type="button"
        onClick={() => void alTocar()}
        aria-pressed={activo}
        aria-busy={pendiente || undefined}
        aria-disabled={!listo || undefined}
        aria-label={variante === "tarjeta" ? `Quiero ir a ${nombre}` : undefined}
        className={`${clases} ${className}`}
      >
        <Bookmark
          key={rebote && activo ? "on" : "off"}
          className={`size-[1.125rem] ${activo ? "fill-lapacho text-lapacho" : ""} ${rebote && activo ? "motion-safe:animate-[guardar-pop_320ms_var(--ease-salida)]" : ""}`}
          aria-hidden="true"
        />
        <span className={variante === "tarjeta" ? "sr-only sm:not-sr-only" : undefined}>Quiero ir</span>
      </button>
      <span role="status" className="sr-only">
        {anuncio}
      </span>
    </>
  );
}
