import type { Metadata } from "next";
import { CorreoContacto, Destacado, Enlace, EnlaceExterno, Lista, PaginaLegal, Seccion, type SeccionIndice } from "@/components/legal/PaginaLegal";
import { DESCARGAS_DIA, MINUTOS_REAUTENTICACION } from "@/lib/cuenta";
import { LEGAL, LEYENDA_AAIP, PLAZOS_ARCO, SITIO, datosTitularCompletos } from "@/lib/legal";
import { metadatosPagina } from "@/lib/seo";

export const metadata: Metadata = metadatosPagina({
  titulo: "Política de privacidad",
  descripcion:
    "Qué datos personales trata Paraná Elige, para qué, con quién se comparten, cuánto tiempo se guardan y cómo ejercer tus derechos según la Ley 25.326.",
  ruta: "/privacidad",
});

const SECCIONES: SeccionIndice[] = [
  { id: "responsable", titulo: "Quién es el responsable" },
  { id: "datos", titulo: "Qué datos tratamos" },
  { id: "finalidades", titulo: "Para qué los usamos y con qué base" },
  { id: "terceros", titulo: "Con quién los compartimos" },
  { id: "transferencia", titulo: "Transferencia internacional" },
  { id: "retencion", titulo: "Cuánto tiempo los guardamos" },
  { id: "derechos", titulo: "Tus derechos y cómo ejercerlos" },
  { id: "baja", titulo: "Borrar tu cuenta" },
  { id: "seguridad", titulo: "Seguridad" },
  { id: "menores", titulo: "Menores de edad" },
  { id: "cookies", titulo: "Cookies y analítica" },
  { id: "aaip", titulo: "Autoridad de control" },
  { id: "beneficios", titulo: "Beneficios por votar y revisión de actividad" },
  { id: "cambios", titulo: "Cambios en esta política" },
];

/** Qué pasa con cada dato en la baja: es lo que hace eliminar_datos_usuario() (migración 18). */
const DESTINO_DATOS: [string, string][] = [
  ["Acceso, perfil y constancia de aceptación", "Se borran."],
  ["Votos, historial de votos y huellas de IP", "Se borran, y los rankings se recalculan."],
  ["Reseñas", "Se borran."],
  ["Lugares guardados en Quiero ir", "Se borran."],
  ["Preferencia y avisos por correo", "La preferencia se borra con tu perfil. Los avisos en cola se borran con tu cuenta."],
  ["Fotos", "Se borran, salvo que marques dejar las aprobadas publicadas sin tu nombre."],
  ["Propuestas de lugares pendientes", "Se borran."],
  ["Propuestas ya revisadas", "Quedan sin autor: son datos de un comercio."],
  ["Denuncias que enviaste", "Quedan sin autor y sin tu texto."],
  ["Reclamos, pedidos de cambios y rol de responsable", "Se borran. Si no queda otra persona responsable, el lugar pierde la insignia de verificado."],
  ["Códigos de beneficios por votar", "Los que no usaste quedan anulados y todos se desvinculan de tu cuenta. Se borran 12 meses después de vencido el canje."],
  ["Huella cifrada de tu correo (beneficios)", "Se conserva hasta 30 días después de que vence el beneficio, para que dar de baja la cuenta no permita recibirlo dos veces. No permite conocer tu correo."],
  ["Alertas de actividad sospechosa", "Se corta el vínculo con tu cuenta. Las resueltas se borran a los 12 meses de generadas."],
  ["Registro de auditoría", "Se conserva 24 meses con un identificador interno."],
  ["Copias de seguridad", "Se reemplazan en un máximo de 14 días."],
];

