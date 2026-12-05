"use client";

// Ingreso de DESARROLLO (solo aparece con `npm run dev` + base local + HABILITAR_INGRESO_DEV=true).
// Sirve para probar como persona común o como admin sin credenciales de Google.

import { useActionState } from "react";
import { ingresarDev } from "@/lib/acciones/ingreso-dev";
import { Spinner } from "@/components/ui/Boton";

export function FormularioIngresoDev({ siguiente }: { siguiente: string }) {
  const [error, accion, enviando] = useActionState(ingresarDev, null);

  return (
    <form action={accion} className="mt-3 flex flex-col gap-2 rounded-medio border-[1.5px] border-dashed border-linea-2 p-3 text-left">
      <p className="text-[0.8125rem] font-semibold text-tinta-2">Ingreso de desarrollo (no existe en producción)</p>
      <input type="hidden" name="siguiente" value={siguiente} />
      <label className="sr-only" htmlFor="email-dev">
        Email
      </label>
      <div className="flex gap-2">
        <input
          id="email-dev"
          name="email"
          type="email"
          required
          placeholder="vecina@example.com"
          autoComplete="email"
          className="h-11 min-w-0 flex-1 rounded-full bg-white px-4 text-base ring-1 ring-linea-2 ring-inset focus:ring-2 focus:ring-monte focus:outline-none"
        />
        <button
          type="submit"
          aria-busy={enviando || undefined}
          className="presionable inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-monte px-4 font-semibold text-white hover:bg-monte-2"
        >
          {enviando && <Spinner />}
          Entrar
        </button>
      </div>
      {error && (
        <p role="alert" className="text-[0.875rem] font-semibold text-error">
          {error.mensaje}
        </p>
      )}
    </form>
  );
}
