// Contratos de la autogestión de cuenta (descargar mis datos y eliminar la cuenta).
// Sin "server-only": lo importan la acción, el endpoint y los componentes.

/** Palabra que hay que escribir para confirmar la baja (exacta, en mayúsculas). */
export const PALABRA_CONFIRMACION = "ELIMINAR";
/** La baja exige haber iniciado sesión hace como máximo estos minutos. */
export const MINUTOS_REAUTENTICACION = 15;
export const INTENTOS_ELIMINACION_DIA = 3;
export const DESCARGAS_DIA = 3;
export const RUTA_MIS_DATOS = "/api/mi-cuenta/datos";
/** Adónde redirige la acción cuando la cuenta quedó eliminada. */
export const DESTINO_CUENTA_ELIMINADA = "/?cuenta=eliminada";

export type DatosEliminacion = { confirmacion: string; conservarFotosAprobadas: boolean };
export type CodigoEliminacion =
  | "sin_sesion"
  | "sin_configurar"
  | "datos_invalidos"
  | "confirmacion_invalida"
  | "sesion_antigua"
  | "es_admin"
  | "cuenta_suspendida"
  | "limite"
  | "error";

/** Lo que se muestra en el modal antes de confirmar la baja. */
export type ResumenEliminacion = {
  votos: number;
  resenas: number;
  fotosAprobadas: number;
  fotosSinAprobar: number;
  propuestasPendientes: number;
  propuestasRevisadas: number;
  solicitudes: number;
  lugaresResponsable: number;
  denuncias: number;
  /** Lugares en "Quiero ir". */
  guardados: number;
  /** Motivo por el que no puede borrarse sola (null = puede). */
  bloqueo: "es_admin" | "cuenta_suspendida" | null;
  /** false: hay que volver a ingresar antes de confirmar. */
  sesionReciente: boolean;
};

type Estado = string;

/** Forma del JSON descargado (lo arma exportar_mis_datos(), migración 18). Fechas en ISO 8601. */
export type ExportacionDatos = {
  version: 1;
  generado_en: string;
  cuenta: {
    id: string;
    email: string;
    nombre: string | null;
    avatar_url: string | null;
    creada_en: string;
    ultimo_ingreso_en: string | null;
    terminos_aceptados_en: string | null;
    terminos_version: string | null;
    mayor_18_confirmado_en: string | null;
    /** null antes de la migración 20. */
    avisos_correo: boolean | null;
    suspension: { desde: string; motivo: string | null } | null;
  };
  votos: { categoria: string; lugar: string; temporada: string; creado_en: string; actualizado_en: string; anulado: boolean }[];
  historial_votos: { categoria: string; lugar: string; lugar_anterior: string | null; accion: "nuevo" | "cambio"; creado_en: string }[];
  resenas: {
    lugar: string;
    recomienda: boolean;
    estrellas: number | null;
    texto: string | null;
    aspectos: string[];
    estado: Estado;
    motivo_rechazo: string | null;
    creado_en: string;
    actualizado_en: string;
  }[];
  lugares_propuestos: {
    nombre: string;
    direccion: string | null;
    barrio: string | null;
    descripcion: string | null;
    estado: Estado;
    motivo_rechazo: string | null;
    creado_en: string;
  }[];
  categorias_propuestas: { lugar: string; categoria: string; estado: Estado; creado_en: string }[];
  fotos: {
    lugar: string;
    estado: Estado;
    archivo: string;
    autor: string | null;
    texto_alt: string | null;
    motivo_rechazo: string | null;
    creado_en: string;
  }[];
  reportes_enviados: { tipo: string; motivo: string; detalle: string | null; estado: Estado; creado_en: string }[];
  solicitudes: {
    lugar: string;
    tipo: string;
    relacion: string | null;
    estado: Estado;
    mensaje: string;
    prueba: string | null;
    contacto: string | null;
    cambios: Record<string, unknown>;
    nota_admin: string | null;
    creado_en: string;
    resuelto_en: string | null;
  }[];
  responsable_de: { lugar: string; rol: "duenio" | "encargado"; desde: string }[];
  guardados: { lugar: string; guardado_en: string }[];
  avisos_por_correo: { tipo: string; lugar: string | null; estado: string; creado_en: string; enviado_en: string | null }[];
  nota: string;
};

/**
 * ¿La sesión se inició hace poco? Mira `amr` del token (cuándo se autenticó ESTA sesión;
 * renovar el token no cuenta). `respaldo` (last_sign_in_at) solo se usa si el token no trae `amr`.
 */
export function esSesionReciente(amr: unknown, respaldo: string | null | undefined, ahoraMs: number = Date.now()): boolean {
  const limite = ahoraMs - MINUTOS_REAUTENTICACION * 60_000;
  if (Array.isArray(amr)) {
    const marcas = amr.flatMap((e) => {
      const entrada = e as { method?: unknown; timestamp?: unknown } | null;
      return entrada && entrada.method !== "token_refresh" && typeof entrada.timestamp === "number" ? [entrada.timestamp * 1000] : [];
    });
    if (marcas.length > 0) return Math.max(...marcas) >= limite;
  }
  const ultimo = respaldo ? Date.parse(respaldo) : Number.NaN;
  return Number.isFinite(ultimo) && ultimo >= limite;
}
