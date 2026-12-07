// Logo: pin naranja con corona y el nombre de la marca.

import { MarcaLogo } from "@/components/ilustraciones/Ilustraciones";

export function Logo({ className = "", claro = false }: { className?: string; claro?: boolean }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <MarcaLogo className="h-9 w-auto shrink-0" />
      <span className={`font-titulo text-[1.375rem] leading-none font-extrabold tracking-[-0.035em] ${claro ? "text-white" : "text-monte"}`}>
        Paraná Elige
      </span>
    </span>
  );
}
