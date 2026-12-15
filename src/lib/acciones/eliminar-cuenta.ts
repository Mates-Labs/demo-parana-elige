"use server";

// Baja de la propia cuenta. Orden: archivos (Storage) → datos (eliminar_datos_usuario, migración 18)
// → acceso (auth.users) → auditoría → cerrar la sesión. Cada paso se puede repetir: si algo falla a
// mitad, volver a confirmar termina el trabajo.
// La identidad sale SIEMPRE de la sesión verificada contra Auth: no se recibe ningún id del cliente.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { z } from "zod";
import { auditar } from "@/lib/acciones/auditoria";
import { borrarArchivosDeCuenta } from "@/lib/acciones/borrado-cuenta";
import { consumirCupoDiario, devolverCupoDiario } from "@/lib/acciones/limites";
import { esEmailAdmin } from "@/lib/admins";
import {
  DESTINO_CUENTA_ELIMINADA,
  esSesionReciente,
  INTENTOS_ELIMINACION_DIA,
  MINUTOS_REAUTENTICACION,
  PALABRA_CONFIRMACION,
  type CodigoEliminacion,
} from "@/lib/cuenta";
import { TAG_LUGARES } from "@/lib/datos/lugares";
import { TAG_RANKINGS } from "@/lib/datos/ranking";
import { TAG_RESENAS, TAG_RESENAS_RESUMEN } from "@/lib/datos/resenas";
import { fallo, type Resultado } from "@/lib/resultado";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const Datos = z.object({ confirmacion: z.string().max(20), conservarFotosAprobadas: z.boolean() }).strict();

const MENSAJE_INCOMPLETO =
  "No pudimos terminar de eliminar tu cuenta. Volvé a intentarlo en unos minutos: lo que ya se borró no vuelve. Si sigue fallando, escribinos.";

function invalidarPublico() {
  updateTag(TAG_LUGARES);
  updateTag(TAG_RANKINGS);
  updateTag(TAG_RESENAS);
  updateTag(TAG_RESENAS_RESUMEN);
}

/**
 * Elimina la cuenta de la persona logueada. Si sale bien NO devuelve: redirige a
 * `/?cuenta=eliminada` con la sesión ya cerrada. Solo devuelve cuando hay un fallo.
 */
export async function eliminarMiCuenta(datos: unknown): Promise<Resultado<{ eliminada: true }, CodigoEliminacion>> {
  let tocoDatos = false;
  let usuarioId = "";
  try {
    if (!supabaseConfigurado() || !process.env.SUPABASE_SECRET_KEY) {
      return fallo("sin_configurar", "La web todavía no está conectada a la base de datos.");
    }
    const analisis = Datos.safeParse(datos);
    if (!analisis.success) return fallo("datos_invalidos", "Datos inválidos.");
    const { confirmacion, conservarFotosAprobadas } = analisis.data;

    const supabase = await crearClienteServidor();
    const { data: sesion } = await supabase.auth.getUser();
    const usuario = sesion?.user;
    if (!usuario) return fallo("sin_sesion", "Iniciá sesión para continuar.");
    usuarioId = usuario.id;

    if (confirmacion !== PALABRA_CONFIRMACION) {
      const mensaje = `Escribí ${PALABRA_CONFIRMACION} para confirmar.`;
      return fallo("confirmacion_invalida", mensaje, { confirmacion: mensaje });
    }

    const admin = crearClienteAdmin();
    const { data: perfil, error: errorPerfil } = await admin.from("perfiles").select("rol, baneado_en").eq("id", usuarioId).maybeSingle();
    if (errorPerfil) throw new Error(`No se pudo leer el perfil: ${errorPerfil.message}`);
    if (perfil?.rol === "admin" || esEmailAdmin(usuario.email)) {
      return fallo("es_admin", "Las cuentas de administración no se borran desde acá. Pedile a otro admin que primero te quite el permiso.");
    }
    if (perfil?.baneado_en) {
      return fallo("cuenta_suspendida", "Tu cuenta está suspendida y no se puede borrar desde acá. Escribinos para pedir la baja.");
    }

    const { data: claims } = await supabase.auth.getClaims();
    if (!esSesionReciente(claims?.claims?.amr, usuario.last_sign_in_at)) {
      return fallo("sesion_antigua", `Por seguridad, volvé a ingresar y confirmá dentro de los ${MINUTOS_REAUTENTICACION} minutos.`);
    }

    const cupo = await consumirCupoDiario("eliminar", usuarioId, INTENTOS_ELIMINACION_DIA, 10);
    if (cupo === "excedido") return fallo("limite", "Hiciste demasiados intentos hoy. Probá mañana o escribinos.");
    if (cupo === "error") return fallo("error", "No pudimos verificar el pedido. Probá de nuevo en un rato.");

    // Marca de "baja en curso". Sirve además de control previo: sin la migración 18 falla acá,
    // antes de borrar ningún archivo.
    const { error: errorMarca } = await admin.from("perfiles").update({ eliminacion_en: new Date().toISOString() }).eq("id", usuarioId);
    if (errorMarca) {
      console.error("[eliminar-cuenta] No se pudo marcar la baja:", errorMarca.code, errorMarca.message);
      await devolverCupoDiario("eliminar", usuarioId);
      return fallo("sin_configurar", "La baja desde la web todavía no está disponible. Escribinos y la hacemos nosotros.");
    }

    tocoDatos = true;
    await borrarArchivosDeCuenta(admin, usuarioId, conservarFotosAprobadas);

    const { data: conteos, error: errorDatos } = await admin.rpc("eliminar_datos_usuario", {
      p_usuario: usuarioId,
      p_conservar_fotos: conservarFotosAprobadas,
    });
    if (errorDatos) throw new Error(`eliminar_datos_usuario: ${errorDatos.code} ${errorDatos.message}`);

    const { error: errorAuth } = await admin.auth.admin.deleteUser(usuarioId);
    if (errorAuth && errorAuth.status !== 404) throw new Error(`deleteUser: ${errorAuth.status} ${errorAuth.message}`);

    await auditar(usuarioId, "cuenta.eliminar", "perfiles", usuarioId, {
      ...((conteos ?? {}) as Record<string, unknown>),
      conservar_fotos: conservarFotosAprobadas,
    });

    // La cuenta ya no existe: se limpian las cookies de este navegador aunque signOut falle.
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    const almacen = await cookies();
    for (const c of almacen.getAll()) if (c.name.startsWith("sb-")) almacen.delete(c.name);
    invalidarPublico();
  } catch (e) {
    console.error("[eliminar-cuenta] Falló la baja:", e instanceof Error ? e.message : e);
    if (tocoDatos) {
      await devolverCupoDiario("eliminar", usuarioId);
      invalidarPublico();
    }
    return fallo("error", tocoDatos ? MENSAJE_INCOMPLETO : "No pudimos eliminar tu cuenta. Probá de nuevo en un rato.");
  }
  // Fuera del try: redirect() corta lanzando una señal que no hay que atrapar.
  redirect(DESTINO_CUENTA_ELIMINADA);
}
