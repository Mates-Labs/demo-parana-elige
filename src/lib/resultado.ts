// Resultado tipado de toda Server Action: nunca se lanza un error hacia la UI.
// Sin "server-only": los Client Components importan estos tipos.

export type Exito<T> = { ok: true; datos: T; mensaje: string };
export type Fallo<C extends string = string> = {
  ok: false;
  codigo: C;
  mensaje: string;
  /** Errores por campo, para formularios: { nombre: "Escribí el nombre." } */
  campos?: Record<string, string>;
};
export type Resultado<T, C extends string = CodigoErrorComun> = Exito<T> | Fallo<C>;

/** Códigos comunes a todas las acciones. */
export type CodigoErrorComun =
  | "sin_sesion"
  | "sin_consentimiento"
  | "baneado"
  | "no_autorizado"
  | "datos_invalidos"
  | "no_encontrado"
  | "limite"
  | "sin_configurar"
  | "error";

export function exito<T>(datos: T, mensaje = "Listo."): Exito<T> {
  return { ok: true, datos, mensaje };
}

export function fallo<C extends string>(codigo: C, mensaje: string, campos?: Record<string, string>): Fallo<C> {
  return campos ? { ok: false, codigo, mensaje, campos } : { ok: false, codigo, mensaje };
}
