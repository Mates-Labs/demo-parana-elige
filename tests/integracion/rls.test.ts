// Qué puede leer y ejecutar cada rol. Contra Supabase LOCAL (ver tests/apoyo/base-local.ts).
import { randomBytes } from "node:crypto";
import type { Client } from "pg";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MOTIVO_SIN_BASE, cargarEntornoLocal, type EntornoLocal } from "../apoyo/base-local";
import { crearEscenario, type Escenario } from "../apoyo/fixtures";
import { clienteAnonimo, clienteConSesion, clienteServicio, crearUsuarioPrueba, eliminarUsuarioPrueba, type UsuarioPrueba } from "../apoyo/sesion";
import { conectarSql } from "../apoyo/sql";

const entorno = cargarEntornoLocal();
const E = entorno as EntornoLocal;

/** Una consulta "no lee" si la base la rechaza o si no devuelve ninguna fila. */
function noLee(r: { data: unknown[] | null; error: unknown }): boolean {
  return r.error !== null || (r.data ?? []).length === 0;
}

const TABLAS_PRIVADAS = [
  "cupon_codigos",
  "cupones",
  "ajustes_cupones",
  "guardados",
  "avisos_correo",
  "votos",
  "votos_historial",
  "alertas_votos",
  "anulaciones_votos",
  "limites_tasa",
  "resenas_internas",
  "errores_app",
  "auditoria",
  "solicitudes_lugar",
  "lugar_responsables",
] as const;

