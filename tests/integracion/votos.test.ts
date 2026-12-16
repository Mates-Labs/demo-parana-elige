// Reglas de votación y de anulación. Contra Supabase LOCAL (ver tests/apoyo/base-local.ts).
import type { Client } from "pg";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MOTIVO_SIN_BASE, cargarEntornoLocal, type EntornoLocal } from "../apoyo/base-local";
import { crearEscenario, type Escenario } from "../apoyo/fixtures";
import { clienteAnonimo, clienteConSesion, clienteServicio, crearUsuarioPrueba, eliminarUsuarioPrueba, type UsuarioPrueba } from "../apoyo/sesion";
import { conectarSql } from "../apoyo/sql";

const entorno = cargarEntornoLocal();
const E = entorno as EntornoLocal;

type RespuestaVoto = { resultado: string; voto_id?: string };

describe.skipIf(!entorno)(`votos y ranking (${MOTIVO_SIN_BASE})`, () => {
  let sql: Client;
  let servicio: SupabaseClient;
  let anonimo: SupabaseClient;
  let esc: Escenario;
  let otra: Escenario;
  const usuarios: UsuarioPrueba[] = [];
  let ana: UsuarioPrueba;
  let beto: UsuarioPrueba;
  let carla: UsuarioPrueba;

  const votar = async (u: UsuarioPrueba, lugarId: string, categoriaId = esc.categoriaId): Promise<RespuestaVoto> => {
    const r = await servicio.rpc("emitir_voto", { p_usuario_id: u.id, p_categoria_id: categoriaId, p_lugar_id: lugarId, p_ip_hash: null });
    expect(r.error).toBeNull();
    return r.data as RespuestaVoto;
  };

  /** Lo que ve cualquier visitante: votos y puesto de cada lugar de la categoría. */
  const rankingPublico = async () => {
    const r = await anonimo.from("ranking").select("lugar_id, votos, posicion").eq("categoria_id", esc.categoriaId).eq("temporada_id", esc.temporadaId).order("lugar_id");
    expect(r.error).toBeNull();
    return r.data ?? [];
  };

  beforeAll(async () => {
    sql = await conectarSql(E);
    servicio = clienteServicio(E);
    anonimo = clienteAnonimo(E);
    esc = await crearEscenario(sql, 3);
    otra = await crearEscenario(sql, 1);
    for (let i = 0; i < 3; i++) usuarios.push(await crearUsuarioPrueba(E));
    [ana, beto, carla] = usuarios;
  });

  afterAll(async () => {
    if (!sql) return;
    await esc?.limpiar();
    await otra?.limpiar();
    await Promise.all(usuarios.map((u) => eliminarUsuarioPrueba(E, u.id)));
    await sql.end();
  });

  describe("un voto por persona y categoría", () => {
    it("votar dos veces al mismo lugar no suma; cambiar de lugar mueve el voto", async () => {
      const [a, b] = esc.lugares;
      expect((await votar(ana, a.id)).resultado).toBe("nuevo");
      expect((await votar(ana, a.id)).resultado).toBe("sin_cambios");
      expect(await rankingPublico()).toEqual(expect.arrayContaining([expect.objectContaining({ lugar_id: a.id, votos: 1 })]));

      expect((await votar(ana, b.id)).resultado).toBe("cambio");
      const ranking = await rankingPublico();
      expect(ranking.find((f) => f.lugar_id === a.id)?.votos).toBe(0);
      expect(ranking.find((f) => f.lugar_id === b.id)?.votos).toBe(1);
      expect(ranking.reduce((s, f) => s + f.votos, 0)).toBe(1);
    });

    it("la base impide un segundo voto por la misma categoría aunque se escriba directo", async () => {
      await expect(
        sql.query("insert into public.votos (usuario_id, temporada_id, categoria_id, lugar_id) values ($1, $2, $3, $4)", [ana.id, esc.temporadaId, esc.categoriaId, esc.lugares[2].id]),
      ).rejects.toMatchObject({ code: "23505" });
    });

    it("un lugar que no es de la categoría, o una categoría inactiva, no reciben votos", async () => {
      expect((await votar(beto, otra.lugares[0].id)).resultado).toBe("lugar_invalido");
      await sql.query("update public.categorias set activa = false where id = $1", [esc.categoriaId]);
      try {
        expect((await votar(beto, esc.lugares[0].id)).resultado).toBe("categoria_inactiva");
      } finally {
        await sql.query("update public.categorias set activa = true where id = $1", [esc.categoriaId]);
      }
      const filas = await sql.query("select count(*)::int as n from public.votos where usuario_id = $1 and categoria_id = $2", [beto.id, esc.categoriaId]);
      expect(filas.rows[0].n).toBe(0);
    });

    it("una cuenta suspendida no vota", async () => {
      await sql.query("update public.perfiles set baneado_en = now() where id = $1", [carla.id]);
      try {
        expect((await votar(carla, esc.lugares[0].id)).resultado).toBe("baneado");
      } finally {
        await sql.query("update public.perfiles set baneado_en = null where id = $1", [carla.id]);
      }
    });

    it("el ranking ordena por votos y los empates comparten puesto", async () => {
      const [a, b, c] = esc.lugares;
      await votar(beto, b.id); // b: 2 (Ana y Beto)
      await votar(carla, c.id); // c: 1
      const ranking = await rankingPublico();
      const por = Object.fromEntries(ranking.map((f) => [f.lugar_id, f]));
      expect([por[a.id].votos, por[b.id].votos, por[c.id].votos]).toEqual([0, 2, 1]);
      expect([por[b.id].posicion, por[c.id].posicion, por[a.id].posicion]).toEqual([1, 2, 3]);
    });
  });

  describe("anular y restaurar", () => {
    it("anular votos y restaurarlos deja el ranking idéntico", async () => {
      const [, b] = esc.lugares;
      const admin = await crearUsuarioPrueba(E, { rol: "admin" });
      usuarios.push(admin);
      const sesionAdmin = await clienteConSesion(E, admin);

      const antes = await rankingPublico();
      const conteoAntes = await sql.query("select lugar_id, votos from public.conteo_votos where categoria_id = $1 order by lugar_id", [esc.categoriaId]);

      const alerta = await sql.query<{ id: string }>(
        `insert into public.alertas_votos (tipo, temporada_id, categoria_id, lugar_id, cantidad, ventana_desde, ventana_hasta)
         values ('pico_lugar', $1, $2, $3, 2, now() - interval '1 hour', now() + interval '1 hour') returning id`,
        [esc.temporadaId, esc.categoriaId, b.id],
      );
      const votosDeB = await sql.query<{ id: string }>("select id from public.votos where categoria_id = $1 and lugar_id = $2 and not anulado", [esc.categoriaId, b.id]);
      expect(votosDeB.rows).toHaveLength(2);

      const anulacion = await sesionAdmin.rpc("anular_votos", { p_alerta: alerta.rows[0].id, p_votos: votosDeB.rows.map((f) => f.id), p_motivo: "Prueba automática de anulación" });
      expect(anulacion.error).toBeNull();
      expect(anulacion.data).toMatchObject({ anulados: 2 });

      const durante = await rankingPublico();
      expect(durante.find((f) => f.lugar_id === b.id)?.votos).toBe(0);
      expect(durante).not.toEqual(antes);

      // Restaurar dos veces: la segunda no hace nada.
      const lote = (anulacion.data as { lote: string }).lote;
      const restauracion = await sesionAdmin.rpc("restaurar_anulacion", { p_lote: lote });
      expect(restauracion.error).toBeNull();
      expect(restauracion.data).toMatchObject({ restaurados: 2, lote_completo: true });
      const otraVez = await sesionAdmin.rpc("restaurar_anulacion", { p_lote: lote });
      expect(otraVez.data).toMatchObject({ restaurados: 0 });

      expect(await rankingPublico()).toEqual(antes);
      const conteoDespues = await sql.query("select lugar_id, votos from public.conteo_votos where categoria_id = $1 order by lugar_id", [esc.categoriaId]);
      expect(conteoDespues.rows).toEqual(conteoAntes.rows);
    });

    it("solo un admin puede anular o restaurar", async () => {
      const sesionAna = await clienteConSesion(E, ana);
      const alerta = await sql.query<{ id: string }>(
        `insert into public.alertas_votos (tipo, temporada_id, categoria_id, lugar_id, cantidad, ventana_desde, ventana_hasta)
         values ('pico_lugar', $1, $2, $3, 1, now() - interval '1 hour', now() + interval '1 hour') returning id`,
        [esc.temporadaId, esc.categoriaId, esc.lugares[1].id],
      );
      const voto = await sql.query<{ id: string }>("select id from public.votos where usuario_id = $1 and categoria_id = $2", [ana.id, esc.categoriaId]);
      const anular = await sesionAna.rpc("anular_votos", { p_alerta: alerta.rows[0].id, p_votos: [voto.rows[0].id], p_motivo: "Intento sin permiso" });
      expect(anular.error).not.toBeNull();
      const restaurar = await sesionAna.rpc("restaurar_anulacion", { p_lote: alerta.rows[0].id });
      expect(restaurar.error).not.toBeNull();
      const fila = await sql.query("select anulado from public.votos where id = $1", [voto.rows[0].id]);
      expect(fila.rows[0].anulado).toBe(false);
    });
  });
});
