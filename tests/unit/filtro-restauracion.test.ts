import { describe, expect, it } from "vitest";
import { ACCIONES_BAJA, filtrarCuentasEliminadas, idsEliminadosEnAuditoria } from "../../scripts/filtrar-cuentas-eliminadas.mjs";

// Respaldo mínimo: una cuenta eliminada (BAJA) y una activa (VIVA).
const BAJA = "00000000-0000-4000-8000-0000000000b1";
const VIVA = "00000000-0000-4000-8000-0000000000a1";
const L_PROPIO = "10000000-0000-4000-8000-000000000001"; // propuesto por BAJA, pendiente
const L_APROBADO = "10000000-0000-4000-8000-000000000002"; // propuesto por BAJA pero ya aprobado
const L_UNICO_RESP = "10000000-0000-4000-8000-000000000003"; // verificado solo por BAJA
const L_DOS_RESP = "10000000-0000-4000-8000-000000000004"; // verificado por BAJA y VIVA

const T = "20000000-0000-4000-8000-000000000001";
const C = "30000000-0000-4000-8000-000000000001";

function respaldo() {
  return {
    perfiles: { clave: "id", filas: [{ id: BAJA }, { id: VIVA }] },
    lugares: {
      clave: "id",
      filas: [
        { id: L_PROPIO, propuesto_por: BAJA, estado: "pendiente", revisado_por: null },
        { id: L_APROBADO, propuesto_por: BAJA, estado: "aprobado", revisado_por: VIVA },
        { id: L_UNICO_RESP, propuesto_por: VIVA, estado: "aprobado", verificado_en: "2026-01-01", verificado_por_rol: "duenio" },
        { id: L_DOS_RESP, propuesto_por: VIVA, estado: "aprobado", verificado_en: "2026-01-01", verificado_por_rol: "duenio" },
      ],
    },
    lugar_categorias: { clave: "lugar_id,categoria_id", filas: [{ lugar_id: L_PROPIO, categoria_id: C, propuesto_por: BAJA, estado: "pendiente" }, { lugar_id: L_APROBADO, categoria_id: C, propuesto_por: BAJA, estado: "aprobado" }] },
    horarios_lugar: { clave: "id", filas: [{ id: 1, lugar_id: L_PROPIO }, { id: 2, lugar_id: L_APROBADO }] },
    guardados: { clave: "usuario_id,lugar_id", filas: [{ usuario_id: BAJA, lugar_id: L_APROBADO }, { usuario_id: VIVA, lugar_id: L_APROBADO }, { usuario_id: VIVA, lugar_id: L_PROPIO }] },
    lugar_responsables: {
      clave: "lugar_id,usuario_id",
      filas: [
        { lugar_id: L_UNICO_RESP, usuario_id: BAJA, aprobado_por: VIVA },
        { lugar_id: L_DOS_RESP, usuario_id: BAJA, aprobado_por: VIVA },
        { lugar_id: L_DOS_RESP, usuario_id: VIVA, aprobado_por: BAJA },
      ],
    },
    fotos: { clave: "id", filas: [{ id: "f1", lugar_id: L_APROBADO, subida_por: BAJA }, { id: "f2", lugar_id: L_APROBADO, subida_por: VIVA, revisado_por: BAJA }] },
    votos: {
      clave: "id",
      filas: [
        { id: "v1", usuario_id: BAJA, lugar_id: L_APROBADO, temporada_id: T, categoria_id: C, anulado: false },
        { id: "v2", usuario_id: BAJA, lugar_id: L_APROBADO, temporada_id: T, categoria_id: C, anulado: true },
        { id: "v3", usuario_id: VIVA, lugar_id: L_APROBADO, temporada_id: T, categoria_id: C, anulado: false },
      ],
    },
    conteo_votos: { clave: "temporada_id,categoria_id,lugar_id", filas: [{ temporada_id: T, categoria_id: C, lugar_id: L_APROBADO, votos: 2 }, { temporada_id: T, categoria_id: C, lugar_id: L_PROPIO, votos: 0 }] },
    resenas: { clave: "id", filas: [{ id: "r1", usuario_id: BAJA, lugar_id: L_APROBADO }, { id: "r2", usuario_id: VIVA, lugar_id: L_APROBADO, respuesta_por: BAJA }] },
    reportes: {
      clave: "id",
      filas: [
        { id: "p1", objetivo_id: "r1", usuario_id: VIVA },
        { id: "p2", objetivo_id: "r2", usuario_id: BAJA, detalle: "texto libre", revisado_por: BAJA },
      ],
    },
    solicitudes_lugar: { clave: "id", filas: [{ id: "s1", usuario_id: BAJA, lugar_id: L_APROBADO }, { id: "s2", usuario_id: VIVA, lugar_id: L_APROBADO, resuelto_por: BAJA }] },
    anulaciones_votos: { clave: "id", filas: [{ id: "a1", creado_por: BAJA, revertida_por: VIVA }] },
    cupones: { clave: "id", filas: [{ id: "q1", lugar_id: L_APROBADO, creado_por: BAJA }, { id: "q2", lugar_id: L_PROPIO, creado_por: VIVA }] },
    cupon_codigos: {
      clave: "id",
      filas: [
        { id: "c1", cupon_id: "q1", usuario_id: BAJA, voto_id: "v1", estado: "vigente" },
        { id: "c2", cupon_id: "q1", usuario_id: BAJA, voto_id: "v2", estado: "usado", usado_por: BAJA },
        { id: "c3", cupon_id: "q1", usuario_id: VIVA, voto_id: "v3", estado: "vigente" },
        { id: "c4", cupon_id: "q2", usuario_id: VIVA, voto_id: null, estado: "vigente" },
      ],
    },
  };
}

