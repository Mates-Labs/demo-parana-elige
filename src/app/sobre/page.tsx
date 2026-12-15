import type { Metadata } from "next";
import { metadatosPagina } from "@/lib/seo";
import Link from "next/link";
import { Contenedor } from "@/components/ui/Varios";

export const metadata: Metadata = metadatosPagina({
  titulo: "Cómo se votan los rankings",
  descripcion: "Cómo se arman los rankings de Paraná Elige: una cuenta, un voto por categoría.",
  ruta: "/sobre",
});

const PREGUNTAS = [
  {
    p: "¿Cómo voto?",
    r: "Elegí una categoría arriba y tocá “Votar” en tu favorito. La primera vez te pedimos ingresar con Google, para que cada persona vote una sola vez.",
  },
  {
    p: "¿Puedo cambiar mi voto?",
    r: "Sí, cuando quieras. Votá otro lugar de la misma categoría y el voto se mueve. Si tocás “Votado”, lo quitás.",
  },
  {
    p: "¿Cuántas veces puedo votar?",
    r: "Una vez por categoría. Podés votar en todas: tu restaurante, tu atardecer, tu cafetería.",
  },
  {
    p: "¿Qué es la tendencia de la semana?",
    r: "El orden según los votos de los últimos siete días. Sirve para ver qué lugar viene subiendo, aunque todavía no esté primero.",
  },
  {
    p: "Falta un lugar, ¿cómo lo sumo?",
    r: "Tocá “¿Falta tu lugar favorito?” al final de cualquier ranking. Revisamos que exista y que esté en Paraná, y lo agregamos.",
  },
  {
    p: "¿Los lugares pagan para aparecer?",
    r: "No. El orden sale solo de los votos.",
  },
];

export default function PaginaSobre() {
  return (
    <main className="flex-1 pb-16">
      <Contenedor className="max-w-[720px] pt-6 sm:pt-10">
        <h1 className="text-[1.75rem] sm:text-[2.25rem]">Cómo funciona</h1>
        <p className="mt-2 text-[1.0625rem] text-musgo">
          Paraná Elige junta los votos de la gente de Paraná para armar los rankings de la ciudad: dónde comer, adónde ir a ver el
          atardecer, dónde tomar un café.
        </p>
        <dl className="mt-8 divide-y divide-linea rounded-tarjeta border border-linea bg-hoja">
          {PREGUNTAS.map((x) => (
            <div key={x.p} className="px-5 py-4 sm:px-6">
              <dt className="font-bold">{x.p}</dt>
              <dd className="mt-1 text-musgo">{x.r}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-[0.9375rem] text-musgo">
          Para votar ingresás con Google y confirmás que tenés 18 años o más.{" "}
          <Link href="/terminos" className="font-bold text-monte underline underline-offset-4">
            Términos
          </Link>{" "}
          ·{" "}
          <Link href="/privacidad" className="font-bold text-monte underline underline-offset-4">
            Privacidad
          </Link>
        </p>
      </Contenedor>
    </main>
  );
}
