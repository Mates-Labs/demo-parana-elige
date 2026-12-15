// Inserta datos estructurados (JSON-LD) en la página. Server Component: no suma JS al cliente.
// El contenido se serializa con "<" escapado (ver serializarJsonLd), así ningún texto puede cerrar la etiqueta.

import { serializarJsonLd } from "@/lib/seo-lugar";

export function JsonLd({ datos }: { datos: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializarJsonLd(datos) }} />;
}
