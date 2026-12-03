// Layout raíz: tipografías, metadatos generales, encabezado, pie y la barra
// de navegación inferior del celular.

import type { Metadata, Viewport } from "next";
import { DM_Sans, Nunito } from "next/font/google";
import { Suspense } from "react";
import { Encabezado } from "@/components/layout/Encabezado";
import { NavMovil } from "@/components/layout/NavMovil";
import { Pie } from "@/components/layout/Pie";
import "./globals.css";

// Títulos: Nunito, redondeada y muy pesada (800–900). Cálida sin ser infantil.
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  display: "swap",
});

// Texto: DM Sans, muy legible en tamaños chicos y en pantallas de celular.
const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
});

const URL_SITIO = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITIO),
  title: {
    default: "Lo Mejor de Paraná",
    template: "%s | Lo Mejor de Paraná",
  },
  description:
    "Elegí tus lugares favoritos y ayudá a que otros descubran lo mejor de Paraná, Entre Ríos.",
  applicationName: "Lo Mejor de Paraná",
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Lo Mejor de Paraná",
  },
};

export const viewport: Viewport = {
  themeColor: "#fff9f0",
  width: "device-width",
  initialScale: 1,
};

export default function LayoutRaiz({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${nunito.variable} ${dmSans.variable} h-full antialiased`}>
      {/* En el celular dejamos lugar abajo para la barra de navegación fija. */}
      <body className="flex min-h-full flex-col pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:font-bold"
        >
          Saltar al contenido
        </a>
        <Encabezado />
        <div id="contenido" className="flex flex-1 flex-col">
          {children}
        </div>
        <Pie />
        <Suspense>
          <NavMovil />
        </Suspense>
      </body>
    </html>
  );
}
