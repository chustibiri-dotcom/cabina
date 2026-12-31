// Hace que Cabina funcione sin conexión.
// VERSION y SHELL los escribe «npm run preparar»; no se tocan a mano.
const VERSION = 'cd791df04688';
const SHELL = [
 "./",
 "manifest.webmanifest",
 "canciones/indice.json",
 "sonidos/indice.json",
 "css/app.css",
 "fuentes/alta-700.woff2",
 "fuentes/alta-800.woff2",
 "fuentes/sofia-500.woff2",
 "fuentes/sofia-600.woff2",
 "fuentes/sofia-700.woff2",
 "fuentes/sofia-800.woff2",
 "iconos/app-180.png",
 "iconos/app-192.png",
 "iconos/app-512.png",
 "iconos/sprite.svg",
 "js/again.js",
 "js/ai.js",
 "js/analyze.js",
 "js/app.js",
 "js/booth.js",
 "js/browse.js",
 "js/covers.js",
 "js/crate.js",
 "js/deck.js",
 "js/decode.js",
 "js/desk.js",
 "js/ear-worker.js",
 "js/ear.js",
 "js/engine.js",
 "js/fx.js",
 "js/gesture.js",
 "js/grid.js",
 "js/hear.js",
 "js/icons.js",
 "js/keys.js",
 "js/listen.js",
 "js/lock.js",
 "js/maker.js",
 "js/mic.js",
 "js/models.js",
 "js/mp3.js",
 "js/needle.js",
 "js/offline.js",
 "js/pcm.js",
 "js/press-worker.js",
 "js/preview.js",
 "js/processor.js",
 "js/retos.js",
 "js/session.js",
 "js/shots.js",
 "js/shrink.js",
 "js/smooth.js",
 "js/stage.js",
 "js/state.js",
 "js/store.js",
 "js/strip.js",
 "js/tags.js",
 "js/takes.js",
 "js/tap.js",
 "js/tapgrid.js",
 "js/translate.js",
 "js/ui/ajustes.js",
 "js/ui/botones.js",
 "js/ui/cancion.js",
 "js/ui/candado.js",
 "js/ui/cinta.js",
 "js/ui/clave.js",
 "js/ui/crear.js",
 "js/ui/dom.js",
 "js/ui/frase.js",
 "js/ui/maleta.js",
 "js/ui/mezcla.js",
 "js/ui/modelos.js",
 "js/ui/ondas.js",
 "js/ui/plato.js",
 "js/ui/punto.js",
 "js/ui/retos.js",
 "js/ui/sheet.js",
 "js/ui/sonido.js",
 "js/ui/toast.js",
 "js/ui/touch.js",
 "js/ui/versiones.js",
 "js/venice.js",
 "js/voice.js",
 "js/voices.js",
 "js/worklet.js",
 "vendor/lamejs.js"
];

const APP = `cabina-app-${VERSION}`, SOUNDS = 'cabina-sonidos';
const isSound = (path) => /\/(sonidos|canciones)\/[^/]+\.(flac|mp3)$/.test(path);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => { const cache = await caches.open(APP); await cache.addAll(SHELL.map((file) => new Request(file, { cache: 'reload' }))); await self.skipWaiting(); })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => { for (const name of await caches.keys()) if (name.startsWith('cabina-app-') && name !== APP) await caches.delete(name); await self.clients.claim(); })());
});

async function sound(request) {
  const url = request.url, cache = await caches.open(SOUNDS), saved = await cache.match(url); if (saved) return saved;
  const response = await fetch(url); if (response.status === 200) await cache.put(url, response.clone()).catch(() => {}); return response; // sin sitio: suena igual, pero no se guarda
}

async function shell(request) { const cache = await caches.open(APP), saved = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true }); return saved ?? fetch(request); }

self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url); if (request.method !== 'GET' || url.origin !== location.origin) return; // Venice va directo
  event.respondWith(isSound(url.pathname) ? sound(request) : shell(request));
});
