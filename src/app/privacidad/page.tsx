// Política de privacidad (Ley 25.326 de Protección de Datos Personales).
// Texto base: conviene que lo revise alguien con conocimientos legales antes del lanzamiento.

import type { Metadata } from "next";
import { INSTAGRAM_LITORAL_LABS } from "@/components/layout/Pie";

export const metadata: Metadata = {
  title: "Privacidad",
  description: "Qué datos guarda Lo Mejor de Paraná y para qué los usa.",
};

export default function PaginaPrivacidad() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-[2.5rem] leading-none font-black sm:text-[3rem]">Privacidad</h1>
      <p className="mt-3 text-gris">Lo Mejor de Paraná es un proyecto de Litoral Labs.</p>

      <div className="mt-10 max-w-[68ch] space-y-8 text-[1.05rem] leading-relaxed [&_h2]:font-black [&_h2]:font-titulo [&_h2]:text-[1.375rem]">
        <section className="space-y-2">
          <h2>Qué datos guardamos</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>De tu cuenta de Google:</strong> tu nombre, tu email y tu foto de perfil. El
              email no se muestra en ningún lado de la web.
            </li>
            <li>
              <strong>Tus votos:</strong> a qué lugar votaste en cada categoría y cuándo.
            </li>
            <li>
              <strong>Una huella de tu conexión:</strong> no guardamos tu dirección IP, sino un
              código irreversible calculado a partir de ella. Solo sirve para detectar votos
              truchos (por ejemplo, muchas cuentas votando desde el mismo lugar en pocos minutos).
            </li>
            <li>
              <strong>Lo que subas:</strong> los lugares que propongas y las fotos que compartas.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2>Para qué los usamos</h2>
          <p>
            Para que cada persona vote una sola vez por categoría, para que los rankings sean
            creíbles y para moderar lo que se publica. No vendemos ni compartimos tus datos con
            nadie y no publicamos nada en tus redes.
          </p>
        </section>

        <section className="space-y-2">
          <h2>Lo que se ve públicamente</h2>
          <p>
            Los rankings muestran cuántos votos tiene cada lugar, nunca quién votó. Las fotos
            aprobadas se publican en el perfil del lugar.
          </p>
        </section>

        <section className="space-y-2">
          <h2>Tus derechos</h2>
          <p>
            Podés pedirnos ver, corregir o borrar tus datos cuando quieras, como prevé la Ley
            25.326. Escribinos por Instagram a{" "}
            <a
              href={INSTAGRAM_LITORAL_LABS}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-marino underline underline-offset-4"
            >
              @litorallabs
            </a>
            . La Agencia de Acceso a la Información Pública es el órgano de control de esta ley.
          </p>
        </section>
      </div>
    </main>
  );
}
