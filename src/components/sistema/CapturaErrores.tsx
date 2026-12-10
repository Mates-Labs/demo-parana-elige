"use client";

import { useEffect } from "react";
import { reportarError } from "@/lib/cliente/errores";

/** Engancha los errores no atrapados (window.onerror y promesas rechazadas) al reporte. No dibuja nada. */
export function CapturaErrores() {
  useEffect(() => {
    const alError = (e: ErrorEvent) => {
      reportarError({ mensaje: e.message || e.error?.message || "Error de script" });
    };
    const alRechazo = (e: PromiseRejectionEvent) => {
      const motivo: unknown = e.reason;
      const mensaje = motivo instanceof Error ? motivo.message : typeof motivo === "string" ? motivo : "Promesa rechazada";
      reportarError({ mensaje });
    };
    window.addEventListener("error", alError);
    window.addEventListener("unhandledrejection", alRechazo);
    return () => {
      window.removeEventListener("error", alError);
      window.removeEventListener("unhandledrejection", alRechazo);
    };
  }, []);
  return null;
}
