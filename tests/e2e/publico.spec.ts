// Páginas públicas que no dependen de los datos: se ven bien en 390 y 1440, sin desborde ni errores.
import { expect, test } from "@playwright/test";
import { abrir, jsonLdValidos, sinScrollHorizontal } from "./ayudas";

const PAGINAS = [
  { ruta: "/", titulo: /Paraná/i },
  { ruta: "/categorias", titulo: /.+/ },
  { ruta: "/sobre", titulo: /.+/ },
  { ruta: "/bases-del-ranking", titulo: /.+/ },
  { ruta: "/terminos", titulo: /.+/ },
  { ruta: "/privacidad", titulo: /.+/ },
  { ruta: "/cookies", titulo: /.+/ },
  { ruta: "/contacto", titulo: /.+/ },
];

for (const { ruta, titulo } of PAGINAS) {
  test(`${ruta}: carga, tiene título y h1, no desborda y no rompe`, async ({ page }) => {
    const { errores } = await abrir(page, ruta);
    await expect(page).toHaveTitle(titulo);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await sinScrollHorizontal(page);
    await jsonLdValidos(page);
    expect(errores, "errores de JavaScript").toEqual([]);
  });
}

test("el inicio declara datos estructurados válidos (sitio y organización)", async ({ page }) => {
  await abrir(page, "/");
  expect(await jsonLdValidos(page)).toBeGreaterThan(0);
  const tipos = await page.locator('script[type="application/ld+json"]').evaluateAll((nodos) =>
    nodos.flatMap((n) => {
      const d: unknown = JSON.parse(n.textContent ?? "null");
      return (Array.isArray(d) ? d : [d]).map((x) => (x as { "@type"?: string })["@type"]);
    }),
  );
  expect(tipos).toEqual(expect.arrayContaining(["WebSite", "Organization"]));
});

test("las páginas legales se pueden leer completas: sin scroll horizontal y con el pie visible", async ({ page }) => {
  for (const ruta of ["/terminos", "/privacidad", "/cookies"]) {
    await abrir(page, ruta);
    await sinScrollHorizontal(page);
    await expect(page.getByRole("contentinfo")).toBeAttached();
  }
});

test("una ruta que no existe responde 404 con la página de error de la marca", async ({ page }) => {
  const respuesta = await page.goto("/esta-pagina-no-existe-123", { waitUntil: "domcontentloaded" });
  expect(respuesta?.status()).toBe(404);
  await expect(page.getByText("404", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /Volver al inicio/i })).toBeVisible();
  await sinScrollHorizontal(page);
});

// Con Cache Components, la primera visita a una ruta dinámica inexistente puede responder 200 (el estado sale
// antes de que la página sepa que no existe) y recién las siguientes 404. Lo que sí se exige siempre: la
// página de "no encontrado" y que no se indexe.
test("un lugar y un ranking inexistentes muestran la página 404 y piden no indexarse", async ({ page }) => {
  for (const ruta of ["/lugar/no-existe-123", "/ranking/no-existe-123"]) {
    const respuesta = await page.goto(ruta, { waitUntil: "domcontentloaded" });
    expect([200, 404], ruta).toContain(respuesta?.status());
    await expect(page.getByRole("heading", { name: "El siriri se fue a pescar" }), ruta).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first(), ruta).toBeAttached();
  }
});

test("el mapa carga el mapa interactivo sin desbordar", async ({ page }) => {
  const { errores } = await abrir(page, "/mapa");
  await expect(page.locator(".leaflet-container").first()).toBeVisible({ timeout: 20_000 });
  await sinScrollHorizontal(page);
  expect(errores).toEqual([]);
});
