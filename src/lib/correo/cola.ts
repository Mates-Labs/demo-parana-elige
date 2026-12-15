// Recorre los avisos ya reclamados y decide qué pasa con cada uno. Las dependencias (base, Auth,
// proveedor, límite) llegan por parámetro: así la lógica de reintentos se prueba sin red.

import type { Correo, FilaAviso, ResultadoDespacho, ResultadoEnvio } from "@/lib/correo/tipos";

export const INTENTOS_MAX = 4;
/** Espera mínima antes del intento 2, 3 y 4. En la práctica manda el cron diario. */
const ESPERAS_MS = [3_600_000, 6 * 3_600_000, 24 * 3_600_000];
/** Margen dentro de maxDuration = 60 s: pasado este tiempo no se empieza otro envío. */
export const PRESUPUESTO_MS = 40_000;

export type CambioAviso = {
  estado: "pendiente" | "enviado" | "fallido" | "omitido";
  intentos?: number;
  proximo_intento_en?: string;
  error: string | null;
  enviado_en?: string;
};

export type DepsCola = {
  /** Dirección confirmada; null si la cuenta no tiene (se omite). Lanza si no se pudo consultar. */
  leerCorreo(usuarioId: string): Promise<string | null>;
  /** Límite diario propio: false = no se envía más por hoy. */
  hayCupo(): Promise<boolean>;
  armar(aviso: FilaAviso, para: string): Correo;
  enviar(correo: Correo): Promise<ResultadoEnvio>;
  guardar(id: number, cambio: CambioAviso): Promise<void>;
  ahora(): number;
};

export function cambioPorFallo(intentos: number, reintentar: boolean, codigo: string, ahoraMs: number): CambioAviso {
  if (!reintentar || intentos >= INTENTOS_MAX) return { estado: "fallido", error: codigo };
  const espera = ESPERAS_MS[Math.min(Math.max(intentos, 1), ESPERAS_MS.length) - 1];
  return { estado: "pendiente", proximo_intento_en: new Date(ahoraMs + espera).toISOString(), error: codigo };
}

export async function procesarAvisos(avisos: FilaAviso[], deps: DepsCola): Promise<ResultadoDespacho> {
  const resultado: ResultadoDespacho = { enviados: 0, fallidos: 0, omitidos: 0 };
  const inicio = deps.ahora();
  let cortar = false;

  for (const aviso of avisos) {
    try {
      const para = cortar ? null : await deps.leerCorreo(aviso.usuario_id);
      if (!cortar && !para) {
        await deps.guardar(aviso.id, { estado: "omitido", error: "sin_correo" });
        resultado.omitidos++;
        continue;
      }

      // El cupo se consume recién cuando de verdad se va a enviar.
      if (!cortar) cortar = deps.ahora() - inicio > PRESUPUESTO_MS || !(await deps.hayCupo());
      if (cortar || !para) {
        // Vuelve a la cola sin gastar el intento.
        await deps.guardar(aviso.id, {
          estado: "pendiente",
          intentos: Math.max(aviso.intentos - 1, 0),
          proximo_intento_en: new Date(deps.ahora()).toISOString(),
          error: null,
        });
        continue;
      }

      const envio = await deps.enviar(deps.armar(aviso, para));
      if (envio.ok) {
        resultado.enviados++;
        await deps.guardar(aviso.id, { estado: "enviado", enviado_en: new Date(deps.ahora()).toISOString(), error: null });
      } else {
        resultado.fallidos++;
        await deps.guardar(aviso.id, cambioPorFallo(aviso.intentos, envio.reintentar, envio.codigo, deps.ahora()));
      }
    } catch {
      // Falla inesperada con un aviso: se reintenta y no frena a los demás.
      resultado.fallidos++;
      await deps.guardar(aviso.id, cambioPorFallo(aviso.intentos, true, "interno", deps.ahora())).catch(() => undefined);
    }
  }
  return resultado;
}
