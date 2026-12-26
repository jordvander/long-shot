/* Long Shot 2: everything drawn flat on top of the 3D picture. */
(function () {
  'use strict';
  const LS = window.LS, Sim = window.Sim, { UPS, UP_IDS, ROOMS, MAX_LEVEL, tierOf, cost, locked, clamp } = Sim;
  const $ = (q, e) => (e || document).querySelector(q), num = (n) => Math.round(n).toLocaleString('en-GB');
  const tiny = (n) => (n < 10000 ? num(n) : n < 99950 ? (n / 1e3).toFixed(1).replace('.0', '') + 'k' : short(n));
  const short = (n) => (n < 100000 ? num(n) : n < 1e6 ? (n / 1e3).toFixed(0) + 'k' : (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + 'm');

  const I = {
    coin: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="#6E4708"/><circle cx="16" cy="15" r="14" fill="#E9AE2B"/><circle cx="16" cy="15" r="10.400" fill="#B97C12"/><path d="M16 7.600l2.300 4.800 5.200.7-3.800 3.600.9 5.200-4.600-2.500-4.600 2.500.9-5.200-3.800-3.600 5.200-.7z" fill="#FFE3A0"/></svg>',
    fuel: '<svg viewBox="0 0 24 28"><path d="M5 4h10l5 5v16a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z" fill="#F2B01E"/><path d="M6 1h7v4H6z" fill="#F2B01E"/><path d="M7 11l9 11M16 11L7 22" stroke="#15120E" stroke-width="2.600" stroke-linecap="round"/></svg>',
    rocket: '<svg viewBox="0 0 48 48"><path d="M24 2c8 6 11 14 10 25l-3 7H17l-3-7C13 16 16 8 24 2z" fill="#EFE4CB"/><path d="M24 2c4 3 6.700 6.500 8.300 10.500H15.700C17.300 8.500 20 5 24 2z" fill="#15120E"/><path d="M14 22l-7 9v9l9-6zM34 22l7 9v9l-9-6z" fill="#F2B01E"/><circle cx="24" cy="21" r="4.600" fill="#15120E"/><path d="M18 36h12l-2 5-4 6-4-6z" fill="#F2B01E"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><path fill="#EFE4CB" d="M10 1h4l.7 3 1.900.8 2.600-1.600 2.800 2.800-1.600 2.600.8 1.900 3 .700v4l-3 .7-.8 1.900 1.600 2.600-2.800 2.800-2.600-1.600-1.900.8-.7 3h-4l-.700-3-1.900-.8-2.600 1.600L2 20.400l1.600-2.600-.8-1.900-3-.700v-4l3-.7.800-1.900L2 6l2.800-2.800 2.600 1.600 1.900-.8z" transform="translate(.6 .2) scale(.95)"/><circle cx="12" cy="12.200" r="4" fill="#2C2925"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke="#EFE4CB" stroke-width="4" stroke-linecap="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0110 0v3" fill="none" stroke="#EFE4CB" stroke-width="3"/><rect x="4" y="10" width="16" height="12" rx="2" fill="#EFE4CB"/></svg>',
    tick: '<svg viewBox="0 0 24 24"><path d="M4 13l5.500 5.500L20 6" fill="none" stroke="#17130D" stroke-width="4.600" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    target: '<svg viewBox="0 0 24 24"><path d="M5 23V2" stroke="#EFE4CB" stroke-width="3" stroke-linecap="round"/><path d="M6.500 3h14l-4 4.500 4 4.500h-14z" fill="#D8482A"/></svg>',
    hand: '<svg viewBox="0 0 58 66"><path d="M20 34V11a6 6 0 0112 0v17l14 4c4 1 6 4 5 8l-3 14c-1 5-4 8-9 8H27c-4 0-6-1-9-5L6 42c-3-5 3-9 7-6z" fill="#EFE4CB" stroke="#15120E" stroke-width="4.500" stroke-linejoin="round"/></svg>',
  };
  const STAR = 'M12 1.600l3.200 6.700 7.300 1-5.300 5.100 1.300 7.300L12 18.200l-6.500 3.500 1.300-7.300L1.500 9.300l7.300-1z';
  I.star = `<svg viewBox="0 0 24 24"><path d="${STAR}" fill="#F2B01E" stroke="#3D2703" stroke-width="1.600" stroke-linejoin="round"/></svg>`; I.unstar = `<svg viewBox="0 0 24 24"><path d="${STAR}" fill="#191511" stroke="#6A6054" stroke-width="1.600" stroke-linejoin="round"/></svg>`;
  I.map = '<svg viewBox="0 0 24 24"><path d="M2 5l6-2.500 8 3L22 3v16l-6 2.500-8-3L2 21z" fill="#D8C69A" stroke="#15120E" stroke-width="1.500" stroke-linejoin="round"/><path d="M8 2.500v16M16 5.500v16" stroke="#8B7748" stroke-width="1.300"/><path d="M5 16c3-1 2-5 6-5s3-4 8-4" fill="none" stroke="#B8321C" stroke-width="2.200" stroke-dasharray="3 2" stroke-linecap="round"/></svg>';
  I.spray = '<svg viewBox="0 0 28 28"><path d="M9 12c0-3 2-4 4-4h2c2 0 4 1 4 4v13a2 2 0 01-2 2h-6a2 2 0 01-2-2z" fill="#C5381F" stroke="#15120E" stroke-width="1.500"/><path d="M9 15h10v6H9z" fill="#EFE4CB"/><path d="M12 3h4v5h-4z" fill="#EFE4CB" stroke="#15120E" stroke-width="1.500"/><path d="M9.500 4.500L3 2M9.500 6H2.500M9.500 7.500L3 10" stroke="#F2B01E" stroke-width="2" stroke-linecap="round"/></svg>';
  I.road = '<svg viewBox="0 0 32 32"><path d="M12 3h8l9 26H3z" fill="#6D4E31" stroke="#15120E" stroke-width="2" stroke-linejoin="round"/><path d="M16 5v4M16 13v5M16 22v6" stroke="#EFE4CB" stroke-width="2.600"/></svg>';
  I.present = '<svg viewBox="0 0 32 32"><path d="M4 13h24v16H4z" fill="#A92A1A" stroke="#15120E" stroke-width="2"/><path d="M2.500 8h27v6h-27z" fill="#C93A25" stroke="#15120E" stroke-width="2"/><path d="M13.500 8h5v21h-5z" fill="#F2B01E"/><path d="M16 8C12 1 5 2 7 6c1 2 6 2 9 2zM16 8c4-7 11-6 9-2-1 2-6 2-9 2z" fill="#F2B01E" stroke="#15120E" stroke-width="1.600" stroke-linejoin="round"/></svg>';
  I.spanner = '<svg viewBox="0 0 32 32"><path d="M27 8.500l-4.500 4.500-3.500-3.500L23.500 5a7 7 0 00-9 9L5 23.500a2.800 2.800 0 004 4L18.500 18a7 7 0 008.500-9.500z" fill="#C2B69B" stroke="#15120E" stroke-width="1.800" stroke-linejoin="round"/></svg>';
  I.back = '<svg viewBox="0 0 24 24"><path d="M14.500 4L6.500 12l8 8" fill="none" stroke="#EFE4CB" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  I.eye = '<svg viewBox="0 0 28 28"><path d="M2 14C6 7.500 10 5.500 14 5.500S22 7.500 26 14c-4 6.500-8 8.500-12 8.500S6 20.500 2 14z" fill="#EFE4CB" stroke="#15120E" stroke-width="1.600" stroke-linejoin="round"/><circle cx="14" cy="14" r="5.600" fill="#A5501F"/><circle cx="14" cy="14" r="2.600" fill="#15120E"/></svg>';
  I.none = '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10.500" fill="none" stroke="#C2B69B" stroke-width="3.400"/><path d="M9 23L23 9" stroke="#C2B69B" stroke-width="3.400"/></svg>';
  I.wind = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M3 9h10.5a3 3 0 1 0-3-3M3 13.5h15a3 3 0 1 1-3 3M3 18h6.5"/></svg>';
  I.flag = '<svg viewBox="0 0 32 32"><path d="M6 30V3" stroke="#EFE4CB" stroke-width="3.400" stroke-linecap="round"/><path d="M8 4c7-3 11 3 19 0v14c-8 3-12-3-19 0z" fill="#EFE4CB" stroke="#15120E" stroke-width="1.600" stroke-linejoin="round"/><path d="M8 4c1.700-.700 3.200-.900 4.700-.900V8c-1.500 0-3 .200-4.700.900zM17.500 4.200c1.600.500 3.200.900 4.700.900V10c-1.500 0-3.100-.400-4.700-.900zM12.700 8c1.600 0 3.200.500 4.800 1.100v4.700c-1.600-.600-3.200-1-4.800-1zM22.200 10c1.600 0 3.200-.300 4.800-1v4.800c-1.600.700-3.200 1-4.800 1zM8 13.600c1.700-.700 3.200-.9 4.700-.8v4.300c-1.500 0-3 .200-4.700.900zM17.500 13.800c1.600.500 3.200 1 4.700 1v4.100c-1.500 0-3.100-.4-4.700-.9z" fill="#15120E"/></svg>';
  // The drinks for the button: lager, stout, a shaker, and a bubble tea
  const CAN = (a, b, c) => `<svg viewBox="0 0 40 56"><path d="M9 5h22l3 6v35l-4 6H10l-4-6V11z" fill="${a}" stroke="#0C0A08" stroke-width="2.600" stroke-linejoin="round"/><path d="M9 5h22l3 6H6z" fill="#D9DADC" stroke="#0C0A08" stroke-width="2.200" stroke-linejoin="round"/><path d="M6 46h28l-4 6H10z" fill="#B7B9BC"/><path d="M6 21q14-7 28 0v15q-14 7-28 0z" fill="${b}"/><path d="M12 28.500h16" stroke="${c}" stroke-width="6"/><path d="M17 4.500h6" stroke="#0C0A08" stroke-width="2.400" stroke-linecap="round"/></svg>`;
  I.drinks = [CAN('#B4171C', '#F6F0E4', '#1E3C80'), CAN('#1A1512', '#EBDDBB', '#C99B36'), '<svg viewBox="0 0 40 56"><path d="M7 15h26l-4 37H11z" fill="#F3E7C8" stroke="#0C0A08" stroke-width="2.600" stroke-linejoin="round"/><path d="M5 9h30v7H5z" fill="#2B2B30" stroke="#0C0A08" stroke-width="2.200" stroke-linejoin="round"/><path d="M14 3h9v6h-9z" fill="#4FA3D8" stroke="#0C0A08" stroke-width="2"/><path d="M10 24h20l-1.500 12H11.500z" fill="#4FA3D8"/><path d="M13 30h14" stroke="#fff" stroke-width="3.400"/></svg>',
    '<svg viewBox="0 0 40 56"><path d="M22 14L27 1" stroke="#0C0A08" stroke-width="8"/><path d="M22 14L26.600 2" stroke="#8A4FC4" stroke-width="4.200"/><path d="M6 19h28l-4.500 34h-19z" fill="#C9ADEB" stroke="#0C0A08" stroke-width="2.600" stroke-linejoin="round"/><path d="M5 19c0-13 30-13 30 0z" fill="#F3EDFA" stroke="#0C0A08" stroke-width="2.400" stroke-linejoin="round"/><path d="M8.500 24h23l-1.300 10H9.800z" fill="#7B3FB5"/><path d="M13 29h14" stroke="#fff" stroke-width="3.400"/><g fill="#1B0E1F"><circle cx="14" cy="48.500" r="2.700"/><circle cx="20" cy="49" r="2.700"/><circle cx="26" cy="48.500" r="2.700"/><circle cx="16.800" cy="43.500" r="2.700"/><circle cx="23.200" cy="43.500" r="2.700"/><circle cx="28" cy="42" r="2.300"/><circle cx="12" cy="41" r="2.300"/></g></svg>'];
  I.yard = '<svg viewBox="0 0 32 32"><path d="M2.500 9.500Q9 16 16 9.500T29.500 9.500" fill="none" stroke="#15120E" stroke-width="3.400" stroke-linecap="round"/><path d="M2.500 9.500Q9 16 16 9.500T29.500 9.500" fill="none" stroke="#EFE4CB" stroke-width="1.300" stroke-linecap="round"/><path d="M16 28.500V9" stroke="#15120E" stroke-width="5"/><path d="M16 28V8.500" stroke="#8C6B42" stroke-width="2.600"/><path d="M10.500 29h11" stroke="#15120E" stroke-width="4" stroke-linecap="round"/><circle cx="16" cy="6" r="3" fill="#EFE4CB" stroke="#15120E" stroke-width="1.800"/><circle cx="6.500" cy="16.500" r="3.700" fill="#F2B01E" stroke="#15120E" stroke-width="2"/><circle cx="25.500" cy="16.500" r="3.700" fill="#C5381F" stroke="#15120E" stroke-width="2"/></svg>';
  LS.icons = Object.assign(I, LS.farIcons);

  // Sheet steel for the panels: brushed, scratched, a bit of rust creeping in. Drawn once, used everywhere.
  function steel(seed, base, rust) {
    return LS.canvas(300, 300, (x, W, H) => {
      const R = Sim.rng(seed); x.fillStyle = base; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) { const y = R() * H, l = 20 + R() * 160; x.fillStyle = `rgba(${R() < 0.5 ? '255,240,215' : '0,0,0'},${R() * 0.045})`; x.fillRect(R() * W - 40, y, l, 1); }
      for (let i = 0; i < 46 * rust; i++) { const px = R() * W, py = R() * H, r = 8 + R() * R() * 60; for (const [ox, oy] of [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, `rgba(${R() < 0.6 ? '134,70,30' : '18,13,9'},${0.05 + R() * 0.16})`); g.addColorStop(1, 'rgba(90,45,20,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); } }
      for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(255,238,210,${0.05 + R() * 0.13})`; x.lineWidth = 0.6 + R(); x.beginPath(); const a = R() * W, b = R() * H, t = R() * 6.28, l = 10 + R() * 60; x.moveTo(a, b); x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l * 0.5); x.stroke(); }
    });
  }

  LS.UI = function (act) {
    const app = $('#app'), tape = $('#tape'), tx = tape.getContext('2d'), distB = $('#dist b'), purse = $('#purse'), purseB = $('#purse b'), charge = $('#charge'), chargeU = $('#charge u'), rocket = $('#rocket'), rocketB = $('#rocket b'), stick = $('#stick'), knob = $('#stick i'), speed = $('#speed'), speedB = $('#speed b'), hand = $('#speed .hand');
    const say = $('#say'), hint = $('#hint'), dial = $('#dial'), needle = $('.needle'), run_ = $('#dial .run'), grid = $('#grid'), goal = $('#goal'), sheet = $('#sheet'), body = $('#body'), foot = $('#foot'), tabs = $('#tabs'), panels = LS.Panels(act), lobby = LS.Lobby(act), shop = LS.YardPanel(act), drink = $('#drink'), placeB = $('#place');
    let dpr = 1, W = 0, rivals = null, shown = {}, open = null, swing = null, pays = 0, bonus = 0, top = 0;
    const plate = steel(3, '#322E29', 1), dark = steel(8, '#211E1A', 0.8), tapeTex = steel(5, '#C8921C', 1.3); document.documentElement.style.setProperty('--plate', `url(${plate.toDataURL('image/jpeg', 0.8)})`); document.documentElement.style.setProperty('--dark', `url(${dark.toDataURL('image/jpeg', 0.8)})`);
    $('#gear').innerHTML = I.gear; $('#back').innerHTML = I.back; $('#look .ico').innerHTML = I.eye; $('#play').addEventListener('click', act.play); $('#back').addEventListener('click', act.back); $('#look').addEventListener('click', act.lookRound); { const [a, b] = document.querySelectorAll('#found button'); a.addEventListener('click', () => act.putAway(true)); b.addEventListener('click', () => act.putAway(false)); } $('#shut').innerHTML = I.x; $('#purse .ico').innerHTML = I.coin; $('#charge .ico').innerHTML = I.fuel; $('#rocket .ico').innerHTML = I.rocket; $('#garage .ico').innerHTML = I.spray; $('#yard .ico').innerHTML = I.yard; $('#race .ico').innerHTML = I.flag; $('.to', goal).innerHTML = I.map + 'Map'; $('#hint .hand').innerHTML = I.hand;
    $('.ticks').innerHTML = Array.from({ length: 11 }, (_, i) => { const a = Math.PI - (i / 10) * Math.PI, c = Math.cos(a), s = Math.sin(a), r = i % 5 ? 84 : 80; return `<line x1="${110 + c * r}" y1="${116 - s * r}" x2="${110 + c * 100}" y2="${116 - s * 100}"/>`; }).join('');

    /* ----- the speedo: 240 degrees of it, and the scale grows with the car ----- */
    const SWEEP = 240;
    function face(max) {
      top = max; const n = 8, P = (k, r) => { const a = ((150 + k * SWEEP) * Math.PI) / 180; return [60 + Math.cos(a) * r, 60 + Math.sin(a) * r].map((v) => v.toFixed(1)); }; let h = '';
      for (let i = 0; i <= n * 2; i++) { const k = i / (n * 2), a = P(k, i % 2 ? 48 : 45), b = P(k, 52); h += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="${k > 0.8 ? 'hot' : ''}"/>`; if (i % 4 === 0) { const c = P(k, 35.5); h += `<text x="${c[0]}" y="${+c[1] + 3.6}">${Math.round(k * max)}</text>`; } } $('#speed .marks').innerHTML = h;
    }
    face(80);

    /* ----- tiles ----- */
    const tiles = {};
    for (const id of UP_IDS) {
      const b = document.createElement('button'); b.className = 'tile'; b.dataset.id = id; b.innerHTML = `<div class="pic"></div><em></em><h4>${UPS[id].name}</h4><div class="pips"></div><div class="cost"></div>`; b.addEventListener('click', () => act.buy(id, b)); grid.append(b); tiles[id] = b;
    }
    const pic = (b, key) => { if (b.dataset.pic === key) return; const c = act.pic(key); if (!c) return; b.dataset.pic = key; $('.pic', b).replaceChildren(c); };
    // The whole goal where there is room for it. Where there is not, as on a folded phone, the same goal in fewer words, rather than one with its end cut off.
    function aim() {
      const b = $('strong', goal), q = $('small span', goal), t = q && q.dataset.t; b.style.fontSize = ''; if (b.clientWidth && b.scrollWidth > b.clientWidth) b.style.fontSize = (parseFloat(getComputedStyle(b).fontSize) * (b.clientWidth / b.scrollWidth) * 0.985).toFixed(1) + 'px';      // a long name, a touch smaller
      if (!t) return; q.textContent = t; if (q.scrollWidth > q.clientWidth) q.textContent = t.replace(/^Spend /, '').replace(/ in a run$/, '');
    }
    if (document.fonts) document.fonts.ready.then(aim);
    function home(save) {
      purseB.textContent = short(save.coins);
      for (const id of UP_IDS) {
        const b = tiles[id], lv = save.up[id] | 0, t = tierOf(id, lv), n = UPS[id].at.length, rich = Sim.goldOf(lv), price = cost(id, lv), why = locked(id, save), can = !why && save.coins >= price;      // rich: past level 20, and solid gold. There is no last level after that
        b.classList.toggle('can', can); b.classList.toggle('shut', !!why); b.classList.toggle('rich', !!rich); $('em', b).textContent = lv || '';
        const from = t ? UPS[id].at[t - 1] : 0, to = UPS[id].at[t] || MAX_LEVEL + 1; $('.pips', b).innerHTML = why ? '' : rich ? '<i class="on"></i>' : Array.from({ length: to - from }, (_, i) => `<i class="${i < lv - from ? 'on' : ''}"></i>`).join('');
        const c = $('.cost', b), s = tiny(price); c.innerHTML = why ? why.replace('Needs ', '') : I.coin + s; c.classList.toggle('long', !why && s.length > 4); pic(b, t < n ? `${id}:${t + 1}:${save.paint}` : `${id}:${n + 1}:gold`);
        b.setAttribute('aria-label', why ? `${UPS[id].name}. ${why} first` : `${UPS[id].name}, level ${lv}. ${UPS[id].does}. ${num(price)} coins. ${t < n ? 'Next part: ' + UPS[id].parts[t] : rich ? '' : 'Next: ' + act.partName(id, n + 1)}`);
      }
      const M = Sim.pickMap(save.map, save.map.k === 'level' && save.map.n === save.lvl ? save.tries : 0), road = M.id === 'road', n = M.id === 'level' ? M.n : ''; goal.className = M.id; app.dataset.map = M.id; $('.no', goal).innerHTML = n || (road ? I.road : M.id === 'cheese' ? LS.farIcon(save) : I.present);
      $('strong', goal).textContent = M.name; const best = M.id === 'level' && M.n === save.lvl ? save.near : M.id === 'kitchen' ? save.kit | 0 : M.id === 'cheese' ? save.far2 | 0 : M.inn ? save.hkit | 0 : 0;
      $('small', goal).innerHTML = road ? (save.goal ? `<span data-t="${Sim.goalText(save.goal)}"></span>${I.coin}${num(save.goal.pay)}` : '') : `<span>${best > 5 && !M.wind ? num(best) + ' of ' : ''}${num(M.end)} m</span>${M.wind ? `<em>${I.wind}Tailwind</em>` : ''}${n && n < save.lvl ? panels.starRow(save.star[n - 1] | 0) : ''}`;
      aim(); goal.setAttribute('aria-label', `${n ? 'Level ' + n + ', ' : ''}${M.name}. Open the map`); const wait = save.box.reduce((a, b) => a + b, 0), g = $('#garage em'); g.textContent = wait || (save.seen.garage ? '' : 'New'); g.hidden = !g.textContent;
      const Y = LS.Looks.YARD, next = LS.Looks.wants(save), y = $('#yard'); y.classList.toggle('full', next >= 0 && save.coins >= Y[next].p); $('#yard i').hidden = next < 0; if (next >= 0) $('#yard u').style.width = Math.min(100, (100 * save.coins) / Y[next].p).toFixed(1) + '%';      // how much of the next thing he has
    }

    /* ----- settings ----- */
    let tray = null, made = null;      // what is showing under Save and Load
    function openSheet(id) { open = id; tray = null; lobby.fresh(); app.classList.add('open'); app.dataset.sheet = id; act.opened(id); sheet.setAttribute('aria-hidden', 'false'); act.sound(id === 'garage' ? 'door' : id === 'map' ? 'paper' : 'whoosh'); body.scrollTop = 0; fill(); if (id === 'map') fill(); }
    function closeSheet() { if (!open) return; const was = open; open = null; newer.hidden = true; app.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); if (document.activeElement) document.activeElement.blur(); act.sound(was === 'garage' ? 'shut' : was === 'map' ? 'paper' : 'tap'); act.closed(); }
    const newer = $('#newer'); newer.onclick = () => { const r = open === 'race'; closeSheet(); if (r) act.save().roomT = Date.now(); };      // and back to the race panel once it has changed over
    function fill(fresh) {
      const save = act.save(), keepY = fresh ? 0 : body.scrollTop; body.innerHTML = ''; foot.innerHTML = ''; tabs.innerHTML = ''; $('#sheet .side').innerHTML = ''; $('#sheet h3').textContent = { settings: 'Settings', map: 'Map', garage: 'Garage', race: 'Race', yard: 'Yard' }[open];
      if (open === 'race') { lobby.fill(body, foot, $('#sheet .side'), save); body.scrollTop = keepY; return; } if (open === 'yard') { purseB.textContent = short(save.coins); shop.fill(body, foot, save); body.scrollTop = keepY; return; } if (open === 'map') { panels.map(body, save); return; } if (open === 'garage') { purseB.textContent = short(save.coins); panels.tabs(tabs, save); panels.garage(body, save, foot); body.scrollTop = keepY; return; }
      const row = (label) => { const d = document.createElement('div'); d.className = 'set'; d.innerHTML = `<span>${label}</span>`; body.append(d); return d; };
      const pick = (label, key, opts) => { const d = row(label), p = document.createElement('div'); p.className = 'pick'; for (const [v, t] of opts) { const b = document.createElement('button'); b.textContent = t; b.className = save[key] === v ? 'on' : ''; b.onclick = () => { act.set(key, v); fill(); }; p.append(b); } d.append(p); };
      pick('Sound', 'sound', [[true, 'On'], [false, 'Off']]); pick('Vibration', 'buzz', [[true, 'On'], [false, 'Off']]); pick('Rocket button', 'side', [['left', 'Left'], ['right', 'Right']]); pick('Picture', 'gfx', [['auto', 'Auto'], ['high', 'Best'], ['low', 'Fastest']]); if (window.LIGHT === 'pick') { save.light = save.light || window.LOOK || 'ahead'; pick('Look', 'light', [['now', 'A'], ['left', 'B'], ['ahead', 'C']]); }
      const s = act.stats(), t = row('Your record'); t.insertAdjacentHTML('beforeend', `<b>${num(s.best)} m best<br>${num(s.runs)} run${s.runs === 1 ? '' : 's'}</b>`);
      const how = act.app(); if (how) { const d = row(`On your phone<small>${how === 'ask' ? 'Its own icon, full screen, no signal needed.' : 'Open your browser\u2019s menu and choose Add to Home screen.'}</small>`); if (how === 'ask') { const b = document.createElement('button'); b.className = 'warn on'; b.textContent = 'Install'; b.onclick = () => { act.putOn(); closeSheet(); }; d.append(b); } }
      const btn = (text, cls, f) => { const b = document.createElement('button'); b.className = 'warn ' + cls; b.textContent = text; b.onclick = f; return b; };
      const twice = (text, again, cls, f) => { const b = btn(text, cls, () => { if (b.classList.contains('sure')) { f(); return; } b.classList.add('sure'); b.textContent = again; act.sound('tap'); setTimeout(() => { b.classList.remove('sure'); b.textContent = text; }, 3500); }); return b; };
      const k = row('Save<small>It saves itself after every run. This keeps an extra copy.</small>'), two = document.createElement('div'); two.className = 'two'; k.append(two); k.classList.toggle('open', !!tray);
      const show = (w) => { tray = w; fill(); const e = $('.tray', body); if (e) e.scrollIntoView({ block: 'nearest' }); };
      two.append(btn('Save', tray === 'save' ? 'on' : '', () => { made = act.copy(); act.sound('green'); show('save'); }), btn('Load', tray === 'load' ? 'on' : '', () => { act.sound('tap'); show(tray === 'load' ? null : 'load'); }));
      if (tray) { const y = document.createElement('div'); y.className = 'tray'; body.append(y); (tray === 'save' ? saved : loader)(y, btn, twice); }
      row('Start again').append(twice('Start over', 'Tap again to wipe', '', () => act.wipe()));
      const ver = act.version(), made_ = $('meta[name=made]', document); if (ver) { const d = row(`This version<small>From ${made_.content}. <span>Looking for a newer one</span></small>`), e = $('small span', d); ver.then((v) => { e.textContent = { newest: 'It is the newest.', coming: 'A newer one is coming down now.', here: 'A newer one is here. Shut this to get it.', off: 'No signal, so it can\u2019t look for a newer one.' }[v] || ''; }); }
      body.scrollTop = keepY;
    }
    const when = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), tell = (s) => `Level ${s.lvl || 1}, ${num(Math.max(s.best | 0, s.far | 0))} m best, ${num(s.coins + (s.owed || 0))}\u00a0coins`, para = (y, h, cls) => { const p = document.createElement('p'); p.innerHTML = h; if (cls) p.className = cls; y.append(p); return p; };
    function saved(y, btn) {
      const code = LS.Code.pack(made.s); para(y, made.kept ? `<b>Saved.</b> ${tell(made.s)}. Press Load any time to come back to this.` : '<b>This browser will not keep a copy.</b> The code below will.'); para(y, 'To carry on with it on another phone, send yourself this code:');
      const c = para(y, code.replace(/-/g, '-<wbr>'), 'code'), b = btn('Copy the code', 'on wide', async () => { let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { const r = document.createRange(), g = getSelection(); r.selectNodeContents(c); g.removeAllRanges(); g.addRange(r); try { ok = document.execCommand('copy'); } catch (z) { /* he can still copy it by hand */ } } act.sound(ok ? 'coin' : 'no'); b.textContent = ok ? 'Copied' : 'Press and hold the code to copy it'; setTimeout(() => { b.textContent = 'Copy the code'; }, 2600); }); y.append(b);
    }
    function loader(y, btn, twice) {
      const all = act.copies(), why = { save: 'Saved', over: 'Before you started over', load: 'Before you loaded another' }; if (!all.length) para(y, 'No copies yet. Press Save to make one.');
      for (const q of all) { const d = document.createElement('div'); d.className = 'slot'; d.innerHTML = `<p><b>${tell(q.s)}</b>${why[q.why] || 'Saved'}, ${when(q.at)}</p>`; d.append(twice('Load', 'Sure?', 'on', () => act.load(q.s))); y.append(d); }
      para(y, 'Got a code from another phone? Paste it here:'); const d = document.createElement('div'), i = document.createElement('input'), f = document.createElement('p'); d.className = 'slot'; i.placeholder = 'LS2-'; i.autocomplete = 'off'; i.spellcheck = false; i.enterKeyHint = 'done'; i.setAttribute('autocapitalize', 'characters'); i.setAttribute('aria-label', 'Save code'); f.setAttribute('aria-live', 'polite'); let s = null;
      const b = twice('Load', 'Sure?', 'on', () => act.load(s)); b.disabled = true; i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }; i.oninput = () => { s = LS.Code.unpack(i.value); b.disabled = !s; f.innerHTML = s ? `<b>Found it.</b> ${tell(s)}, ${num(s.runs)} run${s.runs === 1 ? '' : 's'}.` : i.value.trim().length > 8 ? 'That code is not right. Copy the whole message and paste it again.' : ''; }; d.append(i, b); y.append(d, f);
    }
    $('#gear').addEventListener('click', () => openSheet('settings')); goal.addEventListener('click', () => openSheet('map')); $('#garage').addEventListener('click', () => openSheet('garage')); $('#yard').addEventListener('click', () => openSheet('yard')); $('#race').addEventListener('click', () => openSheet('race')); $('#shut').addEventListener('click', closeSheet); $('#veil').addEventListener('click', closeSheet);

    /* ----- the tape across the top ----- */
    const PX = 2.1; let marks = [], end = 0, reach = 0, door = 0;
    function drawTape(d) {
      const H = 36, x = tx, off = -(d * PX) % 300; x.setTransform(dpr, 0, 0, dpr, 0, 0); for (let a = off - 300; a < W; a += 300) x.drawImage(tapeTex, a, 0, 300, 300); x.fillStyle = 'rgba(255,235,180,.18)'; x.fillRect(0, 0, W, 4); x.fillStyle = 'rgba(30,14,0,.45)'; x.fillRect(0, H - 4, W, 4);
      const mid = W / 2, a = Math.max(0, Math.floor((d - mid / PX) / 5) * 5), b = d + mid / PX + 5; x.fillStyle = '#17130D'; x.font = '15px Stencil'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let m = a; m <= b; m += 5) { const p = mid + (m - d) * PX, big = m % 50 === 0, t = m % 25 === 0; x.fillRect(p - (big ? 1.5 : 1), 0, big ? 3 : 2, big ? 13 : t ? 12 : 7); if (big) x.fillText(num(m), p, 23); }
      for (const [m, kind] of marks) { const p = mid + (m - d) * PX; if (p < -40 || p > W + 40) continue; x.fillStyle = '#17130D'; x.fillRect(p - 1.5, 2, 3, 32); if (kind === 'room') { x.fillRect(p + 1, 4, 20, 22); x.fillStyle = '#EFE4CB'; x.beginPath(); x.moveTo(p + 5, 8); x.lineTo(p + 17, 15); x.lineTo(p + 5, 22); x.fill(); } else { x.fillStyle = kind === 'best' ? '#B02A18' : '#EFE4CB'; x.beginPath(); x.moveTo(p + 1, 3); x.lineTo(p + 25, 3); x.lineTo(p + 19, 11); x.lineTo(p + 25, 19); x.lineTo(p + 1, 19); x.fill(); } }
    }
    // A level has an end, so it gets a strip of road with him on it, a flag at the far end, and a mark where he got to last time.
    const X0 = 124;
    function drawBar(d) {
      const H = 36, x = tx, a = X0, b = W - 30, P = (m) => a + (b - a) * clamp(m / end, 0, 1), c = (LS.PAINTS[act.save().paint] || LS.PAINTS[0]).a; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); for (let q = 0; q < W; q += 300) x.drawImage(dark, q, 0, 300, 300); x.fillStyle = 'rgba(255,238,205,.14)'; x.fillRect(0, 0, W, 1); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, H - 3, W, 3);
      const strip = (from, to, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(from, 13, Math.max(0, to - from), 13, 5); x.fill(); }; strip(a - 9, b + 9, '#0C0A08'); strip(a - 7, b + 7, '#5B4027'); if (door) { x.save(); x.beginPath(); x.roundRect(a - 7, 13, b - a + 14, 13, 5); x.clip(); x.fillStyle = '#4F6E2B'; x.fillRect(P(door), 13, b + 8 - P(door), 13); x.restore(); } x.save(); x.beginPath(); x.roundRect(a - 7, 13, Math.max(0, P(d) - a + 7), 13, 5); x.clip(); x.fillStyle = '#E09A18'; x.fillRect(a - 7, 13, b - a + 14, 13); x.fillStyle = 'rgba(60,34,4,.35)'; for (let q = a - 24; q < b + 20; q += 14) { x.beginPath(); x.moveTo(q, 26); x.lineTo(q + 13, 13); x.lineTo(q + 20, 13); x.lineTo(q + 7, 26); x.fill(); } x.restore(); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(a - 5, 14, b - a + 10, 2);
      if (door) { const p = P(door); x.fillStyle = '#0C0A08'; x.fillRect(p - 5, 5, 11, 22); x.fillStyle = '#EFE4CB'; x.fillRect(p - 3.5, 6.5, 8, 19); x.fillStyle = '#7F9AA6'; x.fillRect(p - 2, 8.5, 5, 7); x.fillStyle = '#A5501F'; x.fillRect(p + 1.5, 17.5, 2, 2); }      // the back door: everything after it is garden
      if (reach > 5 && reach < end) { const p = P(reach); x.fillStyle = '#EFE4CB'; x.fillRect(p - 1, 5, 2.5, 21); x.beginPath(); x.moveTo(p + 1, 5); x.lineTo(p + 13, 9); x.lineTo(p + 1, 13); x.fill(); }
      const f = b + 7; x.fillStyle = '#EFE4CB'; x.fillRect(f - 1, 3, 3, 27); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { x.fillStyle = (i + j) % 2 ? '#15120E' : '#EFE4CB'; x.fillRect(f + 2 + i * 4.5, 3 + j * 4.5, 4.6, 4.6); }
      if (rivals) for (const r of rivals) { const q = P(r.s), f = mug(r.who); x.save(); x.beginPath(); x.arc(q, 18, 13.5, 0, 7); x.fillStyle = '#0C0A08'; x.fill(); x.beginPath(); x.arc(q, 18, 11.5, 0, 7); x.fillStyle = '#8D7B5F'; x.fill(); x.clip(); if (f) x.drawImage(f, q - 14, 4, 28, 28); x.restore(); }
      const p = P(d); x.fillStyle = '#0C0A08'; x.beginPath(); x.roundRect(p - 16, 9, 32, 14, 4); x.fill(); x.beginPath(); x.roundRect(p - 7, 2, 13, 12, 5); x.fill(); x.fillStyle = c; x.beginPath(); x.roundRect(p - 14, 12, 28, 9, 3); x.fill(); x.fillStyle = '#E3B48C'; x.beginPath(); x.arc(p - 0.5, 8, 4.4, 0, 7); x.fill(); x.fillStyle = '#A9A39A'; x.beginPath(); x.arc(p - 0.5, 7.4, 4.5, 3.3, 6.2); x.fill(); for (const q of [-9, 9]) { x.fillStyle = '#0C0A08'; x.beginPath(); x.arc(p + q, 23, 6, 0, 7); x.fill(); x.fillStyle = '#B9AFA0'; x.beginPath(); x.arc(p + q, 23, 2.4, 0, 7); x.fill(); }
    }
    const mugs = {}, mug = (who) => { const k = who || 'dad'; if (!mugs[k] && window.FACES && FACES[k]) { mugs[k] = new Image(); mugs[k].src = FACES[k]; } return mugs[k] && mugs[k].complete && mugs[k].naturalWidth ? mugs[k] : null; };
    const set = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };

    return {
      app, home, openSheet, closeSheet, refresh(top) { if (open && !(open === 'race' && lobby.busy())) fill(top); }, get open() { return open; }, get tab() { return panels.tab; }, set tab(t) { panels.tab = t; }, tiles,
      size(w, h, r) { W = w; dpr = Math.min(2, r); tape.width = Math.round(w * dpr); tape.height = Math.round(36 * dpr); const a = w / h, sh = a > 1.12 ? 'wide' : a > 0.62 ? 'square' : 'tall'; app.dataset.shape = sh; shown.tape = null; aim(); return sh; },
      mode(m) { app.dataset.mode = m; if (m !== 'home') hint.className = ''; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); },
      way(track, o) { end = track.goal; door = track.map.id === 'kitchen' ? Sim.HOME.door : 0; reach = end ? o.last : 0; app.dataset.way = end ? 'level' : 'road'; marks = []; shown.tape = null; if (end) return; if (o.last > 5) marks.push([o.last, 'last']); if (o.best > 5) marks.push([o.best, 'best']); for (const r of track.rooms) if (r.start) marks.push([r.start, 'room']); },
      hud(run, coins, o) {
        const d = Math.max(0, run.s), m = Math.round(o.mph); if (end) set('tape', Math.round((d / end) * W * 2) + (rivals ? rivals.map((r) => '.' + Math.round((r.s / end) * W * 2)).join('') : ''), () => drawBar(d)); else set('tape', Math.round(d * PX * 2), () => drawTape(d)); set('dist', Math.floor(end ? Math.min(d, end) : d), (v) => { distB.textContent = num(v); }); set('coins', short(coins), (v) => { purseB.textContent = v; });
        set('mph', m, (v) => { speedB.textContent = v; speedB.className = v > 99 ? 'three' : ''; }); if (o.mph > top * 1.02) face(top < 120 ? 120 : top < 160 ? 160 : top + 80); hand.style.transform = `rotate(${(-120 + clamp(o.mph / top, 0, 1.04) * SWEEP).toFixed(1)}deg)`;
        if (run.phase === 'drive') { const k = run.batMax ? clamp(run.bat / run.batMax, 0, 1) : 0; set('tank', run.batMax > 0, (v) => app.classList.toggle('tank', v)); set('bat', Math.round(k * 60), (v) => { chargeU.style.transform = `scaleX(${v / 60})`; }); set('low', k < 0.22 && k > 0, (v) => charge.classList.toggle('low', v)); set('shots', run.shots, (v) => { rocketB.textContent = v; rocket.classList.toggle('on', v > 0); }); set('call', !!o.call && run.shots > 0, (v) => rocket.classList.toggle('call', v)); }
      },
      idle(best) { set('tape', -1 - best, () => (end ? drawBar(0) : drawTape(best))); set('dist', 'b' + best, () => { distB.textContent = num(best); }); rocket.classList.remove('on', 'call'); app.classList.remove('tank'); shown.shots = shown.bat = shown.coins = shown.mph = shown.tank = null; charge.classList.remove('low'); shown.low = false; if (top !== 80) face(80); },
      stick(x, y, dx, dy, air) { if (x === null) { set('stick', false, () => stick.classList.remove('on')); return; } stick.style.transform = `translate(${x}px, ${y}px)`; knob.style.transform = `translate(${dx}px, ${dy}px)`; set('stick', true, () => stick.classList.add('on')); set('air', !!air, (v) => stick.classList.toggle('air', v)); },
      // racing: his place, the drink on the button, and a warning
      get rivals() { return rivals; }, set rivals(v) { rivals = v; }, lobby,
      place(p, of, up) { set('place', p, (v) => { app.classList.toggle('placed', !!v); if (!v) return; placeB.innerHTML = `${v}<i>${['', 'st', 'nd', 'rd'][v] || 'th'}</i>`; placeB.className = 'p' + v; void placeB.offsetWidth; placeB.classList.add(up === undefined ? 'new' : up ? 'up' : 'down'); }); },
      drink(st, k, call, n) { if (n !== undefined) set('dkind', n, (v) => { $('.ico', drink).innerHTML = I.drinks[v]; }); set('drink', st, (v) => { drink.className = v ? 'on ' + v : ''; $('b', drink).textContent = { full: 'Tip', pour: '', empty: 'Throw' }[v] || ''; shown.dcall = null; }); set('dk', Math.round((k === undefined ? 1 : k) * 50), (v) => drink.style.setProperty('--k', v / 50)); set('dcall', call || '', (v) => drink.classList.toggle('call', !!v)); },
      warn(s) { this.say('Look out!', 'bad'); void s; },
      bump() { purse.classList.remove('hit'); void purse.offsetWidth; purse.classList.add('hit'); },
      say(t, cls) { const p = document.createElement('p'); p.textContent = t; if (cls) p.className = cls; say.replaceChildren(p); clearTimeout(say.t); say.t = setTimeout(() => p.remove(), cls === 'small' ? 1150 : 1700); },
      hint(kind, text) { hint.className = kind ? 'on ' + kind : ''; if (text) $('p', hint).textContent = text; },
      dial(at, green, text) { needle.style.transform = `rotate(${-90 + at * 180}deg)`; run_.style.strokeDasharray = `${Math.max(0.1, at * 100)} 100`; dial.classList.toggle('green', green); const p = $('p', dial); if (p.textContent !== text) p.textContent = text; },
      found(on) { app.classList.toggle('found', !!on); },
      reveal(a, b, up) { const r = $('#reveal'); r.className = ''; app.classList.toggle('picking', !!(b && up)); if (!b) return; $('small', r).textContent = a; $('strong', r).textContent = b; void r.offsetWidth; r.className = 'on'; },
      // The board along the top while he drives between levels: the three in this place, then the next place. n: the last one done. over: he has crossed into the next place
      route(n, over) {
        const r = $('#route'); if (!n) { r.className = ''; return; } const one = over ? n + 1 : n, a = one - ((one - 1) % Sim.TRIO), left = a + Sim.TRIO - 1 - n, to = ROOMS[Sim.placeOf(a + Sim.TRIO)].name; r.classList.add('on');
        $('.trio', r).innerHTML = Array.from({ length: Sim.TRIO }, (_, i) => `<b class="${a + i <= n ? 'done' : a + i === n + 1 ? 'now' : ''}">${a + i <= n ? I.tick : a + i}</b><i class="${a + i <= n ? 'done' : ''}"></i>`).join('') + `<strong class="${left ? '' : 'now'}">${to}</strong>`;
        $('p', r).innerHTML = left ? `<b>${left}</b> ${left > 1 ? 'levels' : 'level'} to ${to[0].toLowerCase() + to.slice(1)}` : 'On to ' + to[0].toLowerCase() + to.slice(1);
      },
      routeEnd(n) { const r = $('#route'), M = Sim.level(n); $('.next small', r).textContent = 'Level ' + n; $('.next strong', r).textContent = M.name; $('.next span', r).textContent = num(M.end) + ' m'; r.classList.add('there'); },
      wipe(mid) { const w = $('#wipe'); w.className = ''; void w.offsetWidth; w.className = 'go'; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; setTimeout(mid, calm ? 230 : 420); setTimeout(() => { w.className = ''; }, 900); },
      load(k) { $('#load i').style.transform = `scaleX(${0.7 + 0.3 * k})`; }, told: () => $('#moment').classList.contains('on'), fresh() { if (open) newer.hidden = false; },

      /* ----- results ----- */
      result(r, again) {      // again: the same card put right, with the needle left as it is
        const h = $('#result h2 b'), v = $('#verdict'), dl = $('#result dl'), news = $('#news'), t0 = performance.now(); v.textContent = r.verdict; v.className = r.gold ? 'gold' : ''; $('#result').classList.toggle('won', !!r.title); $('#result h2 i').textContent = r.title ? '' : r.of ? `of ${num(r.of)} m` : 'm';
        const step = () => { const k = Math.min(1, (performance.now() - t0) / 700); h.textContent = num(r.dist * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }; if (r.title) h.textContent = r.title; else step();
        const st = $('#stars'), S = r.stars; st.innerHTML = S ? [[1, 'Over the line'], [2, `${num(Math.min(S.got, 9999))} of ${num(S.want)} coins`], [4, S.hits || S.may ? `${S.hits} crash${S.hits === 1 ? '' : 'es'}${S.may ? `, ${S.may} allowed` : ''}` : 'No crashes']].map(([k, t], i) => `<div class="${S.b & k ? 'got' : S.old & k ? 'old' : ''}" style="--d:${0.25 + i * 0.32}s"><span>${I.unstar}${(S.b | S.old) & k ? I.star : ''}</span>${t}</div>`).join('') : ''; if (S) [1, 2, 4].forEach((k, i) => { if (S.b & k) setTimeout(() => act.sound('star', i), 250 + i * 320 + 180); });
        $('#facts').innerHTML = r.facts.map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join(''); dl.innerHTML = r.rows.map(([a, b, c]) => `<div class="${c || ''}"><dt>${a}</dt><dd>${I.coin}${num(b)}</dd></div>`).join(''); news.innerHTML = '';
        if (r.news) { if (r.news.pic) { const im = document.createElement('img'); im.alt = ''; im.src = act.pic(r.news.pic).toDataURL(); news.append(im); } news.insertAdjacentHTML('beforeend', `<div><b>${r.news.a}</b>${r.news.b}</div>`); }
        pays = r.total; bonus = r.prize || 0; if (again) return; swing = { t: 0, x: 0.5, on: true, zone: -1 }; $('#collect span').textContent = 'Stop the needle'; $('#collect b').innerHTML = ''; $('#collect').disabled = $('#triple').disabled = false;
      },
      swing(dt) { // ×3 in the middle, ×1 at the ends
        if (!swing || !swing.on) return; swing.t += dt; swing.x = 0.5 - 0.5 * Math.cos(swing.t * 3.9 + 0.4); const w = $('#swing').clientWidth; $('#swing u').style.transform = `translateX(${swing.x * w}px)`; const z = swing.x < 0.238 || swing.x > 0.762 ? 1 : swing.x < 0.432 || swing.x > 0.568 ? 2 : 3; if (z !== swing.zone) { swing.zone = z; act.sound('tick', z); }
      },
      stopSwing(at) { if (!swing || !swing.on) return 0; swing.on = false; if (at) { swing.zone = at; $('#swing u').style.transform = `translateX(${$('#swing').clientWidth / 2}px)`; } $('#collect span').textContent = `${num(pays)} × ${swing.zone}${bonus ? ' + ' + num(bonus) : ''}`; $('#collect b').innerHTML = I.coin + num(pays * swing.zone + bonus); $('#collect').disabled = $('#triple').disabled = true; return swing.zone; },
      advert(n) { if (n === shown.ad) return; shown.ad = n; app.classList.toggle('advert', n > 0); if (n) $('#advert b').textContent = 'Reward in ' + n; },
      purseTo(from, to, ms) { const t0 = performance.now(), f = () => { const k = Math.min(1, (performance.now() - t0) / ms); purseB.textContent = short(from + (to - from) * k); if (k < 1) requestAnimationFrame(f); else shown.coins = null; }; f(); },
      num, short,
      // Something worth stopping for: a picture, a line or two, and what to do about it.
      moment(o, yes) {
        const m = $('#moment'), p = $('.pic', m); p.innerHTML = ''; if (o.pic) { const c = act.pic(o.pic), q = document.createElement('canvas'); q.width = c.width; q.height = c.height; q.getContext('2d').drawImage(c, 0, 0); p.append(q); } else p.innerHTML = o.faces ? `<div class="faces">${o.faces.map((k) => `<img src="${window.FACES[k]}" alt="">`).join('')}</div>` : o.img ? `<img src="${o.img}" alt="">` : I[o.art] || I.star; $('h3', m).textContent = o.title; $('p', m).textContent = o.text; const [a, b] = m.querySelectorAll('button'); a.textContent = o.yes; b.textContent = o.no || ''; b.hidden = !o.no;
        const end_ = (f) => () => { m.classList.remove('on'); app.classList.remove('told'); act.sound('tap'); if (f) f(); }; a.onclick = end_(yes); b.onclick = end_(); m.classList.add('on'); app.classList.add('told');
      },
      busy(text) { const b = $('#busy'); b.classList.toggle('on', !!text); if (text) $('p', b).textContent = text; },
    };
  };
})();
