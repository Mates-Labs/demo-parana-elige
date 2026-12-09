import type { Metadata } from "next";
import { Destacado, Enlace, Lista, PaginaLegal, Seccion, type SeccionIndice } from "@/components/legal/PaginaLegal";
import { LEGAL, SITIO } from "@/lib/legal";
import { metadatosPagina } from "@/lib/seo";

export const metadata: Metadata = metadatosPagina({
  titulo: "Bases del ranking",
  descripcion: "Cómo se vota en Paraná Elige: un voto por categoría y temporada, cómo se arma el ranking, antifraude, anulación de votos y temporadas. Sin premios ni sorteos.",
  ruta: "/bases-del-ranking",
});

const SECCIONES: SeccionIndice[] = [
  { id: "como-se-vota", titulo: "Cómo se vota" },
  { id: "ranking", titulo: "Cómo se arma el ranking" },
  { id: "temporadas", titulo: "Temporadas" },
  { id: "antifraude", titulo: "Antifraude y anulación de votos" },
  { id: "sin-relacion", titulo: "Sin relación comercial" },
  { id: "sin-premios", titulo: "Sin premios ni sorteos" },
  { id: "reclamos", titulo: "Reclamos sobre el ranking" },
];

export default function PaginaBases() {
  return (
    <PaginaLegal
      titulo="Bases del ranking"
      introduccion={`Las reglas con las que ${SITIO} cuenta los votos y arma cada ranking, para que sepas qué significa el orden que ves.`}
      secciones={SECCIONES}
    >
      <Seccion id="como-se-vota" numero={1} titulo="Cómo se vota">
        <Lista>
          <li>
            Podés votar si tenés <strong>18 años o más</strong>, ingresaste con tu cuenta de Google y aceptaste los <Enlace href="/terminos">Términos</Enlace>.
          </li>
          <li>
            Cada persona tiene <strong>un voto por categoría y por temporada</strong>. Elegís un lugar de entre los que participan en esa categoría.
          </li>
          <li>Podés cambiar tu voto mientras la temporada esté abierta. Al cambiarlo, el voto anterior deja de contar y suma el nuevo: nunca se acumulan dos.</li>
          <li>Tu voto es secreto. Los rankings muestran totales por lugar, nunca quién votó a quién.</li>
        </Lista>
      </Seccion>

      <Seccion id="ranking" numero={2} titulo="Cómo se arma el ranking">
        <p>
          Cada categoría ordena los lugares por <strong>cantidad de votos vigentes</strong>: gana el que más tiene. Solo cuentan los votos que no fueron anulados ni
          reemplazados. No hay ponderaciones ocultas ni se le da más peso al voto de nadie.
        </p>
        <p>
          Si dos lugares empatan en votos, se muestran con el mismo puesto o ordenados de forma estable, sin ventaja para ninguno. La sección &quot;Tendencia de la
          semana&quot; muestra la actividad de los últimos 7 días y es independiente del ranking de la temporada.
        </p>
        <p>
          Las reseñas y estrellas de las fichas son opiniones individuales y <strong>no modifican</strong> el ranking, que se define únicamente por los votos.
        </p>
      </Seccion>

      <Seccion id="temporadas" numero={3} titulo="Temporadas">
        <p>
          El ranking funciona por temporadas. Cada temporada tiene su propio conteo y su propio voto por categoría, así que cuando empieza una nueva podés volver a
          votar. Los resultados de temporadas anteriores no se suman a la actual. En el sitio se indica cuál es la temporada vigente.
        </p>
      </Seccion>

      <Seccion id="antifraude" numero={4} titulo="Antifraude y anulación de votos">
        <p>Para que el resultado sea confiable usamos controles automáticos y revisión humana:</p>
        <Lista>
          <li>límites de votos por cuenta y por conexión (usando una huella cifrada de la IP, que se elimina a los 90 días);</li>
          <li>alertas ante picos de votos anormales sobre un lugar en poco tiempo;</li>
          <li>restricciones para cuentas recién creadas y detección de cuentas múltiples o automatizadas.</li>
        </Lista>
        <p>
          Cuando detectamos votos fraudulentos o que violan los Términos, los <strong>anulamos</strong>: dejan de contar en el ranking y queda registrada la
          decisión. También podemos suspender las cuentas involucradas. Un lugar no es sancionado por el fraude de terceros, pero sí puede perder los votos anulados.
        </p>
        <Destacado>Pedirle votos a conocidos está bien. Votar con cuentas falsas, bots o a cambio de pagos o regalos no.</Destacado>
      </Seccion>

      <Seccion id="sin-relacion" numero={5} titulo="Sin relación comercial">
        <p>
          {LEGAL.titular} no cobra a los lugares por aparecer ni por mejorar su posición, y el ranking no puede comprarse. Los lugares no pagan ni intervienen en el
          resultado. Que un lugar figure en el sitio no implica acuerdo, patrocinio ni recomendación entre {SITIO} y ese lugar, que es un tercero independiente. Los
          responsables de un local solo pueden editar los datos de su ficha y responder reseñas.
        </p>
      </Seccion>

      <Seccion id="sin-premios" numero={6} titulo="Sin premios ni sorteos">
        <p>
          Votar en {SITIO} <strong>no es un concurso, un sorteo ni un juego de azar</strong>. No hay premios para quienes votan ni para los lugares ganadores, y votar
          no tiene costo ni requiere comprar nada. Si en el futuro hubiera una acción con premios, tendría sus propias bases y la autorización que corresponda, y
          se publicaría por separado.
        </p>
      </Seccion>

      <Seccion id="reclamos" numero={7} titulo="Reclamos sobre el ranking">
        <p>
          Si creés que hubo un error o una irregularidad en un ranking, escribinos desde <Enlace href="/contacto">Contacto</Enlace> con el detalle y lo revisamos.
          Los rankings son una referencia de opinión pública y pueden variar a medida que entran votos.
        </p>
      </Seccion>
    </PaginaLegal>
  );
}
