"use client";

// Modal accesible sobre <dialog> nativo: atrapa el foco, cierra con Escape y
// al tocar el fondo. En el celular se abre desde abajo, como una hoja.

import { useEffect, useRef, type ReactNode } from "react";
import { Icono } from "./Icono";

export function Modal({
  abierto,
  alCerrar,
  titulo,
  children,
}: {
  abierto: boolean;
  alCerrar: () => void;
  titulo: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      onClose={alCerrar}
      onClick={(e) => {
        // Click en el fondo (fuera del panel) cierra.
        if (e.target === ref.current) alCerrar();
      }}
      aria-label={titulo}
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-marino/55 sm:m-auto sm:max-w-md open:flex"
    >
      <div className="w-full rounded-t-grande bg-crema p-6 pb-8 shadow-flotante motion-safe:animate-[subir-modal_220ms_ease-out] sm:rounded-grande sm:p-8">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={alCerrar}
            className="-mt-2 -mr-2 rounded-full p-2 text-gris hover:bg-arena hover:text-marino"
            aria-label="Cerrar"
          >
            <Icono nombre="cerrar" className="size-6" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
