import { describe, expect, it } from "vitest";
import { huellaTextoResena, limpiarTextoResena, problemaDeTextoResena, esquemaResena } from "@/lib/validacion/resena";

const LUGAR = "3f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b";
const base = { lugarId: LUGAR, recomienda: true, texto: "Muy buena atención y rica comida, volvería." };

function mensajes(entrada: unknown): string[] {
  const r = esquemaResena.safeParse(entrada);
  return r.success ? [] : r.error.issues.map((i) => i.message);
}

describe("esquemaResena", () => {
  it("acepta una reseña correcta y devuelve el texto limpio", () => {
    const r = esquemaResena.parse({ ...base, texto: "  Muy\u200B buena   atención\r\n\r\n\r\n\r\ny rica comida  " });
    expect(r.texto).toBe("Muy buena atención\n\ny rica comida");
    expect(r.aspectos).toEqual([]);
  });

  it("texto corto: pide más", () => {
    expect(mensajes({ ...base, texto: "Rico" })).toContain("Contanos un poco más (al menos 10 caracteres).");
  });

  it("texto largo: máximo 500", () => {
    expect(mensajes({ ...base, texto: "a".repeat(501) })).toContain("Máximo 500 caracteres.");
    expect(mensajes({ ...base, texto: "a".repeat(500) })).toEqual([]);
  });

  it("lugar inválido y recomendación faltante, con mensajes en español", () => {
    expect(mensajes({ ...base, lugarId: "123" })).toContain("Lugar inválido.");
    expect(mensajes({ lugarId: LUGAR, texto: base.texto })).toContain("Elegí si lo recomendás o no.");
    expect(mensajes({ ...base, texto: undefined })).toContain("Escribí tu comentario.");
  });

  it("aspectos: sin repetidos, ordenados, hasta 3", () => {
    expect(esquemaResena.parse({ ...base, aspectos: ["precio", "atencion", "precio"] }).aspectos).toEqual(["atencion", "precio"]);
    expect(mensajes({ ...base, aspectos: ["precio", "atencion", "ambiente", "calidad"] })).toContain("Elegí hasta 3 aspectos.");
    expect(mensajes({ ...base, aspectos: ["inventado"] })).toContain("Hay un aspecto inválido.");
  });
});

describe("problemaDeTextoResena", () => {
  it("deja pasar un comentario normal", () => {
    expect(problemaDeTextoResena("Muy buena atención, la pizza llegó caliente. Volvería sin dudas.")).toBeNull();
    expect(problemaDeTextoResena("MUY BUENO")).toBeNull();
    expect(problemaDeTextoResena("Excelente.Como siempre, gracias")).toBeNull();
  });

  it.each([
    ["escribime a juan@correo.com para contarte", "Sacá el correo electrónico"],
    ["mirá https://sitio.com", "Sacá el enlace"],
    ["más info en www.sitio.com.ar", "Sacá el enlace"],
    ["pedí por wa.me/549343", "Sacá el enlace"],
    ["visitá milocal.com.ar que está bueno", "Sacá el enlace"],
    ["llamá al 343 456 7890 y reservá", "Sacá el teléfono"],
    ["mi número es 3434567890", "Sacá el teléfono"],
    ["rico" + "o".repeat(12), "demasiados caracteres iguales"],
    ["ESTE LUGAR ES EXCELENTE Y LA ATENCION IMPECABLE", "mayúsculas sostenidas"],
  ])("rechaza %j", (texto, fragmento) => {
    expect(problemaDeTextoResena(texto)).toContain(fragmento);
  });

  it("no se deja engañar por cifras de ancho completo", () => {
    expect(problemaDeTextoResena("llamame al ３４３４５６７８９０")).toContain("Sacá el teléfono");
  });
});

describe("limpiarTextoResena y huellaTextoResena", () => {
  it("saca invisibles y caracteres de control", () => {
    expect(limpiarTextoResena("a\u200Bb\u0000c\uFEFFd")).toBe("abcd");
  });
  it("la huella ignora tildes, signos y mayúsculas", () => {
    expect(huellaTextoResena("¡Excelente, ATENCIÓN!")).toBe("excelente atencion");
    expect(huellaTextoResena("excelente atencion")).toBe(huellaTextoResena("Excelente... atención"));
  });
});
