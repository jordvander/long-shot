/* Long Shot: the rules.
   Nothing in here draws. It runs the same in a phone browser and in Node, so the
   tests in ../test drive exactly the game that gets played. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Sim = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DT = 1 / 120;      // physics runs at a fixed 120 steps a second
  const HALF = 5.4;        // half the drivable width of the track
  const CAR = { hw: 1.05, hl: 2.1 };
  const G = 30;
  const BASE = 0.55;       // resting height of the track above the floor
  const PULL = 12;         // furthest the car can be pulled back

  /* What keeps a run from lasting for ever. Everything that adds speed fades out above the
     car's own top speed, and once the battery is flat the car gets harder to keep rolling
     with every second. test/balance.js plays whole careers against these numbers. */
  const K = {
    over: 1.3,             // pads and landings push up to this many times top speed
    pad: 30, padFlat: 0.55, // a boost pad's push, and how much of it is left on a flat battery
    idle: 0.4,             // how fast the battery drains while flying or above top speed
    tire: 0.16,            // extra rolling drag for each second since the battery went flat
    batGive: 3, batGap: 250, batGrow: 0.15,      // seconds in a spare battery; metres between them
    rktGap: 850, rktGrow: 0.25,                  // metres between spare rockets
    dist: 0.16,            // coins per metre
    climb: 11,             // a ramp never lets the car go slower than this
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- places ---------- */
  // heavy: [model, half width, half length, height]. light: the same, but you smash through.
  const ROOMS = [
    { id: 'workshop', name: 'The workshop', start: 0, pay: 1, g: 1,
      heavy: [['paintcan', 1.15, 1.15, 2.5], ['tape', 1.3, 0.8, 2.2], ['nut', 1.25, 1.25, 1.3]],
      light: [['screw', 0.4, 0.4, 1.5], ['woodblock', 0.55, 0.55, 1.1]] },
    { id: 'kitchen', name: 'The kitchen', start: 400, pay: 1.5, g: 1,
      heavy: [['mug', 1.25, 1.15, 2.3], ['salt', 0.95, 0.95, 2.8], ['apple', 1.15, 1.15, 2.3]],
      light: [['sugar', 0.5, 0.5, 1], ['strawberry', 0.55, 0.55, 1.2]] },
    { id: 'lounge', name: 'The living room', start: 1200, pay: 2.2, g: 1,
      heavy: [['abc', 1.1, 1.1, 2.2], ['dice', 1.05, 1.05, 2.1], ['tennis', 1.15, 1.15, 2.3]],
      light: [['domino', 0.6, 0.25, 1.9], ['skittle', 0.4, 0.4, 1.8]] },
    { id: 'garden', name: 'The garden', start: 2400, pay: 3.2, g: 1,
      heavy: [['stone', 1.3, 1.1, 1.6], ['gnome', 0.95, 0.9, 3.2], ['snail', 1.1, 1.5, 2]],
      light: [['toadstool', 0.6, 0.6, 1.4], ['dandelion', 0.4, 0.4, 2.2]] },
    { id: 'beach', name: 'The beach', start: 4400, pay: 4.6, g: 1,
      heavy: [['castle', 1.35, 1.35, 2.4], ['crab', 1.4, 0.9, 1.4], ['beachball', 1.25, 1.25, 2.5]],
      light: [['shell', 0.6, 0.5, 0.9], ['starfish', 0.65, 0.4, 1.3]] },
    { id: 'moon', name: 'The moon', start: 7200, pay: 6.5, g: 0.5,
      heavy: [['moonrock', 1.35, 1.2, 1.9], ['ufo', 1.5, 1.5, 1.7], ['cheese', 1.4, 1.1, 1.9]],
      light: [['alien', 0.5, 0.45, 1.7], ['crystal', 0.5, 0.5, 1.6]] },
  ];
  function roomAt(s) {
    let i = 0;
    while (i + 1 < ROOMS.length && s >= ROOMS[i + 1].start) i++;
    return i;
  }

  /* ---------- upgrades ---------- */
  // A new part is bolted on at each of these levels. The first arrives with the first purchase.
  const TIER_AT = [1, 4, 8, 13];
  const MAX_LEVEL = 20;
  const tierOf = (level) => { let t = 0; for (const n of TIER_AT) if (level >= n) t++; return t; };

  const UPS = {
    sling:   { name: 'Slingshot', does: 'Launches you harder',        base: 55, grow: 1.55, parts: ['Steel spanners', 'Coil springs', 'Rail launcher', 'Lightning cannon'] },
    engine:  { name: 'Engine',    does: 'Raises your top speed',      base: 60, grow: 1.56, parts: ['Bonnet scoop', 'Supercharger', 'Flame pipes', 'Jet turbine'] },
    battery: { name: 'Battery',   does: 'Drives for longer',          base: 60, grow: 1.56, parts: ['Double A pack', 'Power brick', 'Plasma cells', 'Reactor core'] },
    wheels:  { name: 'Wheels',    does: 'Rolls further, shrugs off knocks', base: 50, grow: 1.53, parts: ['Rally tyres', 'Wide slicks', 'Monster truck', 'Neon turbines'] },
    wings:   { name: 'Wings',     does: 'Longer jumps that pay more coins', base: 50, grow: 1.54, parts: ['Ducktail', 'Race wing', 'Double decker', 'Jet wings'] },
    rocket:  { name: 'Rocket',    does: 'Adds power and extra shots', base: 75, grow: 1.57, parts: ['Firework', 'Twin rockets', 'Missile rack', 'Shuttle booster'] },
    coins:   { name: 'Coins',     does: 'Coins pay more, magnet pulls them in', base: 55, grow: 1.58, parts: ['Magnet', 'Coin shovel', 'Super magnets', 'Solid gold'] },
  };
  const UP_IDS = Object.keys(UPS);
  const cost = (id, level) => {
    const raw = UPS[id].base * Math.pow(UPS[id].grow, level);
    const step = raw < 200 ? 5 : raw < 1000 ? 10 : raw < 10000 ? 50 : 100;
    return Math.round(raw / step) * step;
  };

  const CARS = {
    saloon: { name: 'Sunday Driver', room: 0, perk: 'Where it all starts', mod: {} },
    pickup: { name: 'Workhorse',     room: 2, perk: 'Knocks cost half as much', mod: { hit: 0.5 } },
    wedge:  { name: 'Poster Car',    room: 4, perk: '10% more top speed', mod: { top: 1.1 } },
  };

  function stats(levels, car) {
    const L = (k) => clamp((levels && levels[k]) | 0, 0, MAX_LEVEL);
    const m = (CARS[car] || CARS.saloon).mod;
    const r = L('rocket');
    return {
      launch: 31 + 3.3 * L('sling'),
      top: (22 + 2.35 * L('engine')) * (m.top || 1),
      pull: 15 + 0.8 * L('engine'),
      charge: 3.6 + 1.35 * L('battery'),
      roll: 3.0 * Math.pow(0.935, L('wheels')),
      hit: 0.36 * Math.pow(0.94, L('wheels')) * (m.hit || 1),
      grip: 8.5 + 0.28 * L('wheels'),
      glide: 1 - 0.03 * L('wings'),
      lift: 1 + 0.03 * L('wings'),
      swoop: 1 + 0.2 * L('wings'),
      air: 10 * (1 + 0.14 * L('wings')),          // coins for each second of a jump
      shots: r === 0 ? 0 : tierOf(r),
      thrust: r === 0 ? 0 : 13 + 0.9 * r,
      pay: 1 + 0.13 * L('coins'),
      reach: 1.55 + 0.17 * L('coins'),
    };
  }

  /* ---------- track ---------- */
  function makeTrack(seed, st) {         // st: this car's numbers, or just a pace in metres a second
    const R = rng(seed);
    const pick = (a) => a[(R() * a.length) | 0];
    const between = (a, b) => a + R() * (b - a);
    const pace = Math.max(30, (st && st.top) || st || 30), glide = (st && st.glide) || 1, lift = (st && st.lift) || 1;
    const launch = (st && st.launch) || pace, runway = clamp((launch * launch - pace * pace) / 5.5, 140, 480);

    const segs = [];     // hills: {a, b, ha, hb}
    const ramps = [];    // {s, len, hgt, x, hw}
    const items = [];
    let cur = 0, id = 1, lastKind = '', sinceMega = 0, sinceBattery = 0, sinceRocket = 0;

    function height(s) {
      let lo = 0, hi = segs.length - 1;
      while (lo <= hi) {
        const m = (lo + hi) >> 1, g = segs[m];
        if (s < g.a) hi = m - 1;
        else if (s >= g.b) lo = m + 1;
        else { const t = (s - g.a) / (g.b - g.a); return g.ha + (g.hb - g.ha) * t * t * (3 - 2 * t); }
      }
      return BASE;
    }
    function rampLift(s, x) {
      let lo = 0, hi = ramps.length - 1;
      while (lo <= hi) {
        const m = (lo + hi) >> 1, r = ramps[m];
        if (s < r.s) hi = m - 1;
        else if (s >= r.s + r.len) lo = m + 1;
        else {
          const over = Math.abs(x - r.x) - r.hw;
          if (over > 0.5) return 0;
          const t = (s - r.s) / r.len;
          return r.hgt * t * t * (1.6 - 0.6 * t) * (over > 0 ? 1 - over / 0.5 : 1);
        }
      }
      return 0;
    }
    const ground = (s, x) => height(s) + rampLift(s, x);

    const put = (t, s, x, more) => { const it = Object.assign({ id: id++, t, s, x }, more); items.push(it); return it; };
    const thing = (kind, s, x) => {
      const room = roomAt(s), list = ROOMS[room][kind], k = (R() * list.length) | 0, d = list[k];
      return put(kind, s, clamp(x, -HALF + d[1], HALF - d[1]), { model: d[0], hw: d[1], hl: d[2], h: d[3], room, turn: R() });
    };
    const lightAs = (n, s, x) => {
      const room = roomAt(s), list = ROOMS[room].light, d = list[n % list.length];
      return put('light', s, clamp(x, -HALF + d[1], HALF - d[1]), { model: d[0], hw: d[1], hl: d[2], h: d[3], room, turn: R() });
    };
    function coinLine(s0, s1, x0, x1, gap) {
      const n = Math.max(1, Math.round((s1 - s0) / gap));
      for (let i = 0; i <= n; i++) { const t = i / n; put('coin', lerp(s0, s1, t), lerp(x0, x1, t * t * (3 - 2 * t))); }
    }
    // Coins along the arc a car takes off this lip at this run's pace.
    function coinArc(s0, x, y0, slope, big) {
      const g = G * ROOMS[roomAt(s0)].g, v = Math.max(pace * 1.03, Math.sqrt(Math.max(0, launch * launch * 0.92 - 5.5 * s0))), c = Math.cos(Math.atan(slope)), vy = v * Math.sin(Math.atan(slope)) * lift, vh = v * c;
      const up = vy / g, top = y0 + (vy * vy) / (2 * g), T = up + Math.sqrt((2 * Math.max(0, top - BASE)) / (g * glide));
      const n = clamp(Math.round((vh * T) / 5.5), 4, 14);
      for (let i = 1; i < n; i++) {
        const t = (T * i) / n, y = t < up ? y0 + vy * t - 0.5 * g * t * t : top - 0.5 * g * glide * (t - up) * (t - up);
        const mid = big && i === (n >> 1);
        put(mid ? 'big' : 'coin', s0 + vh * t, x, { y: Math.max(y, BASE) + 1 });
      }
      return vh * T;
    }
    const spacing = () => clamp(pace * 0.62, 20, 46);

    /* Sections. Each returns its own length. */
    const SECT = {
      cruise(s, room) {
        const len = between(45, 65), x = pick([-3, 0, 3]);
        coinLine(s + 6, s + len - 10, x, pick([-3, 0, 3]), 5);
        if (room > 0 || s > 150) thing('light', s + between(15, len - 12), -Math.sign(x || 1) * 3);
        return len;
      },
      weave(s) {
        const gap = spacing(), n = 3 + ((R() * 2) | 0);
        let side = R() < 0.5 ? -1 : 1, x = -side * 2.9;
        for (let i = 0; i < n; i++) {
          const at = s + 14 + i * gap;
          thing('heavy', at, side * between(1.9, 3.4));
          if (R() < 0.45 && i) thing('heavy', at + between(-2, 2), side * 4.6);
          coinLine(at - gap * 0.3, at + gap * 0.3, x, x, 4);
          side = -side; x = -side * 2.9;
        }
        return 14 + n * gap;
      },
      kicker(s) {
        const x = pick([-2.8, 0, 2.8]), hw = 2.1, len = 11, hgt = 2.3, at = s + 22;
        coinLine(s + 4, at - 3, 0, x, 5);
        ramps.push({ s: at, len, hgt, x, hw });
        put('ramp', at, x, { len, hgt, hw });
        const far = coinArc(at + len, x, BASE + hgt, (hgt / len) * 1.4, true);
        if (R() < 0.6 && s > runway) thing('heavy', at + len + far * 0.45, x);
        return 22 + len + far + 22;
      },
      hill(s) {
        const up = between(46, 58), hgt = between(6, 10.5), top = 8, down = between(44, 56);
        segs.push({ a: s + 6, b: s + 6 + up, ha: BASE, hb: BASE + hgt },
          { a: s + 6 + up, b: s + 6 + up + top, ha: BASE + hgt, hb: BASE + hgt },
          { a: s + 6 + up + top, b: s + 6 + up + top + down, ha: BASE + hgt, hb: BASE });
        const x = pick([-3, 0, 3]);
        coinLine(s + 14, s + up, x, 0, 5.5);
        coinLine(s + 10 + up + top, s + 2 + up + top + down, 0, pick([-3, 0, 3]), 5.5);
        if (R() < 0.6) put('pad', s + 2, x, { hw: 1.6, hl: 2.6 });
        return 6 + up + top + down + 14;
      },
      rollers(s) {
        const n = 3, half = clamp(pace * 0.34, 13, 24), hgt = 2;
        for (let i = 0; i < n; i++) {
          const a = s + 6 + i * half * 2;
          segs.push({ a, b: a + half, ha: BASE, hb: BASE + hgt }, { a: a + half, b: a + half * 2, ha: BASE + hgt, hb: BASE });
          coinLine(a + half * 0.4, a + half * 1.4, i % 2 ? 2.4 : -2.4, i % 2 ? 2.4 : -2.4, 4);
        }
        return 6 + n * half * 2 + 12;
      },
      smash(s) {
        const kind = (R() * 2) | 0, at = s + 20, x = pick([-2, 0, 2]);
        if (R() < 0.5) { // skittle triangle
          for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++) lightAs(kind, at + r * 1.9, x + (c - r / 2) * 1.7);
        } else {         // long run of them, one after another
          const x2 = -x || 2.6;
          for (let i = 0; i < 12; i++) lightAs(kind, at + i * 2.3, lerp(x, x2, i / 11));
        }
        coinLine(at + 32, at + 48, x, 0, 4);
        return 74;
      },
      boost(s) {
        let x = pick([-3, 0, 3]);
        const gap = clamp(pace * 0.6, 20, 40);
        for (let i = 0; i < 3; i++) {
          put('pad', s + 12 + i * gap, x, { hw: 1.6, hl: 2.6 });
          const nx = clamp(x + pick([-3, 3]), -3, 3);
          coinLine(s + 18 + i * gap, s + 8 + (i + 1) * gap, x, nx, 4.5);
          x = nx;
        }
        return 12 + 3 * gap + 6;
      },
      fork(s) {
        const side = R() < 0.5 ? -1 : 1, gap = spacing();
        thing('heavy', s + 18, 0); thing('heavy', s + 18 + gap * 0.5, 0);
        coinLine(s + 10, s + 20 + gap, -side * 3.2, -side * 3.2, 3.6);
        put('bat', s + 18 + gap * 0.5, side * 3.2);
        if (R() < 0.5) thing('light', s + 14, side * 3.2);
        return 34 + gap;
      },
      mega(s) {
        const len = 24, hgt = 6, at = s + 30;
        put('pad', s + 8, 0, { hw: 2.2, hl: 2.6 }); put('pad', s + 18, 0, { hw: 2.2, hl: 2.6 });
        ramps.push({ s: at, len, hgt, x: 0, hw: 4.4 });
        put('ramp', at, 0, { len, hgt, hw: 4.4, mega: true });
        const far = coinArc(at + len, 0, BASE + hgt, (hgt / len) * 1.4, true);
        coinArc(at + len, 2.4, BASE + hgt, (hgt / len) * 1.4, false);
        return 30 + len + far + 30;
      },
    };

    function next() {
      const room = roomAt(cur), door = ROOMS[room + 1] ? ROOMS[room + 1].start : Infinity;
      const left = door - 42 - cur;
      if (left < 60) {                       // quiet run-in to the doorway
        if (door - cur > 26) coinLine(cur + 4, door - 8, 0, 0, 5);
        put('door', door, 0, { room: room + 1 });
        coinLine(door + 6, door + 30, 0, 0, 5);
        cur = door + 40;
        return;
      }
      let kind;
      if (cur === 0) kind = 'cruise';
      else if (cur < 80) kind = R() < 0.7 ? 'kicker' : 'smash';
      else if (cur < runway) kind = pick((cur < 140 ? ['boost', 'kicker', 'smash'] : ['kicker', 'smash', 'hill', 'rollers', 'cruise']).filter((k) => k !== lastKind));
      else if (sinceMega > 620 && left > 260) kind = 'mega';
      else if (sinceBattery > K.batGap + cur * K.batGrow) kind = 'fork';
      else {
        const bag = ['weave', 'weave', 'kicker', 'kicker', 'kicker', 'kicker', 'hill', 'hill', 'rollers', 'smash', 'smash', 'boost'];
        kind = pick(bag.filter((k) => k !== lastKind));
      }
      const est = { hill: 150, mega: 250, kicker: 135, weave: 14 + 4 * spacing(), rollers: 170, boost: 140, smash: 80 }[kind] || 90;
      if (est > left) kind = left > 90 ? 'smash' : 'cruise';
      const from = items.length, len = SECT[kind](cur, room);
      if (kind === 'fork') sinceBattery = 0;
      if (kind === 'mega') sinceMega = 0;
      if (sinceRocket > K.rktGap + cur * K.rktGrow && kind !== 'mega') { put('rkt', cur + len - 8, pick([-3, 3])); sinceRocket = 0; }
      const part = items.splice(from).sort((a, b) => a.s - b.s);
      for (const it of part) items.push(it);
      sinceMega += len; sinceBattery += len; sinceRocket += len;
      lastKind = kind; cur += len;
    }

    return {
      seed, pace, items, ramps, height, ground,
      ensure(s) { while (cur < s) next(); },
      get end() { return cur; },
    };
  }

  /* ---------- one run ---------- */
  function newRun(o) {
    const st = stats(o.levels, o.car), power = clamp(o.power, 0.05, 1);
    const track = o.track || makeTrack(o.seed, st);
    track.ensure(400);
    const p = PULL * power;
    return {
      st, track, t: 0, phase: 'sling',
      s: -p, x: 0, y: BASE, v: 0, vx: 0, vy: 0, tx: clamp((o.aim || 0) * 3, -3, 3),
      omega: (st.launch * (o.perfect ? 1.12 : 1)) / PULL, perfect: !!o.perfect,
      air: false, airT: 0, airFrom: 0, hop: 0, peak: 0,
      bat: st.charge, batMax: st.charge, shots: st.shots, burn: 0, shove: 0, kick: 1, magnet: 0, stun: 0, idle: 0, flatT: 0,
      lo: 0, room: 0, best: o.best || 0, last: o.last || 0, passedBest: !(o.best > 0), passedLast: !(o.last > 0),
      coins: 0, got: 0, smashed: 0, knocks: 0, airSum: 0, bigAir: 0, bigAirS: 0, jumps: 0, topV: 0,
      done: false, events: [],
    };
  }

  function fire(run) {
    if (run.phase !== 'drive' || run.shots < 1 || run.burn > 0.15) return false;
    run.shots--; run.burn = 1.15; run.idle = 0;
    run.events.push({ e: 'rocket' });
    return true;
  }

  function step(run) {
    const { st, track } = run, dt = DT, ev = run.events;
    run.t += dt;
    if (run.done) return;

    if (run.phase === 'sling') {              // the band: strongest at full stretch, gone at the posts
      run.v += -run.s * run.omega * run.omega * dt;
      run.s += run.v * dt;
      run.x += (run.tx - run.x) * Math.min(1, dt * 5);
      if (run.s >= -0.05) { run.phase = 'drive'; ev.push({ e: 'away', v: run.v }); }
      return;
    }

    track.ensure(run.s + 420);
    const R = ROOMS[run.room], g = G * R.g;

    /* speed */
    let a = 0;
    const flat = run.bat <= 0, drag = 0.0009 * run.v * run.v * (!flat && run.v > st.top ? 0.6 : 1), room4 = clamp((K.over - run.v / st.top) / (K.over - 1), 0, 1), tired = 1 + K.tire * run.flatT;
    run.kick = room4 * (flat ? K.padFlat / tired : 1);      // how much of a push pads and landings still give
    if (flat) run.flatT += dt;
    if (!run.air) {
      // At the lip of a ramp the ground ahead is far below: keep the ramp's own angle, or the car
      // rolls off the end instead of flying.
      const h0 = track.ground(run.s, run.x), ahead = track.ground(run.s + 0.4, run.x), behind = track.ground(run.s - 0.4, run.x);
      const slope = ahead < h0 - 0.5 ? (h0 - behind) / 0.4 : (ahead - behind) / 0.8;
      const lean = clamp(slope, -0.7, 0.7);
      a -= (g * lean) / Math.sqrt(1 + lean * lean);
      if (run.bat > 0 && run.v < st.top) a += Math.min(st.pull, (st.top - run.v) * 1.6 + st.roll + drag);
      // A ramp always carries the car over: running out of puff halfway up one would feel like a cheat.
      if (run.v < K.climb && h0 - track.height(run.s) > 0.01) a = Math.max(a, 45);
      a -= run.v > 0.2 ? st.roll * (flat ? tired : run.v > st.top ? 0.55 : 1) : 0;
      run.slope = lean;
    }
    a -= drag * (run.air ? 0.5 : 1);
    if (run.burn > 0) { a += st.thrust / 1.15; run.burn -= dt; if (run.air) run.vy += g * 0.45 * dt; }
    if (run.shove > 0) { a += K.pad * run.kick; run.shove -= dt; }
    run.v = Math.max(0, run.v + a * dt);
    if (run.v > run.topV) run.topV = run.v;
    // The motor rests in the air and above top speed, so a big launch, a rocket or a long jump
    // makes the battery last.
    if (run.bat > 0) { run.bat = Math.max(0, run.bat - dt * (run.air || run.v > st.top + 0.5 ? K.idle : 1)); if (run.bat === 0) ev.push({ e: 'flat' }); }

    /* steering */
    const w = (run.air ? 0.62 : 1) * st.grip * (run.stun > 0 ? 0.35 : 1);
    run.vx += ((run.tx - run.x) * w * w - run.vx * 2 * w) * dt;
    run.x += run.vx * dt;
    const edge = HALF - CAR.hw;
    if (run.x > edge) { run.x = edge; run.vx = Math.min(0, run.vx); }
    if (run.x < -edge) { run.x = -edge; run.vx = Math.max(0, run.vx); }
    if (run.stun > 0) run.stun -= dt;
    if (run.magnet > 0) run.magnet -= dt;

    /* up and down */
    if (!run.air) {
      const sl = run.slope, c = 1 / Math.sqrt(1 + sl * sl), ds = run.v * c * dt;
      const vy = run.v * sl * c, y1 = run.y + vy * dt - 0.5 * g * dt * dt;
      run.s += ds;
      const gy = track.ground(run.s, run.x);
      if (y1 > gy + 0.012 && (run.v > 14 || gy < run.y - 0.6)) {
        run.air = true; run.airT = 0; run.airFrom = run.s; run.vy = vy * st.lift; run.y = y1; run.peak = 0; run.v *= c;
      } else run.y += clamp(gy - run.y, -30 * dt, 30 * dt) , Math.abs(gy - run.y) < 0.4 && (run.y = gy);
    } else {
      run.airT += dt;
      run.vy -= g * (run.vy < 0 ? st.glide : 1) * dt;
      run.y += run.vy * dt; run.s += run.v * dt;
      const gy = track.ground(run.s, run.x);
      if (run.y - gy > run.peak) run.peak = run.y - gy;
      if (run.y <= gy) {
        const sl = clamp((track.ground(run.s + 0.3, run.x) - track.ground(run.s - 0.3, run.x)) / 0.6, -0.7, 0.7);
        const c = 1 / Math.sqrt(1 + sl * sl), into = (run.vy - run.v * sl) * c;
        run.y = gy;
        run.v = Math.max(0, run.v * c + run.vy * sl * c);
        const long = run.airT, far = run.s - run.airFrom;
        if (long > 0.35) {
          run.jumps++; run.airSum += long;
          if (far > run.bigAirS) { run.bigAirS = far; run.bigAir = long; }
          run.v += st.swoop * Math.min(long, 2.4) * run.kick;
          const pay = Math.round(long * st.air * R.pay * st.pay);
          run.coins += pay;
          ev.push({ e: 'land', long, far, hard: -into, pay });
        } else if (-into > 4) ev.push({ e: 'tap', hard: -into });
        if (-into > 11 && run.hop < 1) { run.hop++; run.vy = -into * 0.2; run.airT = 0; run.airFrom = run.s; }
        else { run.air = false; run.hop = 0; run.vy = 0; run.slope = sl; }
      }
    }

    /* things on the track */
    const items = track.items, magnet = run.magnet > 0 ? 8 : 0;
    while (run.lo < items.length && items[run.lo].s < run.s - 14) run.lo++;
    for (let i = run.lo; i < items.length; i++) {
      const it = items[i], ds = it.s - run.s;
      if (ds > 16) break;
      if (it.gone) continue;
      const dx = it.x - run.x;
      switch (it.t) {
        case 'coin': case 'big': case 'bat': case 'rkt': case 'mag': {
          if (it.y === undefined) it.y = track.ground(it.s, it.x) + 1;
          const dy = it.y - (run.y + 0.9), reach = (it.t === 'coin' || it.t === 'big') ? Math.max(st.reach, magnet) : 1.9;
          if (Math.abs(ds) < 1.6 + reach * 0.4 && Math.abs(dx) < CAR.hw + reach - 0.6 && Math.abs(dy) < 1.7 + reach * 0.5) {
            it.gone = true;
            if (it.t === 'coin' || it.t === 'big') {
              const n = it.t === 'big' ? 10 : 1;
              run.got += n; run.coins += n * R.pay * st.pay;
              ev.push({ e: it.t, it });
            } else if (it.t === 'bat') {
              run.bat += K.batGive; run.batMax = Math.max(run.batMax, run.bat); run.flatT *= 0.5;
              ev.push({ e: 'bat', it });
            } else if (it.t === 'rkt') { run.shots = Math.min(5, run.shots + 1); if (!st.thrust) st.thrust = 15; ev.push({ e: 'rkt', it }); }
            else { run.magnet = 7; ev.push({ e: 'mag', it }); }
          }
          break;
        }
        case 'pad':
          if (Math.abs(ds) < it.hl + 1 && Math.abs(dx) < it.hw + 0.7 && run.y - track.height(it.s) < 0.7) {
            it.gone = true; run.shove = 0.3; ev.push({ e: 'pad', it });
          }
          break;
        case 'heavy': case 'light': {
          if (Math.abs(ds) > it.hl + CAR.hl || Math.abs(dx) > it.hw + CAR.hw - 0.2) break;
          if (run.y - track.ground(it.s, it.x) > it.h - 0.3) break;
          it.gone = true;
          if (it.t === 'light') {
            run.smashed++; run.v *= 0.988;
            const pay = Math.round(2 * R.pay * st.pay);
            run.coins += pay; ev.push({ e: 'smash', it, pay });
          } else {
            run.knocks++; run.v *= 1 - st.hit; run.stun = 0.22;
            const off = dx > 0 ? -1 : 1;
            run.vx = off * 7; run.tx = clamp(run.x + off * 1.7, -edge, edge);
            ev.push({ e: 'knock', it });
          }
          break;
        }
        case 'door':
          if (ds <= 0) { it.gone = true; run.room = it.room; ev.push({ e: 'room', room: it.room }); }
          break;
      }
    }

    if (!run.passedLast && run.s > run.last) { run.passedLast = true; if (run.last < run.best - 5) ev.push({ e: 'last' }); }
    if (!run.passedBest && run.s > run.best) { run.passedBest = true; ev.push({ e: 'best' }); }

    /* stopping */
    if (!run.air && run.bat <= 0 && run.burn <= 0) {
      if (run.v < 7 && run.shots > 0) fire(run);          // never waste a rocket
      else if (run.v < 0.9) { run.idle += dt; if (run.idle > 0.3) finish(run); }
    } else run.idle = 0;
  }

  function finish(run) {
    run.done = true; run.v = 0;
    run.dist = Math.max(0, Math.floor(run.s));
    run.picked = Math.round(run.coins);
    run.bonus = Math.round(run.dist * K.dist * run.st.pay * (0.6 + 0.4 * ROOMS[run.room].pay));
    run.events.push({ e: 'stop' });
  }

  /* ---------- goals: one at a time, always something to aim for ---------- */
  // Set from a running average of his own recent runs, so each is a small stretch, never a wall.
  function recent(save, run) {
    const now = { got: run.got, smash: run.smashed, air: run.airSum, jump: run.bigAirS, dist: run.dist }, was = save.avg;
    save.avg = {}; for (const k in now) save.avg[k] = was ? was[k] * 0.5 + now[k] * 0.5 : now[k];
  }
  function newGoal(save, R) {
    R = R || Math.random;
    const n = save.goals || 0, A = save.avg || { got: 25, smash: 4, air: 2, jump: 25, dist: 200 };
    if (n === 0) return { t: 'dist', n: 100, pay: 40 };          // the first one is a gift
    const kinds = ['coins', 'smash', 'air', 'jump', 'dist', 'perfect'], t = kinds[(n * 2 + ((R() * 3) | 0)) % kinds.length];
    const round = (v, s) => Math.max(s, Math.round(v / s) * s), fine = (v) => (v < 100 ? 5 : v < 1000 ? 10 : 50);
    const goal = { t, n: 1 };
    if (t === 'coins') goal.n = round(A.got * 1.05, 5);
    if (t === 'smash') goal.n = round(Math.max(3, A.smash * 1.1), 1);
    if (t === 'air') goal.n = Math.max(1, Math.floor(A.air));
    if (t === 'jump') goal.n = Math.max(15, Math.floor((A.jump * 0.98) / 5) * 5);
    if (t === 'dist') goal.n = round(A.dist * 1.02, fine(A.dist));
    const pay = 30 + A.dist * 0.15 * (0.6 + 0.4 * ROOMS[roomAt(A.dist)].pay) * stats(save.up, save.car).pay; goal.pay = round(pay, fine(pay));
    return goal;
  }
  function goalText(g) {
    return {
      coins: `Get ${g.n.toLocaleString('en-GB')} coins in a run`, smash: `Smash ${g.n} things in a run`, air: `Spend ${g.n} second${g.n === 1 ? '' : 's'} in the air`,
      jump: `Land a ${g.n} m jump`, dist: `Go past ${g.n.toLocaleString('en-GB')} m`, perfect: 'Get a perfect launch',
    }[g.t];
  }
  function goalMet(g, run) {
    return { coins: run.got >= g.n, smash: run.smashed >= g.n, air: run.airSum >= g.n, jump: run.bigAirS >= g.n, dist: run.dist > g.n, perfect: run.perfect }[g.t];
  }

  return { DT, K, HALF, CAR, G, BASE, PULL, ROOMS, UPS, UP_IDS, CARS, TIER_AT, MAX_LEVEL, clamp, lerp, rng, roomAt, tierOf, cost, stats, makeTrack, newRun, step, fire, finish, recent, newGoal, goalText, goalMet };
});
