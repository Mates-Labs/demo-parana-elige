// Contratos del correo saliente. Solo tipos: se pueden importar desde pruebas sin dependencias.

export type Correo = {
  para: string;
  asunto: string;
  texto: string;
  html: string;
  /** Enlace de baja: va en el cuerpo y en las cabeceras List-Unsubscribe. */
  bajaUrl: string;
  /** Clave para que un reintento no duplique el envío (la usa Resend). */
  idempotencia?: string;
};

export type ResultadoEnvio = { ok: true } | { ok: false; reintentar: boolean; codigo: string };

export interface Proveedor {
  /** Nunca lanza: devuelve el resultado. `codigo` no lleva datos personales. */
  enviar(c: Correo): Promise<ResultadoEnvio>;
}

export type TipoAviso =
  | "lugar_aprobado"
  | "lugar_rechazado"
  | "foto_aprobada"
  | "foto_rechazada"
  | "reclamo_aprobado"
  | "reclamo_rechazado";

/** Fila de avisos_correo (migración 20). */
export type FilaAviso = {
  id: number;
  usuario_id: string;
  tipo: TipoAviso;
  datos: { nombre?: string | null; slug?: string | null; motivo?: string | null };
  intentos: number;
};

export type ResultadoDespacho = { enviados: number; fallidos: number; omitidos: number };
