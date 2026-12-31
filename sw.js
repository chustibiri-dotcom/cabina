// Hace que Cabina funcione sin conexión.
// VERSION y SHELL los escribe «npm run preparar»; no se tocan a mano.
const VERSION = '';
const SHELL = [];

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
