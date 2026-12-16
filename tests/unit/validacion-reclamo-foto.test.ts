import { describe, expect, it } from "vitest";
import { esquemaCambiosDueno, esquemaReclamo, normalizarHorarios, problemaDeHorarios } from "@/lib/validacion/reclamo";
import { PESO_MAX_SUBIDA, esquemaPreparar, esquemaRegistrar } from "@/lib/validacion/foto";

const LUGAR = "3f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b";
const SHA = "a".repeat(64);

function mensajes(esquema: { safeParse: (x: unknown) => { success: boolean; error?: { issues: { message: string }[] } } }, entrada: unknown): string[] {
  const r = esquema.safeParse(entrada);
  return r.success ? [] : (r.error?.issues.map((i) => i.message) ?? []);
}

describe("esquemaReclamo", () => {
  const base = { lugarId: LUGAR, relacion: "duenio", mensaje: "Soy el dueño desde 2015, puedo mostrar la habilitación.", contacto: "343 4567890" };

  it("acepta teléfono o correo como contacto", () => {
    expect(mensajes(esquemaReclamo, base)).toEqual([]);
    expect(mensajes(esquemaReclamo, { ...base, contacto: "dueno@bodegon.com.ar" })).toEqual([]);
  });
  it("rechaza un contacto que no es ni teléfono ni correo", () => {
    expect(mensajes(esquemaReclamo, { ...base, contacto: "llamame luego" })).toContain("Escribí un teléfono con característica (ej: 343 4567890) o un correo válido.");
    expect(mensajes(esquemaReclamo, { ...base, contacto: "123456" })).toContain("Escribí un teléfono con característica (ej: 343 4567890) o un correo válido.");
    expect(mensajes(esquemaReclamo, { ...base, contacto: "abc" })).toContain("Dejanos un teléfono o un correo para verificarte.");
  });
  it("relación, mensaje y lugar con mensajes en español", () => {
    expect(mensajes(esquemaReclamo, { ...base, relacion: "vecino" })).toContain("Elegí tu relación con el lugar.");
    expect(mensajes(esquemaReclamo, { ...base, mensaje: "hola" })).toContain("Contanos un poco más (al menos 10 caracteres).");
    expect(mensajes(esquemaReclamo, { ...base, mensaje: "x".repeat(1001) })).toContain("Máximo 1000 caracteres.");
    expect(mensajes(esquemaReclamo, { ...base, lugarId: "no" })).toContain("Lugar inválido.");
  });
  it("la prueba es opcional y vacía cuenta como ausente", () => {
    expect(esquemaReclamo.parse({ ...base, prueba: "   " }).prueba).toBeUndefined();
    expect(mensajes(esquemaReclamo, { ...base, prueba: "x".repeat(501) })).toContain("Máximo 500 caracteres.");
  });
});

describe("problemaDeHorarios", () => {
  it("sin choques devuelve null; dos tramos que solo se tocan no se pisan", () => {
    expect(problemaDeHorarios([{ dia: 1, abre: "09:00", cierra: "13:00" }, { dia: 1, abre: "13:00", cierra: "18:00" }])).toBeNull();
    expect(problemaDeHorarios([{ dia: 1, abre: "09:00", cierra: "13:00" }, { dia: 2, abre: "09:00", cierra: "13:00" }])).toBeNull();
  });
  it("detecta tramos que se pisan o están repetidos", () => {
    expect(problemaDeHorarios([{ dia: 1, abre: "09:00", cierra: "13:00" }, { dia: 1, abre: "12:00", cierra: "18:00" }])).toContain("Hay horarios que se pisan el lunes");
    expect(problemaDeHorarios([{ dia: 3, abre: "09:00", cierra: "13:00" }, { dia: 3, abre: "09:00", cierra: "13:00" }])).toContain("miércoles");
  });
  it("un tramo que cruza la medianoche choca con el del día siguiente", () => {
    expect(problemaDeHorarios([{ dia: 1, abre: "20:00", cierra: "02:00" }, { dia: 2, abre: "01:00", cierra: "05:00" }])).not.toBeNull();
    expect(problemaDeHorarios([{ dia: 1, abre: "20:00", cierra: "02:00" }, { dia: 2, abre: "02:00", cierra: "05:00" }])).toBeNull();
  });
  it("de sábado a domingo también (da la vuelta a la semana)", () => {
    expect(problemaDeHorarios([{ dia: 6, abre: "22:00", cierra: "03:00" }, { dia: 0, abre: "02:00", cierra: "06:00" }])).toContain("domingo");
    expect(problemaDeHorarios([{ dia: 6, abre: "22:00", cierra: "03:00" }, { dia: 0, abre: "03:00", cierra: "06:00" }])).toBeNull();
  });
});

