import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { urlLicencia } from "@/lib/creditos-fotos";
import { FOTO_HERO, fotoDePortada, fotosAcreditadas, rutaFotoPortada } from "@/lib/fotos-portada";

const SLUGS = [
  "comidas", "paisajes", "lugares", "salidas", "restaurantes", "parrillas", "pizzerias", "hamburgueserias",
  "rotiserias", "cafeterias", "panaderias", "heladerias", "atardeceres", "rio-y-playas", "miradores",
  "plazas-y-parques", "para-las-visitas", "patrimonio", "bares", "teatro-y-cine", "para-una-cita", "categoria-nueva",
];

describe("fotos de la portada", () => {
  it("cada sección y categoría tiene un archivo liviano y crédito con licencia enlazada", () => {
    for (const foto of [FOTO_HERO, ...SLUGS.map((s) => fotoDePortada(s))]) {
      const ruta = join(process.cwd(), "public", rutaFotoPortada(foto));
      expect(existsSync(ruta), ruta).toBe(true);
      expect(statSync(ruta).size).toBeLessThanOrEqual(250 * 1024);
      expect(foto.autor).not.toBe("");
      expect(urlLicencia(foto.licencia), foto.licencia).not.toBeNull();
      expect(foto.fuente).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });
});

describe("categoría sin foto asignada", () => {
  it("usa la de su sección", () => {
    expect(fotoDePortada("categoria-nueva", "salidas")).toBe(fotoDePortada("salidas"));
  });
});

describe("crédito al pie", () => {
  const lugar = (slug: string, url: string | null) => ({ lugar: { foto: url ? { url } : null }, categoria: { slug } });

  it("no atribuye la foto ilustrativa de un lugar que muestra foto propia", () => {
    const fotos = fotosAcreditadas(["comidas"], [lugar("rio-y-playas", "/propia.webp"), lugar("pizzerias", null)]);
    expect(fotos).toEqual([FOTO_HERO, fotoDePortada("comidas"), fotoDePortada("pizzerias")]);
  });

  it("no repite fotos", () => {
    expect(fotosAcreditadas(["comidas"], [lugar("hamburgueserias", null)])).toHaveLength(2);
  });
});
