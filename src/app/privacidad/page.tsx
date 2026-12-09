import type { Metadata } from "next";
import { metadatosPagina } from "@/lib/seo";
import { Contenedor } from "@/components/ui/Varios";

export const metadata: Metadata = metadatosPagina({
  titulo: "Privacidad",
  descripcion: "Qué datos usa Paraná Elige para que cada persona vote una vez por categoría, y qué no hacemos con ellos.",
  ruta: "/privacidad",
});

export default function PaginaPrivacidad() {
  return (
    <main className="flex-1 pb-16">
      <Contenedor className="max-w-[720px] pt-6 sm:pt-10">
        <h1 className="text-[1.75rem] sm:text-[2.25rem]">Privacidad</h1>
        <div className="mt-6 flex flex-col gap-4 text-[1.0625rem]">
          <p>
            Para votar te pedimos ingresar con Google. De tu cuenta usamos solo el nombre, el correo y la foto, para que cada
            persona vote una vez por categoría. No publicamos tu correo ni vendemos tus datos.
          </p>
          <p>Tu voto es secreto: en los rankings se ven los totales, nunca quién votó a quién.</p>
          <p>
            Si proponés un lugar, guardamos lo que escribiste para revisarlo. Podés pedir que borremos tu cuenta y tus votos
            cuando quieras.
          </p>
          <p className="rounded-tarjeta border border-linea bg-hoja px-5 py-4 text-[0.9375rem] text-musgo">
            Versión de prueba: por ahora no se envía nada a ningún servidor. La sesión, los votos y las propuestas se guardan solo
            en este navegador (localStorage) y se borran si limpiás los datos del sitio.
          </p>
        </div>
      </Contenedor>
    </main>
  );
}
