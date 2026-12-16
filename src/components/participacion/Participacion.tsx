"use client";

// Participación: ingreso con Google, aceptación de Términos, voto y propuesta de
// lugares. Un solo proveedor en el layout monta las hojas y expone:
//   useVotar()          → votar / cambiar el voto (pide ingreso y Términos si hace falta)
//   useParticipacion()  → pedirIngreso(), abrirPropuesta(), secciones para el formulario

import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSesion } from "@/components/auth/SesionProvider";
import { useToast } from "@/components/ui/Toasts";
import { aceptarTerminos } from "@/lib/acciones/cuenta";
import { votar as votarEnServidor } from "@/lib/acciones/votar";
import { HojaCompartirVoto, type VotoCompartible } from "@/components/compartir/HojaCompartirVoto";
import { pedirImagenHistoria } from "@/components/compartir/imagenHistoria";
import { leerBorrador } from "@/lib/cliente/borrador-propuesta";
import { urlImagenHistoria } from "@/lib/historia";
import { VERSION_TERMINOS } from "@/lib/terminos";
import { HojaBeneficio } from "@/components/cupones/HojaBeneficio";
import type { MiCupon } from "@/lib/tipos";
import { HojaConsentimiento } from "./HojaConsentimiento";
import { HojaIngreso, type ParaIngreso } from "./HojaIngreso";
import type { PrefillPropuesta } from "./HojaPropuesta";

// La hoja de propuesta arrastra zod y todo el formulario: se descarga la primera vez que se abre,
// no en cada página (el voto y el resto de la web no la necesitan para cargar).
const HojaPropuesta = dynamic(() => import("./HojaPropuesta").then((m) => m.HojaPropuesta), { ssr: false });

/** Secciones y categorías ACTIVAS para el selector del formulario de propuesta. */
export type SeccionParaPropuesta = {
  slug: string;
  nombre: string;
  categorias: { id: string; slug: string; nombre: string }[];
};

export type DatosVoto = {
  categoriaId: string;
  categoriaSlug: string;
  categoriaNombre: string;
  lugarId: string;
  lugarSlug: string;
  lugarNombre: string;
};

type Api = {
  /** Abre la hoja de ingreso con Google. `motivo` = lugar que quería votar. Al volver del login el voto pendiente sale solo. */
  pedirIngreso: (opciones?: { motivo?: string; para?: ParaIngreso }) => void;
  /** Exige haber aceptado los Términos: si falta, abre la hoja y llama a `despues` al aceptar. */
  pedirConsentimiento: (despues?: () => void) => void;
  abrirPropuesta: (prefill?: PrefillPropuesta) => void;
  votar: (datos: DatosVoto) => void;
  /** Abre la hoja para compartir un voto ya hecho. */
  compartirVoto: (voto: VotoCompartible) => void;
  secciones: SeccionParaPropuesta[];
};

const Contexto = createContext<Api | null>(null);

export function useParticipacion(): Api {
  const api = useContext(Contexto);
  if (!api) throw new Error("useParticipacion tiene que usarse dentro de <ProveedorParticipacion>");
  return api;
}

const CLAVE_PENDIENTE = "parana-elige:voto-pendiente";

function guardarPendiente(datos: DatosVoto) {
  try {
    window.sessionStorage.setItem(CLAVE_PENDIENTE, JSON.stringify(datos));
  } catch {
    // Sin sessionStorage (modo privado estricto): la persona vuelve a tocar "Votar" al regresar.
  }
}

function tomarPendiente(): DatosVoto | null {
  try {
    const crudo = window.sessionStorage.getItem(CLAVE_PENDIENTE);
    if (!crudo) return null;
    window.sessionStorage.removeItem(CLAVE_PENDIENTE);
    const d = JSON.parse(crudo) as Partial<DatosVoto>;
    if (typeof d.categoriaId === "string" && typeof d.lugarId === "string" && typeof d.lugarNombre === "string") {
      return {
        categoriaId: d.categoriaId,
        categoriaSlug: d.categoriaSlug ?? "",
        categoriaNombre: d.categoriaNombre ?? "",
        lugarId: d.lugarId,
        lugarSlug: d.lugarSlug ?? "",
        lugarNombre: d.lugarNombre,
      };
    }
  } catch {
    // Dato corrupto: se descarta.
  }
  return null;
}

// La persona ya cerró la hoja de compartir en esta visita: no se vuelve a abrir sola, queda la acción del aviso.
const CLAVE_CERRADA = "parana-elige:compartir-cerrada";

function compartirCerrado(): boolean {
  try {
    return window.sessionStorage.getItem(CLAVE_CERRADA) === "1";
  } catch {
    return false;
  }
}

function marcarCompartirCerrado() {
  try {
    window.sessionStorage.setItem(CLAVE_CERRADA, "1");
  } catch {
    // Sin sessionStorage: la hoja puede volver a abrirse en el próximo voto.
  }
}

