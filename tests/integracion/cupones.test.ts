// Stock, unicidad y canje de cupones. Contra Supabase LOCAL (ver tests/apoyo/base-local.ts).
import { randomBytes } from "node:crypto";
import type { Client } from "pg";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MOTIVO_SIN_BASE, cargarEntornoLocal, type EntornoLocal } from "../apoyo/base-local";
import { crearEscenario, type Escenario } from "../apoyo/fixtures";
import { clienteServicio, crearUsuarioPrueba, eliminarUsuarioPrueba, type UsuarioPrueba } from "../apoyo/sesion";
import { conectarSql } from "../apoyo/sql";
import { ALFABETO_CODIGO } from "../../src/lib/cupones";

const entorno = cargarEntornoLocal();
const E = entorno as EntornoLocal;

type Respuesta = { resultado: string; codigo?: string; estado?: string };
const huella = () => randomBytes(32).toString("hex");

describe.skipIf(!entorno)(`cupones (${MOTIVO_SIN_BASE})`, () => {
  let sql: Client;
  let servicio: SupabaseClient;
  const escenarios: Escenario[] = [];
  const usuarios: UsuarioPrueba[] = [];
  let ajustesOriginales: Record<string, unknown>;

  const nuevoUsuario = async (opciones: Parameters<typeof crearUsuarioPrueba>[1] = { antiguedadHoras: 72 }) => {
    const u = await crearUsuarioPrueba(E, opciones);
    usuarios.push(u);
    return u;
  };
  const nuevoEscenario = async (lugares = 1) => {
    const e = await crearEscenario(sql, lugares);
    escenarios.push(e);
    return e;
  };
  const votar = async (u: UsuarioPrueba, e: Escenario, indice = 0) => {
    const r = await servicio.rpc("emitir_voto", { p_usuario_id: u.id, p_categoria_id: e.categoriaId, p_lugar_id: e.lugares[indice].id, p_ip_hash: null });
    expect(r.error).toBeNull();
  };
  /** Cupón activo en el lugar, vigente desde ayer. */
  const crearCupon = async (lugarId: string, tope: number): Promise<string> => {
    const r = await sql.query<{ id: string }>(
      `insert into public.cupones (lugar_id, titulo, condiciones, desde, hasta, canje_hasta, tope, estado, pedido_por)
       values ($1, 'Cupón de prueba', 'Condiciones de prueba para el cupón.', now() - interval '1 day', now() + interval '30 days', now() + interval '60 days', $2, 'activo', 'prueba') returning id`,
      [lugarId, tope],
    );
    return r.rows[0].id;
  };
  const otorgar = async (u: UsuarioPrueba, lugarId: string, h = huella()): Promise<Respuesta> => {
    const r = await servicio.rpc("otorgar_cupones", { p_usuario: u.id, p_lugar: lugarId, p_huella: h });
    expect(r.error).toBeNull();
    return r.data as Respuesta;
  };
  const canjear = async (codigo: string, lugarId: string, actor: UsuarioPrueba): Promise<Respuesta> => {
    const r = await servicio.rpc("canjear_cupon", { p_codigo: codigo, p_lugar: lugarId, p_actor: actor.id });
    expect(r.error).toBeNull();
    return r.data as Respuesta;
  };
  const ajustar = (campos: Record<string, unknown>) => {
    const columnas = Object.keys(campos);
    return sql.query(`update public.ajustes_cupones set ${columnas.map((c, i) => `${c} = $${i + 1}`).join(", ")} where id = 1`, Object.values(campos));
  };

  beforeAll(async () => {
    sql = await conectarSql(E);
    servicio = clienteServicio(E);
    const r = await sql.query("select cupones_activos, max_codigos_semana, semana_dias, cuenta_min_horas from public.ajustes_cupones where id = 1");
    ajustesOriginales = r.rows[0];
  });

  beforeEach(async () => {
    await ajustar({ cupones_activos: true, max_codigos_semana: 3, semana_dias: 7, cuenta_min_horas: 24 });
  });

  afterAll(async () => {
    if (!sql) return;
    await ajustar(ajustesOriginales);
    for (const e of escenarios) await e.limpiar();
    await Promise.all(usuarios.map((u) => eliminarUsuarioPrueba(E, u.id)));
    await sql.end();
  });

  it("el código tiene el formato de 8 caracteres del alfabeto sin ambiguos", async () => {
    const e = await nuevoEscenario();
    await crearCupon(e.lugares[0].id, 5);
    const ana = await nuevoUsuario();
    await votar(ana, e);
    const r = await otorgar(ana, e.lugares[0].id);
    expect(r.resultado).toBe("otorgado");
    expect(r.codigo).toMatch(new RegExp(`^[${ALFABETO_CODIGO}]{8}$`));
  });

  it("stock: con tope 1 y dos entregas simultáneas se entrega uno solo", async () => {
    const e = await nuevoEscenario();
    const cuponId = await crearCupon(e.lugares[0].id, 1);
    const [ana, beto] = [await nuevoUsuario(), await nuevoUsuario()];
    await votar(ana, e);
    await votar(beto, e);
    const resultados = await Promise.all([otorgar(ana, e.lugares[0].id), otorgar(beto, e.lugares[0].id)]);
    expect(resultados.map((r) => r.resultado).sort()).toEqual(["agotado", "otorgado"]);
    const fila = await sql.query("select entregados, tope, (select count(*)::int from public.cupon_codigos where cupon_id = $1) as codigos from public.cupones where id = $1", [cuponId]);
    expect(fila.rows[0]).toEqual({ entregados: 1, tope: 1, codigos: 1 });
  });

  it("la base no deja que las entregas superen el tope", async () => {
    const e = await nuevoEscenario();
    const cuponId = await crearCupon(e.lugares[0].id, 1);
    await expect(sql.query("update public.cupones set entregados = 2 where id = $1", [cuponId])).rejects.toMatchObject({ code: "23514" });
  });

  it("un código por persona: pedirlo otra vez devuelve el mismo, y la misma huella en otra cuenta no recibe otro", async () => {
    const e = await nuevoEscenario();
    const cuponId = await crearCupon(e.lugares[0].id, 10);
    const [ana, anaOtraCuenta] = [await nuevoUsuario(), await nuevoUsuario()];
    await votar(ana, e);
    await votar(anaOtraCuenta, e);
    const h = huella();
    const primero = await otorgar(ana, e.lugares[0].id, h);
    expect(primero.resultado).toBe("otorgado");
    const repetido = await otorgar(ana, e.lugares[0].id, h);
    expect(repetido).toMatchObject({ resultado: "ya_tenia", codigo: primero.codigo });
    // La huella (hash del correo) identifica a la persona aunque cree otra cuenta.
    expect((await otorgar(anaOtraCuenta, e.lugares[0].id, h)).resultado).toBe("ya_otorgado");
    const fila = await sql.query("select entregados, (select count(*)::int from public.cupon_codigos where cupon_id = $1) as codigos from public.cupones where id = $1", [cuponId]);
    expect(fila.rows[0]).toEqual({ entregados: 1, codigos: 1 });
  });

  it("un mismo código no se repite aunque se pida muchas veces en paralelo", async () => {
    const e = await nuevoEscenario();
    await crearCupon(e.lugares[0].id, 20);
    const personas = await Promise.all(Array.from({ length: 8 }, () => nuevoUsuario()));
    for (const p of personas) await votar(p, e);
    const resultados = await Promise.all(personas.map((p) => otorgar(p, e.lugares[0].id)));
    expect(resultados.every((r) => r.resultado === "otorgado")).toBe(true);
    expect(new Set(resultados.map((r) => r.codigo)).size).toBe(8);
  });

  it("límite por persona en la ventana: la huella cuenta aunque cambie de lugar", async () => {
    const [uno, dos] = [await nuevoEscenario(), await nuevoEscenario()];
    await crearCupon(uno.lugares[0].id, 10);
    await crearCupon(dos.lugares[0].id, 10);
    await ajustar({ max_codigos_semana: 1 });
    const ana = await nuevoUsuario();
    await votar(ana, uno);
    await votar(ana, dos);
    const h = huella();
    expect((await otorgar(ana, uno.lugares[0].id, h)).resultado).toBe("otorgado");
    expect((await otorgar(ana, dos.lugares[0].id, h)).resultado).toBe("limite_semanal");
    // Otra persona no se ve afectada.
    const beto = await nuevoUsuario();
    await votar(beto, dos);
    expect((await otorgar(beto, dos.lugares[0].id)).resultado).toBe("otorgado");
  });

  it("cuenta nueva: no recibe hasta cumplir la antigüedad mínima", async () => {
    const e = await nuevoEscenario();
    await crearCupon(e.lugares[0].id, 10);
    const recien = await nuevoUsuario({});
    await votar(recien, e);
    expect((await otorgar(recien, e.lugares[0].id)).resultado).toBe("cuenta_nueva");
    // Con la regla en 1 hora, una cuenta de 2 horas ya cumple.
    await ajustar({ cuenta_min_horas: 1 });
    const dosHoras = await nuevoUsuario({ antiguedadHoras: 2 });
    await votar(dosHoras, e);
    expect((await otorgar(dosHoras, e.lugares[0].id)).resultado).toBe("otorgado");
  });

  it("sin voto, con los cupones apagados, con datos inválidos o siendo responsable del lugar: no se entrega", async () => {
    const e = await nuevoEscenario();
    await crearCupon(e.lugares[0].id, 10);
    const sinVoto = await nuevoUsuario();
    expect((await otorgar(sinVoto, e.lugares[0].id)).resultado).toBe("sin_voto");
    expect((await otorgar(sinVoto, e.lugares[0].id, "no-es-hash")).resultado).toBe("datos_invalidos");

    const responsable = await nuevoUsuario();
    await votar(responsable, e);
    await sql.query("insert into public.lugar_responsables (lugar_id, usuario_id, rol) values ($1, $2, 'duenio')", [e.lugares[0].id, responsable.id]);
    expect((await otorgar(responsable, e.lugares[0].id)).resultado).toBe("responsable");

    const votante = await nuevoUsuario();
    await votar(votante, e);
    await ajustar({ cupones_activos: false });
    expect((await otorgar(votante, e.lugares[0].id)).resultado).toBe("apagado");
    const codigos = await sql.query("select count(*)::int as n from public.cupon_codigos where usuario_id = any($1)", [[sinVoto.id, responsable.id, votante.id]]);
    expect(codigos.rows[0].n).toBe(0);
  });

  it("un cupón vencido o aún no iniciado no se entrega", async () => {
    const e = await nuevoEscenario(2);
    const futuro = await sql.query<{ id: string }>(
      `insert into public.cupones (lugar_id, titulo, condiciones, desde, hasta, canje_hasta, tope, estado, pedido_por)
       values ($1, 'Cupón futuro', 'Condiciones de prueba para el cupón.', now() + interval '1 day', now() + interval '30 days', now() + interval '60 days', 5, 'activo', 'prueba') returning id`,
      [e.lugares[0].id],
    );
    expect(futuro.rows).toHaveLength(1);
    const ana = await nuevoUsuario();
    await votar(ana, e);
    expect((await otorgar(ana, e.lugares[0].id)).resultado).toBe("fuera_de_vigencia");
    expect((await otorgar(ana, e.lugares[1].id)).resultado).toBe("sin_cupon");
  });

  describe("canje", () => {
    it("el responsable de OTRO lugar no puede canjear; el del lugar sí, una sola vez", async () => {
      const e = await nuevoEscenario(2);
      const [lugar, ajeno] = e.lugares;
      await crearCupon(lugar.id, 10);
      const cliente = await nuevoUsuario();
      await votar(cliente, e, 0);
      const { codigo } = await otorgar(cliente, lugar.id);
      expect(codigo).toBeDefined();

      const responsableAjeno = await nuevoUsuario();
      await sql.query("insert into public.lugar_responsables (lugar_id, usuario_id, rol) values ($1, $2, 'duenio')", [ajeno.id, responsableAjeno.id]);
      // Canjear en el lugar que no es suyo, o intentar con el lugar ajeno el código de otro.
      expect((await canjear(codigo as string, lugar.id, responsableAjeno)).resultado).toBe("no_responsable");
      expect((await canjear(codigo as string, ajeno.id, responsableAjeno)).resultado).toBe("no_existe");
      // Una persona común tampoco.
      expect((await canjear(codigo as string, lugar.id, cliente)).resultado).toBe("no_responsable");
      const intacto = await sql.query("select estado from public.cupon_codigos where codigo = $1", [codigo]);
      expect(intacto.rows[0].estado).toBe("vigente");

      const responsable = await nuevoUsuario();
      await sql.query("insert into public.lugar_responsables (lugar_id, usuario_id, rol) values ($1, $2, 'encargado')", [lugar.id, responsable.id]);
      // Acepta el código escrito como lo dicta la persona.
      const formateado = `pe-${(codigo as string).slice(0, 4)} ${(codigo as string).slice(4)}`;
      expect((await canjear(formateado, lugar.id, responsable)).resultado).toBe("ok");
      expect((await canjear(codigo as string, lugar.id, responsable)).resultado).toBe("ya_usado");
    });

    it("dos canjes simultáneos del mismo código: uno solo gana", async () => {
      const e = await nuevoEscenario();
      const lugar = e.lugares[0];
      await crearCupon(lugar.id, 10);
      const cliente = await nuevoUsuario();
      await votar(cliente, e);
      const { codigo } = await otorgar(cliente, lugar.id);
      const [a, b] = [await nuevoUsuario(), await nuevoUsuario()];
      for (const r of [a, b]) await sql.query("insert into public.lugar_responsables (lugar_id, usuario_id, rol) values ($1, $2, 'encargado')", [lugar.id, r.id]);
      const resultados = await Promise.all([canjear(codigo as string, lugar.id, a), canjear(codigo as string, lugar.id, b)]);
      expect(resultados.map((r) => r.resultado).sort()).toEqual(["ok", "ya_usado"]);
    });

    it("un código inexistente o mal formado no revela nada", async () => {
      const e = await nuevoEscenario();
      const admin = await nuevoUsuario({ rol: "admin" });
      for (const codigo of ["AAAAAAAA", "x", "", "ABCDEFG0"]) {
        expect((await canjear(codigo, e.lugares[0].id, admin)).resultado).toBe("no_existe");
      }
    });

    it("un voto anulado suspende el código y restaurarlo lo reactiva; no se canjea suspendido", async () => {
      const e = await nuevoEscenario();
      const lugar = e.lugares[0];
      await crearCupon(lugar.id, 10);
      const cliente = await nuevoUsuario();
      await votar(cliente, e);
      const { codigo } = await otorgar(cliente, lugar.id);
      const admin = await nuevoUsuario({ rol: "admin" });

      await sql.query("update public.votos set anulado = true where usuario_id = $1 and categoria_id = $2", [cliente.id, e.categoriaId]);
      expect((await canjear(codigo as string, lugar.id, admin)).resultado).toBe("suspendido");
      await sql.query("update public.votos set anulado = false where usuario_id = $1 and categoria_id = $2", [cliente.id, e.categoriaId]);
      expect((await canjear(codigo as string, lugar.id, admin)).resultado).toBe("ok");
    });

    it("un código usado no se reactiva por restaurar un voto, y un admin sí puede canjear", async () => {
      const e = await nuevoEscenario();
      const lugar = e.lugares[0];
      await crearCupon(lugar.id, 10);
      const cliente = await nuevoUsuario();
      await votar(cliente, e);
      const { codigo } = await otorgar(cliente, lugar.id);
      const admin = await nuevoUsuario({ rol: "admin" });
      expect((await canjear(codigo as string, lugar.id, admin)).resultado).toBe("ok");
      await sql.query("update public.votos set anulado = true where usuario_id = $1 and categoria_id = $2", [cliente.id, e.categoriaId]);
      await sql.query("update public.votos set anulado = false where usuario_id = $1 and categoria_id = $2", [cliente.id, e.categoriaId]);
      const fila = await sql.query("select estado from public.cupon_codigos where codigo = $1", [codigo]);
      expect(fila.rows[0].estado).toBe("usado");
    });
  });
});