describe.skipIf(!entorno)(`RLS y permisos (${MOTIVO_SIN_BASE})`, () => {
  let sql: Client;
  let esc: Escenario;
  let ana: UsuarioPrueba;
  let beto: UsuarioPrueba;
  let sesionAna: SupabaseClient;
  let sesionBeto: SupabaseClient;
  let anonimo: SupabaseClient;
  let cuponActivosAntes: boolean;

  beforeAll(async () => {
    sql = await conectarSql(E);
    esc = await crearEscenario(sql, 2);
    ana = await crearUsuarioPrueba(E, { antiguedadHoras: 48 });
    beto = await crearUsuarioPrueba(E, { antiguedadHoras: 48 });
    sesionAna = await clienteConSesion(E, ana);
    sesionBeto = await clienteConSesion(E, beto);
    anonimo = clienteAnonimo(E);
    const servicio = clienteServicio(E);

    const antes = await sql.query<{ cupones_activos: boolean }>("select cupones_activos from public.ajustes_cupones where id = 1");
    cuponActivosAntes = antes.rows[0]?.cupones_activos ?? false;

    const lugar = esc.lugares[0];
    // Datos de Ana en cada tabla privada: la prueba solo vale si hay algo que ver.
    const voto = await servicio.rpc("emitir_voto", { p_usuario_id: ana.id, p_categoria_id: esc.categoriaId, p_lugar_id: lugar.id, p_ip_hash: null });
    expect(voto.error).toBeNull();
    await servicio.from("guardados").insert({ usuario_id: ana.id, lugar_id: lugar.id });
    const cupon = await sql.query<{ id: string }>(
      `insert into public.cupones (lugar_id, titulo, condiciones, desde, hasta, canje_hasta, tope, estado, pedido_por)
       values ($1, 'Cupón de prueba', 'Condiciones de prueba para el cupón.', now() - interval '1 day', now() + interval '30 days', now() + interval '60 days', 5, 'activo', 'prueba') returning id`,
      [lugar.id],
    );
    await sql.query("insert into public.cupon_codigos (cupon_id, usuario_id, huella, codigo) values ($1, $2, $3, 'ABCDEFGH')", [cupon.rows[0].id, ana.id, randomBytes(32).toString("hex")]);
    await sql.query("insert into public.avisos_correo (usuario_id, tipo, objetivo_id, datos) values ($1, 'lugar_aprobado', $2, '{\"nombre\":\"x\"}')", [ana.id, lugar.id]);
    await sql.query("update public.ajustes_cupones set cupones_activos = false where id = 1");
  });

  afterAll(async () => {
    if (!sql) return;
    await sql.query("update public.ajustes_cupones set cupones_activos = $1 where id = 1", [cuponActivosAntes]);
    await esc?.limpiar();
    await Promise.all([ana, beto].filter(Boolean).map((u) => eliminarUsuarioPrueba(E, u.id)));
    await sql.end();
  });

  it("lo público sí se lee sin sesión: lugares aprobados y conteo de votos", async () => {
    const lugares = await anonimo.from("lugares").select("id").in("id", esc.lugares.map((l) => l.id));
    expect(lugares.error).toBeNull();
    expect(lugares.data).toHaveLength(2);
    const conteo = await anonimo.from("conteo_votos").select("votos").eq("categoria_id", esc.categoriaId);
    expect(conteo.error).toBeNull();
    expect(conteo.data?.reduce((s, f) => s + f.votos, 0)).toBe(1);
  });

  it.each(TABLAS_PRIVADAS)("sin sesión no se lee %s", async (tabla) => {
    const r = await anonimo.from(tabla).select("*").limit(5);
    expect(noLee(r)).toBe(true);
  });

  it("sin sesión no se ve el perfil de nadie", async () => {
    const r = await anonimo.from("perfiles").select("id").eq("id", ana.id);
    expect(noLee(r)).toBe(true);
  });

  it.each(["cupon_codigos", "guardados", "avisos_correo", "votos", "votos_historial"] as const)(
    "otra persona con sesión tampoco lee lo de Ana en %s",
    async (tabla) => {
      const r = await sesionBeto.from(tabla).select("*").eq("usuario_id", ana.id);
      expect(noLee(r)).toBe(true);
    },
  );

  it("Ana sí ve lo suyo (control de que hay datos): guardados, códigos y voto; nunca la huella", async () => {
    const guardados = await sesionAna.from("guardados").select("lugar_id");
    expect(guardados.data).toEqual([{ lugar_id: esc.lugares[0].id }]);
    const codigos = await sesionAna.from("cupon_codigos").select("codigo, estado");
    expect(codigos.data).toEqual([{ codigo: "ABCDEFGH", estado: "vigente" }]);
    const votos = await sesionAna.from("votos").select("lugar_id");
    expect(votos.data).toEqual([{ lugar_id: esc.lugares[0].id }]);
    const huella = await sesionAna.from("cupon_codigos").select("huella");
    expect(huella.error).not.toBeNull();
    const avisos = await sesionAna.from("avisos_correo").select("*");
    expect(noLee(avisos)).toBe(true);
  });

  it("Beto no puede guardar un lugar a nombre de Ana ni escribir en tablas ajenas", async () => {
    const otro = await sesionBeto.from("guardados").insert({ usuario_id: ana.id, lugar_id: esc.lugares[1].id });
    expect(otro.error).not.toBeNull();
    const voto = await sesionBeto.from("votos").insert({ usuario_id: beto.id, temporada_id: esc.temporadaId, categoria_id: esc.categoriaId, lugar_id: esc.lugares[0].id });
    expect(voto.error).not.toBeNull();
    const conteo = await sesionBeto.from("conteo_votos").update({ votos: 999 }).eq("categoria_id", esc.categoriaId).select();
    expect(noLee(conteo)).toBe(true);
    const filas = await sql.query("select votos from public.conteo_votos where categoria_id = $1", [esc.categoriaId]);
    expect(filas.rows.map((f) => f.votos)).toEqual([1]);
  });

  it("el cupón activo no se muestra mientras los cupones estén apagados", async () => {
    const r = await anonimo.from("cupones_publicos").select("*").eq("lugar_id", esc.lugares[0].id);
    expect(noLee(r)).toBe(true);
    await sql.query("update public.ajustes_cupones set cupones_activos = true where id = 1");
    try {
      const encendido = await anonimo.from("cupones_publicos").select("titulo, restantes").eq("lugar_id", esc.lugares[0].id);
      expect(encendido.data).toEqual([{ titulo: "Cupón de prueba", restantes: 5 }]);
      // Aun encendido, jamás se expone quién lo pidió ni los códigos.
      const interno = await anonimo.from("cupones_publicos").select("pedido_por");
      expect(interno.error).not.toBeNull();
    } finally {
      await sql.query("update public.ajustes_cupones set cupones_activos = false where id = 1");
    }
  });

  it("las funciones del servidor no se ejecutan con sesión ni sin ella", async () => {
    const llamadas: [string, Record<string, unknown>][] = [
      ["emitir_voto", { p_usuario_id: beto.id, p_categoria_id: esc.categoriaId, p_lugar_id: esc.lugares[0].id, p_ip_hash: null }],
      ["otorgar_cupones", { p_usuario: beto.id, p_lugar: esc.lugares[0].id, p_huella: "a".repeat(64) }],
      ["canjear_cupon", { p_codigo: "ABCDEFGH", p_lugar: esc.lugares[0].id, p_actor: beto.id }],
      ["eliminar_datos_usuario", { p_usuario: ana.id }],
      ["tomar_avisos", { p_maximo: 1 }],
    ];
    for (const cliente of [anonimo, sesionBeto]) {
      for (const [nombre, args] of llamadas) {
        const r = await cliente.rpc(nombre, args);
        expect(r.error, `${nombre} debería estar prohibida`).not.toBeNull();
      }
    }
    const votos = await sql.query("select count(*)::int as n from public.votos where categoria_id = $1", [esc.categoriaId]);
    expect(votos.rows[0].n).toBe(1);
  });

  it("exportar_mis_datos exige sesión", async () => {
    const r = await anonimo.rpc("exportar_mis_datos");
    expect(r.error).not.toBeNull();
  });

  it("una persona común no puede ascenderse a admin ni cambiar el rol de otra", async () => {
    const propio = await sesionBeto.from("perfiles").update({ rol: "admin" }).eq("id", beto.id);
    expect(propio.error).not.toBeNull();
    const ajeno = await sesionBeto.from("perfiles").update({ rol: "admin" }).eq("id", ana.id).select();
    expect(noLee(ajeno)).toBe(true);
    const roles = await sql.query("select id, rol from public.perfiles where id = any($1) order by id", [[ana.id, beto.id]]);
    expect(roles.rows.every((f) => f.rol === "usuario")).toBe(true);
  });
});
