import type { MetadataRoute } from "next";

// Colores = tokens de globals.css: --color-cal (#faf6f0) de fondo y barra; íconos de la marca.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Paraná Elige",
    short_name: "Paraná Elige",
    description: "Votá tus lugares favoritos de Paraná: comidas, paisajes, lugares y salidas.",
    lang: "es-AR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#faf6f0",
    theme_color: "#faf6f0",
    categories: ["food", "travel"],
    shortcuts: [
      { name: "Categorías", url: "/categorias" },
      { name: "Mapa", url: "/mapa" },
    ],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
