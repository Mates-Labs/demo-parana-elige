"use client";

// Avisos breves (toasts). Éxito e info se van solos a los 3,5 s, o 6 s si traen "Deshacer" (pausan con el
// mouse o el foco); los errores se quedan hasta cerrarlos y pueden traer una
// acción ("Probar de nuevo"). Máximo tres a la vez, abajo y centrados.

import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

type Tipo = "exito" | "info" | "error";
export type Aviso = { id: number; tipo: Tipo; mensaje: string; accion?: { texto: string; alHacer: () => void } };
type Api = {
  exito: (mensaje: string, accion?: Aviso["accion"]) => void;
  info: (mensaje: string, accion?: Aviso["accion"]) => void;
  error: (mensaje: string, accion?: Aviso["accion"]) => void;
};

// La capa animada (motion) se descarga con el primer aviso, no con cada página.
const ListaAvisos = dynamic(() => import("./ListaAvisos").then((m) => m.ListaAvisos), { ssr: false });

const Contexto = createContext<Api | null>(null);

export function useToast(): Api {
  const api = useContext(Contexto);
  if (!api) throw new Error("useToast tiene que usarse dentro de <ProveedorToasts>");
  return api;
}

export function ProveedorToasts({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [hubo, setHubo] = useState(false);
  const siguiente = useRef(1);

  const quitar = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), []);
  const agregar = useCallback((tipo: Tipo, mensaje: string, accion?: Aviso["accion"]) => {
    const id = siguiente.current++;
    setHubo(true);
    // Un voto nuevo reemplaza al aviso anterior: nunca se apilan mensajes viejos.
    setAvisos((a) => [...a.filter((x) => x.tipo === "error"), { id, tipo, mensaje, accion }].slice(-3));
  }, []);

  const api = useMemo<Api>(
    () => ({
      exito: (m, accion) => agregar("exito", m, accion),
      info: (m, accion) => agregar("info", m, accion),
      error: (m, accion) => agregar("error", m, accion),
    }),
    [agregar],
  );

  return (
    <Contexto.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6"
      >
        {hubo && <ListaAvisos avisos={avisos} alQuitar={quitar} />}
      </div>
    </Contexto.Provider>
  );
}
