// Keeps a complete copy of the app on the phone, so it opens instantly and without internet.
// A new version is used only once every file of it has arrived. Clothes, wears and photos are not kept here: see store.js.
const VERSION = 'ab945b41be'; // set by: npm run stamp
const CACHE = `closet-app-${VERSION}`;
const FILES = ['./', 'index.html', 'store.js', 'cloth.js', 'art.js', 'room-tall.webp', 'room-wide.webp', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png'];
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map((f) => new Request(`${f}?v=${VERSION}`, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('closet-app') && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => (await (await caches.open(CACHE)).match(e.request, { ignoreSearch: true })) ?? fetch(e.request))());
});
