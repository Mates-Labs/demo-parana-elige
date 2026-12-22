import { describe, expect, it } from "vitest";
import { serializarJsonLd } from "@/lib/seo-lugar";
import { jsonLdLista, jsonLdMigas, jsonLdSitio } from "@/lib/seo-estructurado";
import { URL_SITIO } from "@/lib/seo";

describe("serializarJsonLd", () => {
  it("un texto no puede cerrar la etiqueta <script>", () => {
    const salida = serializarJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(salida).not.toContain("<");
    expect(salida.toLowerCase()).not.toContain("</script");
    expect(salida).toContain("\\u003c/script>");
  });

  it("escapa los separadores de línea Unicode (rompen un <script> en navegadores viejos)", () => {
    const salida = serializarJsonLd({ name: "a\u2028b\u2029c" });
    expect(salida).not.toContain("\u2028");
    expect(salida).not.toContain("\u2029");
    expect(salida).toContain("\\u2028");
    expect(salida).toContain("\\u2029");
  });

  it("es JSON válido y recupera exactamente los datos originales", () => {
    const datos = { "@context": "https://schema.org", name: "Café <b>\u2028</b> & \"comillas\"", lista: [1, { x: "</script>" }] };
    expect(JSON.parse(serializarJsonLd(datos))).toEqual(datos);
    expect(JSON.parse(serializarJsonLd([datos, datos]))).toEqual([datos, datos]);
  });
});

describe("datos estructurados del sitio", () => {
  it("el sitio declara WebSite y Organization con URLs absolutas del dominio", () => {
    const [sitio, org] = jsonLdSitio();
    expect(sitio).toMatchObject({ "@type": "WebSite", url: `${URL_SITIO}/` });
    expect(org).toMatchObject({ "@type": "Organization", logo: `${URL_SITIO}/icons/icon-512.png`, areaServed: { name: "Paraná, Entre Ríos, Argentina" } });
  });
  it("las migas y las listas numeran desde 1 en el orden recibido", () => {
    const migas = jsonLdMigas([{ nombre: "Inicio", ruta: "/" }, { nombre: "Pizzerías", ruta: "/ranking/pizzerias" }]) as { itemListElement: { position: number; item: string }[] };
    expect(migas.itemListElement.map((m) => m.position)).toEqual([1, 2]);
    expect(migas.itemListElement[1].item).toBe(`${URL_SITIO}/ranking/pizzerias`);
    const lista = jsonLdLista("Pizzerías", "/ranking/pizzerias", [{ nombre: "A", ruta: "/lugar/a" }, { nombre: "B", ruta: "/lugar/b" }]) as { numberOfItems: number; itemListElement: { name: string; position: number }[] };
    expect(lista.numberOfItems).toBe(2);
    expect(lista.itemListElement.map((i) => [i.position, i.name])).toEqual([[1, "A"], [2, "B"]]);
  });
  it("no declara calificaciones (aggregateRating) ni reseñas de terceros", () => {
    expect(JSON.stringify([jsonLdSitio(), jsonLdMigas([{ nombre: "x", ruta: "/" }])])).not.toMatch(/aggregateRating|"review"/);
  });
});
