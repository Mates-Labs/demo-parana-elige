import { expect, test, type Page } from "@playwright/test";

/** Abre la ruta, exige una respuesta sana y devuelve los errores de JavaScript no capturados de la página. */
export async function abrir(page: Page, ruta: string): Promise<{ errores: string[] }> {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  const respuesta = await page.goto(ruta, { waitUntil: "domcontentloaded" });
  expect(respuesta, `sin respuesta en ${ruta}`).not.toBeNull();
  expect(respuesta?.status(), `estado de ${ruta}`).toBeLessThan(400);
  return { errores };
}

/** El documento no puede ser más ancho que la ventana (ningún elemento desborda hacia los costados). */
export async function sinScrollHorizontal(page: Page): Promise<void> {
  await page.waitForLoadState("load");
  const medidas = await page.evaluate(() => ({
    documento: document.documentElement.scrollWidth,
    cuerpo: document.body.scrollWidth,
    ventana: window.innerWidth,
  }));
  expect(medidas.documento, "ancho del documento").toBeLessThanOrEqual(medidas.ventana);
  expect(medidas.cuerpo, "ancho del cuerpo").toBeLessThanOrEqual(medidas.ventana);
}

/**
 * Todos los <script type="application/ld+json"> son JSON válido con @context de schema.org. Devuelve el @type de
 * cada objeto declarado (un mismo <script> puede traer un arreglo con varios, como en el ranking).
 */
export async function jsonLdValidos(page: Page): Promise<string[]> {
  const tipos: string[] = [];
  const bloques = await page.locator('script[type="application/ld+json"]').evaluateAll((nodos) => nodos.map((n) => n.textContent ?? ""));
  for (const texto of bloques) {
    const datos: unknown = JSON.parse(texto);
    const lista = Array.isArray(datos) ? datos : [datos];
    for (const d of lista) {
      expect(d).toMatchObject({ "@context": "https://schema.org" });
      tipos.push(String((d as { "@type"?: unknown })["@type"]));
    }
  }
  return tipos;
}

export const RANKING = "/ranking/pizzerias";

/**
 * Las pruebas con datos usan los seeds de supabase/ (categorías y ~300 lugares). Sin base o sin seeds, el
 * ranking muestra la página 404 y la prueba se saltea. Con E2E_CON_DATOS=1 (así corre en CI) no se saltea
 * nunca: si faltan los datos, falla.
 */
export async function exigirDatos(page: Page): Promise<void> {
  await page.goto(RANKING, { waitUntil: "domcontentloaded" });
  const boton = page.getByRole("button", { name: /^(Votar por|Tu voto es para) / }).first();
  const noEncontrado = page.getByRole("heading", { name: "El siriri se fue a pescar" });
  await expect(boton.or(noEncontrado).first()).toBeVisible({ timeout: 20_000 });
  if (process.env.E2E_CON_DATOS === "1") return;
  test.skip(await noEncontrado.isVisible(), "Sin datos: falta Supabase local con los seeds (supabase/seed*.sql).");
}
