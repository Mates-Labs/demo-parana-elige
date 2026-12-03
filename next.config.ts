import type { NextConfig } from "next";

// Dominio del proyecto de Supabase, para poder optimizar sus fotos con next/image.
const hostSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : null;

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
    remotePatterns: [
      // Fotos aprobadas en Supabase Storage
      ...(hostSupabase
        ? [{ protocol: "https" as const, hostname: hostSupabase, pathname: "/storage/v1/object/public/**" }]
        : []),
      // Avatares de las cuentas de Google
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};

export default nextConfig;
