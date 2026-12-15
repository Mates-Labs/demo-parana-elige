"use client";

// Hoja / modal accesible sobre <dialog> nativo: atrapa el foco, cierra con
// Escape y al tocar el fondo. En el celular sube desde abajo (hoja) y nunca
// tapa más que la pantalla; en escritorio queda centrado.

import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

// Se monta solo con la hoja abierta: usePathname no puede correr durante el prerender.
function CerrarAlCambiarRuta({ alCerrar }: { alCerrar: () => void }) {
  const ruta = usePathname();
  const rutaInicial = useRef(ruta);
  useEffect(() => {
    if (ruta !== rutaInicial.current) alCerrar();
  }, [ruta, alCerrar]);
  return null;
}

export function Modal({
  abierto,
  alCerrar,
  titulo,
  tituloVisible = false,
  children,
  ancho = "sm:max-w-md",
  bloqueado = false,
  cerrarAlTocarFondo = true,
}: {
  abierto: boolean;
  alCerrar: () => void;
  titulo: string;
  /** Muestra el título arriba, junto al botón de cerrar. */
  tituloVisible?: boolean;
  children: ReactNode;
  ancho?: string;
  /** Hay una acción en curso: ni Escape, ni la X, ni el fondo cierran. */
  bloqueado?: boolean;
  /** false en formularios y confirmaciones: un toque afuera no los descarta. */
  cerrarAlTocarFondo?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  // Si la ruta se oculta (Activity) con la hoja abierta, se cierra: un <dialog>
  // modal escondido dejaría la página siguiente sin poder tocarse.
  useLayoutEffect(() => {
    const dialogo = ref.current;
    return () => {
      if (dialogo?.open) dialogo.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={alCerrar}
      onClick={(e) => {
        if (e.target === ref.current && cerrarAlTocarFondo && !bloqueado) alCerrar();
      }}
      onCancel={(e) => {
        if (bloqueado) e.preventDefault();
      }}
      onKeyDown={(e) => {
        if (bloqueado && e.key === "Escape") e.preventDefault();
      }}
      aria-label={titulo}
      className={`m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-visible bg-transparent p-0 text-monte open:flex sm:m-auto ${ancho}`}
    >
      <div className="relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-grande border border-linea bg-hoja px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-flotante motion-safe:animate-[subir_240ms_var(--ease-salida)] sm:rounded-grande sm:px-7 sm:pt-4 sm:pb-7 sm:motion-safe:animate-[aparecer_200ms_var(--ease-salida)]">
        <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-linea sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          {tituloVisible ? <h2 className="pt-2 text-[1.375rem] sm:text-[1.5rem]">{titulo}</h2> : <span />}
          <button
            type="button"
            onClick={alCerrar}
            disabled={bloqueado}
            className="presionable disabled:opacity-40 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-musgo hover:bg-cal hover:text-monte"
            aria-label="Cerrar"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        {abierto && <CerrarAlCambiarRuta alCerrar={alCerrar} />}
        {abierto && children}
      </div>
    </dialog>
  );
}
