/* Service worker de Super MU.
 * Reglas de privacidad: NUNCA se guarda en caché la API ni las páginas internas (ventas, clientes, caja…).
 * Solo se guardan archivos estáticos (JS, CSS, fuentes, íconos) y la pantalla "sin conexión". */
const VERSION = "v1";
const CACHE_ESTATICO = `mu-estatico-${VERSION}`;
const CACHE_BASE = `mu-base-${VERSION}`;
const PRECARGA = ["/offline", "/icons/icon-192.png", "/icons/icon-512.png"];

// Guarda la pantalla "sin conexión" junto con los archivos estáticos que necesita para pintarse y arrancar sin red.
async function precargar() {
  const base = await caches.open(CACHE_BASE);
  await base.addAll(PRECARGA);
  const html = await (await base.match("/offline")).clone().text();
  const archivos = [...new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) ?? [])];
  const estatico = await caches.open(CACHE_ESTATICO);
  await Promise.all(archivos.map((a) => estatico.add(a).catch(() => {})));
}

self.addEventListener("install", (e) => {
  e.waitUntil(precargar().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((nombres) => Promise.all(nombres.filter((n) => ![CACHE_ESTATICO, CACHE_BASE].includes(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

const esEstatico = (url) => url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/brand/");

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return; // la API siempre va a la red

  // Archivos estáticos con huella en el nombre: primero caché, luego red.
  if (esEstatico(url)) {
    e.respondWith(
      caches.open(CACHE_ESTATICO).then(async (cache) => {
        const guardado = await cache.match(req);
        if (guardado) return guardado;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // Páginas: siempre la red (datos al día). Sin conexión, la pantalla de aviso.
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match("/offline").then((r) => r ?? Response.error())));
  }
});
