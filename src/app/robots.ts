// robots.txt: se permite todo salvo las zonas privadas o sin valor para buscadores.
// El sitemap se publica con URL absoluta (NEXT_PUBLIC_SITE_URL).

import type { MetadataRoute } from "next";
import { URL_SITIO } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api", "/mi-cuenta", "/ingresar", "/auth"],
      },
    ],
    sitemap: `${URL_SITIO}/sitemap.xml`,
    host: URL_SITIO,
  };
}
