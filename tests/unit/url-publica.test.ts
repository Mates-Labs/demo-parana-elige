import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import { origenPermitido } from "@/lib/origen";
import { redirigirInterno } from "@/lib/rutas";
import { resolverUrlSitio } from "@/lib/seo";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("resolverUrlSitio", () => {
  it("acepta http(s) y devuelve el origen sin barra final", () => {
    expect(resolverUrlSitio(" https://paranaelige.com.ar/ ", true)).toBe("https://paranaelige.com.ar");
    expect(resolverUrlSitio("http://localhost:3000", true)).toBe("http://localhost:3000");
  });

  it.each(["ahttps://paranaelige.com.ar", "paranaelige.com.ar", "javascript:alert(1)", "https://a:b@otro.com", "", undefined])(
    "en producción cae al dominio real y avisa: %s",
    (valor) => {
      const aviso = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      expect(resolverUrlSitio(valor, true)).toBe("https://paranaelige.com.ar");
      expect(aviso).toHaveBeenCalledOnce();
    },
  );

  it("en desarrollo cae a localhost", () => {
    expect(resolverUrlSitio(undefined, false)).toBe("http://localhost:3000");
  });

  it("los consumidores usan la URL validada con la variable rota", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "ahttps://paranaelige.com.ar");
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    const { urlCanonica } = await import("@/lib/compartir");
    expect(urlCanonica("/lugar/x")).toBe("https://paranaelige.com.ar/lugar/x");
  });
});

describe("redirigirInterno", () => {
  it("manda una Location relativa, con query y sin host", () => {
    const r = redirigirInterno("/ranking/pizzerias?a=1#b", 303);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("/ranking/pizzerias?a=1#b");
  });

  it("codifica caracteres no ASCII", () => {
    expect(redirigirInterno("/lugar/ñandú").headers.get("location")).toBe("/lugar/%C3%B1and%C3%BA");
  });

  it.each(["https://otro.com", "//otro.com", "/\\otro.com", "/.//otro.com", "/a/..//otro.com", "/\t/otro.com"])("no sale del sitio: %j", (ruta) => {
    expect(redirigirInterno(ruta).headers.get("location")).toBe("/");
  });
});

describe("origenPermitido", () => {
  // En las pruebas NEXT_PUBLIC_SITE_URL es http://localhost:3000 (vitest.config.mts).
  it("acepta sin Origin, la URL pública y el host local del pedido", () => {
    expect(origenPermitido(null, null)).toBe(true);
    expect(origenPermitido("http://localhost:3000", "0.0.0.0:3000")).toBe(true);
    expect(origenPermitido("http://127.0.0.1:3100", "127.0.0.1:3100")).toBe(true);
  });

  it.each(["https://otro.com", "null", "basura", "http://127.0.0.1:9999"])("rechaza %s", (origen) => {
    expect(origenPermitido(origen, "paranaelige.com.ar")).toBe(false);
  });

  it("en producción compara con el dominio público, no con el host interno", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://paranaelige.com.ar");
    vi.resetModules();
    const { origenPermitido: permitido } = await import("@/lib/origen");
    expect(permitido("https://paranaelige.com.ar", "0.0.0.0:3000")).toBe(true);
    expect(permitido("https://www.paranaelige.com.ar", "0.0.0.0:3000")).toBe(true);
    expect(permitido("https://otro.com", "otro.com")).toBe(false);
  });
});

describe("robots", () => {
  it("permite /api/og/ y mantiene el resto bloqueado", () => {
    expect(robots().rules).toEqual([
      { userAgent: "*", allow: ["/", "/api/og/"], disallow: ["/admin", "/api", "/mi-cuenta", "/ingresar", "/auth"] },
    ]);
  });
});
