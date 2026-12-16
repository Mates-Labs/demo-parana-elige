// Datos de la cuenta: exportar, dar de baja y campos que el cliente no puede tocar.
// Contra Supabase LOCAL (ver tests/apoyo/base-local.ts).
import { randomBytes } from "node:crypto";
import type { Client } from "pg";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MOTIVO_SIN_BASE, cargarEntornoLocal, type EntornoLocal } from "../apoyo/base-local";
import { crearEscenario, type Escenario } from "../apoyo/fixtures";
import { clienteConSesion, clienteServicio, crearUsuarioPrueba, eliminarUsuarioPrueba, type UsuarioPrueba } from "../apoyo/sesion";
import { conectarSql } from "../apoyo/sql";

const entorno = cargarEntornoLocal();
const E = entorno as EntornoLocal;

describe.skipIf(!entorno)(`cuenta y datos personales (${MOTIVO_SIN_BASE})`, () => {
  let sql: Client;
  let servicio: SupabaseClient;
  let esc: Escenario;
  const usuarios: UsuarioPrueba[] = [];
  let ana: UsuarioPrueba;
  let beto: UsuarioPrueba;
  let ajustesCupones: boolean;

  beforeAll(async () => {
    sql = await conectarSql(E);
    servicio = clienteServicio(E);
    esc = await crearEscenario(sql, 2);
    ana = await crearUsuarioPrueba(E, { antiguedadHoras: 72 });
    beto = await crearUsuarioPrueba(E, { antiguedadHoras: 72 });
    usuarios.push(ana, beto);

    const aj = await sql.query<{ cupones_activos: boolean }>("select cupones_activos from public.ajustes_cupones where id = 1");
    ajustesCupones = aj.rows[0].cupones_activos;

    const lugar = esc.lugares[0];
    for (const u of [ana, beto]) {
      const r = await servicio.rpc("emitir_voto", { p_usuario_id: u.id, p_categoria_id: esc.categoriaId, p_lugar_id: lugar.id, p_ip_hash: "hash-de-prueba" });
      expect(r.error).toBeNull();
    }
    await servicio.from("guardados").insert([{ usuario_id: ana.id, lugar_id: lugar.id }, { usuario_id: beto.id, lugar_id: esc.lugares[1].id }]);
    await sql.query("insert into public.avisos_correo (usuario_id, tipo, objetivo_id, datos) values ($1, 'lugar_aprobado', $2, '{\"nombre\":\"x\"}')", [ana.id, lugar.id]);
    await sql.query(
      "insert into public.resenas (lugar_id, usuario_id, recomienda, texto, estado) values ($1, $2, true, 'Muy buena atención y rica comida, volvería.', 'publicada')",
      [lugar.id, ana.id],
    );
    // Un código de cupón para Ana.
    await sql.query("update public.ajustes_cupones set cupones_activos = true where id = 1");
    const cupon = await sql.query<{ id: string }>(
      `insert into public.cupones (lugar_id, titulo, condiciones, desde, hasta, canje_hasta, tope, estado, pedido_por)
       values ($1, 'Cupón de prueba', 'Condiciones de prueba para el cupón.', now() - interval '1 day', now() + interval '30 days', now() + interval '60 days', 5, 'activo', 'prueba') returning id`,
      [lugar.id],
    );
    expect(cupon.rows).toHaveLength(1);
    const otorgado = await servicio.rpc("otorgar_cupones", { p_usuario: ana.id, p_lugar: lugar.id, p_huella: randomBytes(32).toString("hex") });
    expect(otorgado.data).toMatchObject({ resultado: "otorgado" });
  });

  afterAll(async () => {
    if (!sql) return;
    await sql.query("update public.ajustes_cupones set cupones_activos = $1 where id = 1", [ajustesCupones]);
    await esc?.limpiar();
    await Promise.all(usuarios.map((u) => eliminarUsuarioPrueba(E, u.id)));
    await sql.end();
  });

  describe("exportar_mis_datos", () => {
    it("devuelve lo propio y nada de otras personas ni datos internos", async () => {
      const sesion = await clienteConSesion(E, ana);
      const r = await sesion.rpc("exportar_mis_datos");
      expect(r.error).toBeNull();
      const datos = r.data as Record<string, unknown> & { cuenta: { id: string }; votos: unknown[]; guardados: unknown[]; resenas: unknown[]; cupones: unknown[] };
      expect(datos.version).toBe(1);
      expect(datos.cuenta.id).toBe(ana.id);
      expect(datos.votos).toHaveLength(1);
      expect(datos.guardados).toHaveLength(1);
      expect(datos.resenas).toHaveLength(1);
      expect(datos.cupones).toHaveLength(1);
      expect(datos).toHaveProperty("avisos_por_correo");
      expect(datos).toHaveProperty("historial_votos");

      const texto = JSON.stringify(datos);
      expect(texto).not.toContain(beto.id);
      expect(texto).not.toContain(beto.correo);
      // Ni la huella del correo ni el hash de la IP salen en la exportación.
      expect(texto).not.toContain("hash-de-prueba");
      expect(texto).not.toMatch(/"huella"|"ip_hash"/);
    });

    it("cada persona exporta solo lo suyo", async () => {
      const r = await (await clienteConSesion(E, beto)).rpc("exportar_mis_datos");
      const datos = r.data as { cuenta: { id: string }; guardados: { lugar?: string }[]; cupones: unknown[]; resenas: unknown[] };
      expect(datos.cuenta.id).toBe(beto.id);
      expect(datos.cupones).toHaveLength(0);
      expect(datos.resenas).toHaveLength(0);
    });
  });

  describe("perfil: lo que el cliente no puede cambiar", () => {
    it("creado_en es inmutable desde la sesión de la persona", async () => {
      const sesion = await clienteConSesion(E, beto);
      const antes = await sql.query<{ creado_en: Date }>("select creado_en from public.perfiles where id = $1", [beto.id]);
      const r = await sesion.from("perfiles").update({ creado_en: "2000-01-01T00:00:00Z" }).eq("id", beto.id);
      expect(r.error).not.toBeNull();
      const despues = await sql.query<{ creado_en: Date }>("select creado_en from public.perfiles where id = $1", [beto.id]);
      expect(despues.rows[0].creado_en.getTime()).toBe(antes.rows[0].creado_en.getTime());
    });

    it("tampoco puede hacerlo un admin con su propia sesión", async () => {
      const admin = await crearUsuarioPrueba(E, { rol: "admin" });
      usuarios.push(admin);
      const sesion = await clienteConSesion(E, admin);
      const antes = await sql.query<{ creado_en: Date }>("select creado_en from public.perfiles where id = $1", [admin.id]);
      const r = await sesion.from("perfiles").update({ creado_en: "2000-01-01T00:00:00Z" }).eq("id", admin.id);
      expect(r.error).not.toBeNull();
      const despues = await sql.query<{ creado_en: Date }>("select creado_en from public.perfiles where id = $1", [admin.id]);
      expect(despues.rows[0].creado_en.getTime()).toBe(antes.rows[0].creado_en.getTime());
    });

    it("sí puede cambiar su nombre; no su suspensión ni la fecha de eliminación", async () => {
      const sesion = await clienteConSesion(E, beto);
      expect((await sesion.from("perfiles").update({ nombre: "Beto Prueba" }).eq("id", beto.id)).error).toBeNull();
      expect((await sesion.from("perfiles").update({ baneado_en: null, eliminacion_en: new Date().toISOString() }).eq("id", beto.id)).error).not.toBeNull();
      const fila = await sql.query("select nombre, eliminacion_en from public.perfiles where id = $1", [beto.id]);
      expect(fila.rows[0]).toEqual({ nombre: "Beto Prueba", eliminacion_en: null });
    });

    it("no puede adelantar ni retroceder la aceptación de los Términos", async () => {
      const sesion = await clienteConSesion(E, beto);
      const r = await sesion.from("perfiles").update({ terminos_aceptados_en: "2000-01-01T00:00:00Z" }).eq("id", beto.id);
      expect(r.error).not.toBeNull();
    });
  });

  describe("baja de la cuenta", () => {
    it("no queda ninguna fila a nombre de la persona y el ranking se corrige", async () => {
      const antes = await sql.query<{ votos: number }>("select coalesce(sum(votos), 0)::int as votos from public.conteo_votos where categoria_id = $1", [esc.categoriaId]);
      expect(antes.rows[0].votos).toBe(2);

      const baja = await servicio.rpc("eliminar_datos_usuario", { p_usuario: ana.id });
      expect(baja.error).toBeNull();
      expect(baja.data).toMatchObject({ votos: 1 });
      const acceso = await servicio.auth.admin.deleteUser(ana.id);
      expect(acceso.error).toBeNull();

      // Toda columna que pueda identificar a la persona, en cualquier tabla de la aplicación.
      const columnas = await sql.query<{ tabla: string; columna: string }>(
        `select table_name as tabla, column_name as columna
           from information_schema.columns
          where table_schema = 'public'
            and data_type = 'uuid'
            and column_name in ('usuario_id', 'subida_por', 'propuesto_por', 'usado_por', 'creado_por', 'aprobado_por', 'respuesta_por', 'resuelto_por', 'revisado_por')
            and table_name in (select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE')`,
      );
      expect(columnas.rows.length).toBeGreaterThan(10);
      const residuos: string[] = [];
      for (const { tabla, columna } of columnas.rows) {
        const r = await sql.query(`select count(*)::int as n from public."${tabla}" where "${columna}" = $1`, [ana.id]);
        if (r.rows[0].n > 0) residuos.push(`${tabla}.${columna}: ${r.rows[0].n}`);
      }
      expect(residuos).toEqual([]);

      const perfil = await sql.query("select count(*)::int as n from public.perfiles where id = $1", [ana.id]);
      expect(perfil.rows[0].n).toBe(0);
      const despues = await sql.query<{ votos: number }>("select coalesce(sum(votos), 0)::int as votos from public.conteo_votos where categoria_id = $1", [esc.categoriaId]);
      expect(despues.rows[0].votos).toBe(1);
      // Lo de las otras personas queda intacto.
      const otros = await sql.query("select count(*)::int as n from public.guardados where usuario_id = $1", [beto.id]);
      expect(otros.rows[0].n).toBe(1);
    });

    it("la baja deja la constancia sin datos personales y no se puede repetir con una cuenta admin", async () => {
      const constancia = await sql.query("select detalle from public.auditoria where accion = 'cuenta.eliminar_datos' and entidad_id = $1", [ana.id]);
      expect(constancia.rows).toHaveLength(1);
      expect(JSON.stringify(constancia.rows[0].detalle)).not.toContain(ana.correo);

      const admin = await crearUsuarioPrueba(E, { rol: "admin" });
      usuarios.push(admin);
      const r = await servicio.rpc("eliminar_datos_usuario", { p_usuario: admin.id });
      expect(r.error?.message).toContain("es_admin");
    });
  });
});
