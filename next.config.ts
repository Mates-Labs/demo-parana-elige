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

const nextConfig: NextConfig = {
  // Cache Components + Partial Prefetching: las partes públicas se sirven desde
  // caché (rápido aunque entre mucha gente) y lo de la sesión llega en streaming.
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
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
