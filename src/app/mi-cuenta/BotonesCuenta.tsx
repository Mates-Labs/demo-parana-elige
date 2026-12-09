"use client";

import { Plus } from "lucide-react";
import { useParticipacion } from "@/components/participacion/Participacion";

export function BotonProponer() {
  const { abrirPropuesta } = useParticipacion();
  return (
    <button type="button" onClick={() => abrirPropuesta()} className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 font-bold hover:bg-cal-2">
      <Plus className="size-4" aria-hidden="true" />
      Proponer
    </button>
  );
}
