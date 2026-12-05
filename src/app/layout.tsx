// Layout raíz: tipografías, metadatos, encabezado, pie, avisos y la capa de
// participación (ingreso, voto y propuesta).

import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque, Roboto } from "next/font/google";
import { Encabezado } from "@/components/layout/Encabezado";
import { Pie } from "@/components/layout/Pie";
import { ProveedorParticipacion } from "@/components/participacion/Participacion";
import { ProveedorToasts } from "@/components/ui/Toasts";
import "./globals.css";

// Títulos y números de puesto: Bricolage Grotesque, grotesca con carácter.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
  axes: ["opsz"],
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

const URL_SITIO = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITIO),
  title: {
    default: "Paraná Elige · Los rankings de Paraná",
    template: "%s · Paraná Elige",
  },
  description: "Votá tus lugares favoritos de Paraná: dónde comer, pasear, salir, tomar un café o un helado.",
  applicationName: "Paraná Elige",
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Paraná Elige",
    images: ["/fotos/commons/hero-atardecer-costanera.webp"],
  },
};

export const viewport: Viewport = {
  themeColor: "#f5f7f6",
  width: "device-width",
  initialScale: 1,
};

export default function LayoutRaiz({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${bricolage.variable} ${atkinson.variable} ${roboto.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-full focus:bg-hoja focus:px-4 focus:py-2 focus:font-bold focus:shadow-flotante"
        >
          Saltar al contenido
        </a>
        <ProveedorToasts>
          <ProveedorParticipacion>
            <Encabezado />
            <div id="contenido" className="flex flex-1 flex-col">
              {children}
            </div>
            <Pie />
          </ProveedorParticipacion>
        </ProveedorToasts>
      </body>
    </html>
  );
}