describe("esquemaCambiosDueno", () => {
  it("acepta cambios parciales y normaliza", () => {
    const r = esquemaCambiosDueno.parse({ whatsapp: "+54 9 343 400-0000", instagram: "@bodegon", web: "bodegon.com.ar" });
    expect(r).toEqual({ whatsapp: "5493434000000", instagram: "bodegon", web: "https://bodegon.com.ar/" });
  });
  it("no deja cambiar nada fuera de la lista", () => {
    expect(mensajes(esquemaCambiosDueno, { nombre: "Otro" })).not.toEqual([]);
  });
  it("no acepta web http ni con usuario y clave", () => {
    const msg = "La web tiene que ser un link válido, por ejemplo https://ejemplo.com.";
    expect(mensajes(esquemaCambiosDueno, { web: "http://bodegon.com.ar" })).toContain(msg);
    expect(mensajes(esquemaCambiosDueno, { web: "https://user:pass@bodegon.com.ar" })).toContain(msg);
  });
  it("WhatsApp: un link no es un número", () => {
    expect(mensajes(esquemaCambiosDueno, { whatsapp: "https://wa.me/549343" })).toContain("En WhatsApp poné solo el número, no un link.");
  });
  it("horarios: hora inválida, tramo vacío y solapes", () => {
    expect(mensajes(esquemaCambiosDueno, { horarios: [{ dia: 1, abre: "25:00", cierra: "10:00" }] })).toContain("Hora de apertura inválida (HH:MM, ej: 09:00).");
    expect(mensajes(esquemaCambiosDueno, { horarios: [{ dia: 1, abre: "10:00", cierra: "10:00" }] })).toContain("La hora de apertura y la de cierre no pueden ser iguales.");
    expect(mensajes(esquemaCambiosDueno, { horarios: [{ dia: 1, abre: "09:00", cierra: "13:00" }, { dia: 1, abre: "12:00", cierra: "14:00" }] }).join(" ")).toContain("se pisan");
    expect(mensajes(esquemaCambiosDueno, { horarios: Array.from({ length: 15 }, (_, i) => ({ dia: i % 7, abre: "09:00", cierra: "10:00" })) })).toContain("Máximo 14 tramos de horario.");
  });
});

describe("normalizarHorarios", () => {
  it("ordena y saca repetidos", () => {
    const r = normalizarHorarios([
      { dia: 2, abre: "09:00", cierra: "10:00" },
      { dia: 1, abre: "18:00", cierra: "20:00" },
      { dia: 1, abre: "09:00", cierra: "10:00" },
      { dia: 2, abre: "09:00", cierra: "10:00" },
    ]);
    expect(r.map((t) => `${t.dia}|${t.abre}`)).toEqual(["1|09:00", "1|18:00", "2|09:00"]);
  });
});

describe("validación de fotos", () => {
  const prep = { lugarId: LUGAR, tipo: "image/webp", pesoBytes: 120_000, sha256: SHA };
  it("acepta webp o jpeg dentro del tope", () => {
    expect(mensajes(esquemaPreparar, prep)).toEqual([]);
    expect(mensajes(esquemaPreparar, { ...prep, tipo: "image/jpeg", pesoBytes: PESO_MAX_SUBIDA })).toEqual([]);
  });
  it("rechaza otros formatos, peso excedido o vacío y hashes mal formados", () => {
    expect(mensajes(esquemaPreparar, { ...prep, tipo: "image/png" })).not.toEqual([]);
    expect(mensajes(esquemaPreparar, { ...prep, tipo: "image/svg+xml" })).not.toEqual([]);
    expect(mensajes(esquemaPreparar, { ...prep, pesoBytes: PESO_MAX_SUBIDA + 1 })).not.toEqual([]);
    expect(mensajes(esquemaPreparar, { ...prep, pesoBytes: 0 })).not.toEqual([]);
    expect(mensajes(esquemaPreparar, { ...prep, sha256: "ZZ" })).not.toEqual([]);
    expect(mensajes(esquemaPreparar, { ...prep, lugarId: "x" })).not.toEqual([]);
  });
  it("registrar: ruta acotada, medidas positivas", () => {
    expect(mensajes(esquemaRegistrar, { ruta: "u/f.webp", ancho: 1280, alto: 720, sha256: SHA })).toEqual([]);
    expect(mensajes(esquemaRegistrar, { ruta: "r".repeat(201), sha256: SHA })).not.toEqual([]);
    expect(mensajes(esquemaRegistrar, { ruta: "u/f.webp", ancho: 0, sha256: SHA })).not.toEqual([]);
    expect(mensajes(esquemaRegistrar, { ruta: "u/f.webp", ancho: 10001, sha256: SHA })).not.toEqual([]);
  });
});
