/* Long Shot: everything drawn flat on top of the 3D picture. */
(function () {
  'use strict';
  const LS = window.LS, Sim = window.Sim, { UPS, UP_IDS, CARS, ROOMS, TIER_AT, MAX_LEVEL, tierOf, cost, clamp } = Sim;
  const $ = (q, e) => (e || document).querySelector(q), num = (n) => Math.round(n).toLocaleString('en-GB');
  const tiny = (n) => (n < 10000 ? num(n) : n < 99950 ? (n / 1e3).toFixed(1).replace('.0', '') + 'k' : short(n));
  const short = (n) => (n < 100000 ? num(n) : n < 1e6 ? (n / 1e3).toFixed(0) + 'k' : (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + 'm');

  const I = {
    coin: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="#B97A08"/><circle cx="16" cy="15" r="14" fill="#FFC62B"/><circle cx="16" cy="15" r="10.4" fill="#F2A90F"/><path d="M16 7.6l2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2-3.8-3.6 5.2-.7z" fill="#FFF2C4"/></svg>',
    battery: '<svg viewBox="0 0 17 28"><rect x="5" width="7" height="4" rx="1.4" fill="#1B2430"/><rect y="3" width="17" height="25" rx="4" fill="#1B2430"/><path d="M10.4 8L4 17h4l-1.4 7L13 14.6H9z" fill="#FFC62B"/></svg>',
    rocket: '<svg viewBox="0 0 48 48"><path d="M24 2c8 6 11 14 10 25l-3 7H17l-3-7C13 16 16 8 24 2z" fill="#FFF6E2"/><path d="M24 2c4 3 6.700 6.500 8.300 10.500H15.700C17.300 8.500 20 5 24 2z" fill="#1B2430"/><path d="M14 22l-7 9v9l9-6zM34 22l7 9v9l-9-6z" fill="#FFC62B"/><circle cx="24" cy="21" r="4.600" fill="#2F6FD6" stroke="#1B2430" stroke-width="2"/><path d="M18 36h12l-2 5-4 6-4-6z" fill="#FFC62B"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><path fill="#1B2430" d="M10 1h4l.7 3 1.900.8 2.600-1.600 2.800 2.800-1.600 2.600.8 1.900 3 .700v4l-3 .7-.8 1.900 1.600 2.600-2.800 2.800-2.600-1.600-1.900.8-.7 3h-4l-.700-3-1.900-.8-2.600 1.600L2 20.400l1.600-2.600-.8-1.900-3-.700v-4l3-.7.800-1.900L2 6l2.800-2.800 2.600 1.600 1.900-.8z" transform="translate(.6 .2) scale(.95)"/><circle cx="12" cy="12.200" r="4" fill="#FFF6E2"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke="#1B2430" stroke-width="4" stroke-linecap="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0110 0v3" fill="none" stroke="#FFF6E2" stroke-width="3"/><rect x="4" y="10" width="16" height="12" rx="3" fill="#FFF6E2"/></svg>',
    target: '<svg viewBox="0 0 24 24"><path d="M5 23V2" stroke="#FFF6E2" stroke-width="3" stroke-linecap="round"/><path d="M6.500 3h14l-4 4.500 4 4.500h-14z" fill="#E2392B"/></svg>',
    hand: '<svg viewBox="0 0 58 66"><path d="M20 34V11a6 6 0 0112 0v17l14 4c4 1 6 4 5 8l-3 14c-1 5-4 8-9 8H27c-4 0-6-1-9-5L6 42c-3-5 3-9 7-6z" fill="#FFF6E2" stroke="#1B2430" stroke-width="4.500" stroke-linejoin="round"/></svg>',
  };
  LS.icons = I;

  LS.UI = function (act) {
    const app = $('#app'), top = $('#top'), tape = $('#tape'), tx = tape.getContext('2d'), distB = $('#dist b'), purse = $('#purse'), purseB = $('#purse b'), charge = $('#charge'), chargeU = $('#charge u'), rocket = $('#rocket'), rocketB = $('#rocket b');
    const say = $('#say'), hint = $('#hint'), dial = $('#dial'), needle = $('.needle'), run_ = $('#dial .run'), grid = $('#grid'), goal = $('#goal'), sheet = $('#sheet'), body = $('#body');
    let dpr = 1, W = 0, shown = {}, open = null, swing = null, pays = 0;
    $('#gear').innerHTML = I.gear; $('#shut').innerHTML = I.x; $('#purse .ico').innerHTML = I.coin; $('#charge .ico').innerHTML = I.battery; $('#rocket .ico').innerHTML = I.rocket; $('#goal .ico').innerHTML = I.target; $('#hint .hand').innerHTML = I.hand;
    $('.ticks').innerHTML = Array.from({ length: 11 }, (_, i) => { const a = Math.PI - (i / 10) * Math.PI, c = Math.cos(a), s = Math.sin(a), r = i % 5 ? 84 : 80; return `<line x1="${110 + c * r}" y1="${116 - s * r}" x2="${110 + c * 100}" y2="${116 - s * 100}"/>`; }).join('');

    /* ----- tiles ----- */
    const tiles = {};
    for (const id of [...UP_IDS, 'garage']) {
      const b = document.createElement('button'); b.className = 'tile' + (UPS[id] ? '' : ' plain'); b.dataset.id = id;
      b.innerHTML = `<div class="pic"></div><em></em><h4>${UPS[id] ? UPS[id].name : 'Garage'}</h4><div class="pips"></div><div class="cost"></div>`;
      b.addEventListener('click', () => { if (UPS[id]) act.buy(id, b); else openSheet(id); });
      grid.append(b); tiles[id] = b;
    }
    const pic = (b, key) => { if (b.dataset.pic === key) return; const c = act.pic(key); if (!c) return; b.dataset.pic = key; $('.pic', b).replaceChildren(c); };
    function home(save) {
      purseB.textContent = short(save.coins);
      for (const id of UP_IDS) {
        const b = tiles[id], lv = save.up[id] | 0, t = tierOf(lv), max = lv >= MAX_LEVEL, price = cost(id, lv), can = !max && save.coins >= price;
        b.classList.toggle('can', can); $('em', b).textContent = lv || '';
        const from = t ? TIER_AT[t - 1] : 0, to = TIER_AT[t] || MAX_LEVEL; $('.pips', b).innerHTML = Array.from({ length: to - from }, (_, i) => `<i class="${i < lv - from ? 'on' : ''}"></i>`).join('');
        { const c = $('.cost', b), t = tiny(price); c.innerHTML = max ? 'Full' : I.coin + t; c.classList.toggle('long', !max && t.length > 4); } pic(b, `${id}:${Math.min(4, t + 1)}:${save.paint}:${save.car}`);
        b.setAttribute('aria-label', `${UPS[id].name}, level ${lv}. ${UPS[id].does}. ${max ? 'Full' : num(price) + ' coins'}. ${t < 4 ? 'Next part: ' + UPS[id].parts[t] : ''}`);
      }
      $('.cost', tiles.garage).textContent = 'Open'; pic(tiles.garage, `cars:${save.car}:${save.paint}`);
      { const n = act.fresh('cars') || act.fresh('paint'); let d = $('.dot', tiles.garage); if (n && !d) { d = document.createElement('span'); d.className = 'dot'; d.textContent = 'New'; tiles.garage.append(d); } else if (!n && d) d.remove(); }
      goal.hidden = !save.goal; if (save.goal) { $('p', goal).textContent = Sim.goalText(save.goal); $('b', goal).innerHTML = I.coin + num(save.goal.pay); }
    }

    /* ----- drawers ----- */
    function openSheet(id) {
      open = id; app.classList.add('open'); app.classList.toggle('clear', id === 'garage'); sheet.setAttribute('aria-hidden', 'false'); act.sound('whoosh'); body.scrollTop = 0; fill(); act.opened(id);
    }
    function closeSheet() { if (!open) return; open = null; app.classList.remove('open', 'clear'); sheet.setAttribute('aria-hidden', 'true'); if (document.activeElement) document.activeElement.blur(); act.sound('shut'); act.closed(); }
    function fill() {
      const save = act.save(), H = $('#sheet h3'); const keepY = body.scrollTop; body.innerHTML = '';
      if (open === 'garage') {
        H.textContent = 'Garage'; const row = document.createElement('div'); row.className = 'cars'; body.append(row);
        for (const id in CARS) {
          const c = CARS[id], ok = act.owns(id), b = document.createElement('button'); b.className = 'car' + (save.car === id ? ' on' : '') + (ok ? '' : ' shut');
          const im = document.createElement('img'); im.alt = ''; im.src = act.pic(`cars:${id}:${save.paint}`).toDataURL(); b.append(im);
          b.insertAdjacentHTML('beforeend', `<b>${c.name}</b><span>${ok ? c.perk : 'Reach ' + ROOMS[c.room].name.toLowerCase()}</span>`);
          b.onclick = () => { if (!ok) { act.sound('no'); return; } act.car(id); fill(); }; row.append(b);
        }
        const w = document.createElement('div'); w.className = 'paints'; body.append(w);
        LS.PAINTS.forEach((p, i) => {
          const ok = save.best >= (p.at || 0), b = document.createElement('button'); b.className = (save.paint === i ? 'on' : '') + (ok ? '' : ' shut');
          b.innerHTML = `<i style="background:linear-gradient(${p.m ? `150deg, #fff8, transparent 38%, #0003 70%, #fff5` : '180deg, transparent, transparent'}), linear-gradient(90deg, ${p.a} 0 36%, ${p.b} 36% 64%, ${p.a} 64%)">${ok ? '' : I.lock}</i>${ok ? p.name : num(p.at) + ' m'}`;
          b.setAttribute('aria-label', ok ? p.name : `${p.name}, unlocks at ${num(p.at)} metres`); b.onclick = () => { if (!ok) { act.sound('no'); return; } act.paint(i); fill(); }; w.append(b);
        });
      } else if (open === 'settings') {
        H.textContent = 'Settings'; const row = (label) => { const d = document.createElement('div'); d.className = 'set'; d.innerHTML = `<span>${label}</span>`; body.append(d); return d; };
        const pick = (label, key, opts) => { const d = row(label), p = document.createElement('div'); p.className = 'pick'; for (const [v, t] of opts) { const b = document.createElement('button'); b.textContent = t; b.className = save[key] === v ? 'on' : ''; b.onclick = () => { act.set(key, v); fill(); }; p.append(b); } d.append(p); };
        const n = row('Number plate'), inp = document.createElement('input'); inp.maxLength = 8; inp.value = save.plate; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('aria-label', 'Number plate'); inp.enterKeyHint = 'done';
        inp.oninput = () => act.plate(inp.value.replace(/[^\p{L}\p{N} -]/gu, '').slice(0, 8)); inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); }; n.append(inp);
        pick('Sound', 'sound', [[true, 'On'], [false, 'Off']]); pick('Vibration', 'buzz', [[true, 'On'], [false, 'Off']]); pick('Rocket button', 'side', [['left', 'Left'], ['right', 'Right']]); pick('Picture', 'gfx', [['auto', 'Auto'], ['high', 'Best'], ['low', 'Fastest']]);
        const s = act.stats(), t = row('Your record'); t.insertAdjacentHTML('beforeend', `<b style="text-align:right">${num(s.best)} m best<br>${num(s.runs)} run${s.runs === 1 ? '' : 's'}</b>`);
        if (window.claude && customElements.get('claude-share')) { const d = row('Share this game'); d.append(document.createElement('claude-share')); }
        const d = row('Start again'), w = document.createElement('button'); w.className = 'warn'; w.textContent = 'Start over'; w.onclick = () => { if (!w.classList.contains('sure')) { w.classList.add('sure'); w.textContent = 'Tap again to wipe'; setTimeout(() => { w.classList.remove('sure'); w.textContent = 'Start over'; }, 3500); } else act.wipe(); }; d.append(w);
      }
      body.scrollTop = keepY;
    }
    $('#gear').addEventListener('click', () => openSheet('settings')); $('#shut').addEventListener('click', closeSheet); $('#veil').addEventListener('click', closeSheet);

    /* ----- the tape across the top ----- */
    const PX = 2.1; let marks = [];
    function drawTape(d) {
      const H = 40, x = tx; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#FFC62B'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, 0, W, 5); x.fillStyle = 'rgba(120,70,0,.22)'; x.fillRect(0, H - 4, W, 4);
      const mid = W / 2, a = Math.max(0, Math.floor((d - mid / PX) / 5) * 5), b = d + mid / PX + 5; x.fillStyle = '#1B2430'; x.font = '15px "Days One"'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let m = a; m <= b; m += 5) { const p = mid + (m - d) * PX, big = m % 50 === 0, t = m % 25 === 0; x.fillRect(p - (big ? 1.5 : 1), 0, big ? 3 : 2, big ? 14 : t ? 13 : 8); if (big) x.fillText(num(m), p, 25); }
      for (const [m, kind] of marks) { const p = mid + (m - d) * PX; if (p < -40 || p > W + 40) continue; x.fillStyle = '#1B2430'; x.fillRect(p - 1.5, 2, 3, 36); if (kind === 'room') { x.fillStyle = '#2F6FD6'; x.fillRect(p + 1, 4, 19, 26); x.fillStyle = '#FFF6E2'; x.fillRect(p + 5, 9, 11, 21); } else { x.fillStyle = kind === 'best' ? '#E2392B' : '#FFF6E2'; x.beginPath(); x.moveTo(p + 1, 3); x.lineTo(p + 25, 3); x.lineTo(p + 19, 11); x.lineTo(p + 25, 19); x.lineTo(p + 1, 19); x.fill(); } }
    }
    const set = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };

    return {
      app, home, openSheet, closeSheet, refresh() { if (open) fill(); }, get open() { return open; }, tiles,
      size(w, h, r) { W = w; dpr = Math.min(2, r); tape.width = Math.round(w * dpr); tape.height = Math.round(40 * dpr); const a = w / h, sh = a > 1.12 ? 'wide' : a > 0.62 ? 'square' : 'tall'; app.dataset.shape = sh; shown.tape = null; return sh; },
      mode(m) { app.dataset.mode = m; if (m !== 'home') hint.className = ''; },
      marks(best, last) { marks = []; if (last > 5) marks.push([last, 'last']); if (best > 5) marks.push([best, 'best']); for (const r of ROOMS) if (r.start) marks.push([r.start, 'room']); },
      hud(run, coins, o) {
        const d = Math.max(0, run.s); set('tape', Math.round(d * PX * 2), () => drawTape(d)); set('dist', Math.floor(d), (v) => { distB.textContent = num(v); }); set('coins', short(coins), (v) => { purseB.textContent = v; });
        if (run.phase === 'drive') { const k = clamp(run.bat / run.batMax, 0, 1); set('bat', Math.round(k * 60), (v) => { chargeU.style.transform = `scaleX(${v / 60})`; }); set('low', k < 0.22 && k > 0, (v) => charge.classList.toggle('low', v)); set('shots', run.shots, (v) => { rocketB.textContent = v; rocket.classList.toggle('on', v > 0); }); set('call', !!o.call && run.shots > 0, (v) => rocket.classList.toggle('call', v)); }
      },
      idle(best) { set('tape', -1 - best, () => drawTape(best)); set('dist', 'b' + best, () => { distB.textContent = num(best); }); rocket.classList.remove('on', 'call'); shown.shots = null; shown.bat = null; shown.coins = null; charge.classList.remove('low'); shown.low = false; },
      bump() { purse.classList.remove('hit'); void purse.offsetWidth; purse.classList.add('hit'); },
      say(t, cls) { const p = document.createElement('p'); p.textContent = t; if (cls) p.className = cls; say.replaceChildren(p); clearTimeout(say.t); say.t = setTimeout(() => p.remove(), cls === 'small' ? 1150 : 1700); },
      hint(kind, text) { hint.className = kind ? 'on ' + kind : ''; if (text) $('p', hint).textContent = text; },
      dial(pull, at, green, text) { needle.style.transform = `rotate(${-90 + at * 180}deg)`; run_.style.strokeDasharray = `${Math.max(0.1, pull * 100)} 100`; dial.classList.toggle('green', green); const p = $('p', dial); if (p.textContent !== text) p.textContent = text; },
      reveal(a, b) { const r = $('#reveal'); r.className = ''; if (!b) return; $('small', r).textContent = a; $('strong', r).textContent = b; void r.offsetWidth; r.className = 'on'; },
      wipe(mid) { const w = $('#wipe'); w.className = ''; void w.offsetWidth; w.className = 'go'; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; setTimeout(mid, calm ? 230 : 420); setTimeout(() => { w.className = ''; }, 900); },
      load(k) { $('#load i').style.transform = `scaleX(${k})`; },

      /* ----- results ----- */
      result(r) {
        const h = $('#result h2 b'), v = $('#verdict'), dl = $('#result dl'), news = $('#news'), t0 = performance.now(); v.textContent = r.verdict; v.className = r.gold ? 'gold' : '';
        const step = () => { const k = Math.min(1, (performance.now() - t0) / 700); h.textContent = num(r.dist * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }; step();
        dl.innerHTML = r.rows.map(([a, b, c]) => `<div class="${c || ''}"><dt>${a}</dt><dd>${I.coin}${num(b)}</dd></div>`).join(''); news.innerHTML = '';
        if (r.news) { if (r.news.pic) { const im = document.createElement('img'); im.alt = ''; im.src = act.pic(r.news.pic).toDataURL(); news.append(im); } news.insertAdjacentHTML('beforeend', `<div><b>${r.news.a}</b>${r.news.b}</div>`); }
        pays = r.total; swing = { t: 0, x: 0.5, on: true, zone: -1 }; $('#collect span').textContent = 'Stop the needle'; $('#collect b').innerHTML = ''; $('#collect').disabled = $('#triple').disabled = false;
      },
      swing(dt) { // ×3 in the middle, ×1 at the ends
        if (!swing || !swing.on) return; swing.t += dt; swing.x = 0.5 - 0.5 * Math.cos(swing.t * 3.5 + 0.4); const w = $('#swing').clientWidth; $('#swing u').style.transform = `translateX(${swing.x * w}px)`; const z = swing.x < 0.218 || swing.x > 0.782 ? 1 : swing.x < 0.416 || swing.x > 0.584 ? 2 : 3; if (z !== swing.zone) { swing.zone = z; act.sound('tick', z); }
      },
      stopSwing(at) { if (!swing || !swing.on) return 0; swing.on = false; if (at) { swing.zone = at; $('#swing u').style.transform = `translateX(${$('#swing').clientWidth / 2}px)`; } $('#collect span').textContent = `${num(pays)} × ${swing.zone}`; $('#collect b').innerHTML = I.coin + num(pays * swing.zone); $('#collect').disabled = $('#triple').disabled = true; return swing.zone; },
      advert(n) { if (n === shown.ad) return; shown.ad = n; app.classList.toggle('advert', n > 0); if (n) $('#advert b').textContent = 'Reward in ' + n; },
      purseTo(from, to, ms) { const t0 = performance.now(), f = () => { const k = Math.min(1, (performance.now() - t0) / ms); purseB.textContent = short(from + (to - from) * k); if (k < 1) requestAnimationFrame(f); else shown.coins = null; }; f(); },
      num, short,
    };
  };
})();
