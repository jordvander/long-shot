/* Keeps a copy of the game on the phone so it works with no signal.
   stamp.py changes the number whenever any file changes, or phones would keep the old copy. With a new number the phone fetches everything
   fresh the next time the game is open with signal, and the game changes over by itself at the next quiet moment (start.js and main.js). */
const V = 'long-shot-5623e50f52';
const FILES = ['./', 'index.html', 'fonts.css', 'style.css', 'advert.jpg', 'app.webmanifest', 'car.js', 'chest.js', 'code.js', 'dad.js', 'danny.js', 'driver.js', 'faces.js', 'fx.js', 'garage2_models.js', 'garage_models.js', 'garden_models.js', 'garden_pics.js', 'home2_models.js', 'home_models.js', 'home_pics.js', 'icon-192.png', 'icon-512.png', 'jordan.js', 'kitchen.js', 'look.js', 'looks.js', 'main.js', 'models.js', 'panels.js', 'roam.js', 'roller_model.js', 'sfx.js', 'sim.js', 'sound.js', 'start.js', 'styles.js', 'textures.js', 'three.js', 'trip.js', 'ui.js', 'voice.js', 'world.js'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  let first = false; for (const k of await caches.keys()) if (k.startsWith('long-shot-') && k !== V) { if (!(await (await caches.open(k)).match('start.js'))) first = true; await caches.delete(k); }
  await self.clients.claim();
  /* The very first version of the game does not know how to change over, so its page is opened again from here. Not waited for: that page is waiting for this. */
  if (first) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request))); });
