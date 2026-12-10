// Layout raíz: tipografías, metadatos, encabezado, pie, avisos y la capa de
// participación (ingreso, voto y propuesta).

import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Atkinson_Hyperlegible_Next, Plus_Jakarta_Sans, Roboto } from "next/font/google";
import { Encabezado } from "@/components/layout/Encabezado";
import { Pie } from "@/components/layout/Pie";
import { SesionProvider } from "@/components/auth/SesionProvider";
import { ProveedorParticipacion } from "@/components/participacion/Participacion";
import { CapturaErrores } from "@/components/sistema/CapturaErrores";
import { MedicionWeb } from "@/components/sistema/MedicionWeb";
import { RegistrarSW } from "@/components/sistema/RegistrarSW";
import { ProveedorToasts } from "@/components/ui/Toasts";
import { obtenerSeccionesConCategorias } from "@/lib/datos/categorias";
import { IMAGEN_POR_DEFECTO, NOMBRE_SITIO, URL_SITIO } from "@/lib/seo";
import "./globals.css";

// Títulos y números de puesto: Plus Jakarta Sans ExtraBold, geométrica y de mucho peso.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
  weight: ["700", "800"],
});

// Texto, botones y chips: Atkinson Hyperlegible Next, pensada para leer fácil
// en pantallas chicas y para personas con baja visión.
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  adjustFontFallback: false,
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
  subsets: ["latin"],
  display: "swap",
});

// Solo para el botón "Continuar con Google" (pauta de marca de Google).
const roboto = Roboto({
  variable: "--font-google",
  subsets: ["latin"],
  weight: "500",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITIO),
  title: {
    default: "Paraná Elige · Los rankings de Paraná",
    template: "%s · Paraná Elige",
  },
  description: "Votá tus lugares favoritos de Paraná: comidas, paisajes, lugares y salidas.",
  applicationName: NOMBRE_SITIO,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: NOMBRE_SITIO, statusBarStyle: "default" },
  // Base para las páginas que no arman sus propios metadatos sociales
  // (las que sí, usan metadatosPagina de @/lib/seo, con canonical incluido).
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: NOMBRE_SITIO,
    images: [IMAGEN_POR_DEFECTO],
  },
  twitter: {
    card: "summary_large_image",
    images: [IMAGEN_POR_DEFECTO],
  },
};

export const viewport: Viewport = {
  themeColor: "#faf6f0",
  width: "device-width",
  initialScale: 1,
};

export default async function LayoutRaiz({ children }: LayoutProps<"/">) {
  // Categorías ACTIVAS para el formulario de propuesta (lectura cacheada).
  const secciones = ((await obtenerSeccionesConCategorias()) ?? []).map((s) => ({
    slug: s.slug,
    nombre: s.nombre,
    categorias: s.categorias.map((c) => ({ id: c.id, slug: c.slug, nombre: c.nombre })),
  }));
  return (
    <html lang="es-AR" data-scroll-behavior="smooth" className={`${jakarta.variable} ${atkinson.variable} ${roboto.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-full focus:bg-hoja focus:px-4 focus:py-2 focus:font-bold focus:shadow-flotante"
        >
          Saltar al contenido
        </a>
        <ProveedorToasts>
          <SesionProvider>
            <ProveedorParticipacion secciones={secciones}>
              <Suspense fallback={<div className="h-[4.5rem] bg-cal lg:h-24" />}>
                <Encabezado />
              </Suspense>
              <div id="contenido" className="flex flex-1 flex-col">
                {children}
              </div>
              <Pie />
            </ProveedorParticipacion>
          </SesionProvider>
        </ProveedorToasts>
        <CapturaErrores />
        <RegistrarSW />
        <MedicionWeb />
      </body>
    </html>
  );
}
