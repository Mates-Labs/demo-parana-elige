"use client";

// MODO SIMULACIÓN · Estado del navegador (sesión de prueba, votos y propuestas)
// guardado en localStorage. Imita las Server Actions reales:
//   votar()          ≈ src/lib/acciones/votar.ts → votar(categoriaId, lugarId)
//   proponerLugar()  ≈ src/lib/acciones/participacion.ts → proponerLugar(datos)
//   iniciarSesion()  ≈ BotonGoogle (OAuth de Supabase) + /auth/callback
// Todas devuelven `Resultado<T>` como las reales, así la UI no cambia al conectar.

import { useSyncExternalStore } from "react";
import { exito, fallo, type Resultado } from "@/lib/resultado";
import { PERSONA_SIM } from "./datos";

export type SesionSim = { id: string; nombre: string; email: string };
export type VotoSim = { lugarId: string; lugarSlug: string; lugarNombre: string; categoriaSlug: string; categoriaNombre: string; votadoEn: string };
export type PropuestaSim = {
  id: string;
  nombre: string;
  categoriaSlug: string;
  categoriaNombre: string;
  barrio: string;
  comentario: string | null;
  creadaEn: string;
  estado: "pendiente";
};

type EstadoSim = {
  sesion: SesionSim | null;
  /** Un voto por categoría: categoriaId → voto. */
  votos: Record<string, VotoSim>;
  propuestas: PropuestaSim[];
};

const CLAVE = "parana-elige:simulacion:v1";
const INICIAL: EstadoSim = { sesion: null, votos: {}, propuestas: [] };

let estado: EstadoSim = INICIAL;
let cargado = false;
const oyentes = new Set<() => void>();

function leer(): EstadoSim {
  if (cargado || typeof window === "undefined") return estado;
  cargado = true;
  try {
    const crudo = window.localStorage.getItem(CLAVE);
    if (crudo) {
      const d = JSON.parse(crudo) as Partial<EstadoSim>;
      estado = { sesion: d.sesion ?? null, votos: d.votos ?? {}, propuestas: d.propuestas ?? [] };
    }
  } catch {
    estado = INICIAL;
  }
  return estado;
}

function escribir(nuevo: EstadoSim) {
  estado = nuevo;
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(nuevo));
  } catch {
    // Modo privado o sin espacio: el estado igual vive en memoria.
  }
  oyentes.forEach((o) => o());
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  const alCambiarOtraPestana = (e: StorageEvent) => {
    if (e.key !== CLAVE) return;
    cargado = false;
    leer();
    oyente();
  };
  window.addEventListener("storage", alCambiarOtraPestana);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener("storage", alCambiarOtraPestana);
  };
}

/** Estado de la simulación. En el servidor (y al hidratar) devuelve el inicial. */
export function useSimulacion(): EstadoSim & { listo: boolean } {
  const actual = useSyncExternalStore(suscribir, leer, () => INICIAL);
  const listo = useSyncExternalStore(
    suscribir,
    () => true,
    () => false,
  );
  return { ...actual, listo };
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------------------

export async function iniciarSesion(): Promise<Resultado<SesionSim>> {
  await esperar(650);
  const sesion: SesionSim = { ...PERSONA_SIM };
  escribir({ ...leer(), sesion });
  return exito(sesion, `Hola, ${sesion.nombre.split(" ")[0]}.`);
}

export function cerrarSesion(): Resultado<null> {
  // Como en la base real, los votos quedan guardados: siguen contando y vuelven
  // a marcarse al ingresar otra vez con la misma cuenta.
  escribir({ ...leer(), sesion: null });
  return exito(null, "Cerraste la sesión.");
}

export type DatosVoto = {
  categoriaId: string;
  categoriaSlug: string;
  categoriaNombre: string;
  lugarId: string;
  lugarSlug: string;
  lugarNombre: string;
};

/** nuevo · cambio (tenía otro lugar) · quitado (tocó el mismo lugar otra vez). */
export type ResultadoVotoSim = { resultado: "nuevo" | "cambio" | "quitado"; lugarAnteriorId: string | null };

export function votar(datos: DatosVoto): Resultado<ResultadoVotoSim, "sin_sesion"> {
  const actual = leer();
  if (!actual.sesion) return fallo("sin_sesion", "Ingresá para votar.");
  const previo = actual.votos[datos.categoriaId] ?? null;
  const votos = { ...actual.votos };

  if (previo?.lugarId === datos.lugarId) {
    delete votos[datos.categoriaId];
    escribir({ ...actual, votos });
    return exito({ resultado: "quitado", lugarAnteriorId: previo.lugarId }, "Quitaste tu voto.");
  }

  votos[datos.categoriaId] = {
    lugarId: datos.lugarId,
    lugarSlug: datos.lugarSlug,
    lugarNombre: datos.lugarNombre,
    categoriaSlug: datos.categoriaSlug,
    categoriaNombre: datos.categoriaNombre,
    votadoEn: new Date().toISOString(),
  };
  escribir({ ...actual, votos });
  return exito(
    { resultado: previo ? "cambio" : "nuevo", lugarAnteriorId: previo?.lugarId ?? null },
    `Votaste por ${datos.lugarNombre}.`,
  );
}

export type DatosPropuesta = { nombre: string; categoriaSlug: string; categoriaNombre: string; barrio: string; comentario?: string };

export async function proponerLugar(datos: DatosPropuesta): Promise<Resultado<PropuestaSim, "sin_sesion" | "datos_invalidos">> {
  const campos: Record<string, string> = {};
  const nombre = datos.nombre.trim().slice(0, 80);
  if (nombre.length < 2) campos.nombre = "Escribí el nombre del lugar.";
  if (!datos.categoriaSlug) campos.categoria = "Elegí en qué ranking va.";
  if (!datos.barrio.trim()) campos.barrio = "Contanos en qué zona queda.";
  if (Object.keys(campos).length) return fallo("datos_invalidos", "Revisá los datos marcados.", campos);

  const actual = leer();
  if (!actual.sesion) return fallo("sin_sesion", "Ingresá para enviar tu propuesta.");

  await esperar(600);
  const propuesta: PropuestaSim = {
    id: `prop-${Date.now()}`,
    nombre,
    categoriaSlug: datos.categoriaSlug,
    categoriaNombre: datos.categoriaNombre,
    barrio: datos.barrio.trim().slice(0, 60),
    comentario: datos.comentario?.trim().slice(0, 300) || null,
    creadaEn: new Date().toISOString(),
    estado: "pendiente",
  };
  escribir({ ...leer(), propuestas: [propuesta, ...leer().propuestas] });
  return exito(propuesta, "Gracias, lo vamos a revisar.");
}
