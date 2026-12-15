// Proveedores de correo (solo servidor). Sin credenciales no hay proveedor y no se envía nada.
//   1. Resend: RESEND_API_KEY + CORREO_REMITENTE (cuando haya dominio propio).
//   2. Gmail SMTP: SMTP_USUARIO + SMTP_CLAVE_APP (contraseña de aplicación).

import "server-only";
import nodemailer from "nodemailer";
import type { Correo, Proveedor, ResultadoEnvio } from "@/lib/correo/tipos";

const ESPERA_MS = 10_000;
const NOMBRE_REMITENTE = "Paraná Elige";

function cabecerasBaja(bajaUrl: string): Record<string, string> {
  return { "List-Unsubscribe": `<${bajaUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}

/** CORREO_REMITENTE admite "correo@dominio" o "Nombre <correo@dominio>". */
function conNombre(remitente: string): string {
  return remitente.includes("<") ? remitente : `${NOMBRE_REMITENTE} <${remitente}>`;
}

function resend(clave: string, remitente: string): Proveedor {
  return {
    async enviar(c: Correo): Promise<ResultadoEnvio> {
      try {
        const respuesta = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${clave}`,
            "Content-Type": "application/json",
            ...(c.idempotencia ? { "Idempotency-Key": c.idempotencia } : {}),
          },
          body: JSON.stringify({
            from: conNombre(remitente),
            to: [c.para],
            subject: c.asunto,
            text: c.texto,
            html: c.html,
            headers: cabecerasBaja(c.bajaUrl),
          }),
          signal: AbortSignal.timeout(ESPERA_MS),
          cache: "no-store",
        });
        if (respuesta.ok) return { ok: true };
        // 400 y 422 son del mensaje (no sirve reintentar). Claves, cupos y caídas pueden arreglarse.
        const permanente = respuesta.status === 400 || respuesta.status === 422;
        return { ok: false, reintentar: !permanente, codigo: `resend_${respuesta.status}` };
      } catch {
        return { ok: false, reintentar: true, codigo: "resend_red" };
      }
    },
  };
}

function gmail(usuario: string, clave: string, remitente: string | undefined): Proveedor {
  const transporte = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: usuario, pass: clave },
    connectionTimeout: ESPERA_MS,
    greetingTimeout: ESPERA_MS,
    socketTimeout: ESPERA_MS,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return {
    async enviar(c: Correo): Promise<ResultadoEnvio> {
      try {
        await transporte.sendMail({
          from: conNombre(remitente || usuario),
          to: { name: "", address: c.para },
          subject: c.asunto,
          text: c.texto,
          html: c.html,
          headers: cabecerasBaja(c.bajaUrl),
        });
        return { ok: true };
      } catch (e) {
        // El mensaje de nodemailer puede incluir la dirección: solo se guarda el código.
        const error = e as { code?: string; responseCode?: number };
        const codigo = `smtp_${error.responseCode ?? error.code ?? "error"}`.slice(0, 40);
        // 5xx es definitivo para ese mensaje, salvo la autenticación (se arregla cambiando la clave).
        const permanente = error.code !== "EAUTH" && (error.responseCode ?? 0) >= 500;
        return { ok: false, reintentar: !permanente, codigo };
      }
    },
  };
}

function credenciales() {
  return {
    resendClave: process.env.RESEND_API_KEY?.trim(),
    remitente: process.env.CORREO_REMITENTE?.trim(),
    smtpUsuario: process.env.SMTP_USUARIO?.trim(),
    // Google muestra la contraseña de aplicación en grupos de 4: se toleran los espacios.
    smtpClave: process.env.SMTP_CLAVE_APP?.replace(/\s+/g, ""),
  };
}

export function obtenerProveedor(): Proveedor | null {
  const c = credenciales();
  if (c.resendClave && c.remitente) return resend(c.resendClave, c.remitente);
  if (c.smtpUsuario && c.smtpClave) return gmail(c.smtpUsuario, c.smtpClave, c.remitente);
  return null;
}

/** ¿Hay un proveedor configurado? (sin crear conexiones). */
export function correoActivo(): boolean {
  const c = credenciales();
  return Boolean((c.resendClave && c.remitente) || (c.smtpUsuario && c.smtpClave));
}
