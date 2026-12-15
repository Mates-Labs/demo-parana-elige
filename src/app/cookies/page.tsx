import type { Metadata } from "next";
import { Destacado, Enlace, EnlaceExterno, Lista, PaginaLegal, Seccion, type SeccionIndice } from "@/components/legal/PaginaLegal";
import { SITIO } from "@/lib/legal";
import { metadatosPagina } from "@/lib/seo";

export const metadata: Metadata = metadatosPagina({
  titulo: "Política de cookies",
  descripcion: "Paraná Elige usa solo cookies técnicas para mantener tu sesión. Sin publicidad y con medición de visitas sin cookies.",
  ruta: "/cookies",
});

const SECCIONES: SeccionIndice[] = [
  { id: "que-son", titulo: "Qué son las cookies" },
  { id: "cuales", titulo: "Qué cookies usamos" },
  { id: "que-no", titulo: "Qué no usamos" },
  { id: "gestionar", titulo: "Cómo borrarlas o bloquearlas" },
  { id: "previsto", titulo: "Medición de visitas y errores" },
];

export default function PaginaCookies() {
  return (
    <PaginaLegal
      titulo="Política de cookies"
      introduccion={`${SITIO} usa solo cookies técnicas, necesarias para que puedas ingresar y votar. No hay publicidad. Medimos las visitas sin cookies y sin identificarte.`}
      secciones={SECCIONES}
      mostrarVersion={false}
    >
      <Seccion id="que-son" numero={1} titulo="Qué son las cookies">
        <p>
          Son pequeños archivos que el sitio guarda en tu navegador. Algunos son imprescindibles para que una función ande, como mantenerte con la sesión iniciada.
        </p>
      </Seccion>

      <Seccion id="cuales" numero={2} titulo="Qué cookies usamos">
        <p>Todas son técnicas y de sesión; por eso no hace falta un banner de consentimiento para usarlas.</p>
        <Lista>
          <li>
            <strong>Cookies de sesión de autenticación (nombre que empieza con &quot;sb-&quot;)</strong>. Las crea el servicio de autenticación (Supabase) cuando
            ingresás con Google. Guardan tu sesión y se renuevan mientras la usás, para que no tengas que ingresar en cada visita. Se eliminan al cerrar sesión o
            cuando vencen.
          </li>
          <li>
            <strong>Almacenamiento temporal del navegador (sessionStorage)</strong>. Si tocás &quot;Votar&quot; sin haber ingresado, guardamos en esa pestaña qué
            querías votar para completarlo al volver de Google. Lo mismo con el borrador de una reseña o de un lugar que estés proponiendo. Se borra al terminar o al
            cerrar la pestaña.
          </li>
        </Lista>
        <Destacado>Ninguna de estas cookies sirve para publicidad, para seguirte en otros sitios ni para medir tu navegación.</Destacado>
      </Seccion>

      <Seccion id="que-no" numero={3} titulo="Qué no usamos">
        <Lista>
          <li>Cookies de publicidad ni de remarketing.</li>
          <li>Píxeles de seguimiento de redes sociales.</li>
          <li>Herramientas de analítica que usen cookies o te identifiquen.</li>
        </Lista>
        <p>
          Para mostrar fotos de portada y el mapa, tu navegador se conecta con Wikimedia Commons (upload.wikimedia.org) y con OpenStreetMap
          (tile.openstreetmap.org), lo que les expone tu dirección IP. Según sus políticas (
          <EnlaceExterno href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy">Wikimedia</EnlaceExterno> y{" "}
          <EnlaceExterno href="https://osmfoundation.org/wiki/Privacy_Policy">OpenStreetMap</EnlaceExterno>) no los usamos para seguirte; no enviamos cookies
          nuestras a esos servicios.
        </p>
        <p>
          El inicio de sesión con Google lleva a una página de Google, que puede usar sus propias cookies según su política. Eso ocurre en el sitio de Google, no en el
          nuestro.
        </p>
      </Seccion>

      <Seccion id="gestionar" numero={4} titulo="Cómo borrarlas o bloquearlas">
        <p>
          Podés borrar o bloquear las cookies desde la configuración de tu navegador. Si bloqueás las cookies técnicas vas a poder navegar el sitio, pero no vas a
          poder ingresar ni votar.
        </p>
      </Seccion>

      <Seccion id="previsto" numero={5} titulo="Medición de visitas y errores">
        <p>
          Medimos el uso del sitio con <strong>Vercel Web Analytics</strong> y <strong>Vercel Speed Insights</strong> (Vercel Inc., Estados Unidos). Estas
          herramientas <strong>no usan cookies</strong> ni guardan en tu dispositivo un identificador persistente, y no te identifican: reciben datos agregados
          (página vista, país, tipo de dispositivo y tiempos de carga) que no se asocian a tu cuenta. Por eso no necesitan un banner de consentimiento. Más información en la{" "}
          <EnlaceExterno href="https://vercel.com/docs/analytics/privacy-policy">política de privacidad de Vercel Analytics</EnlaceExterno>.
        </p>
        <p>
          Si algo falla en el sitio, guardamos un reporte técnico con el mensaje del error, la página donde ocurrió y cuántas veces pasó. No incluye tu cuenta, tu
          IP ni datos de tu navegador, y se borra a los 14 días.
        </p>
        <p>
          Si en algún momento quisiéramos usar cookies no esenciales, vamos a pedirte tu consentimiento previo con un aviso que te permita aceptar o rechazar con la
          misma facilidad. Más información sobre cómo tratamos tus datos en la <Enlace href="/privacidad">Política de privacidad</Enlace>.
        </p>
      </Seccion>
    </PaginaLegal>
  );
}
