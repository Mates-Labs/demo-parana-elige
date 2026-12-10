/* Service worker de Paraná Elige. A mano, sin Workbox.
 *
 * Qué hace:
 *  - Precachea solo /offline.html y un ícono.
 *  - Navegaciones: siempre red; si la red falla, /offline.html. NUNCA se guarda HTML.
 *  - Guarda en caché únicamente estáticos con hash (/_next/static) e íconos (/icons).
 * Qué no toca (va directo a la red): /api, /admin, /mi-cuenta, /auth, /ingresar, /_next/image,
 * otros orígenes, pedidos con Authorization o Range y respuestas con no-store/private/Set-Cookie.
 */
const VERSION = "v2";
const CACHE_PRECACHE = `parana-elige-precache-${VERSION}`;
const CACHE_ESTATICOS = `parana-elige-estaticos-${VERSION}`;
const CACHE_ICONOS = `parana-elige-iconos-${VERSION}`;
const CACHES_ACTUALES = [CACHE_PRECACHE, CACHE_ESTATICOS, CACHE_ICONOS];
const TOPE_ENTRADAS = 80;
const OFFLINE = "/offline.html";
const RUTAS_SIN_CACHE = /^\/(?:api|admin|auth|mi-cuenta|ingresar|_next\/image)(?:\/|$)/;

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE_PRECACHE)
      .then((cache) => cache.addAll([OFFLINE, "/icons/icon-192.png"]))
      // Se activa enseguida: la caché es versionada y no hay HTML guardado que pueda quedar desparejo.
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => !CACHES_ACTUALES.includes(c)).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

/** Respuesta apta para guardar: 200, del mismo origen, sin datos de sesión. */
function esCacheable(respuesta) {
  if (!respuesta || respuesta.status !== 200 || respuesta.type !== "basic") return false;
  if (respuesta.headers.has("set-cookie")) return false;
  const control = (respuesta.headers.get("cache-control") || "").toLowerCase();
  return !/no-store|private/.test(control);
}

/** Guarda y recorta la caché al tope (expulsa las más viejas primero). */
async function guardar(nombre, pedido, respuesta) {
  const cache = await caches.open(nombre);
  await cache.put(pedido, respuesta);
  const claves = await cache.keys();
  for (let i = 0; i < claves.length - TOPE_ENTRADAS; i += 1) await cache.delete(claves[i]);
}

/** Estáticos con hash: inmutables, primero la caché. */
async function cachePrimero(pedido, nombre) {
  const guardada = await caches.match(pedido, { cacheName: nombre });
  if (guardada) return guardada;
  const respuesta = await fetch(pedido);
  if (esCacheable(respuesta)) await guardar(nombre, pedido, respuesta.clone());
  return respuesta;
}

/** Íconos: sirve lo guardado y lo refresca en segundo plano. */
async function revalidar(evento, pedido, nombre) {
  const guardada = await caches.match(pedido, { cacheName: nombre });
  const red = fetch(pedido)
    .then(async (respuesta) => {
      if (esCacheable(respuesta)) await guardar(nombre, pedido, respuesta.clone());
      return respuesta;
    })
    .catch(() => undefined);
  if (guardada) {
    evento.waitUntil(red);
    return guardada;
  }
  return (await red) || Response.error();
}

self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  if (pedido.method !== "GET") return;
  if (pedido.headers.has("authorization") || pedido.headers.has("range")) return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;

  if (pedido.mode === "navigate") {
    evento.respondWith(
      fetch(pedido).catch(async () => (await caches.match(OFFLINE, { cacheName: CACHE_PRECACHE })) || Response.error()),
    );
    return;
  }

  if (RUTAS_SIN_CACHE.test(url.pathname)) return;

  if (url.pathname.startsWith("/_next/static/")) {
    evento.respondWith(cachePrimero(pedido, CACHE_ESTATICOS));
  } else if (url.pathname.startsWith("/icons/")) {
    evento.respondWith(revalidar(evento, pedido, CACHE_ICONOS));
  }
});
