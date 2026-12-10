"use client";

import { useEffect } from "react";

/** Quita el service worker y sus cachés (si el registro falla, para no dejar un SW a medias). */
async function limpiar() {
  try {
    const registros = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registros.map((r) => r.unregister()));
    if ("caches" in window) {
      const claves = await caches.keys();
      await Promise.all(claves.filter((c) => c.startsWith("parana-elige-")).map((c) => caches.delete(c)));
    }
  } catch {
    // Sin permisos de almacenamiento: no hay nada más que hacer.
  }
}

/** Registra /sw.js solo en producción y después del evento load. No dibuja nada. */
export function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const registrar = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => void limpiar());
    };
    if (document.readyState === "complete") {
      registrar();
      return;
    }
    window.addEventListener("load", registrar, { once: true });
    return () => window.removeEventListener("load", registrar);
  }, []);
  return null;
}
