import type { NextConfig } from "next";

// Dominio del proyecto de Supabase, para poder optimizar sus fotos con next/image.
// En local es http://127.0.0.1:54321 (Supabase con Docker); en la nube, https://<id>.supabase.co.
const urlSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

// En producción (Vercel) la web va contra la base real: si faltan las variables, el build
// falla ahora con un mensaje claro en lugar de publicar un sitio vacío. En local y en
// preview no se exige (el sitio arranca vacío y avisa).
if (process.env.VERCEL_ENV === "production") {
  const faltan = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "CRON_SECRET"].filter((n) => !process.env[n]);
  if (faltan.length > 0) {
    throw new Error(`Faltan variables de entorno para producción: ${faltan.join(", ")}. Cargalas en Vercel (Settings > Environment Variables). Ver .env.example.`);
  }
}

// Origen de los mosaicos del mapa (por defecto OpenStreetMap; configurable en NEXT_PUBLIC_MAPA_TILES_URL).
const origenTiles = (() => {
  const plantilla = process.env.NEXT_PUBLIC_MAPA_TILES_URL;
  if (!plantilla) return null;
  try {
    return new URL(plantilla.replace("{s}", "a")).origin;
  } catch {
    return null;
  }
})();

// Content-Security-Policy en modo "solo reporte": el navegador avisa en consola lo que bloquearía,
// pero no bloquea nada. Cuando no queden avisos en producción se puede pasar a Content-Security-Policy.
const origenSupabaseHttp = urlSupabase ? urlSupabase.origin : null;
const origenSupabaseWs = urlSupabase ? `${urlSupabase.protocol === "https:" ? "wss" : "ws"}://${urlSupabase.host}` : null;
const csp = [
  "default-src 'self'",
  // Next inyecta scripts en línea (hidratación); 'unsafe-eval' solo lo pide el modo desarrollo (React Refresh).
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV !== "production" ? " 'unsafe-eval'" : ""} https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline'",
  [
    "img-src 'self' data: blob:",
    "https://*.supabase.co",
    origenSupabaseHttp,
    "https://upload.wikimedia.org",
    "https://lh3.googleusercontent.com",
    "https://tile.openstreetmap.org https://*.tile.openstreetmap.org",
    origenTiles,
  ]
    .filter(Boolean)
    .join(" "),
  "font-src 'self' data:",
  ["connect-src 'self'", "https://*.supabase.co", "wss://*.supabase.co", origenSupabaseHttp, origenSupabaseWs, "https://va.vercel-scripts.com", "https://vitals.vercel-insights.com", "https://*.vercel-insights.com"]
    .filter(Boolean)
    .join(" "),
  "frame-src https://accounts.google.com",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // No anunciar el framework en cada respuesta.
  poweredByHeader: false,
  // Cache Components + Partial Prefetching: las partes públicas se sirven desde
  // caché (rápido aunque entre mucha gente) y lo de la sesión llega en streaming.
  cacheComponents: true,
  partialPrefetching: true,
  // La imagen para historias lee la foto del lugar de public/ en el servidor.
  outputFileTracingIncludes: { "/api/historia/*": ["./public/fotos/**/*"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // Los archivos de /public no llevan hash en el nombre: sin esto el navegador los revalida en cada visita.
    return [
      {
        // Cabeceras de seguridad de todo el sitio. El CSP va en modo solo-reporte (no bloquea).
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
          { key: "Content-Security-Policy-Report-Only", value: csp },
        ],
      },
      {
        // Fotos de licencia libre ya procesadas (scripts/procesar-fotos.mjs): si una cambia, se publica con otro nombre.
        source: "/fotos/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // Íconos de la PWA y de la marca.
        source: "/icons/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        // La API devuelve JSON, no páginas: que no se indexe.
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        // Service worker: nunca en caché del navegador ni de la CDN, para que las actualizaciones lleguen.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        // Manifest de la PWA: se revalida siempre (nombre, colores e íconos pueden cambiar).
        source: "/manifest.webmanifest",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
      {
        // Página sin conexión: es lo que precachea el service worker, tiene que estar siempre fresca.
        source: "/offline.html",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
    ];
  },
  images: {
    // Las fotos optimizadas se guardan 31 días (el valor por defecto son 4 horas): menos re-procesado en Vercel.
    // Una foto nueva trae URL nueva, así que no hay riesgo de ver una vieja.
    minimumCacheTTL: 2678400,
    // next/image se niega a optimizar imágenes de IPs privadas (127.0.0.1) salvo que se permita:
    // solo en desarrollo, con Supabase local.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production" && urlSupabase?.hostname === "127.0.0.1",
    remotePatterns: [
      // Fotos aprobadas en Supabase Storage
      ...(urlSupabase
        ? [
            {
              protocol: urlSupabase.protocol.replace(":", "") as "http" | "https",
              hostname: urlSupabase.hostname,
              port: urlSupabase.port,
              pathname: "/storage/v1/object/public/**",
            },
          ]
        : []),
      // Fotos de licencia libre de Wikimedia Commons (portadas de categorías/secciones)
      { protocol: "https", hostname: "upload.wikimedia.org", pathname: "/wikipedia/commons/**" },
      // Avatares de las cuentas de Google
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};

export default nextConfig;
