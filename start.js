/* The first thing to load. Moves the bar along as each file arrives (the first time, a phone has to fetch all of them), and on its own web page
   it lets the game be put on the home screen and played with no signal. Inside somebody else's page it only does the bar. */
(function () {
  'use strict';
  // roughly how much of the wait each file is
  const SIZE = { three: 5, sim: 1, models: 30, garage_models: 16, roller_model: 1, textures: 14, dad: 6, voice: 1, sfx: 14 }, ALL = 97, bar = document.querySelector('#load i'); let got = 0;
  document.addEventListener('load', (e) => { const s = e.target; if (!s || s.tagName !== 'SCRIPT' || !bar) return; got += SIZE[s.src.split('/').pop().split('.')[0].split('?')[0]] || 0.6; bar.style.transform = `scaleX(${Math.min(0.7, 0.04 + 0.66 * (got / ALL)).toFixed(3)})`; }, true);

  const S = (self.LongShotApp = { own: false, ask: null, on: null, done: null, is: () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches });
  try { S.own = window.top === window && (location.protocol === 'https:' || location.hostname === '127.0.0.1'); } catch (e) { S.own = false; }
  // The browser says once, whenever it likes, that the game can be installed. Keep hold of that until there is a good moment to ask.
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.ask = e; if (S.on) S.on(); });
  addEventListener('appinstalled', () => { S.ask = null; if (S.done) S.done(); });
  if (!S.own) return;
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'app.webmanifest'; document.head.append(l);
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
