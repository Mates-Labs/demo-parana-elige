import type { Metadata } from "next";
import { CorreoContacto, Destacado, Enlace, EnlaceExterno, Lista, PaginaLegal, Seccion, type SeccionIndice } from "@/components/legal/PaginaLegal";
import { LEGAL, SITIO, datosTitularCompletos } from "@/lib/legal";
import { metadatosPagina } from "@/lib/seo";

export const metadata: Metadata = metadatosPagina({
  titulo: "Términos y condiciones",
  descripcion: "Las reglas para usar Paraná Elige, votar, dejar reseñas y proponer lugares: edad mínima, conducta, contenido, moderación y ley aplicable.",
  ruta: "/terminos",
});

const SECCIONES: SeccionIndice[] = [
  { id: "objeto", titulo: "Qué es Paraná Elige" },
  { id: "edad", titulo: "Edad mínima y aceptación" },
  { id: "cuenta", titulo: "Tu cuenta y tu conducta" },
  { id: "votacion", titulo: "Reglas de votación y antifraude" },
  { id: "beneficios", titulo: "Beneficios por votar y antifraude" },
  { id: "contenido", titulo: "Reseñas, fotos y contenido tuyo" },
  { id: "propuestas", titulo: "Propuestas de lugares" },
  { id: "duenios", titulo: "Reclamos y bajas de dueños de locales" },
  { id: "propiedad", titulo: "Propiedad intelectual y fuentes" },
  { id: "responsabilidad", titulo: "Límite de responsabilidad" },
  { id: "suspension", titulo: "Suspensión y baneo" },
  { id: "cambios", titulo: "Cambios en estos términos" },
  { id: "ley", titulo: "Ley aplicable y jurisdicción" },
];

