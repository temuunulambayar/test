// Offline-Modus: Das ganze Spiel steckt in index.html und liegt nach dem ersten Besuch auf dem Gerät.
// Der Build ersetzt __VERSION__. Eine neue Fassung wird im Hintergrund geladen und gilt ab dem nächsten Start.
const CACHE = 'fishio-4dc80fe5fe9a', PAGE = './index.html';
const FILES = [PAGE, './manifest.webmanifest', './icons/icon-48.png', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-180.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Nur eigene alte Fassungen löschen: Unter derselben Adresse können andere Projekte liegen
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((K) => Promise.all(K.filter((k) => k.startsWith('fishio-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? PAGE : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key)).then((r) => r || fetch(e.request)));
});
