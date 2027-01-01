import type { Metadata } from "next";
import { CorreoContacto, Enlace, Lista, PaginaLegal, Seccion, type SeccionIndice } from "@/components/legal/PaginaLegal";
import { LEGAL, PLAZOS_ARCO, SITIO, datosTitularCompletos } from "@/lib/legal";
import { metadatosPagina } from "@/lib/seo";

export const metadata: Metadata = metadatosPagina({
  titulo: "Contacto y derechos sobre tus datos",
  descripcion: "Cómo comunicarte con Paraná Elige y ejercer tus derechos de acceso, rectificación y supresión de datos personales.",
  ruta: "/contacto",
});

const SECCIONES: SeccionIndice[] = [
  { id: "titular", titulo: "Datos del titular" },
  { id: "escribinos", titulo: "Cómo escribirnos" },
  { id: "derechos", titulo: "Derechos sobre tus datos (ARCO)" },
  { id: "duenios", titulo: "Dueños de locales" },
];

export default function PaginaContacto() {
  return (
    <PaginaLegal
      titulo="Contacto y derechos sobre tus datos"
      introduccion={`Para consultas, reclamos, bajas de cuenta y pedidos sobre tus datos personales en ${SITIO}.`}
      secciones={SECCIONES}
      mostrarVersion={false}
    >
      <Seccion id="titular" numero={1} titulo="Datos del titular">
        {datosTitularCompletos() ? (
          <Lista>
            <li>Titular: {LEGAL.titular}</li>
            <li>CUIT: {LEGAL.cuit}</li>
            <li>Domicilio: {LEGAL.domicilio}</li>
            <li>
              Correo: <CorreoContacto />
            </li>
          </Lista>
        ) : (
          <p>
            Titular: <strong>{LEGAL.titular}</strong>. El CUIT, el domicilio y el correo de contacto se publican acá al completar los datos de registro, antes del
            lanzamiento.
          </p>
        )}
      </Seccion>

      <Seccion id="escribinos" numero={2} titulo="Cómo escribirnos">
        <p>
          Escribinos <CorreoContacto conA />. Contanos en qué podemos ayudarte y, si se trata de tu cuenta, usá el mismo correo con el que ingresás con Google. Para
          reclamos sobre contenido (una reseña, una foto, una ficha), incluí el link de la página y qué querés que revisemos.
        </p>
      </Seccion>

      <Seccion id="derechos" numero={3} titulo="Derechos sobre tus datos (ARCO)">
        <p>
          La Ley 25.326 te da derecho a acceder a tus datos, rectificarlos, actualizarlos y pedir su supresión. Es gratuito. Cómo hacerlo:
        </p>
        <Lista>
          <li>
            <strong>Acceso</strong>: descargá tus datos desde <Enlace href="/mi-cuenta#tus-datos">tu cuenta</Enlace> o pedinos una copia. Respondemos en hasta{" "}
            {PLAZOS_ARCO.acceso}.
          </li>
          <li>
            <strong>Rectificación o actualización</strong>: indicanos qué dato está mal y cuál es el correcto. Plazo: {PLAZOS_ARCO.rectificacionSupresion}.
          </li>
          <li>
            <strong>Supresión o baja de cuenta</strong>: eliminala desde <Enlace href="/mi-cuenta#tus-datos">tu cuenta</Enlace> o pedinos que la borremos, asunto
            &quot;Baja de cuenta&quot;. Plazo: {PLAZOS_ARCO.rectificacionSupresion}.
          </li>
        </Lista>
        <p>
          Podemos pedirte que confirmes tu identidad antes de responder. Si no estás conforme con la respuesta, podés reclamar ante la Agencia de Acceso a la
          Información Pública (AAIP), órgano de control de la ley; la leyenda completa está en la <Enlace href="/privacidad#aaip">Política de privacidad</Enlace>.
        </p>
      </Seccion>

      <Seccion id="duenios" numero={4} titulo="Dueños de locales">
        <p>
          Para reclamar la ficha de tu local, ingresá a ella y tocá &quot;¿Es tu lugar?&quot;. Para corregir otros datos, discutir una verificación o pedir la baja, escribinos indicando el nombre del lugar y tu relación con él. Vamos a pedirte
          que lo acredites. Más información en los <Enlace href="/terminos#duenios">Términos y condiciones</Enlace>.
        </p>
      </Seccion>
    </PaginaLegal>
  );
}
