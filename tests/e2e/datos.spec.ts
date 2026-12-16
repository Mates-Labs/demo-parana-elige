// Páginas que muestran datos reales de la base local (los seeds de supabase/: categorías y ~300 lugares).
// Sin datos se saltean con un aviso (ver exigirDatos en ayudas.ts).
import { expect, test } from "@playwright/test";
import { RANKING, abrir, exigirDatos, jsonLdValidos, sinScrollHorizontal } from "./ayudas";

test("ranking: lista lugares con puesto y botón de voto, datos estructurados y sin desborde", async ({ page }) => {
  await exigirDatos(page);
  const { errores } = await abrir(page, RANKING);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Votar por / }).first()).toBeVisible();
  await expect(page.locator('a[href^="/lugar/"]').first()).toBeVisible();
  await sinScrollHorizontal(page);
  const cantidad = await jsonLdValidos(page);
  expect(cantidad).toBeGreaterThanOrEqual(2); // migas + lista
  expect(errores).toEqual([]);
});

test("ranking sin sesión: votar pide ingresar y no registra nada", async ({ page }) => {
  await exigirDatos(page);
  await abrir(page, RANKING);
  await page.getByRole("button", { name: /^Votar por / }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Tu voto es para / })).toHaveCount(0);
});

test("ficha de un lugar: título, datos estructurados y sin desborde", async ({ page }) => {
  await exigirDatos(page);
  await abrir(page, RANKING);
  const href = await page.locator('a[href^="/lugar/"]').first().getAttribute("href");
  expect(href).toMatch(/^\/lugar\/[a-z0-9-]+$/);
  const { errores } = await abrir(page, href as string);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await jsonLdValidos(page)).toBeGreaterThan(0);
  await sinScrollHorizontal(page);
  expect(errores).toEqual([]);
});

test("buscar: escribir devuelve resultados navegables (escritorio)", async ({ page }, info) => {
  test.skip(info.project.name !== "escritorio-1440", "En el celular el buscador vive dentro del menú.");
  await exigirDatos(page);
  await abrir(page, "/");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  const campo = page.getByRole("combobox");
  await expect(campo).toBeVisible();
  await campo.fill("pizz");
  await expect(page.getByRole("option").first()).toBeVisible({ timeout: 15_000 });
});
