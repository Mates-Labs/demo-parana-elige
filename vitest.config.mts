import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const aqui = (ruta: string) => fileURLToPath(new URL(ruta, import.meta.url));

// Pruebas unitarias: funciones puras, sin red ni base. Es lo que corre `npm test`.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: aqui("./src/") },
      { find: "server-only", replacement: aqui("./tests/apoyo/vacio.ts") },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    // La zona del sistema no debe influir: los horarios salen siempre de la zona del negocio.
    env: { TZ: "UTC", NEXT_PUBLIC_SITE_URL: "http://localhost:3000" },
  },
});
