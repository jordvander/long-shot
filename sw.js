/* Keeps a copy of the game on the phone so it works with no signal.
   Change the number whenever any file changes, or phones will keep the old copy. With a new number the phone
   fetches everything fresh the next time it is opened with signal, and shows it the time after. */
const V = 'long-shot-b3cad98e08';
const FILES = ['./', 'index.html', 'style.css', 'fonts.css', 'three.js', 'models.js', 'sim.js', 'look.js', 'car.js', 'world.js', 'fx.js', 'sound.js', 'ui.js', 'main.js', 'advert.jpg', 'preview.jpg', 'app.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('long-shot-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request))); });
