import { describe, expect, it } from "vitest";
import { esquemaAnulacion, esquemaCambioEstado, esquemaCupon, limpiarTextoCupon } from "@/lib/validacion/cupon";

const LUGAR = "3f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b";
const base = {
  lugarId: LUGAR,
  titulo: "Una gaseosa de regalo",
  condiciones: "Válido de lunes a jueves, una por mesa, presentando el código.",
  desde: "2026-12-01T00:00:00-03:00",
  hasta: "2026-12-31T00:00:00-03:00",
  canjeHasta: "2027-01-31T00:00:00-03:00",
  tope: 100,
  pedidoPor: "Marta, encargada, por WhatsApp el 28/11",
};

function mensajes(esquema: { safeParse: (x: unknown) => { success: boolean; error?: { issues: { message: string }[] } } }, entrada: unknown): string[] {
  const r = esquema.safeParse(entrada);
  return r.success ? [] : (r.error?.issues.map((i) => i.message) ?? []);
}

describe("esquemaCupon", () => {
  it("acepta un cupón correcto y deja las fechas en UTC", () => {
    const r = esquemaCupon.parse(base);
    expect(r.desde).toBe("2026-12-01T03:00:00.000Z");
    expect(r.tope).toBe(100);
  });

  it("título y condiciones: largo mínimo con mensajes en español", () => {
    expect(mensajes(esquemaCupon, { ...base, titulo: "Hola" })).toContain("El título debe tener al menos 5 caracteres.");
    expect(mensajes(esquemaCupon, { ...base, titulo: "x".repeat(81) })).toContain("El título admite hasta 80 caracteres.");
    expect(mensajes(esquemaCupon, { ...base, condiciones: "corto" })).toContain("Las condiciones deben tener al menos 20 caracteres.");
    expect(mensajes(esquemaCupon, { ...base, pedidoPor: "yo" })).toContain("Quién pidió el beneficio debe tener al menos 3 caracteres.");
  });

  it("tope: entero entre 1 y 500", () => {
    expect(mensajes(esquemaCupon, { ...base, tope: 0 })).toContain("El tope mínimo es 1.");
    expect(mensajes(esquemaCupon, { ...base, tope: 501 })).toContain("El tope máximo es 500.");
    expect(mensajes(esquemaCupon, { ...base, tope: 1.5 })).toContain("El tope tiene que ser un número entero.");
    expect(mensajes(esquemaCupon, { ...base, tope: "10" })).toContain("El tope tiene que ser un número.");
    expect(mensajes(esquemaCupon, { ...base, tope: 500 })).toEqual([]);
  });

  it("el orden de las fechas importa", () => {
    expect(mensajes(esquemaCupon, { ...base, hasta: base.desde })).toContain("La entrega tiene que terminar después de empezar.");
    expect(mensajes(esquemaCupon, { ...base, canjeHasta: "2026-12-15T00:00:00-03:00" })).toContain("El canje no puede terminar antes que la entrega.");
    expect(mensajes(esquemaCupon, { ...base, canjeHasta: "2028-02-01T00:00:00-03:00" })).toContain("El canje puede extenderse hasta un año después de la entrega.");
    expect(mensajes(esquemaCupon, { ...base, desde: "mañana" })).toContain("La fecha de inicio de la entrega no es válida.");
  });

  it("el lugar es obligatorio", () => {
    expect(mensajes(esquemaCupon, { ...base, lugarId: undefined })).toContain("Elegí el lugar.");
  });
});

describe("limpiarTextoCupon", () => {
  it("saca invisibles y control, colapsa espacios y líneas", () => {
    expect(limpiarTextoCupon("  a\u200B  b\r\n\r\n\r\n\r\nc\u0000 ")).toBe("a b\n\nc");
  });
});

describe("esquemaCambioEstado", () => {
  it("solo admite estados de gestión (no 'borrador')", () => {
    expect(mensajes(esquemaCambioEstado, { id: LUGAR, estado: "pausado" })).toEqual([]);
    expect(mensajes(esquemaCambioEstado, { id: LUGAR, estado: "borrador" })).not.toEqual([]);
  });
});

describe("esquemaAnulacion", () => {
  const ALERTA = "4f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b";
  it("deduplica los votos sin importar mayúsculas", () => {
    const r = esquemaAnulacion.parse({ alertaId: ALERTA, votoIds: [LUGAR, LUGAR.toUpperCase()], motivo: "Votos de una sola IP" });
    expect(r.votoIds).toEqual([LUGAR]);
  });
  it("pide al menos un voto y un motivo de 5 a 300 caracteres", () => {
    expect(mensajes(esquemaAnulacion, { alertaId: ALERTA, votoIds: [], motivo: "Votos de una sola IP" })).toContain("Elegí al menos un voto.");
    expect(mensajes(esquemaAnulacion, { alertaId: ALERTA, votoIds: [LUGAR], motivo: "no" })).toContain("El motivo debe tener al menos 5 caracteres.");
    expect(mensajes(esquemaAnulacion, { alertaId: ALERTA, votoIds: [LUGAR], motivo: "x".repeat(301) })).toContain("El motivo admite hasta 300 caracteres.");
    expect(mensajes(esquemaAnulacion, { alertaId: "x", votoIds: [LUGAR], motivo: "Motivo válido" })).toContain("Alerta inválida.");
  });
  it("un lote tiene un tope de 500 votos", () => {
    const ids = Array.from({ length: 501 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    expect(mensajes(esquemaAnulacion, { alertaId: ALERTA, votoIds: ids, motivo: "Motivo válido" })).toContain("Podés anular hasta 500 votos por vez.");
  });
});
