"use client";

// Código de un beneficio en grande, con botón "Copiar" que confirma lo que pasó (y avisa si no pudo).

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatearCodigo } from "@/lib/cupones";

type Estado = "reposo" | "copiado" | "fallo";

/** Navegadores sin permiso de portapapeles (o sin HTTPS): copia con un campo temporal. */
function copiarAlterno(texto: string): boolean {
  try {
    const campo = document.createElement("textarea");
    campo.value = texto;
    campo.setAttribute("readonly", "");
    campo.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
    document.body.appendChild(campo);
    campo.select();
    const ok = document.execCommand("copy");
    campo.remove();
    return ok;
  } catch {
    return false;
  }
}

export function CodigoCupon({ codigo, apagado = false, className = "" }: { codigo: string; apagado?: boolean; className?: string }) {
  const [estado, setEstado] = useState<Estado>("reposo");
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formateado = formatearCodigo(codigo);

  useEffect(() => () => {
    if (temporizador.current) clearTimeout(temporizador.current);
  }, []);

  async function copiar() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(formateado);
      ok = true;
    } catch {
      ok = copiarAlterno(formateado);
    }
    setEstado(ok ? "copiado" : "fallo");
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setEstado("reposo"), 2500);
  }

  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${className}`}>
      <p className="font-titulo text-[1.625rem] leading-none font-extrabold tracking-[0.04em] sm:text-[1.875rem]">
        <span className="sr-only">Código {formateado.split("").join(" ")}</span>
        <span aria-hidden="true" className={`num select-all ${apagado ? "text-musgo-2 line-through decoration-2" : "text-monte"}`}>
          {formateado}
        </span>
      </p>
      {!apagado && (
        <button
          type="button"
          onClick={() => void copiar()}
          className="presionable inline-flex h-11 items-center gap-1.5 rounded-full bg-niebla-2 px-4 text-[0.9375rem] font-bold text-monte hover:bg-linea"
        >
          {estado === "copiado" ? <Check className="size-4 text-ok" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {estado === "copiado" ? "Copiado" : "Copiar código"}
        </button>
      )}
      <span role="status" className="sr-only">
        {estado === "copiado" ? "Código copiado" : estado === "fallo" ? "No se pudo copiar" : ""}
      </span>
      {estado === "fallo" && <span className="w-full text-[0.875rem] font-semibold text-error">No pudimos copiarlo. Mantené apretado el código para seleccionarlo.</span>}
    </div>
  );
}
