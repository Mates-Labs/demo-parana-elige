// Borrador del formulario "Proponer un lugar" en sessionStorage: sobrevive al
// viaje de ida y vuelta del ingreso con Google (una pestaña, mismo navegador).

export type CamposPropuesta = {
  nombre: string;
  categoriaIds: string[];
  barrio: string;
  direccion: string;
  lat: number | null;
  lng: number | null;
  descripcion: string;
  telefono: string;
  web: string;
  instagram: string;
  whatsapp: string;
  horarioNota: string;
};

export const CAMPOS_VACIOS: CamposPropuesta = {
  nombre: "",
  categoriaIds: [],
  barrio: "",
  direccion: "",
  lat: null,
  lng: null,
  descripcion: "",
  telefono: "",
  web: "",
  instagram: "",
  whatsapp: "",
  horarioNota: "",
};

/** `pendiente`: se guardó justo antes de pedir el ingreso (hay que retomar el envío al volver). */
export type Borrador = { campos: CamposPropuesta; pendiente: boolean };

const CLAVE = "parana-elige:propuesta-borrador";

function texto(v: unknown, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}
function numero(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function guardarBorrador(b: Borrador): void {
  try {
    window.sessionStorage.setItem(CLAVE, JSON.stringify(b));
  } catch {
    // Sin sessionStorage (modo privado estricto): se pierde el borrador, nada más.
  }
}

export function leerBorrador(): Borrador | null {
  try {
    const crudo = window.sessionStorage.getItem(CLAVE);
    if (!crudo) return null;
    const b = JSON.parse(crudo) as { campos?: Record<string, unknown>; pendiente?: unknown };
    const c = b.campos ?? {};
    return {
      pendiente: b.pendiente === true,
      campos: {
        nombre: texto(c.nombre, 80),
        categoriaIds: Array.isArray(c.categoriaIds) ? c.categoriaIds.filter((x): x is string => typeof x === "string").slice(0, 3) : [],
        barrio: texto(c.barrio, 60),
        direccion: texto(c.direccion, 150),
        lat: numero(c.lat),
        lng: numero(c.lng),
        descripcion: texto(c.descripcion, 1000),
        telefono: texto(c.telefono, 20),
        web: texto(c.web, 200),
        instagram: texto(c.instagram, 80),
        whatsapp: texto(c.whatsapp, 25),
        horarioNota: texto(c.horarioNota, 200),
      },
    };
  } catch {
    return null;
  }
}

export function borrarBorrador(): void {
  try {
    window.sessionStorage.removeItem(CLAVE);
  } catch {
    // nada que borrar
  }
}

/** ¿Hay algo escrito? (un borrador vacío no vale la pena restaurarlo) */
export function tieneContenido(c: CamposPropuesta): boolean {
  return Boolean(c.nombre || c.categoriaIds.length || c.barrio || c.direccion || c.lat !== null || c.descripcion || c.telefono || c.web || c.instagram || c.whatsapp || c.horarioNota);
}