const ids = new Set([BAJA]);
const filas = (r: ReturnType<typeof filtrarCuentasEliminadas>, tabla: string) => (r.tablas as Record<string, { filas: Record<string, unknown>[] }>)[tabla].filas;
const idsDe = (r: ReturnType<typeof filtrarCuentasEliminadas>, tabla: string) => filas(r, tabla).map((f) => f.id);

describe("idsEliminadosEnAuditoria", () => {
  it("toma las bajas registradas, aunque haya otras acciones y filas sin entidad", () => {
    const r = idsEliminadosEnAuditoria([
      { accion: "cuenta.eliminar", entidad_id: BAJA },
      { accion: "cuenta.eliminar_datos", entidad_id: "x" },
      { accion: "lugar.aprobar", entidad_id: "y" },
      { accion: "cuenta.eliminar", entidad_id: null },
    ]);
    expect([...r].sort()).toEqual(["x", BAJA].sort());
    expect(ACCIONES_BAJA).toEqual(["cuenta.eliminar", "cuenta.eliminar_datos"]);
  });
  it("sin filas devuelve un conjunto vacío", () => {
    expect(idsEliminadosEnAuditoria(undefined).size).toBe(0);
  });
});

describe("filtrarCuentasEliminadas", () => {
  it("sin cuentas eliminadas no cambia nada", () => {
    const r = filtrarCuentasEliminadas(respaldo(), new Set());
    expect(r.omitidas).toEqual({});
    expect(r.tablas).toEqual(respaldo());
  });

  it("no reaparece el perfil ni sus votos, reseñas, guardados, fotos y solicitudes", () => {
    const r = filtrarCuentasEliminadas(respaldo(), ids);
    expect(idsDe(r, "perfiles")).toEqual([VIVA]);
    expect(idsDe(r, "votos")).toEqual(["v3"]);
    expect(idsDe(r, "resenas")).toEqual(["r2"]);
    expect(filas(r, "guardados").map((g) => g.usuario_id)).not.toContain(BAJA);
    expect(idsDe(r, "fotos")).toEqual(["f2"]);
    expect(idsDe(r, "solicitudes_lugar")).toEqual(["s2"]);
  });

  it("conteo_votos descuenta solo los votos no anulados de la cuenta eliminada", () => {
    const r = filtrarCuentasEliminadas(respaldo(), ids);
    const conteo = filas(r, "conteo_votos").find((f) => f.lugar_id === L_APROBADO);
    // El respaldo decía 2 (v1 de BAJA + v3 de VIVA; v2 está anulado y no cuenta): queda 1.
    expect(conteo?.votos).toBe(1);
  });

  it("un lugar pendiente propuesto por la cuenta se va con todo lo suyo; uno aprobado se queda sin autoría", () => {
    const r = filtrarCuentasEliminadas(respaldo(), ids);
    expect(idsDe(r, "lugares")).not.toContain(L_PROPIO);
    expect(filas(r, "lugar_categorias").map((f) => f.lugar_id)).toEqual([L_APROBADO]);
    expect(filas(r, "horarios_lugar").map((f) => f.lugar_id)).toEqual([L_APROBADO]);
    expect(filas(r, "conteo_votos").map((f) => f.lugar_id)).toEqual([L_APROBADO]);
    expect(filas(r, "guardados").map((f) => f.lugar_id)).toEqual([L_APROBADO]);
    const aprobado = filas(r, "lugares").find((l) => l.id === L_APROBADO);
    expect(aprobado).toMatchObject({ propuesto_por: null, revisado_por: VIVA });
  });

  it("si la única persona responsable se dio de baja, el lugar no vuelve verificado", () => {
    const r = filtrarCuentasEliminadas(respaldo(), ids);
    const lugares = filas(r, "lugares");
    expect(lugares.find((l) => l.id === L_UNICO_RESP)).toMatchObject({ verificado_en: null, verificado_por_rol: null });
    expect(lugares.find((l) => l.id === L_DOS_RESP)).toMatchObject({ verificado_en: "2026-01-01" });
    expect(filas(r, "lugar_responsables").map((f) => [f.lugar_id, f.usuario_id])).toEqual([[L_DOS_RESP, VIVA]]);
    // La referencia a quien aprobó se limpia.
    expect(filas(r, "lugar_responsables")[0].aprobado_por).toBeNull();
  });

  it("las referencias de autoría o revisión a la cuenta eliminada quedan en null, sin borrar la fila ajena", () => {
    const r = filtrarCuentasEliminadas(respaldo(), ids);
    expect(filas(r, "fotos")[0]).toMatchObject({ id: "f2", revisado_por: null });
    expect(filas(r, "resenas")[0]).toMatchObject({ id: "r2", respuesta_por: null });
    expect(filas(r, "solicitudes_lugar")[0]).toMatchObject({ id: "s2", resuelto_por: null });
    expect(filas(r, "anulaciones_votos")[0]).toMatchObject({ creado_por: null, revertida_por: VIVA });
  });

  it("reportes: se van los de reseñas o fotos borradas; el resto se anonimiza", () => {
    const r = filtrarCuentasEliminadas(respaldo(), ids);
    expect(idsDe(r, "reportes")).toEqual(["p2"]);
    expect(filas(r, "reportes")[0]).toMatchObject({ usuario_id: null, detalle: null, revisado_por: null });
  });

  it("cupones: sin dueño ni voto; el código usado queda usado y el vigente queda anulado", () => {
    const r = filtrarCuentasEliminadas(respaldo(), ids);
    const codigos = filas(r, "cupon_codigos");
    expect(codigos.find((c) => c.id === "c1")).toMatchObject({ usuario_id: null, voto_id: null, estado: "anulado" });
    expect(codigos.find((c) => c.id === "c2")).toMatchObject({ usuario_id: null, voto_id: null, estado: "usado", usado_por: null });
    expect(codigos.find((c) => c.id === "c3")).toMatchObject({ usuario_id: VIVA, estado: "vigente" });
    // El cupón de un lugar que no vuelve se va con sus códigos.
    expect(idsDe(r, "cupones")).toEqual(["q1"]);
    expect(filas(r, "cupones")[0].creado_por).toBeNull();
    expect(codigos.map((c) => c.id)).not.toContain("c4");
  });

  it("informa cuántas filas omitió por tabla", () => {
    const r = filtrarCuentasEliminadas(respaldo(), ids);
    expect(r.omitidas).toMatchObject({ perfiles: 1, votos: 2, resenas: 1, lugares: 1, fotos: 1, solicitudes_lugar: 1, cupones: 1, cupon_codigos: 1 });
  });

  it("no modifica el respaldo recibido", () => {
    const entrada = respaldo();
    const copia = structuredClone(entrada);
    filtrarCuentasEliminadas(entrada, ids);
    expect(entrada).toEqual(copia);
  });

  it("tolera un respaldo sin algunas tablas", () => {
    const r = filtrarCuentasEliminadas({ perfiles: { clave: "id", filas: [{ id: BAJA }, { id: VIVA }] } }, ids);
    expect(idsDe(r, "perfiles")).toEqual([VIVA]);
  });
});
