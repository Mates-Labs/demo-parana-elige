// Página 404.

import { MarcaPin } from "@/components/ilustraciones/Pequenas";
import { Boton } from "@/components/ui/Boton";

export default function NoEncontrado() {
  return (
    <main className="flex flex-1 items-center">
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 px-4 py-20 text-center">
        <MarcaPin className="h-24 w-auto -rotate-12" />
        <h1 className="text-[2.25rem] leading-tight font-black">Esta página no existe</h1>
        <p className="text-[1.0625rem] text-gris">
          Puede que el link esté mal escrito o que la página ya no esté. Desde el inicio podés seguir
          explorando los rankings.
        </p>
        <Boton href="/" variante="primario" icono="inicio">
          Ir al inicio
        </Boton>
      </div>
    </main>
  );
}
