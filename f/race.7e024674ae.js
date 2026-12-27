/* Long Shot 2: racing. Two to six catapults side by side, people and as many robots as somebody has asked for, 3, 2, 1, go. Everybody's car is as strong as
   everybody else's; only the looks are their own.
   Tap to tip a drink out behind, tap again to throw the empty at whoever is in front.
   Each car is driven in one place only: the player's here, a computer driver's on one phone, anybody else's on theirs (net.js brings that in). */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, K = LS.Looks, { clamp, lerp, wrap, REST, PULL, UP_IDS, UPS, RACER, tierOf, goldOf } = Sim;
  // A name somebody has typed, down to what can be shown: letters, numbers, a few marks and pictures, and no more than 12. They come from other phones as well, so nothing in one is trusted to be what it should.
  const ODD = /[^\p{L}\p{M}\p{N} .,'‘’!?&+#@*()/:~$£€%=_^\-\u2190-\u2BFF\u{1F000}-\u{1FAFF}]|[\u115F\u1160\u2800\u3164\uFFA0]/gu, LONGEST = 12;
  LS.called = (t) => (typeof t === 'string' ? t : '').slice(0, 200).normalize('NFC').replace(/\s+/g, ' ').replace(ODD, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/^[\p{M} ]+/u, '').replace(/ +/g, ' ').slice(0, LONGEST).replace(/[\uD800-\uDBFF]$/, '').trim(); LS.called.most = LONGEST;
  // Everybody in it by a name of their own: the second one with the same gets a number
  LS.apart = (list) => { const had = new Set(); return list.map((n) => { let t = n; for (let k = 2; had.has(t.toLowerCase()); k++) t = `${n} ${k}`; had.add(t.toLowerCase()); return t; }); };
  const LANES = [-6.4, 0, 6.4], SEATS = 6, LEAST = 3, rnd = (a, b) => a + Math.random() * (b - a), nth = ['1st', '2nd', '3rd', '4th', '5th', '6th'], PRIZE = [900, 450, 250, 150, 100, 60];      // SEATS: the most there can be in one race. LEAST: robots make the number up to this until somebody picks how many
  // Where everybody starts, for so many of them: side by side on the flat of the same road, so the more there are the closer they stand, and the slimmer the posts between them. A race car is just over 3 m wide
  const APART = { 2: 6.4, 4: 5.4, 5: 4.6, 6: 4.0 }, gridOf = (n) => { if (!APART[n]) return LANES.map((x) => ({ x, half: 3.2, slim: 1 })); const d = APART[n]; return Array.from({ length: n }, (_, i) => ({ x: Math.round((i - (n - 1) / 2) * d * 100) / 100, half: d / 2, slim: clamp((d - 3.24) / 1.9, 0.4, 1) })); };
  const COUNT = 3, PAN = 3.6, LATE = 2.4;                    // seconds of countdown, of looking along the grid before it, and how long anybody can dither after GO
  const POUR = 0.72, REFILL = 9, LIFE = 12, NEAR = 130;      // how long a drink takes to tip out, to fill up again, how long it lies on the road, how far an empty can be thrown

  /* ---------- the drinks. Joke versions, so nobody's trade mark is on them ---------- */
  const DRINKS = [
    { id: 'lager', line: 'DADWEISER', under: 'KING OF THE SCRAPYARD', a: '#B4171C', b: '#F6F0E4', c: '#1E3C80', drip: '#D9982A', fizz: '#F6E8C0', empty: 'can', say: 'lager' },
    { id: 'stout', line: 'DANNESS', under: 'CHRISTMAS STOUT', a: '#15110E', b: '#EBDDBB', c: '#C99B36', drip: '#2A1710', fizz: '#D9BE8C', empty: 'can', say: 'stout' },
    { id: 'shake', line: 'VANILLA', under: 'PROTEIN SHAKE', a: '#F1E5C6', b: '#232326', c: '#4FA3D8', drip: '#F3E3B4', fizz: '#FFF8E2', empty: 'shaker', say: 'shake' },
    { id: 'tea', line: 'TEA-LA', under: 'BUBBLE TEA', a: '#C9ADEB', b: '#2B1636', c: '#7B3FB5', drip: '#C3A2E6', fizz: '#F2E6FF', empty: 'cup', say: 'bubble tea' },
    { id: 'slush', line: 'CALLUMADE', under: 'BLUE RASPBERRY ICE', a: '#2AA6F4', b: '#FFFFFF', c: '#D8232C', drip: '#2FA9F2', fizz: '#CFEFFF', empty: 'cup', say: 'slush' },
  ];
  // Who races when there is nobody on the other phones, and what they turn up in.
  const CREW = {
    '': { name: 'Dad', plate: 'DAD 1', paint: 5, wear: { car: 0, hat: 1 }, drink: 0, too: { plate: 'DAD 2', paint: 3, wear: { car: 5, hat: 6, finish: 1 } } },      // too: what a second one of him turns up in
    danny: { name: 'Danny', plate: 'DANNY', paint: 9, wear: { car: 6, hat: 2, finish: 2, deco: 1 }, drink: 1, too: { plate: 'DANNY 2', paint: 11, wear: { car: 8, hat: 9, finish: 2 } } },
    jordan: { name: 'Jordan', plate: 'JORDAN', paint: 16, wear: { car: 7, finish: 4, deco: 5, bump: 4 }, drink: 2, too: { plate: 'JORDAN 2', paint: 15, wear: { car: 11, finish: 5, deco: 6 } } },
    tyla: { name: 'Tyla', plate: 'TYLA', paint: 14, wear: { car: 9, finish: 2 }, drink: 3, too: { plate: 'TYLA 2', paint: 11, wear: { car: 4, hat: 10, finish: 1 } } },
    callum: { name: 'Callum', plate: 'CALLUM', paint: 13, wear: { car: 12, finish: 2, deco: 6, boost: 1 }, drink: 4, too: { plate: 'CALLUM 2', paint: 10, wear: { car: 10, hat: 5, finish: 1 } } },
  }, IDS = Object.keys(CREW);
  const idOf = (save) => (K.MAN[(save.wear && save.wear.man) | 0] || K.MAN[0]).id;

  function label(d, empty) {      // the wrapper: twice round, so it can be read from anywhere
    return LS.canvas(1024, 384, (x, W, H) => {
      const R = Sim.rng(41), metal = x.createLinearGradient(0, 0, W, 0); for (let i = 0; i <= 8; i++) metal.addColorStop(i / 8, i % 2 ? '#F4F4F2' : '#8F9092'); x.fillStyle = metal; x.fillRect(0, 0, W, H); const top = 42, bot = H - 42, h = bot - top;
      x.fillStyle = d.a; x.fillRect(0, top, W, h); if (d.id === 'slush') {      /* blue ice in a clear cup, whiter at the top where it is heaped up, and an inch of it melted in the bottom when it is empty. A pale lid, and along the very top the colours of the straw */
        const ice = x.createLinearGradient(0, top, 0, bot); for (const [k, c] of empty ? [[0, '#E9F4FA'], [0.78, '#D3E6F1'], [0.82, '#5DB9F2'], [1, '#1C84DC']] : [[0, '#DDF4FF'], [0.14, '#5CC2F8'], [0.4, d.a], [1, '#0B68CF']]) ice.addColorStop(k, c); x.fillStyle = ice; x.fillRect(0, top, W, H - top); x.fillStyle = empty ? '#E4EEF4' : '#CDEBFA'; x.fillRect(0, 14, W, top - 14); for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? '#FFFFFF' : d.c; x.fillRect(i * W / 32, 0, W / 32, 14); }
        for (let i = 0; i < (empty ? 40 : 420); i++) { const px = R() * W, py = empty ? bot - R() * 46 : top + 4 + R() * (h - 8), r = 3 + R() * R() * 11; x.fillStyle = `rgba(${R() < 0.75 ? '236,250,255' : '10,80,170'},${0.22 + R() * 0.5})`; x.beginPath(); for (let k = 0; k < 4; k++) { const a = k * 1.571 + R() * 1.1; x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.8); } x.fill(); }
      } else if (d.empty === 'cup') {      /* milky lilac tea in a clear cup, a heap of black pearls at the bottom of it, a pale lid, and along the very top the colours of the straw */
        const milk = x.createLinearGradient(0, top, 0, bot); milk.addColorStop(0, '#EBDDFB'); milk.addColorStop(0.16, empty ? '#E4DAEE' : d.a); milk.addColorStop(1, empty ? '#D3C6E0' : '#9C74CC'); x.fillStyle = milk; x.fillRect(0, top, W, H - top); x.fillStyle = '#EFE9F4'; x.fillRect(0, 14, W, top - 14); for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? '#FFFFFF' : d.c; x.fillRect(i * W / 32, 0, W / 32, 14); }
        for (let i = 0; i < (empty ? 14 : 190); i++) { const px = R() * W, k = R(), py = bot - 6 - k * k * (empty ? 24 : 104), r = 13 + R() * 4; x.fillStyle = '#1B0E1F'; x.beginPath(); x.arc(px, py, r, 0, 6.3); x.fill(); x.fillStyle = 'rgba(226,196,255,.55)'; x.beginPath(); x.arc(px - r * 0.35, py - r * 0.4, r * 0.24, 0, 6.3); x.fill(); }
      }
      x.textAlign = 'center'; x.textBaseline = 'middle';
      for (const u of [0.25, 0.75]) {
        const c = u * W; if (d.empty === 'cup') { const w = d.line.length > 7 ? 444 : 380; x.fillStyle = d.c; x.beginPath(); x.roundRect(c - w / 2, top + 46, w, 134, 40); x.fill(); x.strokeStyle = '#FFFFFF'; x.lineWidth = 6; x.stroke(); x.fillStyle = '#FFFFFF'; x.font = '84px Stencil, sans-serif'; x.fillText(d.line, c, top + 104, w - 50); x.font = '800 30px Barlow, sans-serif'; x.fillText(d.under, c, top + 157, w - 50); continue; }
        if (d.empty === 'shaker') { x.fillStyle = d.b; for (let i = 0; i < 9; i++) x.fillRect(c - 232, top + 24 + i * 29, i % 2 ? 22 : 40, 5); x.fillStyle = d.c; x.beginPath(); x.roundRect(c - 172, top + 78, 344, 118, 18); x.fill(); x.fillStyle = '#FFFFFF'; x.font = '74px Stencil, sans-serif'; x.fillText(d.line, c, top + 140, 320); x.fillStyle = d.b; x.font = '800 31px Barlow, sans-serif'; x.fillText(d.under, c, top + 228, 330); continue; }
        x.fillStyle = d.b; x.beginPath(); x.moveTo(c - 236, top + 62); x.quadraticCurveTo(c, top + 22, c + 236, top + 62); x.lineTo(c + 236, bot - 76); x.quadraticCurveTo(c, bot - 36, c - 236, bot - 76); x.fill(); x.fillStyle = d.id === 'stout' ? d.a : d.c; x.font = '82px Stencil, sans-serif'; x.fillText(d.line, c, top + h * 0.47, 430); x.fillStyle = d.id === 'stout' ? d.c : d.a; x.font = '800 29px Barlow, sans-serif'; x.fillText(d.under, c, top + h * 0.68, 420);
        x.fillStyle = d.c; for (const k of [-1, 1]) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - 1.57, r = i % 2 ? 10 : 24; x.lineTo(c + k * 196 + Math.cos(a) * r, top + h * 0.24 + Math.sin(a) * r); } x.fill(); }
      }
      for (let i = 0; i < 150; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '40,24,12'},${R() * 0.16})`; x.fillRect(R() * W, R() * H, 2 + R() * 34, 1 + R() * 2); }
    });
  }
  // A can, a shaker, or a cup with a lid and a fat straw, full or empty. An empty can has had a good squeeze.
  function cup(d, empty) {
    const can = d.empty === 'can', prof = can ? [[0, 0], [0.25, 0], [0.33, 0.07], [0.36, 0.12], [0.36, 0.3], [0.36, 0.48], [0.36, 0.66], [0.36, 0.84], [0.36, 1.0], [0.29, 1.10], [0.29, 1.14], [0.26, 1.11], [0, 1.11]] : d.id === 'slush' ? [[0, 0], [0.23, 0], [0.255, 0.03], [0.29, 0.3], [0.325, 0.62], [0.355, 0.92], [0.40, 0.93], [0.40, 0.98], [0.375, 1.03], [0.345, 1.15], [0.25, 1.27], [0.10, 1.33], [0, 1.34]] : d.empty === 'cup' ? [[0, 0], [0.24, 0], [0.265, 0.03], [0.30, 0.3], [0.335, 0.62], [0.365, 0.92], [0.40, 0.93], [0.40, 0.98], [0.37, 1.02], [0.30, 1.14], [0.17, 1.22], [0, 1.24]] : [[0, 0], [0.29, 0], [0.31, 0.03], [0.33, 0.3], [0.36, 0.6], [0.385, 0.92], [0.42, 0.93], [0.42, 1.08], [0.30, 1.16], [0.14, 1.17], [0.14, 1.28], [0, 1.28]];
    const N = 22, g = new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(r, y)), N), P = g.attributes.position, Q = g.attributes.uv, a = can ? 0.11 : 0.03, b = can ? 1.01 : 0.925;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i); Q.setY(i, y <= a ? 0.05 : y >= b ? 0.95 : lerp(0.112, 0.888, (y - a) / (b - a))); if (empty && can) { const q = Math.atan2(P.getZ(i), P.getX(i)), k = Math.exp(-Math.pow((y - 0.56) / 0.22, 2)), s = 1 - k * (0.34 + 0.22 * Math.cos(q * 2 + 0.6)); P.setX(i, P.getX(i) * s + k * 0.10); P.setZ(i, P.getZ(i) * s); P.setY(i, y * 0.86 + 0.06 * Math.sin(q) * (y > 0.6 ? 1 : 0)); } }
    if (d.empty === 'cup') {      // the straw, leaning, in the same piece as the cup
      const at = P.count, n = 8, pos = Array.from(P.array), uv = Array.from(Q.array), ix = Array.from(g.index.array); for (const y of d.id === 'slush' ? [1.2, 1.72] : [1.12, 1.62]) for (let i = 0; i <= n; i++) { const q = (i / n) * Math.PI * 2; pos.push(Math.cos(q) * 0.062 + (y - 1.12) * 0.26 + 0.05, y, Math.sin(q) * 0.062); uv.push((i / n) * 0.0625 + y * 0.5, 0.985); } for (let i = 0; i < n; i++) ix.push(at + i, at + i + n + 1, at + i + 1, at + i + 1, at + i + n + 1, at + i + n + 2); for (let i = 1; i < n - 1; i++) ix.push(at + n + 1, at + n + 2 + i, at + n + 1 + i);
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(ix);
    }
    g.translate(0, -0.56, 0); g.computeVertexNormals(); const R = Math.hypot(0.45, 0.75); g.userData = { lo: [-0.45, -0.6, -0.45], hi: [0.45, 0.75, 0.45], r: R }; return g;
  }
  const kits = [];      // made the first time somebody needs one
  function kit(n) {
    if (kits[n]) return kits[n]; const d = DRINKS[n], can = d.empty === 'can', skin = (empty) => LS.bend(new T.MeshStandardMaterial({ map: LS.tex(label(d, empty), { clamp: false }), roughness: can ? 0.30 : 0.42, metalness: can ? 0.35 : 0, envMapIntensity: 1.2 }), 'plain'), mat = skin(false);
    return (kits[n] = { d, mat, gone: d.empty === 'cup' ? skin(true) : mat, full: cup(d, false), empty: cup(d, true) });
  }

  LS.Race = function (G) {      // G: what it needs of the game. scene, world, fx, sound, ui, car (the player's), low, buzz, say, keep, save()
    const { scene, world, fx, sound, ui, buzz } = G, V = (x, y, z) => new T.Vector3(x, y, z);
    let on = false, n = 1, seed = 1, map = null, track = null, t = -99, said = 99, seats = [], me = null, slings = null, spills = [], cans = [], order = [], place = 0, over = false, gone = false, hits = 0, slips = 0, host = true, link = null, grid = gridOf(LEAST), fixed = 0, news = 0, cut = '', due = '', dueT = 0;
    const crowd = () => seats.length > LEAST;      // four or more: five other cars are to cost a phone no more than two do
    const pool = [], rows = {};         // the other cars, and a row of catapults for each number of people, kept from one race to the next

    /* ---------- the seats ---------- */
    // o: { n: which race, seed, seats: [{ key, kind: 'me' | 'cpu' | 'net', save, name, id }] } in the same order on every phone.
    function set(o) {
      n = o.n; seed = o.seed; luck = 1 + ((Math.random() * 1e9) | 0); map = Sim.pickMap({ k: 'race', n, z: o.z }); on = true; t = o.t === undefined ? -(PAN + COUNT) : o.t; said = 99; over = gone = false; spills = []; cans = []; order = []; hits = slips = fixed = news = dueT = 0; place = 0; cut = due = ''; host = o.host !== false; link = o.link || null; gap_[2] = ''; let k = 0; const all = o.seats.slice(0, SEATS); grid = gridOf(all.length);
      seats = all.map((q, i) => {
        const who = q.id === undefined ? idOf(q.save) : q.id, c = CREW[who] || CREW[''], s = { i, key: q.key || String(i), kind: q.kind, who, name: q.name || c.name, save: q.save, lane: grid[i].x, drink: { n: c.drink, st: 'full', t: 0, left: 0 }, fin: 0, sure: 0, pull: 0, back: rnd(1.1, 2.1), mood: '', skill: q.skill === undefined ? 0.8 : q.skill, form: rnd(-1, 1), bumpT: 0 };
        if (q.kind === 'me') { me = s; return s; } s.car = k++; return s;
      });
      for (const s of seats) if (s !== me) { const c = pool[s.car] || (pool[s.car] = LS.Car(scene, s.who, true)); s.car = c; c.build(s.save, looksOf(s.save), goldsOf(s.save)); c.hide(false); c.shade((s.dim = crowd() ? 1 : 0)); }
      for (let i = k; i < pool.length; i++) pool[i].hide(true); tags();
    }
    // Everybody shows up in the better of the race car's parts and their own, so nobody is in a bare frame and nobody loses what they have earned.
    const shownOf = (save, id) => { const q = tierOf(id, (save.up && save.up[id]) | 0), w = save.show && save.show[id]; return w === undefined ? q : Math.min(q, w); };
    const looksOf = (save) => { const o = {}; for (const id of UP_IDS) o[id] = Math.max(tierOf(id, RACER[id] | 0), shownOf(save, id)); return o; };
    const goldsOf = (save) => { const o = {}; for (const id of UP_IDS) o[id] = goldOf(save.up && save.up[id]) > 0 && !(save.show && save.show[id] !== undefined && save.show[id] <= UPS[id].at.length); return o; };
    const levels = (save) => Object.assign({}, RACER, { coins: (save.up && save.up.coins) | 0 });
    const endless = (run) => { run.st.charge = 1e9; run.bat = run.batMax = 1e9; run.top0 = run.st.top; return run; };

    // Everybody on the line. tr: the player's own track.
    function park(tr) {
      track = tr; track.spills = spills; if (slings && slings !== rows[grid.length]) for (const s of slings) s.show(false); slings = rows[grid.length] || (rows[grid.length] = grid.map((g, i) => LS.Launcher(scene, { x: g.x, half: g.half, slim: g.slim, first: i === 0 }))); for (const [i, s] of slings.entries()) { s.show(true); s.build(2, false); s.lane = grid[i].x; }
      for (const s of seats) {
        s.fin = s.sure = 0; s.at = 0; const save = levels(s.save); if (s === me) continue;
        if (s.kind === 'cpu') { s.track = Sim.makeTrack({ seed, st: Sim.stats(save), map }); s.track.spills = spills; }
        s.view = still(s); s.run = null; s.car.settle(); s.car.snap();
      }
    }
    // Somebody sat in their catapult, waiting.
    function still(s) {
      const st = s.st0 || (s.st0 = Sim.stats(levels(s.save))), run = { st, track, room: map.rooms[0].room, phase: 'sling', s: 0, x: s.lane, y: track.ground(0, s.lane) + REST, v: 0, vx: 0, vy: 0, th: 0, yaw: 0, jx: 0, side: 0, air: false, airT: 0, tumble: 0, burn: 0, shove: 0, bat: 1, batMax: 1, done: false, drift: 0, slip: 0, wet: 0, events: [] }; return run;
    }

    /* ---------- on your marks ---------- */
    const needle = () => (t < 0 ? 0.62 * clamp((t + COUNT) / COUNT, 0, 1) : t < 0.42 ? lerp(0.79, 0.93, t / 0.42) : Math.min(1, 0.93 + (t - 0.42) * 0.12));
    function count() {
      const c = Math.ceil(-t); if (t >= 0) { if (said !== 0) { said = 0; ui.say('Go!', 'gold count'); sound.play('go'); buzz(60); } return; }
      if (c <= COUNT && c !== said) { said = c; ui.say(String(c), 'count'); sound.play('beep'); buzz(18); }
    }

    /* ---------- a computer driver ---------- */
    // It looks a second or so up the road and picks the best line through what is there. How quick it is hangs on how far off the player is, so there is always somebody about.
    function think(s, dt) {
      const run = s.run, sk = s.skill, wide = track.wide || 0; s.think = (s.think || 0) - dt; if (s.dodge > 0) s.dodge -= dt;
      if (s.think <= 0) {
        s.think = 0.09 + (1 - sk) * 0.30; const see = Math.max(26, run.v * (0.7 + sk * 0.6)), lim = 7 + wide, items = run.track.items; let bx = run.x, best = -1e9;
        for (let x = -lim; x <= lim; x += 1.25) {
          let sc = -Math.abs(x - run.x) * 0.42 - Math.max(0, Math.abs(x) - 5 - wide) * 1.5;
          for (let i = run.lo; i < items.length; i++) { const it = items[i], d = it.s - run.s; if (d > see) break; if (it.gone || d < 0.5) continue; const dx = Math.abs(it.x - x), k = 1 - (d / see) * 0.6; if (it.t === 'heavy') { if (dx < it.hw + 1.4) sc -= 60 * k; } else if (it.t === 'light') { if (dx < it.hw + 1) sc -= 4 * k; } else if (it.t === 'pad') { if (dx < it.hw) sc += 20 * k; } else if (it.t === 'ramp') sc += dx < it.hw - 0.6 ? 24 * k : dx < it.hw + 1.4 ? -12 * k : 0; else if (it.t === 'mud' || it.t === 'oil') { if (dx < it.hw + 0.8) sc -= 20 * k; } else if (dx < 2) sc += (it.t === 'big' ? 3 : 0.8) * k; }
          for (const p of spills) if (p.by !== s.i && p.s > run.s && p.s - run.s < see * 0.7 && Math.abs(p.x - x) < p.hw + 1.1) sc -= 26 * s.wary;
          for (const o of seats) if (o !== s && o.at > run.s - 3 && o.at < run.s + 16) { const dx = Math.abs(xOf(o) - x); if (dx < 2.6) sc -= (2.6 - dx) * 7; }
          if (s.dodge > 0 && Math.abs(x - s.mark) < 2.6) sc -= 50; if (sc > best) { best = sc; bx = x; }
        }
        s.want = clamp(bx + rnd(-1, 1) * (1 - sk) * 2.2, -8.6 - wide, 8.6 + wide);
      }
      const lead = run.track.bendOf(run.s) * run.v * run.v * 0.10; run.jx = clamp((s.want - run.x) * 0.42 - run.vx * 0.10 + lead, -1, 1); run.jy = 0;
      if (run.shots > 0 && run.v < run.st.top * 0.8 && run.t > 6 && Math.random() < dt * 0.5) Sim.fire(run);
      // tip it out when somebody is close behind, throw the empty when somebody is in reach
      const d = s.drink; d.wait = (d.wait === undefined ? rnd(4, 9) : d.wait) - dt; if (d.wait > 0 || s.fin) return;
      if (d.st === 'full') { const b = seats.find((o) => o !== s && !o.fin && s.at - o.at > 7 && s.at - o.at < 44 && Math.abs(xOf(o) - run.x) < 4.5); if (b || Math.random() < dt * 0.05) { tip(s); d.wait = rnd(1.6, 4); } }
      else if (d.st === 'empty') { if (target(s) && Math.random() < dt * 0.9) { hurl(s); d.wait = rnd(2, 6); } }
    }
    const PACE = { base: 0.975, skill: 0.03, form: 0.04, near: 2200, low: 0.89, high: 1.06 };      // the computer's speed against the player's: about even, a bit more for a better driver, good days and bad days, how many metres apart changes it how much, and the limits
    const xOf = (s) => (s === me ? G.run() ? G.run().x : s.lane : s.view.x);
    // How hard everybody is trying. The one behind gets a little help, up to about a tenth, and the computer keeps an eye on where the people are.
    function pace(s, run) {
      const lead = Math.max(...seats.map((o) => o.at)), gap = lead - run.s, top = run.top0; if (s.kind !== 'cpu') { run.st.top = top * (1 + clamp((gap - 12) / 900, 0, 0.09)); return; }
      const folk = seats.filter((o) => o.kind !== 'cpu'), at = folk.length ? Math.max(...folk.map((o) => o.at)) : run.s, d = run.s - at; run.st.top = top * clamp(PACE.base + s.skill * PACE.skill + s.form * PACE.form - d / PACE.near, PACE.low, PACE.high);      // d: how far in front of the people it is
    }

    /* ---------- the drinks ---------- */
    const seatOf = (i) => seats[i];
    function tip(s, quiet) { const d = s.drink; if (d.st !== 'full' || s.fin) return false; d.st = 'pour'; d.t = 0; d.left = 4; sound.play('canopen', vol(s), d.n); if (s === me) buzz([12, 30, 12]); if (!quiet) tell({ e: 'tip', i: s.i }); return true; }
    // Who an empty would be thrown at: the nearest one in front, if they are close enough to hit.
    function target(s) { let b = null; for (const o of seats) if (o !== s && !o.fin && o.at > s.at + 4 && o.at - s.at < NEAR && (!b || o.at < b.at)) b = o; return b; }
    function hurl(s) {
      const d = s.drink; if (d.st !== 'empty' || s.fin) return false; const o = target(s), v = o ? velOf(o) : null, far = o ? o.at - s.at : 62, T_ = clamp(0.75 + far / 150, 0.8, 1.5), wide = track.rim - 1.2;
      const m = { e: 'throw', i: s.i, o: o ? o.i : -1, T: T_, x: o ? clamp(xOf(o) + v[1] * 0.35, -wide, wide) : clamp((s === me ? G.run() : s.run).x, -wide, wide), s: o ? 0 : s.at + far + velOf(s)[0] * T_ }; tell(m); lob(m); return true;
    }
    const velOf = (s) => { const r = s === me ? G.run() : s.view; return r ? [r.v, r.vx || 0] : [0, 0]; };
    const HAND = [0.80, 1.96, 0.02], CAN = [1.02, 2.16, 0.02], P5 = new T.Vector3();
    // A place on somebody's car, in the world. One that is out of sight is not being moved along, so there it is worked out from where he is
    const spotOf = (s, p) => { if (s === me || !s.car.hidden) return (s === me ? G.car : s.car).spot(p); const v = s.view; return P5.set(v.x + p[0], v.y - REST + p[1], -v.s + p[2]); }, handOf = (s) => spotOf(s, CAN);
    function lob(m) {
      const s = seatOf(m.i), o = m.o >= 0 ? seatOf(m.o) : null, d = s.drink; d.st = 'refill'; d.t = 0; const p = handOf(s), c = { s, o, n: d.n, t: 0, T: m.T, x0: p.x, y0: p.y, s0: -p.z, x: m.x, to: m.s, mesh: take(d.n), spin: rnd(9, 14) * (Math.random() < 0.5 ? -1 : 1), done: false }; cans.push(c); sound.play('throw', vol(s));
      if (o === me && !me.fin) { ui.warn(s); sound.play('incoming'); buzz([20, 40, 20, 40]); } else if (o && o.kind === 'cpu' && host) { o.mark = m.x; if (Math.random() < 0.36 + o.skill * 0.22) o.dodge = m.T + 0.2; }
    }
    const spare = [];      // the ones in the air
    function take(n) { const q = kit(n), m = spare.find((o) => !o.visible) || (() => { const o = new T.Mesh(q.empty, q.gone); o.castShadow = true; o.frustumCulled = false; scene.add(o); spare.push(o); return o; })(); m.geometry = q.empty; m.material = q.gone; m.visible = true; m.scale.setScalar(1.25); return m; }
    // The ring on the road where it is coming down
    const ring = new T.Mesh(new T.RingGeometry(1.15, 1.65, 36).rotateX(-Math.PI / 2), LS.bend(new T.MeshBasicMaterial({ color: '#FF4A2A', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'plain')); ring.visible = false; ring.frustumCulled = false; ring.renderOrder = 2; scene.add(ring);
    function flyCans(dt) {
      let mark = null;
      for (const c of cans) {
        c.t += dt; const u = c.t / c.T, o = c.o; if (!c.done && u >= 1) land(c);
        if (!c.done) { const s1 = o ? o.at : c.to, x1 = c.x, y1 = track.ground(s1, x1) + 1.3, h = 4.5 + Math.abs(s1 - c.s0) * 0.03, s = lerp(c.s0 + 0, s1, u), x = lerp(c.x0, x1, u), y = lerp(c.y0, y1, u) + 4 * h * u * (1 - u); c.mesh.position.set(x, y, -s); c.mesh.rotation.set(c.t * c.spin, c.t * 3, c.t * c.spin * 0.7); if (o === me) mark = c; if (Math.random() < dt * 30) fx.spark(x, y, -s, rnd(-2, 2), rnd(-1, 2), rnd(-2, 2), 0.35, DRINKS[c.n].fizz); }
        else if (c.t < c.T + 1.5) { c.vy -= 26 * dt; const p = c.mesh.position; p.x += c.vx * dt; p.y += c.vy * dt; p.z -= c.vs * dt; const g = track.ground(-p.z, p.x) + 0.35; if (p.y < g) { p.y = g; c.vy = Math.abs(c.vy) * 0.42; c.vx *= 0.6; c.vs *= 0.7; c.spin *= 0.6; if (c.vy > 2) sound.play('canland', 0.5 * nearness(-p.z), c.n); } c.mesh.rotation.x += c.spin * dt; c.mesh.rotation.z += c.spin * 0.6 * dt; } else c.mesh.visible = false;
      }
      cans = cans.filter((c) => c.mesh.visible); ring.visible = !!mark; if (mark) { const r = G.run(), s = r.s + r.v * 0.10 + 5.5, u = clamp(mark.t / mark.T, 0, 1); ring.position.set(mark.x, track.ground(s, mark.x) + 0.12, -s); ring.scale.setScalar(1.7 - 0.7 * u); ring.material.opacity = 0.45 + 0.55 * u; }
    }
    // It has come down. Whoever is driving that car says whether it hit them.
    function land(c) {
      c.done = true; const o = c.o, v = o ? velOf(o)[0] : 0; c.vs = v * 0.4 + 5; c.vx = rnd(-4, 4); c.vy = rnd(5, 9); if (!o) { sound.play('canland', nearness(c.to), c.n); return; }
      const mine = o === me, run = mine ? G.run() : o.run; if (!mine && !(o.kind === 'cpu' && host)) return; if (!run) return; const hit = Math.abs(run.x - c.x) < 1.95 && run.y - REST - track.ground(run.s, run.x) < 3.4 && Sim.bonk(run); if (hit) { tell({ e: 'hit', i: o.i, by: c.s.i, n: c.n }); struck(o, c.s, c.n); } else if (mine) { ui.say('Missed you', 'small'); }
    }
    function struck(o, s, n) {      // o has been hit by s
      const p = spotOf(o, [0, 1.6, 0]); fx.sparks(p.x, p.y, p.z, 26, DRINKS[n].fizz, 11, -velOf(o)[0] * 0.6); fx.puff(p.x, p.y, p.z, 0, 0, -velOf(o)[0] * 0.8, 0.3, 0.8, 3.6, '#FFF3D0', 0.7, 1); sound.play('bonk', vol(o), n); const c = o === me ? G.car : o.car; c.dizzy(1.1); c.kick(2.4);
      if (s === me) { hits++; ui.say(`Got ${o.name}`, 'gold'); buzz([30, 30, 30]); sound.play('green'); } else if (o === me) { ui.say(`${s.name} got you`, 'small'); buzz([70, 30, 40]); G.shake(0.5); }
    }
    // Four splashes in a line, out of the back.
    function pours(s, dt) {
      const d = s.drink; if (d.st === 'refill') { d.t += dt; if (d.t > REFILL) { d.st = 'full'; d.t = 0; if (s === me) sound.play('refill'); } return; } if (d.st !== 'pour') return; d.t += dt; const run = s === me ? G.run() : s.view, p = handOf(s), D = DRINKS[d.n];
      for (let i = 0; i < 3; i++) fx.puff(p.x + rnd(-0.2, 0.2), p.y - 0.4, p.z + rnd(0.2, 1), rnd(-0.8, 0.8), rnd(-1, 1.4), -run.v * 0.45, rnd(0.35, 0.6), 0.32, rnd(0.8, 1.5), i ? D.drip : D.fizz, 0.8, 0, 16, 0.5); fx.spark(p.x, p.y - 0.4, p.z + 0.6, rnd(-2, 2), rnd(0, 3), -run.v * 0.4 + rnd(0, 4), 0.4, D.fizz);
      if (d.t > (4 - d.left) * (POUR / 4) && d.left > 0) { d.left--; if (s === me || (s.kind === 'cpu' && host)) { const q = { e: 'spill', i: s.i, s: Math.round((run.s - 3.4) * 100) / 100, x: Math.round((run.x + 0.5) * 100) / 100 }; tell(q); wet(q); } } if (d.t > POUR && d.left <= 0) { d.st = 'empty'; d.t = 0; if (s === me) ui.drink('empty', 1); }
    }
    function wet(q) { const s = seatOf(q.i); if (!s) return; if (spills.length > (crowd() ? 52 : 26)) spills.shift(); const p = { t: 'spill', s: q.s, x: q.x, hw: 1.3, hl: 2.9, by: q.i, kind: s.drink.n, born: LS.U.uTime.value, life: LIFE, turn: Math.random() }; spills.push(p); world.spill(p); sound.play('splat', vol(s)); }
    function dry() { const now = LS.U.uTime.value; for (let i = spills.length - 1; i >= 0; i--) if (now - spills[i].born > LIFE - 0.8) spills.splice(i, 1); }

    /* ---------- the cans on the cars ---------- */
    const held = [];
    function hold(s, dt) {
      const d = s.drink, q = kit(d.n), car = s === me ? G.car : s.car; let m = held[s.i]; if (!m) { m = held[s.i] = new T.Mesh(q.full, q.mat); m.castShadow = true; m.frustumCulled = false; } if (m.parent !== car.body) car.body.add(m); const show = d.st !== 'refill' && on && (car === G.car || !car.hidden); m.visible = show; s.grip = null; if (!show) return; m.material = d.st === 'empty' ? q.gone : q.mat; m.geometry = d.st === 'empty' ? q.empty : q.full;
      const k = d.st === 'pour' ? Math.min(1, d.t * 7) : 0, w = Math.sin(t * 9 + s.i) * 0.05; s.tilt = (s.tilt || 0) + (k * 2.25 - (s.tilt || 0)) * Math.min(1, dt * 16); const y = w * 0.6 + s.tilt * 0.06, z = s.tilt * 0.14; m.position.set(CAN[0], CAN[1] + y, CAN[2] + z); m.rotation.set(s.tilt + w, 0.4, -0.16 + w); m.scale.setScalar(0.86); s.grip = [HAND[0], HAND[1] + y, HAND[2] + z];
    }

    /* ---------- everybody else ---------- */
    const nearness = (s) => clamp(1 - Math.abs(s - G.view().s) / 150, 0, 1), vol = (s) => (s === me ? 1 : 0.65 * nearness(s.at));
    const twin = (tr, id, s) => { for (const it of tr.items) if (it.id === id && Math.abs(it.s - s) < 1) return it; return null; };
    // What a computer driver has run into goes flying on the player's road too.
    function heard(s) {
      const run = s.run; for (const v of run.events.splice(0)) {
        const near = nearness(run.s), y = near > 0.2 ? track.ground(run.s, run.x) : 0, z = -run.s; if (v.it && (v.e === 'smash' || v.e === 'knock' || v.e === 'flatten')) smash(v.it.id, v.it.s, run, v.e === 'knock', s);
        if (v.e === 'land' && near > 0.2) { fx.dust(run.x, y, z + 1, 8, 7, -run.v * 0.3, 1.1); s.car.kick(2); } if (v.e === 'rocket') { sound.play('rocket_', near * 0.5); s.car.pitch(1.6); } if (v.e === 'pad') s.car.pitch(1.2); if (v.e === 'oil') { s.car.dizzy(0.8); if (v.it && v.it.t === 'spill') { caught(s, v.it); tell({ e: 'slip', i: s.i, by: v.it.by, n: v.it.kind }); } } if (v.e === 'crash') s.car.crash(run.v); if (v.e === 'won') cross(s, t);
      }
    }
    function smash(id, at, run, heavy, s, told) {
      const it = twin(track, id, at); if (it && !it.gone) { it.gone = true; if (nearness(at) > 0.1) { world.knock(it, run, heavy); fx.sparks(it.x, track.ground(it.s, it.x) + 0.8, -it.s, heavy ? 16 : 8, '#FFC98A', 9, -run.v * 0.6); } }
      for (const o of seats) if (o.kind === 'cpu' && o !== s && o.track) { const w = twin(o.track, id, at); if (w) w.gone = true; } if (!told && host && s && s.kind === 'cpu') tell({ e: 'smash', i: s.i, id, s: at, h: heavy ? 1 : 0 });
    }
    function caught(s, p) { const by = seatOf(p.by); if (!by) return; if (by === me && s !== me) { slips++; ui.say(`${s.name} is in your ${DRINKS[p.kind].say}`, 'gold'); buzz(30); } else if (s === me) ui.say(`${by.name}’s ${DRINKS[p.kind].say}`, 'small'); }
    // What has happened to the player, so the rest of the race knows
    function mine(v) {
      const run = G.run(); if (!on) return; if (v.it && (v.e === 'smash' || v.e === 'knock' || v.e === 'flatten')) { for (const o of seats) if (o.kind === 'cpu' && o.track) { const w = twin(o.track, v.it.id, v.it.s); if (w) w.gone = true; } tell({ e: 'smash', i: me.i, id: v.it.id, s: v.it.s, h: v.e === 'knock' ? 1 : 0 }); }
      if (v.e === 'oil' && v.it && v.it.t === 'spill') { caught(me, v.it); tell({ e: 'slip', i: me.i, by: v.it.by, n: v.it.kind }); } if (v.e === 'won') { cross(me, t); void run; }
    }
    // Over the line on this phone: the player, or a car it looks after. While it is cut off from the others, what it makes of anybody else is no more than a guess
    function cross(s, at) { const sure = s === me ? 2 : link && !link.near() ? 0 : 1; if (!put(s, at, sure) || !sure) return; news = 2; tell({ e: 'fin', i: s.i, t: s.fin }); }
    // Somebody's time at the line, and whose word it is. sure 2: his own phone's, which stands whatever the others thought. 1: the phone that looks after the computer's cars and whoever has dropped out.
    // 0: a guess, good until somebody knows better. When two know as well as each other it is the earlier time. So once they have all heard from each other every phone has the same, whoever's signal was down when.
    function put(s, at, sure) {
      const was = s.fin; at = Math.max(0.001, Math.round(at * 1000) / 1000); if (was && (sure < s.sure || (sure === s.sure && at >= was))) return false; s.fin = at; s.sure = sure; s.mood = 'glad'; news = news || 1; sort();
      if (s !== me && me.fin && at !== was && (was || at <= me.fin)) fixed++; if (s !== me && !me.fin && !was) { ui.say(`${s.name} is over the line`, 'small'); sound.play('win0', nearness(s.at)); } return true;      // fixed: what the player has been told may be wrong now
    }
    const sort = () => { order = seats.filter((o) => o.fin).sort((a, b) => a.fin - b.fin || a.i - b.i); };
    // He is not over it after all: the computer was driving for him, or it was only a guess. below: how sure somebody has to have been for it to stand
    function clear(s, below) { if (!s.fin || s.sure >= below) return; s.fin = s.sure = 0; s.mood = ''; news = news || 1; sort(); if (me.fin) fixed++; }
    // This phone looks after the cars and is in touch with the others: what it had guessed is how it is
    function settle() { for (const s of seats) if (s !== me && s.fin && !s.sure) { s.sure = 1; news = 2; tell({ e: 'fin', i: s.i, t: s.fin }); } }
    // What this phone can tell the others, a number for each seat: 0 not over the line, or not for certain, a time, or less than nothing for a time that is his own phone's word
    const list = () => seats.map((s) => (s.sure > 1 ? -s.fin : s.sure ? s.fin : 0));
    const rank = (s) => 1 + seats.filter((o) => o !== s && (o.fin && s.fin ? o.fin < s.fin || (o.fin === s.fin && o.i < s.i) : o.fin ? true : s.fin ? false : o.at > s.at || (o.at === s.at && o.i < s.i))).length;

    // Two cars cannot be in one place. Each shoves only itself, so two phones never argue about it.
    function shove(s, run, dt) {
      for (const o of seats) { if (o === s || run.phase !== 'drive') continue; const q = o === me ? G.run() : o.view; if (!q || q.phase !== 'drive') continue; const ds = q.s - run.s, dx = q.x - run.x, dy = q.y - run.y; if (Math.abs(ds) > 3.9 || Math.abs(dx) > 2.15 || Math.abs(dy) > 1.7) { continue; } const deep = 2.15 - Math.abs(dx), side = dx === 0 ? (s.i < o.i ? 1 : -1) : Math.sign(dx); run.vx -= side * (18 + deep * 46) * dt; if (s === me && s.bumpT <= 0) { s.bumpT = 0.7; sound.play('knock', 0.35); G.car.kick(1.2); G.shake(0.3); buzz(22); fx.sparks((run.x + q.x) / 2, run.y + 0.3, -(run.s + q.s) / 2, 14, '#FFB23A', 9, -run.v * 0.5); } }
      s.bumpT -= dt;
    }

    /* ---------- a car somebody else has the wheel of ---------- */
    // The link says who is driving: a person on their own phone or, once their line has dropped, the computer on whichever phone looks after it.
    function wheel(i, person) { const s = seats[i], k = person ? 'net' : 'cpu'; if (!s || s === me || s.kind === k) return; s.kind = k; if (!me.fin && t > 0) ui.say(person ? `${s.name} is back` : `${s.name} has dropped out`, 'small'); }
    function park_(s) { const v = s.view, w = still(s); for (const k of ['phase', 's', 'x', 'y', 'v', 'vx', 'vy', 'th', 'yaw', 'air', 'done']) w[k] = v[k]; s.view = w; s.run = null; s.net = null; }
    // Somebody who dropped out never had a road of their own on this phone, not even on the start line
    const roadOf = (s) => { if (!s.track) { s.track = Sim.makeTrack({ seed, st: Sim.stats(levels(s.save)), map }); s.track.spills = spills; } return s.track; };
    function adopt(s) {
      const v = s.view, r = endless(Sim.newRun({ levels: levels(s.save), seed: seed + s.i * 13, track: roadOf(s), lane: s.lane, power: 1, aim: 0 }));
      Object.assign(r, { phase: 'drive', t: Math.max(0, t), s: v.s, x: v.x, y: Math.max(v.y, s.track.ground(v.s, v.x) + REST), v: Math.max(3, v.v, v.done ? 0 : (s.net && s.net.v * 0.75) || 0), vx: 0, vy: v.air ? v.vy : 0, th: v.th, yaw: v.yaw, air: !!v.air, won: !!s.fin }); r.track.ensure(r.s + 460); r.seat = s.i; s.run = r; s.view = Object.create(r); s.prev = { s: r.s, x: r.x, y: r.y, th: r.th, yaw: r.yaw }; s.wary = 0.3 + s.skill * 0.5; s.want = r.x;
    }
    // The bangs and wobbles of a car that is driven on another phone
    function signs(s, dt) {
      const v = s.view, q = s.seen_ || (s.seen_ = {}), near = nearness(v.s); if (v.burn > 0 && !q.burn) { sound.play('rocket_', near * 0.5); s.car.pitch(1.6); } if (v.shove > 0 && !q.shove) s.car.pitch(1.2); if (v.tumble > 0 && !q.tumble) s.car.crash(v.v); if (v.wet > 0 && !q.wet) s.car.dizzy(0.8);
      if (!v.air && q.air > 0.35 && near > 0.2) { fx.dust(v.x, v.y - REST, -v.s + 1, 8, 7, -v.v * 0.3, 1.1); s.car.kick(2); } if (v.phase === 'drive' && q.phase === 'sling') sound.play('launch0_', 0.5 * near); q.air = v.air ? (q.air || 0) + dt : 0; q.burn = v.burn; q.shove = v.shove; q.tumble = v.tumble; q.wet = v.wet; q.phase = v.phase;
    }

    let acc = 0;
    // Once a frame. dt: seconds. drive: the player is out on the road.
    function step(dt, cam) {
      if (!on || !track) return; const view = G.view(), run = G.run(); if (link) { t = link.clock(); const c = link.near() ? link.waits() : true; dueT = c === due ? dueT + dt : 0; due = c; if (cut !== due && dueT >= (due ? 0.8 : 0)) { cut = due; if (me.fin) fixed++; } } else t += dt;      /* cut: true with no signal, or the name of somebody who has none. It has to have gone on for a moment to be worth a word */ count(); dry();
      me.at = run.phase === 'drive' ? run.s : 0; if (G.driving()) { pace(me, run); shove(me, run, dt); }
      const back = crowd() && G.driving() && t > 1.5 ? Math.max(-46, -cam.position.z - 8 - view.s) : -46;      // nobody draws a car that is behind the camera when there are that many
      acc += dt; const k_ = Math.min(24, Math.floor(acc / Sim.DT)); acc -= k_ * Sim.DT; if (acc > Sim.DT) acc = 0;
      for (const s of seats) {
        if (s === me) { pours(s, dt); hold(s, dt); continue; }
        if (s.kind === 'cpu' && host) {
          if (!s.run && s.view.phase === 'drive') adopt(s);
          if (!s.run && t > -s.back - 0.2) s.pull += (1 - s.pull) * Math.min(1, dt * 5);
          if (!s.run && t >= (s.off || (s.off = 0.12 + Math.random() * 0.42 * (1.5 - s.skill)))) { s.run = endless(Sim.newRun({ levels: levels(s.save), seed: seed + s.i * 13, track: roadOf(s), lane: s.lane, power: 0.94 + 0.06 * s.skill, aim: 0, perfect: s.off < 0.3 })); s.run.seat = s.i; s.view = Object.create(s.run); s.prev = null; s.wary = 0.3 + s.skill * 0.5; s.want = s.lane; sound.play('launch0_', 0.5); }
          if (s.run) {
            const r = s.run, q = s.prev || (s.prev = {}); if (!r.done) { pace(s, r); if (r.phase === 'drive') { think(s, dt); shove(s, r, dt); } if (s.fin) { r.shots = 0; if (r.bat > 5) r.bat = r.batMax = 0; } for (let i = 0; i < k_ && !r.done; i++) { q.s = r.s; q.x = r.x; q.y = r.y; q.th = r.th; q.yaw = r.yaw; Sim.step(r); } heard(s); }
            const f = r.done ? 1 : acc / Sim.DT; s.view.s = lerp(q.s, r.s, f); s.view.x = lerp(q.x, r.x, f); s.view.y = lerp(q.y, r.y, f); s.view.th = q.th + wrap(r.th - q.th) * f; s.view.yaw = q.yaw + wrap(r.yaw - q.yaw) * f; s.at = r.s; s.view.track = s.track;
          } else { s.view.s = -PULL * s.pull; s.view.y = track.ground(s.view.s, s.view.x) + REST; }
        } else { if (s.run) park_(s); if (link) { link.move(s, dt, t); signs(s, dt); } }
        const far = s.view.s - view.s, seen = far > back && far < 270; if (s.car.hidden === seen) s.car.hide(!seen); if (crowd()) { const q = far > 74 ? 2 : far < 66 ? 1 : s.dim; if (q !== s.dim) s.car.shade((s.dim = q)); } pours(s, dt);
        if (seen) { s.car.update(s.view, dt, { revs: s.run || s.view.phase === 'drive' ? 0 : s.pull * 34, squat: s.pull * (s.view.phase === 'sling' ? 0.05 : 0), pull: s.view.phase === 'sling' ? s.pull : 0, mood: s.mood, look: 0, still: !s.run && s.view.phase === 'sling' && s.pull < 0.1, cut: false, chute: !!s.fin, show: '', hold: s.grip }); hold(s, dt); dirt(s, dt); }
      }
      for (const [i, q] of slings.entries()) { const s = seats[i], v = !s ? null : s === me ? G.view() : s.view; q.update(v || { s: 0, x: q.lane, v: 0, phase: 'sling', track, y: 0, jx: 0, vx: 0, bat: 0, st: { top: 30 } }, Math.max(dt, 1e-4), !s ? 0 : s === me ? G.pull() : s.pull, view.s); }
      if (link) link.tick(dt, t, seats, me, run, view, G.pull(), host); flyCans(dt); const p = rank(me); if (p !== place) { if (place && G.driving() && !me.fin && t > 2) { sound.play(p < place ? 'pass' : 'passed'); if (p < place) buzz(20); ui.place(p, seats.length, p < place); } else ui.place(p, seats.length); place = p; }
      hud(cam, view, dt);
    }
    function dirt(s, dt) {
      const r = s.view; if (r.air || r.v < 6 || nearness(r.s) < 0.15) return; s.puff = (s.puff || 0) - dt; if (s.puff > 0) return; s.puff = G.low ? 0.09 : 0.045; const y = r.y - REST; for (const x of [-0.95, 0.95]) fx.puff(r.x + x + rnd(-0.2, 0.2), y + 0.25, -r.s + 1.6, rnd(-1.2, 1.2) + Math.sign(x), rnd(0.6, 2.2), -r.v * 0.42, rnd(0.6, 1.1), 0.5, rnd(2, 3.4), fx.dirt, 0.26, 0, -0.5, 1.6);
      if (r.burn > 0) { const p = s.car.spot('hoop'); fx.puff(p.x, p.y + 0.3, p.z + 1.4, rnd(-1, 1), rnd(0.4, 2), -r.v * 0.3, 0.9, 0.9, 3.8, '#B9AFA2', 0.3, 0, -0.4, 1); }
    }

    /* ---------- names over the cars, who is behind, and the faces along the top ---------- */
    const box = document.querySelector('#rivals'), P3 = V(0, 0, 0), pen = document.createElement('canvas').getContext('2d'); let els = [];
    function tags() { box.innerHTML = ''; els = seats.map((s) => { if (s === me) return null; const e = document.createElement('div'); e.className = 'tag'; e.innerHTML = `<img alt=""><b></b><i></i>`; const f = window.FACES && window.FACES[s.who || 'dad']; if (f) e.firstChild.src = f; else e.firstChild.remove(); e.querySelector('b').textContent = s.name; box.append(e); pen.font = '800 15px Barlow, sans-serif'; return { e, i: e.querySelector('i'), m: '', was: '', w: Math.min(104, pen.measureText(s.name).width) }; }); }      // w: how wide the name is
    const gap_ = [0, 0, ''];      // the clear space along the bottom, between the speedo and the buttons, and the screen it was measured on
    function measure(W, H, key) { const Q = ['#speed', '#rocket', '#drink'].map((q) => document.querySelector(q)).filter((e) => e.offsetWidth && e.offsetTop + e.offsetHeight > H - 60); let l = 8, r = W - 8; for (const e of Q) { const x = e.offsetLeft, w = e.offsetWidth; if (x + w / 2 < W / 2) l = Math.max(l, x + w); else r = Math.min(r, x); } const m = (l + r) / 2; gap_[0] = Math.min(m, l + 51); gap_[1] = Math.max(m, r - 51); gap_[2] = key; }
    function hud(cam, view, dt) {
      const W = innerWidth, H = innerHeight, go = G.driving() || t > 0, up = [], down = [], many = crowd(); let close = null, b1 = -1e9, b2 = -1e9; if (many) for (const s of seats) if (s !== me) { const q = s.view.s; if (q > view.s - 6) continue; if (q > b1) { b2 = b1; b1 = q; } else if (q > b2) b2 = q; }      /* of all the ones behind him, only the nearest two are worth knowing about */
      const now = ui.app.dataset, key = `${W} ${H} ${now.shape} ${now.side}`; if (gap_[2] !== key && G.driving()) measure(W, H, key);
      for (const s of seats) {
        const q = els[s.i]; if (!q) continue; const r = s.view, d = Math.round(r.s - view.s); let cls = 'tag'; q.y = null;
        if (r.s > view.s - 6 && r.s < view.s + 260 && !s.car.hidden) {      // over his head, wherever he is on the screen
          P3.set(r.x + LS.windAt(r.s), r.y + 3.5 - LS.dropAt(r.s), -r.s).project(cam); if (P3.z < 1 && Math.abs(P3.x) < 1.05) { q.x = (P3.x * 0.5 + 0.5) * W; q.y = Math.max(112, (0.5 - P3.y * 0.5) * H); q.k = clamp(1.05 - d / 420, 0.62, 1); q.d = d; up.push(q); cls += ' on'; }
        } else if (go && r.s <= view.s - 6 && d > -60 && !me.fin && G.driving() && (!many || r.s >= b2)) {      // behind: along the bottom between the dials, on the side he is coming up
          q.x = clamp(W * (0.5 + (r.x - view.x) * 0.045), gap_[0], gap_[1]); q.y = H - 24; q.k = 1; q.d = -d; down.push(q); cls += ' on back' + (d > -24 ? ' hot' : ''); if (!close || r.s > close.view.s) close = s;
        }
        if (cls !== q.was) { q.was = cls; q.e.className = cls; } const text = go && Math.abs(d) > 5 ? Math.abs(d) + ' m' : ''; if (text !== q.text) { q.text = text; q.i.textContent = text; }
      }
      // two in one place: the further one goes on top
      for (const l of [up, down]) { const w = l === up ? 118 : 78; if (many) for (const q of l) q.o = q.o === undefined || Math.abs(q.o - q.d) > 12 ? q.d : q.o + (q.d - q.o) * Math.min(1, dt * 3); l.sort((a, b) => (many ? a.o - b.o : a.d - b.d)); for (let i = 1; i < l.length; i++) for (let j = 0, n = 0; j < i && n < 20; j++, n++) if (Math.abs(l[j].x - l[i].x) < (l === up && Math.max(l[i].w, l[j].w) > 60 ? Math.max(w, 82 + (l[i].w + l[j].w) / 2) : w) && Math.abs(l[j].y - l[i].y) < 33) { l[i].y = l[j].y - 34; j = -1; } for (const q of l) { const m = many && q.y < 74 ? 'translate(-999px, 0)' : `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) translate(-50%, -100%) scale(${q.k.toFixed(2)})`;      /* no room left on top of the pile */ if (m !== q.m) { q.m = m; q.e.style.transform = m; } } }
      const D = me.drink; ui.drink(D.st, D.st === 'refill' ? D.t / REFILL : 1, D.st === 'full' && close && view.s - close.view.s < 34 ? 'tip' : D.st === 'empty' && target(me) ? 'throw' : '', D.n); ui.rivals = seats.filter((s) => s !== me).map((s) => ({ s: Math.max(0, s.at), who: s.who, fin: s.fin })); void dt;
    }

    /* ---------- the player's button ---------- */
    function use() { if (!on || !G.driving() || me.fin || G.run().done) return; const d = me.drink; if (d.st === 'full') tip(me); else if (d.st === 'empty') hurl(me); else if (d.st === 'refill') sound.play('no'); }

    /* ---------- messages: from here, and from the other phones ---------- */
    function tell(m) { if (link) link.send(m); }
    function told(m) {
      const s = seatOf(m.i); if (!on || !s) return;
      if (m.e === 'tip') tip(s, true); else if (m.e === 'spill') wet(m); else if (m.e === 'throw') { s.drink.st = 'empty'; lob(m); } else if (m.e === 'hit') struck(s, seatOf(m.by) || s, m.n); else if (m.e === 'smash') smash(m.id, m.s, s.view, !!m.h, s, true); else if (m.e === 'slip') { s.car && s.car.dizzy(0.8); caught(s, { by: m.by, kind: m.n }); } else if (m.e === 'fin') put(s, m.t, m.own ? 2 : 1);
    }

    /* ---------- the end ---------- */
    // What the card at the end says. pay: what one coin is worth to this player.
    function result(run) {
      const p = rank(me), pay = run.st.pay, first = order[0], prize = Math.round((PRIZE[p - 1] || 0) * pay * Sim.PAYS[n - 1] * Sim.sizeOf(map.z).k / 10) * 10, time = (q) => (q >= 60 ? Math.floor(q / 60) + ':' + (q % 60).toFixed(1).padStart(4, '0') : q.toFixed(1) + ' s'); over = true;
      const other = p === 1 ? seats.filter((s) => s !== me && s.fin).sort((a, b) => a.fin - b.fin)[0] : first, gap = other ? Math.abs(other.fin - me.fin) : 0, last = seats.filter((s) => s !== me).sort((a, b) => b.at - a.at)[0], short = last ? Math.max(1, Math.round(track.goal - last.at)) : 0;
      const verdict = cut ? `${cut === true ? 'No signal' : cut + ' has no signal'}, so this may change` : p === 1 ? (other ? `${gap < 0.12 ? 'By a whisker, ahead of' : gap.toFixed(1) + ' seconds ahead of'} ${other.name}` : last && last.at >= track.goal - 1 ? `${last.name} is still on the road` : last ? `${last.name} still had ${ui.num(short)} m to go` : 'First over the line') : `${gap < 0.12 ? 'By a whisker, behind' : gap.toFixed(1) + ' seconds behind'} ${first ? first.name : 'the winner'}`;
      const rows = [['Coins picked up', run.picked]]; if (hits) rows.push([hits > 1 ? `${hits} empties on target` : 'Empty on target', Math.round(60 * hits * pay)]); if (slips) rows.push([slips > 1 ? `${slips} skids in your drink` : 'A skid in your drink', Math.round(60 * slips * pay)]); rows.push([`${nth[p - 1]} place`, prize, 'goal']);
      return { p, low: p > 1 && (p === seats.length || p > Math.ceil(seats.length * 2 / 3)), rows, prize, extra: Math.round(60 * hits * pay) + Math.round(60 * slips * pay), title: nth[p - 1], verdict, gold: p === 1, facts: [['Time', time(me.fin || t)], ['Top speed', `${Math.round(run.topV * 2.237)} mph`], ['Longest jump', `${Math.round(run.bigAirS)} m`]] };
    }
    function stop() { if (link) { link.over(); link = null; } on = false; for (const c of pool) c.hide(true); if (slings) for (const s of slings) s.show(false); for (const m of held) if (m) m.removeFromParent(); for (const m of spare) m.visible = false; ring.visible = false; box.innerHTML = ''; els = []; cans = []; spills = []; world.dry(); ui.place(0); ui.drink(''); ui.rivals = null; me = null; seats = []; }

    const cpu = (id, skill, too) => { const c = CREW[id], q = (too && c.too) || c; return { kind: 'cpu', id, name: c.name, skill, save: { up: Object.assign({}, RACER), show: {}, own: {}, paint: q.paint, plate: q.plate, wear: Object.assign(K.fresh(), q.wear, { man: K.MAN.findIndex((o) => o.id === id) }) } }; };
    // Robots, from who drives each and how well: [[id, skill], ...]. people: [{ id, name }], everybody they are up against, him included. No two end up with one name, and a second robot of one driver looks different.
    function robots(list, people) {
      const had = {}, all = list.map(([id, skill]) => { const b = cpu(id, skill, had[id]); had[id] = true; return b; }); LS.apart([...people, ...all].map((p) => p.name)).slice(people.length).forEach((n, i) => { all[i].name = n; }); return all;
    }
    // So many robots for these people: whoever of the family is not in it yet, whichever way it falls, then round again. ids: who they can be, and anybody else counts as the last of them, which is what a phone that has never heard of him takes him for.
    // no: which way it falls. The same number is the same robots, so whoever is on the screen before a race is who is in it; 0 is always the first of them, as it was when there were three
    let luck = 1 + ((Math.random() * 1e9) | 0);
    function crew(people, k, ids = IDS, no = luck) {
      const Q = no ? Sim.rng(no) : () => 0, used = {}; for (const id of ids) used[id] = 0; for (const p of people) used[ids.includes(p.id) ? p.id : ids[ids.length - 1]]++;
      return robots(Array.from({ length: k }, () => { const least = Math.min(...ids.map((q) => used[q])), left = ids.filter((q) => used[q] === least), id = left[(Q() * left.length) | 0]; used[id]++; return [id, rnd(0.62, 0.95)]; }), people);
    }
    // How many there are with so many people. pick: what somebody has chosen, or less than nothing if nobody has. most: how many cars there can be
    const fill = (people, pick, most) => Math.max(0, Math.min((most || SEATS) - people, pick < 0 ? LEAST - people : pick));
    // The camera along the front of the grid before the lights
    function look(gp, gl, slim) { const u = clamp((t + PAN + COUNT) / PAN, 0, 1), q = u * u * (3 - 2 * u), w = -grid[0].x, x = lerp(-w - 1.2, w + 0.6, q); gp.set(x + 3.1, track.ground(0, 0) + 2.75, -(slim ? 7.6 : 7.0)); gl.set(x * 0.92, track.ground(0, 0) + (slim ? 1.55 : 1.75), 0); }      // from the side a bit, and high enough to see their faces over the engines
    return {
      SEATS, LEAST, IDS, set, park, step, use, needle, wheel, cpu, robots, crew, fill, PACE, get host() { return host; }, set host(v) { host = v; }, get linked() { return !!link; }, mine, told, result, stop, look, levels, endless, DRINKS, LANES, gridOf, COUNT, PAN, LATE, kit, CREW, idOf, cross, put, clear, settle, list, get fixed() { return fixed; }, get cut() { return cut; }, get news() { return news; }, set news(v) { news = v; }, seatOf, rank, looksOf, goldsOf, tip, hurl, get spills() { return spills; }, get cans() { return cans; },
      get on() { return on; }, get n() { return n; }, get seed() { return seed; }, get map() { return map; }, get lane() { return me ? me.lane : 0; }, get t() { return t; }, set t(v) { t = v; }, get seats() { return seats; }, get me() { return me; }, get over() { return over; }, get place() { return place; }, get gone() { return gone; }, set gone(v) { gone = v; },
    };
  };
})();
