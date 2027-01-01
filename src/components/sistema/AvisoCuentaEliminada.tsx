"use client";

// Aviso de la portada al volver de una baja (/?cuenta=eliminada). Lee la URL
// dentro de un efecto (sin useSearchParams ni <Suspense>: rompían la hidratación
// de la portada prerenderizada) y después la limpia.

import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { Contenedor } from "@/components/ui/Varios";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { crearClienteNavegador } from "@/lib/supabase/navegador";

export function AvisoCuentaEliminada() {
  const { cerrarSesion } = useSesion();
  const [visible, setVisible] = useState(false);

  // Corre al montar, también cuando se llega por la redirección de la baja (sin recarga).
  useEffect(() => {
    const t = window.setTimeout(() => {
      const url = new URL(window.location.href);
      if (url.searchParams.get("cuenta") !== "eliminada") return;
      setVisible(true);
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
  }, [cerrarSesion]);

  return (
    <div role="status">
      {visible && (
        <Contenedor className="pt-3">
          <div className="flex items-start gap-3 rounded-tarjeta bg-ok-claro py-2 pr-2 pl-4 motion-safe:animate-[subir_320ms_var(--ease-salida)]">
            <Check className="mt-3 size-5 shrink-0 text-ok" aria-hidden="true" />
            <p className="min-w-0 flex-1 py-2.5 leading-snug">
              <span className="block font-bold">Tu cuenta fue eliminada</span>
              <span className="mt-0.5 block text-[0.9375rem]">Las copias de respaldo anteriores a la baja pueden conservar tus datos.</span>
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
