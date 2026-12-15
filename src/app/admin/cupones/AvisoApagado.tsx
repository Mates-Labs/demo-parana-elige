import { Power } from "lucide-react";
import { TEXTO_CUPONES_APAGADOS } from "./textos";

/** Aviso grande y permanente mientras los cupones no estén encendidos (false) o no se pueda saber (null). */
export function AvisoApagado({ encendidos }: { encendidos: boolean | null }) {
  if (encendidos === true) return null;
  return (
    <div role="note" className="flex items-start gap-3.5 rounded-tarjeta border-[1.5px] border-aviso/40 bg-aviso-claro p-4 text-aviso sm:p-5">
      <Power className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-titulo text-[1.125rem] leading-snug font-extrabold sm:text-[1.25rem]">{TEXTO_CUPONES_APAGADOS}</p>
        <p className="mt-1 text-[0.9375rem]">
          {encendidos === null
            ? "No pudimos leer el interruptor (falta aplicar la migración 22 o hubo un error). Mientras tanto se asume apagado. "
            : ""}
          Podés cargar y activar cupones para dejarlos listos, pero nadie los ve ni recibe códigos. El interruptor se enciende a mano desde el SQL Editor de Supabase (ver docs/aplicar-migraciones-5.md).
        </p>
      </div>
    </div>
  );
}
