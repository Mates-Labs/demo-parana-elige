"use client";

// Avisos breves (toasts). Éxito e info se van solos a los 3,5 s, o 6 s si traen "Deshacer" (pausan con el
// mouse o el foco); los errores se quedan hasta cerrarlos y pueden traer una
// acción ("Probar de nuevo"). Máximo tres a la vez, abajo y centrados.

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Info, TriangleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type Tipo = "exito" | "info" | "error";
type Aviso = { id: number; tipo: Tipo; mensaje: string; accion?: { texto: string; alHacer: () => void } };
type Api = {
  exito: (mensaje: string) => void;
  info: (mensaje: string, accion?: Aviso["accion"]) => void;
  error: (mensaje: string, accion?: Aviso["accion"]) => void;
};

const Contexto = createContext<Api | null>(null);

export function useToast(): Api {
  const api = useContext(Contexto);
  if (!api) throw new Error("useToast tiene que usarse dentro de <ProveedorToasts>");
  return api;
}

export function ProveedorToasts({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const siguiente = useRef(1);

  const quitar = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), []);
  const agregar = useCallback((tipo: Tipo, mensaje: string, accion?: Aviso["accion"]) => {
    const id = siguiente.current++;
    // Un voto nuevo reemplaza al aviso anterior: nunca se apilan mensajes viejos.
    setAvisos((a) => [...a.filter((x) => x.tipo === "error"), { id, tipo, mensaje, accion }].slice(-3));
  }, []);

  const api = useMemo<Api>(
    () => ({
      exito: (m) => agregar("exito", m),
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
        <AnimatePresence initial={false}>
          {avisos.map((a) => (
            <ItemAviso key={a.id} aviso={a} alCerrar={() => quitar(a.id)} />
          ))}
        </AnimatePresence>
      </div>
    </Contexto.Provider>
  );
}

const ICONO = { exito: Check, info: Info, error: TriangleAlert } as const;

function ItemAviso({ aviso, alCerrar }: { aviso: Aviso; alCerrar: () => void }) {
  const reducir = useReducedMotion();
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    if (aviso.tipo === "error" || pausado) return;
    // Con una acción (por ejemplo "Deshacer") el aviso dura más.
    const t = window.setTimeout(alCerrar, aviso.accion ? 6000 : 3500);
    return () => window.clearTimeout(t);
  }, [aviso.tipo, aviso.accion, pausado, alCerrar]);

  const Ic = ICONO[aviso.tipo];
  return (
    <motion.div
      layout={!reducir}
      initial={reducir ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducir ? { opacity: 0 } : { opacity: 0, y: 6, transition: { duration: 0.15 } }}
      transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
      role={aviso.tipo === "error" ? "alert" : "status"}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-medio bg-monte py-2 pr-1.5 pl-3.5 text-white shadow-flotante"
    >
      <Ic className={`size-[1.125rem] shrink-0 ${aviso.tipo === "error" ? "text-[#ffc9a8]" : "text-white"}`} aria-hidden="true" />
      <p className="flex-1 py-1 text-[0.9375rem] leading-snug">{aviso.mensaje}</p>
      {aviso.accion && (
        <button
          type="button"
          onClick={() => {
            aviso.accion?.alHacer();
            alCerrar();
          }}
          className="presionable h-9 shrink-0 rounded-chico px-3 text-[0.875rem] font-bold underline underline-offset-4 hover:bg-white/10"
        >
          {aviso.accion.texto}
        </button>
      )}
      <button
        type="button"
        onClick={alCerrar}
        aria-label="Cerrar aviso"
        className="flex size-9 shrink-0 items-center justify-center rounded-chico text-white/70 hover:bg-white/10 hover:text-white"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </motion.div>
  );
}
