"use client";

// La imagen para historias se pide apenas se confirma el voto: iOS solo abre la hoja de compartir
// si el archivo ya está listo cuando la persona toca el botón.

import { useCallback, useEffect, useState } from "react";

const pedidos = new Map<string, Promise<Blob>>();

export function pedirImagenHistoria(url: string): Promise<Blob> {
  let pedido = pedidos.get(url);
  if (!pedido) {
    pedido = fetch(url, { signal: AbortSignal.timeout(20_000) }).then(async (r) => {
      if (!r.ok || !r.headers.get("content-type")?.startsWith("image/")) throw new Error(`imagen ${r.status}`);
      return r.blob();
    });
    pedidos.set(url, pedido);
    // Un pedido fallido no se guarda: "Probar de nuevo" vuelve a pedir.
    pedido.catch(() => pedidos.delete(url));
  }
  return pedido;
}

export function olvidarImagenHistoria(url: string) {
  pedidos.delete(url);
}

type Estado = { estado: "cargando" } | { estado: "error" } | { estado: "lista"; archivo: File; vista: string };

export function useImagenHistoria(url: string, nombreArchivo: string) {
  const [resultado, setResultado] = useState<Estado>({ estado: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let activo = true;
    let vista: string | null = null;
    pedirImagenHistoria(url).then(
      (blob) => {
        if (!activo) return;
        vista = URL.createObjectURL(blob);
        setResultado({ estado: "lista", archivo: new File([blob], nombreArchivo, { type: "image/png" }), vista });
      },
      () => {
        if (activo) setResultado({ estado: "error" });
      },
    );
    return () => {
      activo = false;
      if (vista) URL.revokeObjectURL(vista);
    };
  }, [url, nombreArchivo, intento]);

  const reintentar = useCallback(() => {
    setResultado({ estado: "cargando" });
    setIntento((n) => n + 1);
  }, []);

  return { ...resultado, reintentar };
}
