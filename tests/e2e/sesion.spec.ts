// Flujos con una persona que inició sesión. La cuenta se crea en la base LOCAL con la clave secreta y la
// sesión se inyecta como cookies (ver tests/apoyo/sesion.ts): la aplicación no tiene ningún ingreso especial.
import { expect, test } from "@playwright/test";
import { MOTIVO_SIN_BASE, cargarEntornoLocal, exigirHostLocal, type EntornoLocal } from "../apoyo/base-local";
import { cookiesDeSesion, crearUsuarioPrueba, eliminarUsuarioPrueba, type UsuarioPrueba } from "../apoyo/sesion";
import { conectarSql } from "../apoyo/sql";
import { RANKING, abrir, exigirDatos } from "./ayudas";

const entorno = cargarEntornoLocal();
const E = entorno as EntornoLocal;

test.describe("con sesión", () => {
  test.skip(!entorno, MOTIVO_SIN_BASE);
  let usuario: UsuarioPrueba;

  test.beforeEach(async ({ context, baseURL }) => {
    exigirHostLocal(baseURL as string, "la URL de la aplicación (E2E_BASE_URL)");
    usuario = await crearUsuarioPrueba(E, { antiguedadHoras: 48 });
    await context.addCookies(await cookiesDeSesion(E, usuario, baseURL as string));
  });

  test.afterEach(async () => {
    if (usuario) await eliminarUsuarioPrueba(E, usuario.id);
  });

  test("votar: el voto queda marcado, sobrevive a recargar y se guarda en la base", async ({ page }) => {
    await exigirDatos(page);
    await abrir(page, RANKING);
    const boton = page.getByRole("button", { name: /^Votar por / }).first();
    await expect(boton).toBeVisible();
    await boton.click();
    await expect(page.getByRole("button", { name: /^Tu voto es para / })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("button", { name: /^Tu voto es para / })).toBeVisible();

    const sql = await conectarSql(E);
    try {
      const r = await sql.query("select count(*)::int as n from public.votos where usuario_id = $1 and not anulado", [usuario.id]);
      expect(r.rows[0].n).toBe(1);
    } finally {
      await sql.end();
    }
  });

  test("Quiero ir: guardar y quitar un lugar desde su ficha", async ({ page }) => {
    await exigirDatos(page);
    await abrir(page, RANKING);
    const href = await page.locator('a[href^="/lugar/"]').first().getAttribute("href");
    await abrir(page, href as string);

    const boton = page.getByRole("button", { name: "Quiero ir", exact: true });
    await expect(boton).toHaveAttribute("aria-pressed", "false");
    await boton.click();
    await expect(boton).toHaveAttribute("aria-pressed", "true");

    const sql = await conectarSql(E);
    try {
      await expect
        .poll(async () => (await sql.query("select count(*)::int as n from public.guardados where usuario_id = $1", [usuario.id])).rows[0].n)
        .toBe(1);
      // La fila ya está en la base, pero la acción puede seguir en curso: mientras tanto el botón ignora los
      // toques (aria-busy). Hay que esperar a que termine antes de quitarlo.
      await expect(boton).not.toHaveAttribute("aria-busy", "true");
      await boton.click();
      await expect(boton).toHaveAttribute("aria-pressed", "false");
      await expect
        .poll(async () => (await sql.query("select count(*)::int as n from public.guardados where usuario_id = $1", [usuario.id])).rows[0].n)
        .toBe(0);
    } finally {
      await sql.end();
    }
  });
});
