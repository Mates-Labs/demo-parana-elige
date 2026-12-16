import { describe, expect, it } from "vitest";
import { ordenarPuestos } from "@/lib/ranking-orden";
import { abreviarNombre, normalizar } from "@/lib/texto";
import { rutaSegura } from "@/lib/rutas";

const p = (nombre: string, votos: number) => ({ lugar: { nombre }, votos });

describe("ordenarPuestos", () => {
  it("ordena por votos y, ante empate, alfabéticamente (con acentos del español)", () => {
    const r = ordenarPuestos([p("Zeta", 5), p("Árbol", 5), p("Beta", 9), p("Ñandú", 5)]);
    expect(r.map((x) => x.lugar.nombre)).toEqual(["Beta", "Árbol", "Ñandú", "Zeta"]);
  });

  it("los empates comparten puesto y el siguiente se saltea (1, 2, 2, 4)", () => {
    const r = ordenarPuestos([p("A", 10), p("B", 7), p("C", 7), p("D", 1)]);
    expect(r.map((x) => x.posicion)).toEqual([1, 2, 2, 4]);
  });

  it("calcula el porcentaje sobre el total y no divide por cero", () => {
    expect(ordenarPuestos([p("A", 3), p("B", 1)]).map((x) => x.porcentaje)).toEqual([75, 25]);
    const sinVotos = ordenarPuestos([p("B", 0), p("A", 0)]);
    expect(sinVotos.map((x) => x.porcentaje)).toEqual([0, 0]);
    expect(sinVotos.map((x) => [x.lugar.nombre, x.posicion])).toEqual([["A", 1], ["B", 1]]);
  });

  it("no modifica la lista recibida", () => {
    const original = [p("B", 1), p("A", 2)];
    ordenarPuestos(original);
    expect(original.map((x) => x.lugar.nombre)).toEqual(["B", "A"]);
  });

  it("devuelve lo mismo si el voto llega en otro orden (determinista)", () => {
    const a = ordenarPuestos([p("C", 4), p("A", 4), p("B", 9)]).map((x) => x.lugar.nombre);
    const b = ordenarPuestos([p("B", 9), p("A", 4), p("C", 4)]).map((x) => x.lugar.nombre);
    expect(a).toEqual(b);
  });
});

describe("texto", () => {
  it("normalizar: minúsculas, sin acentos, recortado", () => {
    expect(normalizar("  Café ÑANDÚ ")).toBe("cafe nandu");
  });
  it("abreviarNombre: nunca el nombre completo", () => {
    expect(abreviarNombre("Pedro Rouge")).toBe("Pedro R.");
    expect(abreviarNombre("ana maría de la cruz")).toBe("ana C.");
    expect(abreviarNombre("Pedro")).toBe("Pedro");
    expect(abreviarNombre("  Pedro    Rouge  ")).toBe("Pedro R.");
  });
  it("abreviarNombre: un correo o un nombre vacío se muestran como Vecino/a", () => {
    expect(abreviarNombre("juan@correo.com")).toBe("Vecino/a");
    expect(abreviarNombre("   ")).toBe("Vecino/a");
  });
});

describe("rutaSegura (anti open redirect)", () => {
  it("deja pasar rutas internas con su query", () => {
    expect(rutaSegura("/ranking/pizzerias?x=1#a")).toBe("/ranking/pizzerias?x=1#a");
    expect(rutaSegura("/")).toBe("/");
  });
  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "http://evil.com/x", "javascript:alert(1)", "evil.com", "", null, undefined])(
    "rechaza %j",
    (entrada) => {
      expect(rutaSegura(entrada)).toBe("/");
      expect(rutaSegura(entrada, "/mi-cuenta")).toBe("/mi-cuenta");
    },
  );
});
