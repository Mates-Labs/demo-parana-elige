"use client";

// Botón "Compartir". En el celular con Web Share abre la hoja nativa; si no existe
// (o falla) y en escritorio muestra un menú chico con WhatsApp y Copiar enlace.
// Si el navegador no deja copiar, el enlace aparece en un campo ya seleccionado.
// Sin UTM ni medición de quién comparte.

import { Check, Copy, Share2 } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useToast } from "@/components/ui/Toasts";
import { compartir, copiarEnlace, esWebShareDisponible, urlCanonica, urlWhatsApp } from "@/lib/compartir";

type Props = {
  /** Título para la hoja nativa (nombre del lugar o del ranking). */
  titulo: string;
  /** Frase lista para pegar (ver textoCompartirRanking / textoCompartirLugar). */
  texto: string;
  /** Ruta interna, p. ej. "/ranking/pizzerias". */
  ruta: string;
  variante?: "contorno" | "suave";
  className?: string;
};

const VARIANTES = {
  contorno: "border border-linea-2 bg-hoja hover:border-monte",
  suave: "border border-transparent bg-durazno hover:bg-durazno-2",
} as const;

const claseItem =
  "presionable flex min-h-12 w-full items-center gap-3 rounded-medio px-3 text-left text-[1rem] font-bold text-monte hover:bg-durazno/70 focus-visible:bg-durazno/70";

export function BotonCompartir({ titulo, texto, ruta, variante = "contorno", className = "" }: Props) {
  const toast = useToast();
  const idMenu = useId();
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [manual, setManual] = useState(false);

  const url = urlCanonica(ruta);

  const cerrar = useCallback((devolverFoco: boolean) => {
    setAbierto(false);
    setManual(false);
    if (devolverFoco) boton.current?.focus();
  }, []);

  // Cerrar con Escape y al tocar afuera.
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") cerrar(true);
    };
    const fuera = (e: PointerEvent) => {
      if (e.target instanceof Node && !caja.current?.contains(e.target)) cerrar(false);
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fuera);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", fuera);
    };
  }, [abierto, cerrar]);

  // Al abrir, el foco va al primer ítem; en modo manual, al campo con el enlace seleccionado.
  useEffect(() => {
    if (!abierto) return;
    if (manual) {
      campo.current?.focus();
      campo.current?.select();
    } else {
      menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    }
  }, [abierto, manual]);

  useEffect(() => {
    if (!copiado) return;
    const t = window.setTimeout(() => setCopiado(false), 2200);
    return () => window.clearTimeout(t);
  }, [copiado]);

  async function alTocar() {
    if (abierto) {
      cerrar(true);
      return;
    }
    if (esWebShareDisponible()) {
      const r = await compartir({ titulo, texto, url });
      if (r === "compartido" || r === "cancelado") return;
    }
    setAbierto(true);
  }

  async function copiar() {
    const ok = await copiarEnlace(url);
    if (ok) {
      setCopiado(true);
      toast.exito("Enlace copiado");
      window.setTimeout(() => cerrar(true), 900);
    } else {
      setManual(true);
    }
  }

  function alTeclado(e: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    if (items.length === 0) return;
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(i + 1) % items.length].focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length].focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0].focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1].focus();
    } else if (e.key === "Tab") {
      cerrar(false);
    }
  }

  return (
    <div ref={caja} className={`relative inline-block ${className}`}>
      <button
        ref={boton}
        type="button"
        onClick={alTocar}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? idMenu : undefined}
        className={`presionable inline-flex h-11 items-center justify-center gap-2 rounded-full px-4 text-[0.9375rem] font-bold text-monte ${VARIANTES[variante]}`}
      >
        <Share2 className="size-4" aria-hidden="true" />
        Compartir
      </button>

      {abierto && (
        <div
          ref={menu}
          id={idMenu}
          role={manual ? "group" : "menu"}
          aria-label={manual ? "Enlace para copiar" : "Compartir"}
          onKeyDown={manual ? undefined : alTeclado}
          className="absolute top-full left-0 z-30 mt-2 w-[min(17rem,calc(100vw-2rem))] origin-top-left rounded-tarjeta border border-linea bg-hoja p-1.5 shadow-flotante motion-safe:animate-[aparecer_140ms_var(--ease-salida)]"
        >
          {manual ? (
            <div className="p-2">
              <label htmlFor={`${idMenu}-url`} className="text-[0.9375rem] font-bold">
                No pudimos copiarlo solos. Copialo acá:
              </label>
              <input
                ref={campo}
                id={`${idMenu}-url`}
                readOnly
                value={url}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-2 h-12 w-full rounded-medio border border-linea-2 bg-cal px-3 text-base text-monte focus:border-monte"
              />
            </div>
          ) : (
            <>
              <a
                role="menuitem"
                href={urlWhatsApp(texto, url)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => cerrar(false)}
                className={claseItem}
              >
                <span className="flex size-8 items-center justify-center rounded-full bg-ok-claro text-ok">
                  <WhatsAppIcono />
                </span>
                WhatsApp
              </a>
              <button role="menuitem" type="button" onClick={copiar} className={claseItem}>
                <span className="flex size-8 items-center justify-center rounded-full bg-durazno text-monte">
                  {copiado ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                </span>
                <span role="status">{copiado ? "Enlace copiado" : "Copiar enlace"}</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function WhatsAppIcono() {
  return (
    <svg viewBox="0 0 24 24" className="size-[1.125rem]" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.5A9.9 9.9 0 1 0 12.04 2Zm0 1.8a8.1 8.1 0 1 1-4.2 15.04l-.3-.18-3.1.89.9-3.02-.2-.31A8.1 8.1 0 0 1 12.04 3.8Zm-3.2 3.7c-.17 0-.45.06-.69.32-.24.26-.9.88-.9 2.15 0 1.26.92 2.48 1.05 2.65.13.17 1.78 2.83 4.4 3.85 2.17.85 2.62.68 3.09.64.47-.04 1.52-.62 1.73-1.22.21-.6.21-1.11.15-1.22-.06-.11-.23-.17-.49-.3-.26-.13-1.52-.75-1.76-.84-.23-.09-.4-.13-.58.13-.17.26-.66.84-.81 1.01-.15.17-.3.19-.56.06-.26-.13-1.09-.4-2.07-1.28-.77-.68-1.28-1.52-1.43-1.78-.15-.26-.02-.4.11-.52.12-.12.26-.3.39-.45.13-.15.17-.26.26-.43.09-.17.04-.32-.02-.45-.06-.13-.58-1.4-.8-1.92-.2-.5-.42-.43-.58-.44h-.5Z" />
    </svg>
  );
}
