import { describe, expect, it } from "vitest";
import { erroresPorCampo, esquemaPropuesta, limpiar } from "@/lib/validacion/propuesta";

const CAT = "3f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b";
// Igual que el formulario (HojaPropuesta): sin mapa marcado manda lat y lng en null, nunca los omite.
const base = { nombre: "El Bodegón del Puerto", categoriaIds: [CAT], barrio: "Centro", direccion: "Urquiza 123", lat: null, lng: null };

function errores(entrada: unknown): Record<string, string> {
  const r = esquemaPropuesta.safeParse(entrada);
  return r.success ? {} : erroresPorCampo(r.error);
}

describe("esquemaPropuesta", () => {
  it("acepta lo mínimo: nombre, categoría, barrio y dirección", () => {
    const r = esquemaPropuesta.parse(base);
    expect(r).toMatchObject({ nombre: "El Bodegón del Puerto", barrio: "Centro", direccion: "Urquiza 123" });
    expect(r.web).toBeUndefined();
  });

  it("pide nombre, categoría y barrio, en español", () => {
    expect(errores({ ...base, nombre: " " }).nombre).toBe("Escribí el nombre del lugar.");
    expect(errores({ ...base, categoriaIds: [] }).categoriaIds).toBe("Elegí al menos una categoría.");
    expect(errores({ ...base, barrio: "" }).barrio).toBe("Contanos en qué zona queda.");
    expect(errores({ ...base, categoriaIds: ["x"] }).categoriaIds).toBe("Hay una categoría inválida.");
  });

  it("hasta 3 categorías, sin repetir", () => {
    const otras = ["1f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b", "2f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b", "4f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b"];
    expect(errores({ ...base, categoriaIds: [CAT, ...otras] }).categoriaIds).toBe("Elegí hasta 3 categorías.");
    expect(esquemaPropuesta.parse({ ...base, categoriaIds: [CAT, CAT] }).categoriaIds).toEqual([CAT]);
  });

  describe("ubicación", () => {
    const sinDireccion = { nombre: base.nombre, categoriaIds: base.categoriaIds, barrio: base.barrio, lat: null, lng: null };
    it("sin mapa ni dirección no se puede enviar", () => {
      expect(errores(sinDireccion).ubicacion).toBe("Marcá el lugar en el mapa o escribí la dirección.");
    });
    it("con mapa y sin dirección alcanza", () => {
      expect(errores({ ...sinDireccion, lat: -31.73, lng: -60.52 })).toEqual({});
    });
    it("latitud sin longitud: pide marcar de nuevo", () => {
      expect(errores({ ...base, lat: -31.73, lng: null }).ubicacion).toBe("Marcá la ubicación en el mapa de nuevo.");
    });
    it("fuera de Paraná se rechaza", () => {
      expect(errores({ ...base, lat: -34.6, lng: -58.4 }).ubicacion).toBe("La ubicación tiene que estar en Paraná.");
      expect(errores({ ...base, lat: Number.NaN, lng: -60.5 })).toHaveProperty("lat");
    });
  });

  describe("contacto", () => {
    it("web: agrega https:// y exige un dominio", () => {
      expect(esquemaPropuesta.parse({ ...base, web: "ejemplo.com.ar" }).web).toBe("https://ejemplo.com.ar/");
      // Hoy el mensaje de estos tres campos opcionales llega como "Invalid input" (el union de zod 4 lo tapa): se prueba el rechazo, no el texto.
      expect(errores({ ...base, web: "no es una web" })).toHaveProperty("web");
      expect(errores({ ...base, web: "https://localhost" })).toHaveProperty("web");
    });
    it("instagram: acepta @usuario, usuario o el link", () => {
      for (const v of ["@bodegon", "bodegon", "https://www.instagram.com/bodegon/?hl=es"]) {
        expect(esquemaPropuesta.parse({ ...base, instagram: v }).instagram).toBe("bodegon");
      }
      expect(errores({ ...base, instagram: "con espacios" })).toHaveProperty("instagram");
    });
    it("whatsapp: solo dígitos, entre 8 y 15", () => {
      expect(esquemaPropuesta.parse({ ...base, whatsapp: "+54 9 343 400-0000" }).whatsapp).toBe("5493434000000");
      expect(errores({ ...base, whatsapp: "123" })).toHaveProperty("whatsapp");
    });
    it("teléfono inválido", () => {
      expect(errores({ ...base, telefono: "abc" }).telefono).toBe("Teléfono inválido. Usá solo números, espacios y guiones.");
      expect(esquemaPropuesta.parse({ ...base, telefono: "0343 4567890" }).telefono).toBe("0343 4567890");
    });
    it("los campos opcionales vacíos cuentan como ausentes", () => {
      const r = esquemaPropuesta.parse({ ...base, web: "  ", instagram: "", whatsapp: null, telefono: "" });
      expect(r.web).toBeUndefined();
      expect(r.instagram).toBeUndefined();
      expect(r.whatsapp).toBeUndefined();
      expect(r.telefono).toBeUndefined();
    });
    it("la descripción, si se manda, tiene que ser de verdad una descripción", () => {
      expect(errores({ ...base, descripcion: "corta" })).toHaveProperty("descripcion");
      expect(errores({ ...base, descripcion: "Una parrilla familiar frente al río, con cocina casera." })).toEqual({});
    });
  });

  it("limpiar saca control y colapsa espacios", () => {
    expect(limpiar("  a\u0000  b\t c ")).toBe("a b c");
  });
});
