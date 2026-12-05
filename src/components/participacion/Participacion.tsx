"use client";

// Participación: ingreso con Google (simulado), voto y propuesta de lugares.
// Un solo proveedor en el layout monta la hoja de ingreso y la de propuesta,
// y expone:
//   useVotar()          → votar / cambiar / quitar, con ingreso si hace falta
//   useParticipacion()  → pedirIngreso(), abrirPropuesta()

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { useToast } from "@/components/ui/Toasts";
import { iniciarSesion, useSimulacion, votar, type DatosVoto } from "@/lib/simulacion/store";
import { HojaIngreso } from "./HojaIngreso";
import { HojaPropuesta, type PrefillPropuesta } from "./HojaPropuesta";

type Api = {
  pedirIngreso: (opciones?: { motivo?: string; despues?: () => void }) => void;
  abrirPropuesta: (prefill?: PrefillPropuesta) => void;
};

const Contexto = createContext<Api | null>(null);

export function useParticipacion(): Api {
  const api = useContext(Contexto);
  if (!api) throw new Error("useParticipacion tiene que usarse dentro de <ProveedorParticipacion>");
  return api;
}

export function ProveedorParticipacion({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [ingreso, setIngreso] = useState<{ abierto: boolean; motivo?: string }>({ abierto: false });
  const [conectando, setConectando] = useState(false);
  const despues = useRef<(() => void) | null>(null);
  const [propuesta, setPropuesta] = useState<{ abierta: boolean; prefill?: PrefillPropuesta; clave: number }>({ abierta: false, clave: 0 });

  const pedirIngreso = useCallback<Api["pedirIngreso"]>((opciones) => {
    despues.current = opciones?.despues ?? null;
    setIngreso({ abierto: true, motivo: opciones?.motivo });
  }, []);

  const abrirPropuesta = useCallback<Api["abrirPropuesta"]>((prefill) => {
    setPropuesta((p) => ({ abierta: true, prefill, clave: p.clave + 1 }));
  }, []);

  async function conectar() {
    setConectando(true);
    const r = await iniciarSesion();
    setConectando(false);
    setIngreso({ abierto: false });
    const accion = despues.current;
    despues.current = null;
    if (accion) accion();
    else if (r.ok) toast.exito(r.mensaje);
  }

  const api = useMemo(() => ({ pedirIngreso, abrirPropuesta }), [pedirIngreso, abrirPropuesta]);

  return (
    <Contexto.Provider value={api}>
      {children}
      <HojaIngreso
        abierto={ingreso.abierto}
        motivo={ingreso.motivo}
        conectando={conectando}
        alConectar={conectar}
        alCerrar={() => {
          if (conectando) return;
          despues.current = null;
          setIngreso({ abierto: false });
        }}
      />
      <HojaPropuesta
        key={propuesta.clave}
        abierta={propuesta.abierta}
        prefill={propuesta.prefill}
        alCerrar={() => setPropuesta((p) => ({ ...p, abierta: false }))}
      />
    </Contexto.Provider>
  );
}

/** Vota, cambia o quita el voto. Sin sesión, abre el ingreso y vota al volver. */
export function useVotar() {
  const { sesion } = useSimulacion();
  const { pedirIngreso } = useParticipacion();
  const toast = useToast();

  return useCallback(
    (datos: DatosVoto) => {
      const ejecutar = () => {
        const r = votar(datos);
        if (!r.ok) {
          toast.error(r.mensaje);
          return;
        }
        if (r.datos.resultado === "quitado")
          toast.info(`Quitaste tu voto a ${datos.lugarNombre}.`, {
            texto: "Deshacer",
            alHacer: () => {
              const otra = votar(datos);
              if (otra.ok) toast.exito(`Tu voto vuelve a ser para ${datos.lugarNombre}.`);
            },
          });
        else if (r.datos.resultado === "cambio") toast.exito(`Cambiaste tu voto: ahora es para ${datos.lugarNombre}.`);
        else toast.exito(`Votaste por ${datos.lugarNombre}.`);
      };
      if (!sesion) pedirIngreso({ motivo: datos.lugarNombre, despues: ejecutar });
      else ejecutar();
    },
    [sesion, pedirIngreso, toast],
  );
}