export function ProveedorParticipacion({ secciones, children }: { secciones: SeccionParaPropuesta[]; children: ReactNode }) {
  const toast = useToast();
  const { sesion, listo, perfilListo, votos, aplicarVotoLocal, revertirVotoLocal, confirmarVoto, marcarConsentimiento } = useSesion();
  const [ingreso, setIngreso] = useState<{ abierto: boolean; motivo?: string; para?: ParaIngreso }>({ abierto: false });
  const [consentimiento, setConsentimiento] = useState<{ abierto: boolean; enviando: boolean; error: string | null }>({
    abierto: false,
    enviando: false,
    error: null,
  });
  const [beneficio, setBeneficio] = useState<MiCupon | null>(null);
  const [compartir, setCompartir] = useState<VotoCompartible | null>(null);
  const [votoConBeneficio, setVotoConBeneficio] = useState<VotoCompartible | null>(null);
  const aperturaPendiente = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(aperturaPendiente.current), []);
  const compartirVoto = useCallback<Api["compartirVoto"]>((voto) => {
    window.clearTimeout(aperturaPendiente.current);
    setCompartir(voto);
  }, []);
  const despuesConsentimiento = useRef<(() => void) | null>(null);
  const votando = useRef(false);
  const [propuesta, setPropuesta] = useState<{ abierta: boolean; prefill?: PrefillPropuesta; clave: number }>({ abierta: false, clave: 0 });

  const pedirIngreso = useCallback<Api["pedirIngreso"]>((opciones) => {
    setIngreso({ abierto: true, motivo: opciones?.motivo, para: opciones?.para });
  }, []);

  const abrirPropuesta = useCallback<Api["abrirPropuesta"]>((prefill) => {
    setPropuesta((p) => ({ abierta: true, prefill, clave: p.clave + 1 }));
  }, []);

  const abrirConsentimiento = useCallback((despues?: () => void) => {
    despuesConsentimiento.current = despues ?? null;
    setConsentimiento({ abierto: true, enviando: false, error: null });
  }, []);

  const pedirConsentimiento = useCallback<Api["pedirConsentimiento"]>(
    (despues) => {
      if (sesion?.consentimiento) despues?.();
      else abrirConsentimiento(despues);
    },
    [sesion?.consentimiento, abrirConsentimiento],
  );

  const enviarVotoRef = useRef<(datos: DatosVoto) => Promise<void>>(async () => {});

  // El voto en sí: voto optimista, servidor, y reversa si el servidor lo rechaza.
  const enviarVoto = useCallback(
    async (datos: DatosVoto) => {
      if (votando.current) return;
      if (votos[datos.categoriaId] === datos.lugarId) {
        toast.info(`Ya votaste por ${datos.lugarNombre}. Para cambiarlo, votá otro lugar.`);
        return;
      }
      votando.current = true;
      const { lugarAnteriorId } = aplicarVotoLocal(datos.categoriaId, datos.lugarId);
      try {
        const r = await votarEnServidor(datos.categoriaId, datos.lugarId);
        if (r.ok) {
          confirmarVoto(datos.categoriaId, r.datos.conteos);
          const mensaje = r.datos.resultado === "cambio" ? `Cambiaste tu voto: ahora es para ${datos.lugarNombre}.` : `Votaste por ${datos.lugarNombre}.`;
          const voto: VotoCompartible | null =
            r.datos.resultado !== "sin_cambios" && datos.lugarSlug && datos.categoriaSlug
              ? { lugarNombre: datos.lugarNombre, lugarSlug: datos.lugarSlug, categoriaNombre: datos.categoriaNombre, categoriaSlug: datos.categoriaSlug }
              : null;
          // La imagen se pide ya, para que esté lista cuando toquen "Compartir".
          if (voto) void pedirImagenHistoria(urlImagenHistoria(voto.lugarSlug, voto.categoriaSlug)).catch(() => {});
          // El voto ya está hecho: el beneficio es un extra y solo se muestra si llegó un código vigente.
          const cupon = r.datos.cupon?.estado === "vigente" ? r.datos.cupon : null;
          const abrirSola = voto !== null && !cupon && !compartirCerrado();
          toast.exito(mensaje, voto && !cupon && !abrirSola ? { texto: "Compartir", alHacer: () => compartirVoto(voto) } : undefined);
          window.clearTimeout(aperturaPendiente.current);
          if (cupon) {
            // Una sola hoja a la vez: compartir se ofrece desde la del beneficio.
            setVotoConBeneficio(voto);
            setBeneficio(cupon);
          } else if (abrirSola) {
            // Un instante para que se vea el botón en "Votado" antes del festejo.
            aperturaPendiente.current = window.setTimeout(() => {
              if (!document.querySelector("dialog[open]")) setCompartir(voto);
            }, 700);
          }
          return;
        }
        revertirVotoLocal(datos.categoriaId, datos.lugarId, lugarAnteriorId);
        if (r.codigo === "sin_sesion") {
          guardarPendiente(datos);
          pedirIngreso({ motivo: datos.lugarNombre });
        } else if (r.codigo === "sin_consentimiento") {
          abrirConsentimiento(() => void enviarVotoRef.current(datos));
        } else {
          // baneado, limite, temporada_cerrada, categoria_inactiva, error...: el servidor ya redactó el mensaje.
          toast.error(r.mensaje);
        }
      } catch {
        revertirVotoLocal(datos.categoriaId, datos.lugarId, lugarAnteriorId);
        toast.error("No pudimos registrar tu voto. Revisá tu conexión y probá de nuevo.");
      } finally {
        votando.current = false;
      }
    },
    [votos, aplicarVotoLocal, revertirVotoLocal, confirmarVoto, toast, pedirIngreso, abrirConsentimiento, compartirVoto],
  );
  useEffect(() => {
    enviarVotoRef.current = enviarVoto;
  }, [enviarVoto]);

  const votar = useCallback<Api["votar"]>(
    (datos) => {
      if (!listo) return;
      if (!sesion) {
        guardarPendiente(datos);
        pedirIngreso({ motivo: datos.lugarNombre });
        return;
      }
      if (!perfilListo) {
        // Todavía se está leyendo el perfil: el voto sale solo en cuanto llega.
        guardarPendiente(datos);
        return;
      }
      if (sesion.baneado) {
        toast.error("Tu cuenta está suspendida y no puede votar. Si creés que es un error, escribinos.");
        return;
      }
      if (!sesion.consentimiento) {
        abrirConsentimiento(() => void enviarVotoRef.current(datos));
        return;
      }
      void enviarVoto(datos);
    },
    [listo, sesion, perfilListo, toast, pedirIngreso, abrirConsentimiento, enviarVoto],
  );

  // Volvió del login con Google con un voto pendiente: se completa solo.
  const votarRef = useRef(votar);
  useEffect(() => {
    votarRef.current = votar;
  }, [votar]);
  const hayPerfil = Boolean(sesion) && perfilListo;
  useEffect(() => {
    if (!listo || !hayPerfil) return;
    const pendiente = tomarPendiente();
    if (pendiente) votarRef.current(pendiente);
    // Volvió del login con una propuesta a medio enviar: se reabre la hoja (en /proponer el formulario ya está en la página).
    const borrador = leerBorrador();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reabrir al volver del login: depende de sessionStorage y de la ruta, solo conocibles en el navegador
    if (borrador?.pendiente && window.location.pathname !== "/proponer") abrirPropuesta();
  }, [listo, hayPerfil, abrirPropuesta]);

  async function aceptar() {
    setConsentimiento((c) => ({ ...c, enviando: true, error: null }));
    try {
      const r = await aceptarTerminos({ version: VERSION_TERMINOS, mayorDe18: true });
      if (!r.ok) {
        setConsentimiento((c) => ({ ...c, enviando: false, error: r.mensaje }));
        return;
      }
      marcarConsentimiento();
      setConsentimiento({ abierto: false, enviando: false, error: null });
      const accion = despuesConsentimiento.current;
      despuesConsentimiento.current = null;
      accion?.();
    } catch {
      setConsentimiento((c) => ({ ...c, enviando: false, error: "No pudimos guardar tu aceptación. Revisá tu conexión y probá de nuevo." }));
    }
  }

  const api = useMemo(
    () => ({ pedirIngreso, pedirConsentimiento, abrirPropuesta, votar, compartirVoto, secciones }),
    [pedirIngreso, pedirConsentimiento, abrirPropuesta, votar, compartirVoto, secciones],
  );

  return (
    <Contexto.Provider value={api}>
      {children}
      <HojaIngreso
        abierto={ingreso.abierto && !sesion}
        motivo={ingreso.motivo}
        para={ingreso.para}
        alCerrar={() => setIngreso({ abierto: false })}
      />
      <HojaConsentimiento
        abierto={consentimiento.abierto}
        enviando={consentimiento.enviando}
        error={consentimiento.error}
        alAceptar={() => void aceptar()}
        alCerrar={() => {
          if (consentimiento.enviando) return;
          despuesConsentimiento.current = null;
          setConsentimiento({ abierto: false, enviando: false, error: null });
        }}
      />
      <HojaBeneficio
        cupon={beneficio}
        alCerrar={() => setBeneficio(null)}
        alCompartir={
          votoConBeneficio
            ? () => {
                setBeneficio(null);
                compartirVoto(votoConBeneficio);
              }
            : undefined
        }
      />
      <HojaCompartirVoto
        voto={compartir}
        alCerrar={() => {
          marcarCompartirCerrado();
          setCompartir(null);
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

/** Vota o cambia el voto. Sin sesión abre el ingreso y vota al volver; sin Términos los pide antes. */
export function useVotar() {
  return useParticipacion().votar;
}
