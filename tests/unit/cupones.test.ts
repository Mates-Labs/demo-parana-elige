import { describe, expect, it } from "vitest";
import {
  ALFABETO_CODIGO,
  LARGO_CODIGO,
  cuponSeEntrega,
  estadoVisibleCodigo,
  formatearCodigo,
  normalizarCodigo,
  normalizarCorreo,
} from "@/lib/cupones";

describe("alfabeto del código", () => {
  it("tiene 32 símbolos únicos, sin 0, O, 1 ni I: 8 caracteres = 40 bits", () => {
    expect(ALFABETO_CODIGO).toHaveLength(32);
    expect(new Set(ALFABETO_CODIGO).size).toBe(32);
    for (const ambiguo of ["0", "O", "1", "I"]) expect(ALFABETO_CODIGO).not.toContain(ambiguo);
    expect(LARGO_CODIGO * Math.log2(ALFABETO_CODIGO.length)).toBe(40);
  });
});

describe("formatearCodigo", () => {
  it("agrupa en PE-XXXX-XXXX", () => {
    expect(formatearCodigo("ABCDEFGH")).toBe("PE-ABCD-EFGH");
  });
  it("si no tiene el formato esperado lo devuelve tal cual", () => {
    for (const raro of ["abcdefgh", "ABCDEFG", "ABCDEFG0", "ABCDEFGHJ", ""]) expect(formatearCodigo(raro)).toBe(raro);
  });
});

describe("normalizarCodigo", () => {
  it.each(["ABCDEFGH", "abcdefgh", "ABCD-EFGH", "pe-abcd efgh", "PE-ABCD-EFGH", "  PEABCDEFGH  "])("acepta %j", (entrada) => {
    expect(normalizarCodigo(entrada)).toBe("ABCDEFGH");
  });
  it("un código que empieza con las letras PE no se confunde con el prefijo", () => {
    expect(normalizarCodigo("PEABCDEF")).toBe("PEABCDEF");
    expect(normalizarCodigo("PE-PEABCDEF")).toBe("PEABCDEF");
  });
  it.each(["ABCDEFG", "ABCDEFGHJ", "ABCDEFG0", "ABCDEFGI", "ABCDEFG1", "ABCDEFGO", "", "----"])("rechaza %j", (entrada) => {
    expect(normalizarCodigo(entrada)).toBeNull();
  });
  it("rechaza lo que no es texto y lo excesivamente largo", () => {
    for (const x of [null, undefined, 12345678, {}, ["ABCDEFGH"]]) expect(normalizarCodigo(x)).toBeNull();
    expect(normalizarCodigo("A".repeat(41))).toBeNull();
  });
});

describe("normalizarCorreo", () => {
  it("minúsculas y sin espacios", () => {
    expect(normalizarCorreo("  Ana@Empresa.COM.ar ")).toBe("ana@empresa.com.ar");
  });
  it("en Gmail se ignoran los puntos y el +etiqueta: es la misma cuenta", () => {
    const base = "juanperez@gmail.com";
    for (const variante of ["juan.perez@gmail.com", "Juan.Perez+cupon@Gmail.com", "j.u.a.n.p.e.r.e.z+a+b@gmail.com", "juanperez@googlemail.com"]) {
      expect(normalizarCorreo(variante)).toBe(base);
    }
  });
  it("en otros dominios los puntos y el + sí cuentan", () => {
    expect(normalizarCorreo("a.b+c@empresa.com")).toBe("a.b+c@empresa.com");
    expect(normalizarCorreo("ab@empresa.com")).not.toBe(normalizarCorreo("a.b@empresa.com"));
  });
  it.each(["sin-arroba", "a@b", "a b@c.com", "+x@gmail.com", "a@b@c.com", "@gmail.com", "x@", ""])("devuelve null para %j", (entrada) => {
    expect(normalizarCorreo(entrada)).toBeNull();
  });
  it("devuelve null si no es texto", () => {
    for (const x of [null, undefined, 5, {}]) expect(normalizarCorreo(x)).toBeNull();
  });
});

describe("estadoVisibleCodigo", () => {
  const canje = "2026-12-31T23:59:59.000Z";
  it("un vigente cuya fecha de canje pasó figura como vencido", () => {
    expect(estadoVisibleCodigo("vigente", canje, new Date("2027-01-01T00:00:00Z"))).toBe("vencido");
  });
  it("un vigente dentro de plazo sigue vigente, incluso en el último instante", () => {
    expect(estadoVisibleCodigo("vigente", canje, new Date("2026-12-01T00:00:00Z"))).toBe("vigente");
    expect(estadoVisibleCodigo("vigente", canje, new Date(canje))).toBe("vigente");
  });
  it("los demás estados no cambian aunque pase la fecha", () => {
    const tarde = new Date("2030-01-01T00:00:00Z");
    for (const e of ["usado", "suspendido", "anulado"] as const) expect(estadoVisibleCodigo(e, canje, tarde)).toBe(e);
  });
  it("acepta la fecha como Date", () => {
    expect(estadoVisibleCodigo("vigente", new Date(canje), new Date("2027-01-01T00:00:00Z"))).toBe("vencido");
  });
});

describe("cuponSeEntrega", () => {
  const c = { desde: "2026-12-01T00:00:00Z", hasta: "2026-12-31T00:00:00Z", restantes: 5 };
  it("entrega dentro de la ventana con stock", () => {
    expect(cuponSeEntrega(c, new Date("2026-12-15T00:00:00Z"))).toBe(true);
  });
  it("desde es inclusivo y hasta es exclusivo", () => {
    expect(cuponSeEntrega(c, new Date(c.desde))).toBe(true);
    expect(cuponSeEntrega(c, new Date("2026-11-30T23:59:59Z"))).toBe(false);
    expect(cuponSeEntrega(c, new Date(c.hasta))).toBe(false);
  });
  it("sin stock no se entrega", () => {
    expect(cuponSeEntrega({ ...c, restantes: 0 }, new Date("2026-12-15T00:00:00Z"))).toBe(false);
  });
});
