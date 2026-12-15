// El sello de cada reseña: recomienda o no, con ícono y texto (nunca estrellas), y sus aspectos.

import { ThumbsDown, ThumbsUp } from "lucide-react";
import { ETIQUETA_ASPECTO, type Aspecto } from "@/lib/resenas";

export function Veredicto({ recomienda }: { recomienda: boolean }) {
  const Ic = recomienda ? ThumbsUp : ThumbsDown;
  return (
    <span className={`inline-flex items-center gap-2 font-titulo text-[1rem] font-extrabold tracking-[-0.02em] ${recomienda ? "text-ok" : "text-monte"}`}>
      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${recomienda ? "bg-ok-claro" : "bg-cal-2"}`}>
        <Ic className="size-3.5" aria-hidden="true" />
      </span>
      {recomienda ? "Lo recomienda" : "No lo recomienda"}
    </span>
  );
}

export function ListaAspectos({ aspectos }: { aspectos: readonly string[] }) {
  if (aspectos.length === 0) return null;
  return (
    <ul aria-label="Aspectos destacados" className="flex flex-wrap gap-1.5">
      {aspectos.map((a) => (
        <li key={a} className="rounded-full border border-linea px-2.5 py-0.5 text-[0.8125rem] text-musgo">
          {ETIQUETA_ASPECTO[a as Aspecto] ?? a}
        </li>
      ))}
    </ul>
  );
}
