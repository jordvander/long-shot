/* Long Shot 2: the two big panels. The map of where he can drive, and the garage where he dresses the car up. */
(function () {
  'use strict';
  const LS = window.LS, Sim = window.Sim, K = LS.Looks, { ROOMS } = Sim, $ = (q, e) => (e || document).querySelector(q), num = (n) => Math.round(n).toLocaleString('en-GB');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const starRow = (b) => [1, 2, 4].map((k) => (b & k ? LS.icons.star : LS.icons.unstar)).join('');

  LS.Panels = function (act) {
    /* ---------- the map ---------- */
    const GAP = 86, INK = [['#6B4A30', '#533622', '#8E6542'], ['#8C6B42', '#6E4F2C', '#B08B58'], ['#7B7A6A', '#5B6A6E', '#A79F86'], ['#23252E', '#15171F', '#3B3F4C']];
    // The land itself is painted once each time the map is opened: four places up the page, and the road through them.
    function land(W, H, at, top, now, first = 1, fine = 0) {
      const dpr = fine || Math.min(2, window.devicePixelRatio || 1), c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); const x = c.getContext('2d'), R = Sim.rng(12); x.scale(dpr, dpr);
      const roomOf = (n) => Sim.level(n).rooms[0].room, edge = []; let from = first; for (let n = first + 1; n <= top + 1; n++) if (n > top || roomOf(n) !== roomOf(from)) { edge.push([from, n - 1, roomOf(from)]); from = n; }
      const yOf = (n) => (n < first ? H : n > top ? 0 : (at[n - first][1] + (at[n - first + 1] ? at[n - first + 1][1] : -40)) / 2);
      for (const [a, b, r] of edge) {
        const y1 = a === first ? H : yOf(a - 1), y0 = yOf(b), [mid, dark, pale] = INK[r]; x.save(); x.beginPath(); x.moveTo(0, y1); for (let i = 0; i <= 16; i++) x.lineTo((i / 16) * W, y1 + (y1 === H ? 0 : Math.sin(i * 1.7 + a) * 5 + (R() - 0.5) * 7)); x.lineTo(W, y0 - 14); x.lineTo(0, y0 - 14); x.clip(); const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, dark); g.addColorStop(0.25, mid); g.addColorStop(1, mid); x.fillStyle = g; x.fillRect(0, y0 - 14, W, y1 - y0 + 30);
        for (let i = 0; i < 90; i++) { x.fillStyle = R() < 0.5 ? pale : dark; x.globalAlpha = 0.05 + R() * 0.12; x.beginPath(); x.ellipse(R() * W, y0 + R() * (y1 - y0), 4 + R() * 46, 2 + R() * 11, 0, 0, 7); x.fill(); } x.globalAlpha = 1;
        for (let i = 0; i < (y1 - y0) / 13; i++) {
          const px = 10 + R() * (W - 20), py = y0 + 14 + R() * (y1 - y0 - 24); if (at.some(([ax, ay]) => Math.abs(ax - px) < 50 && Math.abs(ay - py) < 46)) continue; x.strokeStyle = 'rgba(16,11,7,.75)'; x.fillStyle = dark; x.lineWidth = 2; const s = 0.7 + R() * 0.6;
          if (r === 0) { if (R() < 0.6) { for (let k = 0; k < 3; k++) { x.beginPath(); x.ellipse(px, py - k * 5 * s, 10 * s, 5 * s, 0, 0, 7); x.fillStyle = '#26211C'; x.fill(); x.stroke(); } x.fillStyle = '#4A4038'; x.beginPath(); x.ellipse(px, py - 10 * s, 4.5 * s, 2.2 * s, 0, 0, 7); x.fill(); } else { x.fillStyle = '#8A5A2C'; x.fillRect(px - 8 * s, py - 12 * s, 16 * s, 12 * s); x.strokeRect(px - 8 * s, py - 12 * s, 16 * s, 12 * s); x.beginPath(); x.moveTo(px - 8 * s, py - 12 * s); x.lineTo(px + 8 * s, py); x.stroke(); } }
          else if (r === 1) { x.fillStyle = R() < 0.5 ? '#A8854F' : '#7D5E38'; x.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283, q = (8 + R() * 6) * s; x.lineTo(px + Math.cos(a) * q * 1.3, py + Math.sin(a) * q * 0.75); } x.closePath(); x.fill(); x.stroke(); x.fillStyle = 'rgba(255,236,190,.22)'; x.beginPath(); x.ellipse(px - 3 * s, py - 3 * s, 6 * s, 2.4 * s, -0.4, 0, 7); x.fill(); }
          else if (r === 2) { x.strokeStyle = 'rgba(224,226,214,.42)'; x.lineWidth = 2.4; x.lineCap = 'round'; x.beginPath(); for (let k = 0; k < 3; k++) { x.moveTo(px + k * 11 * s, py); x.quadraticCurveTo(px + (k * 11 + 5.5) * s, py - 7 * s, px + (k * 11 + 11) * s, py); } x.stroke(); }
          else { if (R() < 0.55) { x.fillStyle = '#15171F'; x.beginPath(); x.ellipse(px, py, 13 * s, 6.5 * s, 0, 0, 7); x.fill(); x.strokeStyle = '#565B6B'; x.lineWidth = 2.4; x.stroke(); } else { x.fillStyle = 'rgba(214,226,255,.75)'; x.fillRect(px, py, 1.6 + R() * 1.6, 1.6 + R() * 1.6); } }
        } x.restore();
      }
      const go = () => { x.beginPath(); x.moveTo(at[0][0] - 60, H + 20); x.quadraticCurveTo(at[0][0] - 40, at[0][1] + 40, at[0][0], at[0][1]); for (let i = 1; i < at.length; i++) { const [a, b] = at[i - 1], [p, q] = at[i], m = (b + q) / 2; x.bezierCurveTo(a, m, p, m, p, q); } const e = at[at.length - 1]; x.bezierCurveTo(e[0], e[1] - 40, e[0] - 30, 20, e[0] - 30, -20); };
      x.lineCap = 'round'; x.lineJoin = 'round'; go(); x.strokeStyle = 'rgba(12,8,5,.72)'; x.lineWidth = 34; x.stroke(); go(); x.strokeStyle = '#A9845A'; x.lineWidth = 26; x.stroke(); go(); x.strokeStyle = 'rgba(70,44,22,.55)'; x.lineWidth = 15; x.stroke(); go(); x.strokeStyle = '#A9845A'; x.lineWidth = 9; x.stroke(); go(); x.strokeStyle = 'rgba(40,24,12,.35)'; x.setLineDash([3, 9]); x.lineWidth = 19; x.stroke(); x.setLineDash([]);
      for (const [a, b, r] of edge) { x.font = '21px Stencil, sans-serif'; x.textBaseline = 'top'; let m = a; for (let n = a; n <= b; n++) if (n !== now && (m === now || Math.abs(at[n - first][0] - W / 2) > Math.abs(at[m - first][0] - W / 2))) m = n; const t = ROOMS[r].name, y = at[m - first][1] - 10, right = at[m - first][0] < W / 2; x.textAlign = right ? 'right' : 'left'; x.lineWidth = 5; x.strokeStyle = 'rgba(12,8,5,.8)'; x.strokeText(t, right ? W - 14 : 14, y); x.fillStyle = '#EFE4CB'; x.fillText(t, right ? W - 14 : 14, y); }
      return c;
    }
    LS.land = land;
    const toGo = (n) => { const k = Sim.leftHere(n) + 1, t = ROOMS[Sim.placeOf(n + k)].name; return `${k} ${k > 1 ? 'levels' : 'level'} to ${t[0].toLowerCase() + t.slice(1)}`; };
    function map(body, save) {
      const stars = act.stars(), ends = el('div', 'ends'), here = save.map, road = el('button', 'way' + (here.k === 'road' ? ' on' : '')), box = el('button', 'way gift'), open = save.lvl > 3 || save.rnd > 0;
      road.innerHTML = `<span class="ico">${LS.icons.road}</span><span><b>The long road</b>${save.best ? 'Best ' + num(save.best) + ' m' : 'How far can you get?'}</span>`; road.onclick = () => act.travel({ k: 'road' });
      box.classList.toggle('shut', !open); box.classList.toggle('on', here.k === 'kitchen'); box.innerHTML = save.seen.home || save.rnd ? `<span class="ico">${LS.icons.present}</span><span><b>The kitchen</b>${save.rnd ? save.kit > 5 ? `${num(save.kit)} m of ${num(Sim.HOME.end)}` : 'Got through it ' + (save.rnd > 1 ? num(save.rnd) + ' times' : 'once') : save.kit > 5 ? `Furthest ${num(save.kit)} m of ${num(Sim.HOME.end)}` : `All the way round, then the garden`}</span>` : `<span class="ico">${LS.icons.present}</span><span><b>${open ? 'Open me' : 'Not yet'}</b>${open ? 'It is for you' : 'Finish level 3'}</span>`;
      box.onclick = () => { if (!open) { act.sound('no'); box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); return; } act.travel({ k: 'kitchen', n: Math.max(1, save.rnd + 1) }); }; ends.append(road, box); if (LS.farOpen(save)) ends.append(LS.farWay(save, act)); if (LS.roomsBox) LS.roomsBox(ends, save, act, el, num); body.append(ends);
      const top = Math.max(12, save.lvl + 3), W = Math.max(260, body.clientWidth - 24), H = top * GAP + 60, at = []; for (let i = 0; i < top; i++) at.push([W * (0.5 + 0.30 * Math.sin(i * 1.16 + 0.5)), H - 62 - i * GAP]);
      const trail = el('div', 'trail'); trail.style.height = H + 'px'; trail.append(land(W, H, at, top, save.lvl)); body.append(trail);
      for (let n = 1; n <= top; n++) {
        const L = Sim.level(n), ok = n <= save.lvl, now = n === save.lvl, b = el('button', 'stop' + (n < save.lvl ? ' done' : now ? ' now' : ' shut') + (here.k === 'level' && here.n === n ? ' on' : ''), `<b>${n}</b>${ok ? `<i>${starRow(save.star[n - 1] | 0)}</i>` : ''}`); b.style.left = at[n - 1][0] + 'px'; b.style.top = at[n - 1][1] + 'px'; b.dataset.n = n;
        b.setAttribute('aria-label', `Level ${n}, ${L.name}, ${num(L.end)} metres${ok ? '' : ', not open yet'}`); b.onclick = () => { if (!ok) { act.sound('no'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; } act.travel({ k: 'level', n }); }; trail.append(b);
        if (now) { const s = el('div', 'sign' + (at[n - 1][0] > W / 2 ? ' left' : ''), `<b>${L.name}</b>${num(L.end)} m<i>${toGo(n)}</i>`); s.style.left = at[n - 1][0] + 'px'; s.style.top = at[n - 1][1] + 'px'; trail.append(s); }
      }
      const next = K.gift(save.gifts); $('#sheet .side').innerHTML = `${LS.icons.star}<b>${stars}</b><i>Chest at ${next[0]}</i>`;
      const y = ends.offsetHeight + at[Math.min(save.lvl, top) - 1][1] - body.clientHeight * 0.55; body.scrollTop = Math.max(0, y);
    }

    /* ---------- the garage ---------- */
    const TABS = [['chest', 'Chests'], ['car', 'Cars'], ['man', 'Driver'], ['style', 'Style'], ['paint', 'Colour'], ['finish', 'Finish'], ['deco', 'Stickers'], ['glow', 'Glow'], ['boost', 'Boost'], ['parts', 'Parts'], ['bump', 'Bumpers'], ['hat', 'Hats'], ['top', 'Aerial'], ['plate', 'Number plate']];
    const SAYS = { man: 'Who is in the seat. It drives just the same.', style: 'How the whole car is drawn, driver and all.', glow: 'The light under the car, and the colour of any sticker that moves.', boost: 'What comes out when the rocket fires, or on a boost.' }; let tab = 'car', jobs = 0;
    function tabs(box, save) {
      const y = box.scrollLeft; box.innerHTML = ''; for (const [k, t] of TABS) { const n = k === 'chest' ? save.box.reduce((a, b) => a + b, 0) : 0, b = el('button', tab === k ? 'on' : '', t + (n ? `<em>${n}</em>` : '')); b.onclick = () => { if (tab === k) return; tab = k; act.sound('tap'); act.dropTrial(); act.refresh(true); act.tabbed(k); }; box.append(b); }
      box.scrollLeft = y; const on = $('.on', box); if (on) { const a = on.offsetLeft - box.clientWidth / 2 + on.offsetWidth / 2; if (Math.abs(a - y) > box.clientWidth * 0.3) box.scrollLeft = a; }
    }
    // As it comes, or with everything he has bolted on: one or the other for each car. His own build is nothing but what he has bolted on, so there is no choice about that one.
    function ways(box) {
      if (!act.car()) return false; const as = act.plain(), hid = !as && act.allHid(), r = el('div', 'both ways'); for (const [on, t] of [[true, 'As it comes'], [false, 'With my upgrades']]) { const lit = as === on && !hid, b = el('button', lit ? 'on' : '', t); b.setAttribute('aria-pressed', lit); b.onclick = () => act.asIs(on); r.append(b); }
      box.append(r, el('p', 'note', as || hid ? 'Your upgrades still work, they just do not show.' : 'It drives just the same either way.')); return true;
    }
    // Pictures are taken one at a time, so opening a full tab never makes the game stumble.
    function paintPics(list) { const me = ++jobs, one = () => { if (me !== jobs || !list.length) return; const [box, key] = list.shift(); if (box.isConnected) { const c = act.pic(key); if (c) { const q = document.createElement('canvas'); q.width = c.width; q.height = c.height; q.getContext('2d').drawImage(c, 0, 0); box.replaceChildren(q); } } setTimeout(one, 0); }; one(); }
    function garage(body, save, foot) {
      const list = [], trial = act.trial(); foot.innerHTML = '';
      if (tab === 'plate') {
        const d = el('div', 'set', '<span>What should it say?</span>'), i = el('input'); i.maxLength = 8; i.value = save.plate; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('aria-label', 'Number plate'); i.enterKeyHint = 'done'; i.oninput = () => act.plate(i.value.replace(/[^\p{L}\p{N} -]/gu, '').slice(0, 8)); i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }; d.append(i); body.append(d); return;
      }
      if (tab === 'parts') {      // every look he has unlocked for the things he has bolted on
        const w = el('div', 'bolted'), any = ['body', 'engine', 'rocket', 'wings', 'coins', 'fuel', 'wheels', 'sling'].filter((id) => Sim.tierOf(id, save.up[id] | 0)), as = act.plain(); body.append(w); const two = ways(w); w.append(el('p', 'note', !any.length ? 'Bolt something on first, and you can pick how it looks here.' : as ? 'Pick anything here and it goes on this car only.' : two ? 'Pick how each part looks, or hide it.' : 'Pick how each part looks, or hide it. It drives just the same.'));
        if (any.some((id) => id !== 'wheels' && id !== 'sling') && (!two || (!as && any.some((id) => (save.show || {})[id] !== undefined)))) { const r = el('div', 'both'), b = el('button', '', 'Newest of everything'); b.onclick = () => act.strip(false); if (!two) { const a = el('button', '', 'Just the car'); a.onclick = () => act.strip(true); r.append(a); } r.append(b); w.append(r); }
        for (const id of any) {
          const top = act.newest(id), on = act.lookNo(id), c = el('div', 'cards'), U = Sim.UPS[id]; w.append(el('h4', '', U.name), c); for (let t = top; t >= (id === 'sling' || (id === 'wheels' && !as) ? 1 : 0); t--) {
            const none = id === 'wheels' ? 'As it comes' : as ? 'Leave it off' : 'Hide it';
            const b = el('button', 'have' + (on === t ? ' on' : ''), `<div class="pic"></div><b>${t ? act.partName(id, t) : none}</b><span>${on === t ? 'On' : ''}</span>`); b.setAttribute('aria-label', `${U.name}. ${t ? act.partName(id, t) : none}${on === t ? '. On' : ''}`); if (t) list.push([$('.pic', b), `${id}:${t}`]); else $('.pic', b).innerHTML = `<i>${LS.icons.none}</i>`; b.onclick = () => act.wearPart(id, t); c.append(b);
          }
        } paintPics(list); return;
      }
      if (tab === 'chest') {
        const w = el('div', 'chests'); body.append(w); K.CHEST.forEach((c, n) => {
          const free = save.box[n], left = K.inside(n, save).length, can = free || (left && save.coins >= c.p), b = el('button', 'chest' + (can ? ' can' : ''), `<div class="pic"></div><div><b>${c.name}</b><p>${left ? c.does : 'You have everything in it'}</p></div><span class="cost">${free ? `Open${free > 1 ? ' (' + free + ')' : ''}` : left ? LS.icons.coin + num(c.p) : 'Empty'}</span>`);
          if (act.canPic('chest', n)) list.push([$('.pic', b), `chest:${n}:0`]); b.onclick = () => { if (!can) { act.sound('no'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; } act.openChest(n); }; w.append(b);
        }); const next = K.gift(save.gifts); w.append(el('p', 'note', `Stars earn chests too. The next one is at ${next[0]} stars, and you have ${act.stars()}.`)); paintPics(list); return;
      }
      const w = el('div', 'cards ' + tab);
      if (tab === 'car' && ways(body)) body.lastChild.classList.add('gap'); else if (['car', 'style', 'paint', 'finish', 'deco'].includes(tab) && (act.shows('body') > 5 || act.shows('engine') > 2 || act.shows('coins') > 1)) { const b = el('button', 'clear', 'Bolt-ons in the way? Pick what shows'); b.onclick = () => { tab = 'parts'; act.sound('tap'); act.dropTrial(); act.refresh(true); act.tabbed('parts'); }; body.append(b); }      // with enough bolted on there is not much car left to see
      const own = tab === 'man' && K.mine(act.onNow('man')); if (SAYS[tab]) body.append(el('p', 'note', own >= 0 && own === act.car() ? `${K.MAN[act.onNow('man')].name} comes in his own car. For another one, look under Cars.` : SAYS[tab])); body.append(w); const stock = (K.CAR[act.onNow('car')] || K.CAR[0]).stock, all = K.KIND[tab].map((q, i) => [q, i]).filter(([q, i]) => K.has(tab, i, save) || !(q.dear || q.how === 'Not from round here')); if (tab === 'car') all.sort((a, b) => a[0].p - b[0].p);
      for (const [q0, i] of all) {
        const q = !i && stock && (tab === 'paint' || tab === 'finish' || (tab === 'deco' && (stock.deco || stock.volt))) ? Object.assign({}, q0, { name: 'As it comes' }, tab === 'paint' ? { a: stock.a, b: stock.b } : { id: '', plain: 1 }) : q0;      // a car with its own colours: the first of these puts them back
        const have = K.has(tab, i, save), why = K.shut(tab, i, save), on = act.onNow(tab) === i, see = trial && trial.k === tab && trial.i === i, b = el('button', (on && !trial ? 'on' : '') + (see ? ' see' : '') + (have ? ' have' : '') + (why ? ' shut' : '') + (!have && !why && save.coins >= q.p ? ' can' : '') + (q.live ? ' live' : ''));
        b.innerHTML = `<div class="pic"></div><b>${q.name}</b><span>${on && !trial ? 'On' : have ? (tab === 'paint' ? '' : 'Yours') : why ? why : LS.icons.coin + num(q.p)}</span>`; b.setAttribute('aria-label', `${q.name}. ${have ? 'Yours' : why || num(q.p) + ' coins'}`);
        const box = $('.pic', b); if (tab === 'paint') box.style.background = `linear-gradient(100deg, ${q.a} 0 66%, ${q.b} 66.5%)`; else if (tab === 'man') box.innerHTML = `<img src="${window.FACES[q.id || 'dad']}" alt="">`; else if (act.canPic(tab, i) && (q.id || (tab === 'finish' && !q.plain) || tab === 'boost' || tab === 'glow')) list.push([box, `${tab}:${i}:${save.paint}`]); else box.innerHTML = `<i>${tab === 'car' ? LS.icons.spanner : LS.icons.none}</i>`; b.onclick = () => act.tryOn(tab, i); w.append(b);
      }
      if (trial) {
        const q = K.KIND[trial.k][trial.i], why = K.shut(trial.k, trial.i, save), can = !why && save.coins >= q.p, b = el('button', 'big' + (can ? '' : ' cant'), why ? why : can ? `Buy it <b>${LS.icons.coin}${num(q.p)}</b>` : `${num(q.p - save.coins)} coins short`); b.id = 'buy'; b.onclick = () => act.buyLook(); foot.append(el('p', '', `<b>${q.name}</b>Just trying it on`), b);
      }
      if (tab === 'man' && LS.Selfie && LS.Selfie.can && LS.raceOpen(save)) body.append(LS.Pals.YOU(save));
      paintPics(list);
    }
    return { map, garage, tabs, get tab() { return tab; }, set tab(t) { tab = t; }, starRow };
  };
})();
