// Envía los avisos pendientes (solo servidor). Apagado salvo que haya proveedor, CRON_SECRET (firma el
// enlace de baja) y el entorno sea producción o Supabase local.

import "server-only";
import { consumirLimite } from "@/lib/acciones/limites";
import { bajaValida, firmarBaja } from "@/lib/correo/baja-token";
import { procesarAvisos } from "@/lib/correo/cola";
import { armarCorreo, esTipoAviso } from "@/lib/correo/plantillas";
import { obtenerProveedor } from "@/lib/correo/proveedor";
import type { FilaAviso, ResultadoDespacho } from "@/lib/correo/tipos";
import { URL_SITIO } from "@/lib/seo";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { SUPABASE_URL } from "@/lib/supabase/config";

/** Tope propio por día, por debajo de los límites gratuitos de Gmail y Resend. */
const CORREOS_POR_DIA = 100;

const NADA: ResultadoDespacho = { enviados: 0, fallidos: 0, omitidos: 0 };

/** Nunca desde previews ni desde una máquina de desarrollo apuntando a la base real. */
function envioPermitido(): boolean {
  if (process.env.VERCEL_ENV === "production") return true;
  try {
    return ["127.0.0.1", "localhost"].includes(new URL(SUPABASE_URL).hostname);
  } catch {
    return false;
  }
}

export function enlaceDeBajaValido(usuarioId: unknown, token: unknown): boolean {
  return bajaValida(usuarioId, token, process.env.CRON_SECRET ?? "");
}

/** Envía hasta `maximo` avisos, de a uno. No lanza: ante una falla devuelve lo que llegó a hacer. */
export async function despacharAvisos(maximo: number): Promise<ResultadoDespacho> {
  const secreto = process.env.CRON_SECRET;
  const proveedor = obtenerProveedor();
  if (!proveedor || !secreto || !process.env.SUPABASE_SECRET_KEY || !envioPermitido()) return { ...NADA };

  try {
    const admin = crearClienteAdmin();
    const { data, error } = await admin.rpc("tomar_avisos", { p_maximo: maximo });
    if (error) {
      // PGRST202: falta la migración 20.
      if (error.code !== "PGRST202") console.error("[correo] tomar_avisos:", error.code, error.message);
      return { ...NADA };
    }
    const avisos = ((data ?? []) as FilaAviso[]).filter((a) => esTipoAviso(a.tipo));

    return await procesarAvisos(avisos, {
      ahora: () => Date.now(),
      async leerCorreo(usuarioId) {
        const { data: cuenta, error: errorCuenta } = await admin.auth.admin.getUserById(usuarioId);
        if (errorCuenta) {
          if (errorCuenta.status === 404) return null;
          throw new Error("auth");
        }
        const usuario = cuenta.user;
        return usuario?.email && usuario.email_confirmed_at ? usuario.email : null;
      },
      async hayCupo() {
        return (await consumirLimite("correo:global", CORREOS_POR_DIA, "1 day")) === "ok";
      },
      armar(aviso, para) {
        const bajaUrl = `${URL_SITIO}/api/avisos/baja?u=${aviso.usuario_id}&t=${firmarBaja(aviso.usuario_id, secreto)}`;
        return { para, bajaUrl, idempotencia: `aviso-${aviso.id}`, ...armarCorreo(aviso, URL_SITIO, bajaUrl) };
      },
      enviar: (correo) => proveedor.enviar(correo),
      async guardar(id, cambio) {
        const { error: errorGuardar } = await admin.from("avisos_correo").update(cambio).eq("id", id).eq("estado", "enviando");
        if (errorGuardar) console.error("[correo] No se pudo actualizar un aviso:", errorGuardar.code, errorGuardar.message);
      },
    });
  } catch (e) {
    console.error("[correo] despacharAvisos:", e instanceof Error ? e.message : e);
    return { ...NADA };
  }
}
