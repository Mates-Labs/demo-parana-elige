// Logo: el pin naranja con corona (la marca) y el nombre en Nunito.

import { MarcaPin } from "@/components/ilustraciones/Pequenas";

export function Logo({ claro = false, className = "" }: { claro?: boolean; className?: string }) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <MarcaPin className="h-10 w-auto shrink-0" claro={claro} />
      <span
        className={`flex flex-col font-titulo leading-none ${claro ? "text-white" : "text-marino"}`}
      >
        <span className="text-[0.8125rem] font-bold tracking-[0.01em]">Lo mejor de</span>
        <span className="text-[1.5rem] leading-[0.95] font-black tracking-[-0.02em]">Paraná</span>
      </span>
    </span>
  );
}
