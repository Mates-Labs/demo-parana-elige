import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const aqui = (ruta: string) => fileURLToPath(new URL(ruta, import.meta.url));

// Pruebas de integración contra Supabase LOCAL (ver tests/apoyo/base-local.ts). Corren una por vez:
// comparten la misma base y cada archivo crea y limpia sus propios datos.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: aqui("./src/") },
      { find: "server-only", replacement: aqui("./tests/apoyo/vacio.ts") },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/integracion/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
