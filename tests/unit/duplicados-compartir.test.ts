import { describe, expect, it } from "vitest";
import { buscarCoincidencias, claveNombre, distanciaMetros, similitud, type LugarConocido } from "@/lib/duplicados";
import { textoCompartirLugar, textoCompartirRanking, urlCanonica, urlWhatsApp } from "@/lib/compartir";
import { URL_SITIO } from "@/lib/seo";

describe("claveNombre y similitud", () => {
  it("ignora tildes, signos, mayúsculas y artículos", () => {
    expect(claveNombre("El Bodegón del Puerto")).toBe("bodegon puerto");
    expect(claveNombre("¡La Casa de Té!")).toBe("casa te");
  });
  it("similitud: 1 si es igual, 0 si no comparten nada", () => {
    expect(similitud("pizza", "pizza")).toBe(1);
    expect(similitud("", "")).toBe(0);
    expect(similitud("abc", "xyz")).toBe(0);
    expect(similitud("bodegon", "bodegon puerto")).toBeGreaterThan(0.5);
  });
});

describe("distanciaMetros", () => {
  it("cero entre el mismo punto y ~111 km por grado de latitud", () => {
    expect(distanciaMetros(-31.73, -60.52, -31.73, -60.52)).toBe(0);
    expect(distanciaMetros(-31, -60, -32, -60)).toBeGreaterThan(110_000);
    expect(distanciaMetros(-31, -60, -32, -60)).toBeLessThan(112_000);
  });
});

describe("buscarCoincidencias", () => {
  const lugar = (slug: string, nombre: string, lat: number | null, lng: number | null): LugarConocido => ({ slug, nombre, barrio: null, lat, lng });
  const conocidos = [
    lugar("bodegon", "Bodegón del Puerto", -31.7300, -60.5200),
    lugar("lejano", "Bodegón del Puerto", -31.7800, -60.4800), // mismo nombre, otra punta de la ciudad
    lugar("vecino", "Heladería Sol", -31.7301, -60.5201), // otro nombre, a ~14 m
    lugar("distinto", "Parrilla Don Juan", -31.7400, -60.5300),
    lugar("sin-ubicacion", "Bodegón del Puerto", null, null),
  ];

  it("mismo nombre cerca: coincidencia por nombre", () => {
    const r = buscarCoincidencias({ nombre: "EL BODEGON DEL PUERTO", lat: -31.7302, lng: -60.5202 }, conocidos);
    expect(r[0]).toMatchObject({ slug: "bodegon", motivo: "nombre" });
    expect(r.map((x) => x.slug)).not.toContain("lejano");
  });
  it("otro nombre pero casi en el mismo punto: coincidencia 'cerca'", () => {
    const r = buscarCoincidencias({ nombre: "Café Nuevo", lat: -31.7301, lng: -60.5201 }, conocidos);
    expect(r.map((x) => [x.slug, x.motivo])).toContainEqual(["vecino", "cerca"]);
    expect(r.map((x) => x.slug)).not.toContain("distinto");
  });
  it("sin ubicación propia, alcanza el nombre", () => {
    const r = buscarCoincidencias({ nombre: "Bodegón del Puerto" }, conocidos);
    expect(r.map((x) => x.slug)).toEqual(expect.arrayContaining(["bodegon", "lejano", "sin-ubicacion"]));
    expect(r.every((x) => x.distanciaM === null)).toBe(true);
  });
  it("un nombre sin letras útiles no coincide con nada", () => {
    expect(buscarCoincidencias({ nombre: "?" }, conocidos)).toEqual([]);
  });
  it("devuelve a lo sumo 5, con los de nombre primero", () => {
    const muchos = Array.from({ length: 9 }, (_, i) => lugar(`b${i}`, "Bodegón del Puerto", -31.73 + i * 1e-5, -60.52));
    expect(buscarCoincidencias({ nombre: "Bodegón del Puerto", lat: -31.73, lng: -60.52 }, muchos)).toHaveLength(5);
  });
});

describe("compartir", () => {
  it("urlCanonica: absoluta, sin query ni hash, sin UTM", () => {
    expect(urlCanonica("/lugar/bodegon?utm_source=x#resenas")).toBe(`${URL_SITIO}/lugar/bodegon`);
    expect(urlCanonica("ranking/pizzerias")).toBe(`${URL_SITIO}/ranking/pizzerias`);
  });
  it("textoCompartirRanking según la cantidad de lugares", () => {
    expect(textoCompartirRanking({ categoria: "pizzerías", top: [] })).toBe("Elegí lo mejor de pizzerías en Paraná.");
    expect(textoCompartirRanking({ categoria: "pizzerías", top: ["A"] })).toBe("El favorito de pizzerías en Paraná es A. Votá el tuyo en Paraná Elige.");
    expect(textoCompartirRanking({ categoria: "pizzerías", top: ["A", "B", "C", "D"] })).toBe("Top 3 de pizzerías en Paraná: 1. A, 2. B, 3. C. Votá el tuyo en Paraná Elige.");
  });
  it("textoCompartirLugar", () => {
    expect(textoCompartirLugar({ nombre: "A", posicion: 2, categoria: "pizzerías" })).toBe("A es el n.º 2 de pizzerías en Paraná.");
    expect(textoCompartirLugar({ nombre: "A", categoria: "pizzerías" })).toBe("A compite en pizzerías en Paraná.");
    expect(textoCompartirLugar({ nombre: "A" })).toBe("Mirá A en Paraná Elige.");
  });
  it("urlWhatsApp codifica el texto y la URL", () => {
    const u = urlWhatsApp("Mirá & votá", "https://x.com/a?b=1");
    expect(u.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(u.slice("https://wa.me/?text=".length))).toBe("Mirá & votá https://x.com/a?b=1");
    expect(u).not.toContain(" ");
  });
});
