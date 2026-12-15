"use client";

// Aviso de la portada al volver de una baja (/?cuenta=eliminada). Lee la URL en
// el navegador para no sacar la portada de la caché, y después la limpia.

import { Check, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { Contenedor } from "@/components/ui/Varios";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { crearClienteNavegador } from "@/lib/supabase/navegador";

export function AvisoCuentaEliminada() {
  const pedido = useSearchParams().get("cuenta") === "eliminada";
  const { cerrarSesion } = useSesion();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!pedido) return;
    const t = window.setTimeout(() => {
      setVisible(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("cuenta");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      // La baja borra las cookies en el servidor: si ya no hay sesión, el encabezado tiene que enterarse.
      // Con la sesión viva (alguien abrió un link armado) no se toca nada.
      if (supabaseConfigurado()) {
        void crearClienteNavegador()
          .auth.getSession()
          .then(({ data }) => (data.session ? undefined : cerrarSesion()));
      }
    }, 100);
    return () => window.clearTimeout(t);
  }, [pedido, cerrarSesion]);

  return (
    <div role="status">
      {visible && (
        <Contenedor className="pt-3">
          <div className="flex items-start gap-3 rounded-tarjeta bg-ok-claro py-2 pr-2 pl-4 motion-safe:animate-[subir_320ms_var(--ease-salida)]">
            <Check className="mt-3 size-5 shrink-0 text-ok" aria-hidden="true" />
            <p className="min-w-0 flex-1 py-2.5 leading-snug">
              <span className="block font-bold">Tu cuenta fue eliminada</span>
              <span className="mt-0.5 block text-[0.9375rem]">Las copias de seguridad se reemplazan en un máximo de 14 días.</span>
            </p>
            <button
              type="button"
              onClick={(e) => {
                // El botón desaparece: el foco va al título para que no caiga al body.
                e.currentTarget.closest("main")?.querySelector("h1")?.focus({ preventScroll: true });
                setVisible(false);
              }}
              aria-label="Cerrar aviso"
              className="presionable flex size-11 shrink-0 items-center justify-center rounded-full text-monte hover:bg-hoja"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
        </Contenedor>
      )}
    </div>
  );
}