export default function PaginaTerminos() {
  return (
    <PaginaLegal
      titulo="Términos y condiciones"
      introduccion={`Estas son las reglas para usar ${SITIO}. Al ingresar y votar las aceptás, así que te pedimos que las leas.`}
      secciones={SECCIONES}
    >
      <Seccion id="objeto" numero={1} titulo="Qué es Paraná Elige">
        <p>
          {SITIO} es un sitio web que arma rankings públicos de lugares de Paraná (Entre Ríos) a partir de los votos de las personas que lo usan: dónde comer,
          tomar algo, pasear y más. También muestra fichas de cada lugar, un mapa y reseñas.
        </p>
        <p>
          El sitio lo opera {LEGAL.titular}
          {datosTitularCompletos() ? (
            <>
              , CUIT {LEGAL.cuit}, con domicilio en {LEGAL.domicilio}.
            </>
          ) : (
            <> (los datos de registro se completan antes del lanzamiento).</>
          )}{" "}
          Podés escribirnos desde <Enlace href="/contacto">Contacto</Enlace>.
        </p>
        <p>
          Los rankings reflejan la opinión de quienes votan. No son una auditoría, una certificación ni una recomendación comercial, y no tienen ningún vínculo
          con los lugares que aparecen. Más detalles en las <Enlace href="/bases-del-ranking">Bases del ranking</Enlace>.
        </p>
      </Seccion>

      <Seccion id="edad" numero={2} titulo="Edad mínima y aceptación">
        <p>
          Para votar, reseñar, proponer lugares o tener una cuenta tenés que tener <strong>18 años o más</strong> y capacidad legal para aceptar estos términos.
          Podés navegar el sitio sin cuenta.
        </p>
        <p>
          La primera vez que votás te pedimos dos confirmaciones: que tenés 18 años o más y que leíste y aceptás estos términos. Guardamos la fecha y la versión
          que aceptaste. Si los términos cambian de forma importante, te pedimos aceptarlos de nuevo antes de volver a votar.
        </p>
        <p>
          Si descubrimos que una cuenta pertenece a una persona menor de 18 años, la damos de baja. Más sobre esto en la <Enlace href="/privacidad">Política de Privacidad</Enlace>.
        </p>
      </Seccion>

      <Seccion id="cuenta" numero={3} titulo="Tu cuenta y tu conducta">
        <p>
          Ingresás con tu cuenta de Google. Nosotros no vemos ni guardamos tu contraseña de Google. Sos responsable de lo que se haga desde tu cuenta, así que cuidá
          el acceso a tu dispositivo y a tu cuenta de Google.
        </p>
        <p>Al usar el sitio te comprometés a no:</p>
        <Lista>
          <li>crear ni usar más de una cuenta por persona, ni prestar o vender tu cuenta;</li>
          <li>votar por medios automáticos (programas, bots, scripts) ni coordinar votos pagos o masivos a favor de un lugar;</li>
          <li>hacerte pasar por otra persona ni por el dueño o personal de un local;</li>
          <li>publicar contenido ilegal, ofensivo, discriminatorio, difamatorio, que viole la privacidad de otras personas o que sea publicidad encubierta;</li>
          <li>intentar vulnerar la seguridad del sitio, extraer datos de forma masiva o sobrecargar el servicio;</li>
          <li>usar el sitio para fines ilícitos o para perjudicar a un local o a otras personas.</li>
        </Lista>
        <p>
          Con tu cuenta también podés guardar lugares en <strong>&quot;Quiero ir&quot;</strong> (hasta 200). Es una lista privada: solo vos la ves y se borra con tu
          cuenta. Y podés recibir <strong>avisos por correo</strong> sobre lo que enviaste (si aprobamos o no un lugar, una foto o un reclamo). Vienen activados, no
          incluyen publicidad y los apagás cuando quieras desde tu cuenta o con el enlace de baja de cada correo.
        </p>
      </Seccion>

      <Seccion id="votacion" numero={4} titulo="Reglas de votación y antifraude">
        <Lista>
          <li>
            Cada persona tiene <strong>un voto por categoría y por temporada</strong>. Podés cambiar tu voto cuando quieras mientras la temporada esté abierta;
            siempre cuenta el último.
          </li>
          <li>Tu voto es secreto: los rankings muestran totales, nunca quién votó a quién.</li>
          <li>
            Para cuidar que el ranking sea justo usamos controles antifraude: límites de votos por cuenta y por conexión (guardamos una huella cifrada de la IP, no la
            IP en texto plano), detección de picos de votos anormales sobre un lugar y restricciones para cuentas recién creadas.
          </li>
          <li>
            Podemos <strong>anular votos</strong> que sospechemos fraudulentos o que violen estos términos, y los lugares afectados pueden perder esos votos del
            ranking. Las decisiones de moderación se toman con criterio razonable y podés escribirnos para pedir una revisión.
          </li>
        </Lista>
        <p>
          El detalle de cómo funciona el ranking está en las <Enlace href="/bases-del-ranking">Bases del ranking</Enlace>.
        </p>
      </Seccion>

      <Seccion id="beneficios" numero={5} titulo="Beneficios por votar y antifraude">
        <p>
          <strong>Hoy los beneficios por votar están apagados</strong>: no se muestran ni se entregan. Cuando se activen, rigen estas reglas, que también se muestran en cada
          beneficio antes de votar.
        </p>
        <Lista>
          <li>
            <strong>Quién ofrece el beneficio.</strong> Lo ofrece y lo cumple el local; {SITIO} solo lo informa y entrega el código. {SITIO} no garantiza el beneficio ni
            responde por su cumplimiento. Si un local no lo respeta, escribinos desde <Enlace href="/contacto">Contacto</Enlace> y podemos pausar el beneficio de ese local.
          </li>
          <li>
            <strong>Información clara.</strong> Cada beneficio indica qué incluye, sus condiciones, hasta cuándo se entrega, hasta cuándo se puede usar y cuántos códigos
            quedan. Esas condiciones no cambian una vez entregado el primer código, y un local puede pausar la entrega pero debe honrar los códigos ya emitidos (Ley
            24.240 de Defensa del Consumidor).
          </li>
          <li>
            <strong>Quién lo recibe.</strong> Lo recibe quien vota o cambia el voto hacia ese lugar dentro de la vigencia, mientras haya códigos. Es <strong>un código por
            persona</strong> y por beneficio, aunque cambies el voto, vuelvas a votar o borres tu cuenta. Hace falta una cuenta con más de 24 horas y hay un máximo de 3
            beneficios cada 7 días. Quien ya había votado antes del inicio del beneficio no lo recibe.
          </li>
          <li>
            <strong>No es dinero ni un sorteo.</strong> El beneficio no se canjea por dinero, no se transfiere ni se vende. Cada voto válido recibe lo mismo mientras haya
            stock. Vender, comprar o intercambiar votos o códigos está prohibido y los votos involucrados se anulan.
          </li>
          <li>
            <strong>Canje.</strong> El código lo canjea el responsable verificado del lugar (o el equipo de {SITIO}) y se marca como usado una sola vez. Vence en la fecha
            indicada.
          </li>
          <li>
            <strong>Revisión de actividad sospechosa.</strong> Si detectamos señales de fraude (cuentas recién creadas, muchas cuentas desde una misma conexión, cambios de
            voto repetidos, ritmos imposibles), una persona del equipo revisa los votos. Un voto anulado deja de contar en el ranking y su código de beneficio queda suspendido.
            Verás el voto como &quot;Revisión de actividad sospechosa&quot; en tu cuenta. La anulación es reversible: si fue un error, escribinos y lo restauramos, y el código
            se reactiva. Ningún voto se anula de forma automática.
          </li>
          <li>
            <strong>Datos.</strong> Para entregar un solo código por persona usamos una huella cifrada de tu correo. El detalle y los plazos están en la{" "}
            <Enlace href="/privacidad#beneficios">Política de privacidad</Enlace>.
          </li>
        </Lista>
      </Seccion>

      <Seccion id="contenido" numero={6} titulo="Reseñas, fotos y contenido tuyo">
        <p>
          Podés enviar reseñas, fotos, textos y propuestas (&quot;tu contenido&quot;). Seguís siendo autor y titular de tu contenido. Declarás que es tuyo
          o que tenés derecho a compartirlo, que dice la verdad según tu experiencia y que no infringe derechos de nadie.
        </p>
        <p>
          Al enviarlo nos das una <strong>licencia gratuita, no exclusiva y por el tiempo que el contenido esté publicado</strong> para alojarlo, mostrarlo,
          reproducirlo, adaptarlo técnicamente (por ejemplo recortar o comprimir una foto) y comunicarlo públicamente dentro de {SITIO} y en sus vistas previas al
          compartir links. No lo vendemos ni lo usamos para publicidad de terceros. Si lo borrás o se da de baja tu cuenta, dejamos de mostrarlo, con estas
          excepciones, que conservan esta licencia: las propuestas de lugares que ya revisamos (nombre, dirección, descripción y categorías), que quedan sin tu
          nombre porque son datos de un comercio y siguen publicadas si las aprobamos; las fotos aprobadas que al eliminar la cuenta elijas dejar publicadas sin
          tu nombre; y las copias que debamos conservar por obligación legal o para resolver un reclamo.
        </p>
        <p>
          <strong>Moderación.</strong> Las reseñas y otros contenidos pueden revisarse antes o después de publicarse. Podemos rechazar, editar mínimamente (por
          ejemplo ocultar un dato personal) o quitar contenido que viole estos términos, sea falso, ofensivo, repetido o parezca una reseña interesada (del dueño,
          de competidores o a cambio de algo). Cualquier persona puede reportar contenido desde el sitio.
        </p>
        <p>
          <strong>Reglas de las reseñas.</strong> Una reseña es tu experiencia en el lugar: decís si lo recomendás o no, la contás en 10 a 500 caracteres y, si
          querés, marcás hasta tres aspectos. No hay puntajes ni estrellas, y las reseñas no cambian el orden de los rankings.
        </p>
        <Lista>
          <li>
            Una reseña por persona y por lugar. Podés editarla o borrarla; al editarla vuelve a revisión.
          </li>
          <li>Para reseñar, tu cuenta tiene que tener al menos 24 horas. Hay un máximo de reseñas por día.</li>
          <li>No podés reseñar un lugar del que sos responsable, ni uno que propusiste.</li>
          <li>Sin enlaces, correos, teléfonos, publicidad, insultos, datos personales de otras personas ni acusaciones que no puedas sostener.</li>
          <li>Las reseñas se revisan antes de publicarse. Una reseña con varias denuncias de personas distintas se oculta hasta que la revisemos.</li>
          <li>
            Se publican con tu nombre y la inicial del apellido. El porcentaje de recomendación de un lugar se muestra recién cuando tiene cinco reseñas o más.
          </li>
        </Lista>
        <p>
          Los responsables verificados de un local no pueden editar ni borrar las reseñas de su ficha. Pueden denunciarlas o escribirnos desde{" "}
          <Enlace href="/contacto">Contacto</Enlace>.
        </p>
      </Seccion>

      <Seccion id="propuestas" numero={7} titulo="Propuestas de lugares">
        <p>
          Podés proponer un lugar que no esté en el sitio. Tu propuesta queda pendiente hasta que la revisemos: puede aprobarse, pedirte más datos o rechazarse. Solo
          se aceptan lugares reales de Paraná y alrededores, con información veraz. No garantizamos que una propuesta se publique ni en qué plazo.
        </p>
        <p>
          Los datos de contacto que informes de un local (teléfono, redes, web) tienen que ser los públicos y oficiales del local, no datos personales de terceros.
        </p>
      </Seccion>

      <Seccion id="duenios" numero={8} titulo="Reclamos y bajas de dueños de locales">
        <p>Si sos dueño o responsable de un lugar que aparece en el sitio, podés:</p>
        <Lista>
          <li>
            <strong>Reclamar la ficha</strong> desde el botón &quot;¿Es tu lugar?&quot;. Te vamos a pedir que acredites que sos el dueño o el encargado. Una vez
            verificado, la ficha lo indica y podés proponer cambios de teléfono, WhatsApp, Instagram, web y horarios, que se publican cuando los aprobamos.
          </li>
          <li>
            <strong>Pedir correcciones</strong> de datos incorrectos o desactualizados.
          </li>
          <li>
            <strong>Pedir la baja</strong> de la ficha de tu local. La atendemos si acreditás ser responsable y, cuando corresponde, retiramos el lugar del sitio.
          </li>
        </Lista>
        <p>
          Reclamar o dar de baja una ficha no cambia los votos ya emitidos por la gente ni da derecho a modificar el ranking. Ningún local puede pagar por mejorar su
          posición. Para corregir otros datos, pedir la baja o discutir una verificación, escribinos desde <Enlace href="/contacto">Contacto</Enlace> indicando el
          nombre del lugar y tu relación con él. Podemos quitar la verificación si deja de corresponder.
        </p>
      </Seccion>

      <Seccion id="propiedad" numero={9} titulo="Propiedad intelectual y fuentes">
        <p>
          El diseño, las ilustraciones, el código y la marca de {SITIO} pertenecen a {LEGAL.titular}, salvo lo que se indica a continuación. No podés copiarlos,
          reutilizarlos ni explotarlos comercialmente sin permiso por escrito.
        </p>
        <Lista>
          <li>
            <strong>Mapa y datos de lugares.</strong> Parte de los datos geográficos y de los lugares provienen de{" "}
            <EnlaceExterno href="https://www.openstreetmap.org/copyright">OpenStreetMap</EnlaceExterno>: © colaboradores de OpenStreetMap, disponibles bajo la
            licencia abierta ODbL. Si reutilizás esos datos, tenés que atribuirlos y respetar esa licencia.
          </li>
          <li>
            <strong>Fotos.</strong> Muchas fotos son de{" "}
            <EnlaceExterno href="https://commons.wikimedia.org/">Wikimedia Commons</EnlaceExterno> y se publican bajo licencias Creative Commons u otras libres. En
            cada foto mostramos su autoría y licencia; al reutilizarlas tenés que cumplir esas condiciones. Las fotos de Wikimedia Commons se muestran reducidas y
            recortadas, y mantienen su licencia. Otras fotos son del relevamiento propio o enviadas por usuarios (ver sección 6).
          </li>
          <li>Los nombres y marcas de los locales pertenecen a sus dueños y se usan solo para identificarlos.</li>
        </Lista>
        <p>
          Si creés que algún contenido infringe un derecho tuyo, escribinos desde <Enlace href="/contacto">Contacto</Enlace> con los datos necesarios para
          identificarlo y lo revisamos con prioridad.
        </p>
      </Seccion>

      <Seccion id="responsabilidad" numero={10} titulo="Límite de responsabilidad">
        <p>
          Hacemos lo posible para que la información sea correcta y el sitio funcione, pero el servicio se ofrece &quot;tal cual está&quot; y puede tener
          interrupciones, errores o datos desactualizados (horarios, teléfonos, precios, si un local sigue abierto). Antes de ir a un lugar conviene confirmar los
          datos con el propio local. El estado &quot;Abierto ahora&quot; sale de los horarios cargados en cada ficha, en hora de Paraná: es orientativo, y los lugares sin
          horario cargado no aparecen en ese filtro.
        </p>
        <p>
          Las reseñas y los votos son opiniones de personas usuarias; {LEGAL.titular} no las respalda ni responde por su contenido. Tampoco es responsable por la
          calidad, seguridad o atención de los lugares listados, que son terceros independientes, ni por los links a sitios externos.
        </p>
        <p>
          En la medida que la ley lo permita, {LEGAL.titular} no responde por daños indirectos derivados del uso del sitio. Nada de lo dicho en estos términos limita
          derechos que la ley te reconoce de forma irrenunciable, incluidos los de la Ley 24.240 de Defensa del Consumidor cuando sea aplicable, ni la
          responsabilidad por dolo o culpa grave.
        </p>
      </Seccion>

      <Seccion id="suspension" numero={11} titulo="Suspensión y baneo">
        <p>
          Si incumplís estos términos (por ejemplo por fraude de votos, cuentas múltiples, contenido prohibido o intentos de vulnerar el sitio) podemos anular tus
          votos, quitar tu contenido, restringir funciones o suspender o dar de baja tu cuenta, de forma temporal o definitiva, y bloquear nuevos registros asociados.
        </p>
        <p>
          Cuando sea posible te avisamos el motivo. Si pensás que fue un error, escribinos desde <Enlace href="/contacto">Contacto</Enlace> y lo revisamos. Podés dejar
          de usar el sitio y eliminar tu cuenta cuando quieras desde la sección Tus datos de tu cuenta (ver{" "}
          <Enlace href="/privacidad#baja">Borrar tu cuenta</Enlace>).
        </p>
      </Seccion>

      <Seccion id="cambios" numero={12} titulo="Cambios en estos términos">
        <p>
          Podemos modificar estos términos, por ejemplo si cambia el sitio o la ley. Publicamos la versión nueva en esta página con su fecha. Si el cambio es
          importante, te pedimos aceptarlo de nuevo antes de seguir votando. Seguir usando el sitio después de un cambio menor implica que lo aceptás.
        </p>
        <Destacado>
          Versión vigente: {LEGAL.version}. Última actualización: {LEGAL.actualizado}.
        </Destacado>
      </Seccion>

      <Seccion id="ley" numero={13} titulo="Ley aplicable y jurisdicción">
        <p>
          Estos términos se rigen por las leyes de la República Argentina. Para cualquier controversia, las partes se someten a los{" "}
          <strong>tribunales ordinarios de la ciudad de Paraná, provincia de Entre Ríos</strong>.
        </p>
        <p>
          Si usás el sitio como consumidor, esa elección no te quita los derechos que la Ley 24.240 te reconoce, incluida la posibilidad de iniciar acciones ante los
          tribunales de tu domicilio o ante las autoridades de defensa del consumidor que correspondan.
        </p>
        <p>
          Dudas o reclamos: <CorreoContacto />.
        </p>
      </Seccion>
    </PaginaLegal>
  );
}
