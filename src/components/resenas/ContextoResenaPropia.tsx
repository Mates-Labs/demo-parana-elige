"use client";

// La reseña propia se lee con la sesión (dentro de <Suspense>) y la lista es pública: este contexto
// le avisa a la lista cuál es la propia, para marcarla en vez de ofrecer "Denunciar".

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const Contexto = createContext<{ id: string | null; fijar: (id: string | null) => void }>({ id: null, fijar: () => {} });

export function ProveedorResenaPropia({ children }: { children: ReactNode }) {
  const [id, fijar] = useState<string | null>(null);
  return <Contexto.Provider value={{ id, fijar }}>{children}</Contexto.Provider>;
}

export const useIdResenaPropia = () => useContext(Contexto).id;

export function useInformarResenaPropia(id: string | null) {
  const { fijar } = useContext(Contexto);
  useEffect(() => {
    fijar(id);
    return () => fijar(null);
  }, [id, fijar]);
}
