"use client";

// Piezas compartidas del panel: hook para ejecutar acciones con toast y
// refresco, encabezado de sección y botón con confirmación.

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { useToast } from "@/components/ui/Toasts";
import type { Resultado } from "@/lib/resultado";

export function useAccion() {
  const toast = useToast();
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  function ejecutar<T>(accion: () => Promise<Resultado<T, string>>, alExito?: (datos: T) => void) {
    iniciar(async () => {
      const r = await accion();
      if (r.ok) {
        toast.exito(r.mensaje);
        alExito?.(r.datos);
        router.refresh();
      } else {
        toast.error(r.mensaje);
      }
    });
  }
  return { pendiente, ejecutar };
}

export function TituloSeccion({ titulo, descripcion, accion, cantidad }: { titulo: string; descripcion?: string; accion?: ReactNode; cantidad?: number }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2.5 text-[1.75rem] font-extrabold sm:text-[2.25rem]">
          {titulo}
          {cantidad !== undefined && (
            <span className="num rounded-full bg-niebla-2 px-2.5 py-0.5 font-sans text-[0.9375rem] font-semibold text-tinta-2">{cantidad}</span>
          )}
        </h1>
        {descripcion && <p className="mt-1 max-w-[60ch] text-tinta-2">{descripcion}</p>}
      </div>
      {accion}
    </div>
  );
}
