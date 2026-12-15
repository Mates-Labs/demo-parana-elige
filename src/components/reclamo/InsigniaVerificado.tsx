import { BadgeCheck } from "lucide-react";
import type { VerificadoLugar } from "@/lib/tipos";

export function InsigniaVerificado({ rol }: { rol: VerificadoLugar["rol"] }) {
  return (
    <p className="mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-ok-claro py-1.5 pr-3.5 pl-2.5 text-[0.875rem] font-bold text-ok">
      <BadgeCheck className="size-[1.125rem] shrink-0" aria-hidden="true" />
      Verificado por {rol === "duenio" ? "el dueño" : "el encargado"}
    </p>
  );
}