export default function PaginaPrivacidad() {
  return (
    <PaginaLegal
      titulo="Política de privacidad"
      introduccion={`Acá te contamos qué datos personales usa ${SITIO}, para qué, con quién los compartimos y cómo podés controlarlos. Cumplimos la Ley 25.326 de Protección de Datos Personales y su decreto reglamentario 1558/01.`}
      secciones={SECCIONES}
    >
      <Seccion id="responsable" numero={1} titulo="Quién es el responsable">
        <p>
          El responsable del tratamiento de tus datos es <strong>{LEGAL.titular}</strong>
          {datosTitularCompletos() ? (
            <>
              , CUIT {LEGAL.cuit}, con domicilio en {LEGAL.domicilio}.
            </>
          ) : (
            <> (los datos de registro se completan antes del lanzamiento).</>
          )}
        </p>
        <p>
          Contacto para consultas y para ejercer tus derechos: <CorreoContacto />.
        </p>
      </Seccion>

      <Seccion id="datos" numero={2} titulo="Qué datos tratamos">
        <p>Solo guardamos lo necesario para que cada persona vote una vez por categoría y para mantener el sitio seguro.</p>
        <Lista>
          <li>
            <strong>Datos de tu cuenta de Google</strong>, cuando ingresás: nombre, correo electrónico y foto de perfil. No accedemos a tu contraseña ni a tus
            contactos, correos o archivos de Google.
          </li>
          <li>
            <strong>Tu actividad en el sitio</strong>: tus votos (a qué lugar votaste en cada categoría y temporada, y cuándo los cambiaste), tus reseñas,
            los lugares y fotos que proponés, los reportes que hagas y, si sos responsable de un local, tu vínculo con él.
          </li>
          <li>
            <strong>Lugares guardados (&quot;Quiero ir&quot;)</strong>: qué lugares guardaste y cuándo. Hasta 200, privados: solo los ves vos. No se publican ni se
            usan para rankings.
          </li>
          <li>
            <strong>Preferencia de avisos por correo</strong> y, mientras estén activados, los avisos pendientes de envío: de qué lugar, foto o reclamo se trata y,
            si lo rechazamos, el motivo que escribió quien moderó. La cola <strong>no guarda tu correo</strong>: la dirección de tu cuenta de Google se lee recién
            al enviar y se usa solo para esos avisos.
          </li>
          <li>
            <strong>Reclamo de un local</strong>: si pedís verificar la ficha de tu negocio, tu relación con el lugar, lo que nos cuentes para comprobarlo y un
            teléfono o correo de contacto. El contacto solo lo ve quien administra el sitio.
          </li>
          <li>
            <strong>Beneficios por votar</strong> (cuando estén activados): el código que recibís, de qué lugar es, su estado (vigente, usado, suspendido, vencido) y las
            fechas de entrega y canje; y una <strong>huella cifrada de tu correo</strong> (ver sección 13). El local que ofrece el beneficio solo ve que un código es válido
            cuando lo canjea: no ve tu nombre ni tu correo.
          </li>
          <li>
            <strong>Constancia de aceptación</strong>: fecha y versión de los Términos que aceptaste y confirmación de que sos mayor de 18 años.
          </li>
          <li>
            <strong>Huella de la dirección IP</strong>: al votar o reseñar calculamos un código cifrado (hash con sal) a partir de tu IP, para detectar fraude. No
            guardamos la IP en texto plano ni la podemos recuperar a partir del código.
          </li>
          <li>
            <strong>Datos técnicos mínimos de sesión</strong>: cookies técnicas para mantenerte ingresado (ver sección 11).
          </li>
          <li>
            <strong>Contadores agregados</strong>: contamos cuántas veces se toca &quot;WhatsApp&quot;, &quot;Cómo llegar&quot; y otros botones de contacto de cada lugar,
            por día y sin asociarlos a ninguna persona.
          </li>
          <li>
            <strong>Medición de visitas</strong>: páginas vistas, país, tipo de dispositivo y tiempos de carga, en forma agregada y sin cookies (ver sección 11).
          </li>
          <li>
            <strong>Reporte técnico de errores</strong>: si algo falla en el sitio, guardamos el mensaje técnico, la página donde ocurrió y cuántas veces pasó. No
            guardamos tu cuenta, tu IP ni datos de tu navegador.
          </li>
          <li>
            <strong>Lo que nos escribas</strong>: si nos mandás un correo, guardamos el mensaje y tu dirección para responderte.
          </li>
        </Lista>
        <p>No tratamos datos sensibles (salud, religión, ideología, etc.) ni te los pedimos. Tu voto es secreto: los rankings muestran totales, nunca quién votó a quién.</p>
        <p>
          Cuando publicás una reseña se muestran tu nombre y la inicial de tu apellido (por ejemplo, &quot;Ana G.&quot;), junto con si recomendás el lugar, tu
          texto, los aspectos que elegiste y la fecha. No se publican tu apellido completo, tu foto ni tu correo.
        </p>
      </Seccion>

      <Seccion id="finalidades" numero={3} titulo="Para qué los usamos y con qué base">
        <Lista>
          <li>
            <strong>Identificarte y permitirte votar, reseñar y proponer lugares</strong> (una cuenta, un voto por categoría y temporada). Base: tu consentimiento
            y la relación de uso del servicio que vos iniciás.
          </li>
          <li>
            <strong>Prevenir fraude y abuso</strong> (cuentas múltiples, votos automatizados, picos anormales) y moderar contenido. Base: interés legítimo en
            mantener un ranking confiable y tu consentimiento al aceptar los Términos.
          </li>
          <li>
            <strong>Acreditar que aceptaste los Términos y que sos mayor de edad</strong>. Base: tu consentimiento, que damos por prestado cuando marcás las
            casillas de aceptación; podés retirarlo borrando tu cuenta.
          </li>
          <li>
            <strong>Guardarte tu lista de &quot;Quiero ir&quot;</strong> y <strong>avisarte por correo</strong> el resultado de lo que enviaste (lugares, fotos y
            reclamos). Base: tu pedido al guardar o al enviar, y tu elección: los avisos vienen activados, no llevan publicidad y los apagás en{" "}
            <Enlace href="/mi-cuenta#mis-avisos">tu cuenta</Enlace> o con el enlace de baja que trae cada correo (se da de baja con un toque, sin ingresar).
          </li>
          <li>
            <strong>Responder consultas y reclamos</strong>, incluidos los pedidos de derechos sobre tus datos. Base: tu pedido y obligaciones legales.
          </li>
          <li>
            <strong>Mejorar el servicio</strong> con estadísticas agregadas que no te identifican y con los reportes técnicos de errores, para detectar y corregir fallas.
          </li>
        </Lista>
        <p>
          No vendemos tus datos, no los usamos para publicidad de terceros ni para armar perfiles comerciales. Tus datos no se usan para tomar decisiones
          automatizadas con efectos jurídicos sobre vos; los controles antifraude señalan casos que una persona revisa antes de actuar sobre una cuenta.
        </p>
      </Seccion>

      <Seccion id="terceros" numero={4} titulo="Con quién los compartimos">
        <p>Usamos proveedores que tratan datos por nuestra cuenta y solo para prestar el servicio:</p>
        <Lista>
          <li>
            <strong>Supabase</strong>: base de datos, autenticación y almacenamiento de fotos. Los datos están alojados en la región de São Paulo, Brasil.
          </li>
          <li>
            <strong>Vercel</strong> (Vercel Inc., Estados Unidos): hosting y entrega del sitio. Procesa datos técnicos de conexión (como la IP) para servir las páginas.
            También presta la medición de visitas y de velocidad (Vercel Web Analytics y Speed Insights), que funciona sin cookies y sin identificar personas (ver
            sección 11).
          </li>
          <li>
            <strong>Google</strong>: inicio de sesión con tu cuenta de Google. Google trata tus datos según su propia política; nosotros recibimos solo nombre,
            correo y foto.
          </li>
          <li>
            <strong>Proveedor de correo</strong> (Gmail de Google o Resend, según la configuración): envía los avisos. Recibe tu dirección y el texto de cada aviso,
            solo en el momento de enviarlo.
          </li>
        </Lista>
        <p>
          Además, <strong>tu navegador se conecta directamente</strong> con otros servicios para mostrarte contenido, lo que les expone tu dirección IP y datos
          técnicos del navegador (nosotros no se los enviamos):
        </p>
        <Lista>
          <li>
            <strong>Wikimedia Commons</strong> (upload.wikimedia.org): fotos de portadas de categorías y secciones. Ver su{" "}
            <EnlaceExterno href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy">política de privacidad</EnlaceExterno>.
          </li>
          <li>
            <strong>OpenStreetMap</strong> (tile.openstreetmap.org): mosaicos del mapa. Ver la{" "}
            <EnlaceExterno href="https://osmfoundation.org/wiki/Privacy_Policy">política de privacidad de la Fundación OpenStreetMap</EnlaceExterno>.
          </li>
        </Lista>
        <p>
          Podemos comunicar datos a autoridades judiciales o administrativas cuando una norma o una orden fundada lo exija. Fuera de esos casos no cedemos tus
          datos a terceros. Las personas que administran el sitio acceden a lo necesario para moderar y resolver reclamos.
        </p>
      </Seccion>

      <Seccion id="transferencia" numero={5} titulo="Transferencia internacional">
        <p>
          Nuestros proveedores operan fuera de Argentina: los datos se alojan en Brasil (Supabase, São Paulo) y parte del procesamiento técnico puede hacerse en
          Estados Unidos u otros países donde Vercel y Google tienen infraestructura. Además, la Fundación Wikimedia (Estados Unidos) y la Fundación OpenStreetMap (Reino Unido) reciben tu IP cuando tu navegador pide las fotos de portada y los mosaicos del mapa. Esa transferencia es necesaria para brindar el servicio. Al aceptar los
          Términos y esta política consentís expresamente esa transferencia, y elegimos proveedores que se comprometen a proteger los datos con medidas de seguridad
          y confidencialidad contractuales.
        </p>
      </Seccion>

      <Seccion id="retencion" numero={6} titulo="Cuánto tiempo los guardamos">
        <p>Aplicamos un proceso automático diario que borra o anula lo que ya no necesitamos:</p>
        <Lista>
          <li>
            <strong>Huella de IP</strong> en votos, historial de votos, reseñas y alertas de actividad sospechosa: se elimina a los <strong>90 días</strong>. A los 90 días
            las alertas también pierden la referencia a la cuenta señalada.
          </li>
          <li>
            <strong>Alertas de actividad sospechosa ya resueltas</strong> (revisadas o descartadas): <strong>12 meses</strong> contados desde que se generó la alerta, no desde que se resolvió.
          </li>
          <li>
            <strong>Beneficios por votar</strong>: la huella cifrada del correo se borra <strong>30 días</strong> después de que vence el plazo de canje, y los códigos,{" "}
            <strong>12 meses</strong> después de ese vencimiento.
          </li>
          <li>
            <strong>Contadores de límite de uso</strong> (para frenar ráfagas de pedidos): se borran al día.
          </li>
          <li>
            <strong>Registro de auditoría</strong> de acciones de moderación y administración: <strong>24 meses</strong>.
          </li>
          <li>
            <strong>Reportes técnicos de errores</strong>: <strong>14 días</strong>.
          </li>
          <li>
            <strong>Reportes ya resueltos o descartados</strong>: <strong>12 meses</strong>.
          </li>
          <li>
            <strong>Reseñas rechazadas</strong>: <strong>12 meses</strong> desde su revisión.
          </li>
          <li>
            <strong>Contacto que dejaste en un reclamo</strong>: se borra <strong>30 días</strong> después de que resolvamos la solicitud.
          </li>
          <li>
            <strong>Correcciones y pedidos de baja ya resueltos</strong>: <strong>12 meses</strong>. Un reclamo aprobado se conserva mientras seas responsable del
            local.
          </li>
          <li>
            <strong>Borrador de una reseña sin enviar</strong>: queda solo en la pestaña de tu navegador y se descarta al cerrarla.
          </li>
          <li>
            <strong>Avisos por correo</strong>: cada aviso de la cola, enviado o no, se borra a los <strong>30 días</strong> de crearse.
          </li>
          <li>
            <strong>Lugares guardados</strong>: hasta que los quites o borres tu cuenta.
          </li>
          <li>
            <strong>Cuenta, votos y reseñas publicadas</strong>: mientras tu cuenta esté activa. Al borrarla se eliminan (ver sección 8).
          </li>
          <li>
            <strong>Propuestas de lugares</strong>: al borrar tu cuenta se eliminan las que siguen pendientes de revisión. Las ya revisadas se conservan sin tu
            nombre, porque son datos de un comercio.
          </li>
          <li>
            <strong>Copias de seguridad</strong>: se reemplazan en un máximo de <strong>14 días</strong>.
          </li>
        </Lista>
        <p>
          Podemos conservar por más tiempo, y solo lo imprescindible, los datos que necesitemos para cumplir una obligación legal o para defendernos de un reclamo.
        </p>
      </Seccion>

      <Seccion id="derechos" numero={7} titulo="Tus derechos y cómo ejercerlos">
        <p>La Ley 25.326 te reconoce estos derechos sobre tus datos personales, que son gratuitos:</p>
        <Lista>
          <li>
            <strong>Acceso</strong>: saber qué datos tuyos tenemos. Con la sesión iniciada los descargás al momento desde{" "}
            <Enlace href="/mi-cuenta#tus-datos">tu cuenta, sección Tus datos</Enlace>: es un archivo JSON, hasta {DESCARGAS_DIA} veces por día. No incluye la
            huella cifrada de la IP, los contadores de límite de uso ni los registros internos de moderación. Si lo pedís por correo, respondemos en un máximo
            de {PLAZOS_ARCO.acceso}.
          </li>
          <li>
            <strong>Rectificación y actualización</strong>: corregir datos inexactos o desactualizados. Plazo: {PLAZOS_ARCO.rectificacionSupresion}.
          </li>
          <li>
            <strong>Supresión</strong>: borrar tus datos. Podés eliminar tu cuenta vos en el momento (ver sección 8) o pedírnoslo por correo, con un plazo de{" "}
            {PLAZOS_ARCO.rectificacionSupresion}.
          </li>
          <li>
            <strong>Retirar tu consentimiento</strong> en cualquier momento, lo que implica dejar de usar las funciones que requieren cuenta.
          </li>
        </Lista>
        <p>
          Para rectificar un dato, o si no podés usar las opciones de tu cuenta, escribí a <CorreoContacto /> desde el mismo correo con el que ingresás, indicando qué derecho querés ejercer. Podemos pedirte que
          confirmes tu identidad para proteger tus datos. Más detalles en <Enlace href="/contacto">Contacto</Enlace>.
        </p>
        <p>
          Si no respondemos en esos plazos o no estás conforme, podés presentar un reclamo ante la autoridad de control (sección 12).
        </p>
      </Seccion>

      <Seccion id="baja" numero={8} titulo="Borrar tu cuenta">
        <p>
          Podés eliminar tu cuenta desde <Enlace href="/mi-cuenta#tus-datos">tu cuenta, sección Tus datos</Enlace>. Antes de confirmar te mostramos qué se
          borra y qué queda. Es inmediato y no se puede deshacer. Por seguridad, tenés que haber iniciado sesión en los últimos {MINUTOS_REAUTENTICACION}{" "}
          minutos.
        </p>
        <table className="w-full table-fixed border-collapse text-left text-[0.9375rem] leading-snug">
          <caption className="sr-only">Qué pasa con cada dato al eliminar tu cuenta</caption>
          <thead>
            <tr className="border-b-2 border-monte">
              <th scope="col" className="w-[40%] py-2 pr-3 font-bold">
                Dato
              </th>
              <th scope="col" className="py-2 font-bold">
                Qué pasa
              </th>
            </tr>
          </thead>
          <tbody>
            {DESTINO_DATOS.map(([dato, destino]) => (
              <tr key={dato} className="border-b border-linea align-top">
                <th scope="row" className="py-2.5 pr-3 font-bold [overflow-wrap:anywhere]">
                  {dato}
                </th>
                <td className="py-2.5">{destino}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Las cuentas suspendidas y las de administración no se pueden borrar desde la web: tienen que pedirlo por correo a <CorreoContacto /> con el asunto
          &quot;Baja de cuenta&quot;.
        </p>
        <p>
          Tu cuenta de Google es independiente: borrar tu cuenta de {SITIO} no la afecta. Podés además quitarle el acceso a {SITIO} desde la configuración de
          seguridad de tu cuenta de Google.
        </p>
      </Seccion>

      <Seccion id="seguridad" numero={9} titulo="Seguridad">
        <p>
          Aplicamos medidas técnicas y organizativas razonables: conexión cifrada (HTTPS), control de acceso por usuario con reglas a nivel de base de datos, huellas
          cifradas en lugar de IP, acceso restringido de las personas que administran el sitio y registro de sus acciones. Ningún sistema es infalible; si
          detectáramos un incidente que afecte tus datos, actuaremos para contenerlo y te avisaremos cuando corresponda.
        </p>
      </Seccion>

      <Seccion id="menores" numero={10} titulo="Menores de edad">
        <p>
          {SITIO} es solo para mayores de 18 años. No recolectamos intencionalmente datos de menores. Si detectamos o nos informan que una cuenta pertenece a una
          persona menor de 18 años, la damos de baja y borramos sus datos. Si sos madre, padre o tutor y creés que tu hijo o hija usó el sitio, escribinos.
        </p>
      </Seccion>

      <Seccion id="cookies" numero={11} titulo="Cookies y analítica">
        <p>
          Usamos únicamente cookies técnicas para mantener tu sesión iniciada. No usamos cookies de publicidad ni de seguimiento.
        </p>
        <p>
          Para saber cuánto se usa el sitio y qué tan rápido carga, usamos <strong>Vercel Web Analytics</strong> y <strong>Vercel Speed Insights</strong> (Vercel
          Inc., Estados Unidos). Funcionan <strong>sin cookies</strong> y sin guardar datos que te identifiquen: reciben datos agregados como la página vista, el
          país, el tipo de dispositivo y los tiempos de carga, y no se asocian a tu cuenta.
          Por eso no pedimos un aviso de consentimiento para ellas. Más información en la{" "}
          <EnlaceExterno href="https://vercel.com/docs/analytics/privacy-policy">política de privacidad de Vercel Analytics</EnlaceExterno>.
        </p>
        <p>
          El detalle de las cookies está en la <Enlace href="/cookies">Política de cookies</Enlace>.
        </p>
      </Seccion>

      <Seccion id="aaip" numero={12} titulo="Autoridad de control">
        <Destacado>{LEYENDA_AAIP}</Destacado>
        <p>
          Podés presentar denuncias y reclamos en el sitio de la{" "}
          <EnlaceExterno href="https://www.argentina.gob.ar/aaip">Agencia de Acceso a la Información Pública (AAIP)</EnlaceExterno>.
        </p>
      </Seccion>

      <Seccion id="beneficios" numero={13} titulo="Beneficios por votar y revisión de actividad">
        <p>
          Algunos locales pueden ofrecer un beneficio a quien vote por ellos. <strong>Hoy esos beneficios están apagados</strong>: no se muestran ni se entregan. Esta
          sección describe cómo tratamos los datos cuando se activen y cómo revisamos votos sospechosos, que ya funciona.
        </p>
        <p>
          <strong>Beneficios.</strong> Si votás por un lugar con la etiqueta &quot;Beneficio por votar&quot;, te damos un código que ves solo vos en{" "}
          <Enlace href="/mi-cuenta#mis-beneficios">tu cuenta</Enlace>. Para entregar <strong>un solo código por persona</strong> aunque cambies el voto, vuelvas o borres la
          cuenta, calculamos una <strong>huella cifrada de tu correo</strong> (HMAC con una clave secreta del servidor, sobre el correo normalizado). La huella no permite
          recuperar tu correo, no se muestra a nadie y no se incluye en la copia de tus datos. Base: tu voto, que es el pedido del beneficio, y nuestro interés legítimo
          en evitar abusos.
        </p>
        <p>
          <strong>Plazos.</strong> La huella se borra 30 días después de que vence el plazo de canje; los códigos, 12 meses después. Si borrás tu cuenta, los códigos sin
          usar se anulan, todos se desvinculan de vos y la huella queda hasta ese plazo (ver sección 8).
        </p>
        <p>
          <strong>El local.</strong> El local ofrece y cumple el beneficio, y es responsable de él; {SITIO} no lo garantiza. Cuando el responsable verificado canjea un
          código solo ve si es válido y qué beneficio es.
        </p>
        <p>
          <strong>Revisión de actividad sospechosa.</strong> Para que el ranking sea confiable detectamos patrones raros: muchas cuentas desde la misma conexión, cuentas
          recién creadas que votan enseguida, cambios de voto repetidos o ritmos imposibles para una persona. Para recibir un beneficio la cuenta tiene que tener más de 24
          horas y hay un máximo de 3 beneficios cada 7 días. Ningún voto se anula automáticamente: una persona del equipo revisa cada alerta y decide. La anulación es{" "}
          <strong>reversible</strong>: nada se borra y los votos se pueden restaurar. Si tu voto se anula, en tu cuenta lo ves como &quot;Revisión de actividad
          sospechosa&quot; y, si hay un código, queda suspendido hasta que se restaure. Si creés que es un error, escribinos desde <Enlace href="/contacto">Contacto</Enlace>:
          podés pedir la revisión, el acceso y la rectificación de tus datos.
        </p>
      </Seccion>

      <Seccion id="cambios" numero={14} titulo="Cambios en esta política">
        <p>
          Si cambiamos esta política, publicamos la nueva versión acá con su fecha de actualización. Si el cambio afecta de forma importante el uso de tus datos,
          te lo avisamos en el sitio y, cuando corresponda, te pedimos aceptar de nuevo.
        </p>
        <Destacado>Última actualización: {LEGAL.actualizado}.</Destacado>
      </Seccion>
    </PaginaLegal>
  );
}
