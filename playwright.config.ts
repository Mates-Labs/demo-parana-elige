import { defineConfig } from "@playwright/test";

// Pruebas de navegador (390 y 1440 de ancho). Esperan la web ya levantada en E2E_BASE_URL
// (por defecto http://127.0.0.1:3000: `npm run build && npm start`). Con E2E_INICIAR=1 la levanta Playwright.
const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
// Sin los navegadores de Playwright descargados se puede usar el Chrome instalado: E2E_CANAL=chrome.
const channel = process.env.E2E_CANAL || undefined;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]] : "list",
  outputDir: "test-results",
  use: {
    baseURL,
    locale: "es-AR",
    timezoneId: "America/Argentina/Cordoba",
    // La traza solo se conserva si falla (y el workflow la sube solo en ese caso).
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "movil-390",
      use: { browserName: "chromium", channel, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    },
    {
      name: "escritorio-1440",
      use: { browserName: "chromium", channel, viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: process.env.E2E_INICIAR
    ? { command: "npm run start", url: baseURL, reuseExistingServer: true, timeout: 120_000 }
    : undefined,
});
