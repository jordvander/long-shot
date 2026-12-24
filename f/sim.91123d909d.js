/* Long Shot 2: the rules and the physics.
   Nothing in here draws. It runs the same in a phone browser and in Node, so the
   tests in ../test drive exactly the game that gets played.

   The car is a stiff beam on two springs, seen from the side (s along the track, y up, th nose-up),
   with a simpler sideways slide (x, vx) and a tail that swings (yaw). Everything it does in the air,
   over a crest or on landing comes out of that. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Sim = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DT = 1 / 120;                       // physics runs at a fixed 120 steps a second
  const G = 19;                             // lighter than life, so jumps hang
  const FLAT = 6.2, RIM = 10.6;             // half width of the flat, and of the whole gully up to the top of the banks
  const CAR = { hw: 1.05, hl: 2.0 };
  const REST = 0.62;                        // height of the car's middle above the ground when it sits still
  const PULL = 12;                          // furthest the car can be pulled back
  const AX = 1.35, INERT = 1.7;             // axles this far in front of and behind the middle; how hard it is to spin
  const SPR = 90, DMP = 6.5, REACH = 0.22, STOP = 0.34;          // springs: stiffness, damping, how far a wheel hangs, how far it squashes
  const HANG = REST - (REACH - G / (2 * SPR));

  /* Dials that tests can turn. ../test/balance.js plays whole careers against these. */
  const K = {
    over: 1.35,                             // pads and landings push up to this many times top speed
    pad: 34, padT: 0.34, ramp: 15,          // a boost pad's push and how long; the push of a lit ramp
    climb: 11,                              // a lit ramp never lets him go slower than this
    batGive: 2.2, batGap: 330, batGrow: 0.24, rktGap: 900, rktGrow: 0.35,        // fuel cans and spare rockets: how much, how far apart
    dist: 0.09,                             // coins a metre
    bend: 0.8, bendAir: 0.45,               // how hard bends throw him outwards
    flip: 7.4,                              // how fast he can spin in the air
    junk: 1,                                // how much there is to hit
    hold: 1,                                // 1: the wheels hold the road better at every level. 0: as it was before 24 December, for ../test2/same.js
    tire: 0.10,                             // extra drag for each second since the tank ran dry
    hop: 14, soak: 0.5, ice: 0.32, lawn: 1.22, soil: 1.7,          // in the garden and the sink: how high a trampoline sends him, how much deep water holds him back, how much grip there is on ice, how heavy the going is on wet grass and dug earth
    cloth: 1.2, bag: 0.62,                  // indoors: how much the tablecloth drags, and how much of the slide the beanbag soaks up
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;
  const wrap = (a) => a - TAU * Math.round(a / TAU);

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
  // The kitchen is a map of its own: the family's, one metre to about every five centimetres of the real one. Off the hob, all the way round the
  // room on the worktops, over a full sink and an open drawer, down onto the Christmas table, off the end of it into the beanbag, round again on the
  // floor, back under the table, out through the French doors and down the garden to the gate. The longest road there is.
  const HOME = { back: -17, edge: 742, cloth: 747, tail: 844, floor: 874, door: 1575, end: 6600, top: 18, table: 15, half: 15.5, wide: 17,
    sink: [280, 284, 312, 328], bed: 14.2, water: 15.7, drawer: [560, 566, 606, 640], tray: 11, west: -46, north: -218, east: 311, south: 135 };
  // Its road really turns: six square corners to the right, each 70 m long, tightening for 14 and letting go for 14.
  // walk(s): where that is in the room and which way it points. [across, down the room, heading, which straight or -1 in a corner]. Heading 0 is the way he sets off.
  const TURNS = [150, 420, 670, 890, 1110, 1250], TURN = 70, EASE = 14, TIGHT = Math.PI / 2 / (TURN - EASE);
  const headed = (u) => (u <= 0 ? 0 : u < EASE ? (TIGHT * u * u) / (2 * EASE) : u < TURN - EASE ? TIGHT * (u - EASE / 2) : u < TURN ? Math.PI / 2 - (TIGHT * (TURN - u) * (TURN - u)) / (2 * EASE) : Math.PI / 2);
  const ARC = (() => { const a = [[0, 0]]; let x = 0, z = 0; for (let i = 0; i < TURN * 4; i++) { for (let k = 0; k < 25; k++) { const h = headed((i + (k + 0.5) / 25) / 4); x += Math.sin(h) / 100; z += Math.cos(h) / 100; } a.push([x, z]); } return a; })();
  const LEGS = (() => { const a = [{ s: -1e9, x: 0, z: 1e9, h: 0 }]; let x = 0, z = 0, at = 0, h = 0; for (const t of TURNS) { const c = Math.round(Math.cos(h)), n = Math.round(Math.sin(h)), [r, f] = ARC[TURN * 4]; x += n * (t - at); z -= c * (t - at); a.push({ s: t, x, z, h, turn: true }); x += c * r + n * f; z += n * r - c * f; h += Math.PI / 2; at = t + TURN; a.push({ s: at, x, z, h }); } a[0] = { s: 0, x: 0, z: 0, h: 0 }; return a; })();
  function walk(s, out) {
    let i = LEGS.length - 1; while (i > 0 && s < LEGS[i].s) i--; const L = LEGS[i], u = s - L.s, c = Math.cos(L.h), n = Math.sin(L.h); let r = 0, f = u; out[2] = L.h; out[3] = L.turn ? -1 : i;
    if (L.turn) { const k = Math.min(ARC.length - 2, Math.floor(u * 4)), t = u * 4 - k; r = lerp(ARC[k][0], ARC[k + 1][0], t); f = lerp(ARC[k][1], ARC[k + 1][1], t); out[2] += headed(u); }
    out[0] = L.x + c * r + n * f; out[1] = L.z + n * r - c * f; return out;
  }
  // How hard each corner throws him outwards: not as much as it really would.
  const throwOf = (s) => { for (const t of TURNS) { const u = s - t; if (u > 0 && u < TURN) return 0.72 * TIGHT * Math.min(1, u / EASE, (TURN - u) / EASE); } return 0; };

  // heavy: [model, half width, half length, height]: hurts. light: the same, but he smashes through; a fifth number is how solid it is.
  const ROOMS = [
    { id: 'yard', name: 'The scrapyard', start: 0, pay: 1, g: 1,
      heavy: [['tyres', 1.15, 1.15, 1.95], ['block', 1.15, 0.58, 1.25], ['hulk1', 1.1, 2.3, 1.6], ['bricks', 1.1, 1.05, 0.85], ['tyres', 1.15, 1.15, 1.95]],
      light: [['crate', 0.58, 0.58, 1.15], ['cone', 0.46, 0.46, 1.2], ['drum', 0.68, 0.68, 2]] },
    { id: 'quarry', name: 'The quarry', start: 900, pay: 1.7, g: 1,
      heavy: [['rock1', 1.2, 1.1, 1.05], ['tyres', 1.15, 1.15, 1.95], ['rock3', 1.1, 0.9, 1.3], ['block', 1.15, 0.58, 1.25], ['bricks', 1.1, 1.05, 0.85]],
      light: [['crate', 0.58, 0.58, 1.15], ['drum', 0.68, 0.68, 2], ['cone', 0.46, 0.46, 1.2]] },
    { id: 'beach', name: 'The beach', start: 2400, pay: 2.6, g: 1,
      heavy: [['rock2', 1.2, 0.9, 0.75], ['hulk2', 1.2, 2.35, 1.7], ['tyres', 1.15, 1.15, 1.95], ['rock1', 1.2, 1.1, 1.05]],
      light: [['crate', 0.58, 0.58, 1.15], ['drum', 0.68, 0.68, 2], ['castle', 1.25, 1.25, 2.4]] },
    { id: 'moon', name: 'The moon', start: 4600, pay: 4, g: 0.55,
      heavy: [['moonrock', 1.35, 1.2, 1.9], ['rock3', 1.1, 0.9, 1.3], ['rock1', 1.2, 1.1, 1.05]],
      light: [['crate', 0.58, 0.58, 1.15], ['crystal', 0.5, 0.5, 1.6], ['drum', 0.68, 0.68, 2]] },
    { id: 'kitchen', name: 'The kitchen', start: Infinity, pay: 2.2, g: 1,
      heavy: [['mug', 1.05, 0.95, 1.9], ['pud', 1.2, 1.2, 2.2], ['globe', 1.0, 1.0, 2.5], ['pillar', 0.85, 0.85, 2.9], ['gift1', 1.2, 0.95, 1.6], ['gift2', 1.15, 1.15, 2.1],
        ['milkpan', 1.6, 1.6, 2.1], ['slipper', 1.0, 2.7, 2.0], ['trainer', 1.05, 2.9, 2.6], ['jar', 1.0, 1.0, 2.8], ['tinm', 1.1, 1.1, 2.6]],
      light: [['cube', 0.58, 0.58, 1.15, 0.8], ['can', 0.66, 0.66, 2.9], ['bottle', 0.6, 0.6, 4.3], ['sprout', 0.42, 0.42, 0.8, 0.3], ['cracker', 2.7, 0.55, 1.05, 0.4], ['bauble', 0.7, 0.7, 1.45, 0.35], ['gonk', 0.95, 0.8, 3.3, 0.6], ['shaker', 0.55, 0.55, 2.5, 0.6], ['applex', 0.65, 0.65, 1.3, 0.5],
        ['abc', 0.65, 0.65, 1.3, 0.7], ['egg', 0.48, 0.48, 1.2, 0.3], ['satsuma', 0.68, 0.68, 1.1, 0.4], ['mincep', 0.8, 0.8, 0.7, 0.4]] },
    { id: 'garden', name: 'The garden', start: Infinity, pay: 1.8, g: 1,
      heavy: [['pot1', 1.15, 1.15, 2.2], ['pot2', 1.15, 1.15, 2.4], ['snail', 1.0, 1.5, 2.0], ['toadst', 1.15, 1.0, 2.5], ['solar', 0.75, 0.75, 4.4], ['swede', 1.1, 1.1, 2.3], ['carrot', 0.75, 0.75, 3.2], ['brick1', 1.05, 2.15, 1.3], ['stone1', 1.2, 1.0, 1.2], ['leek', 0.6, 0.6, 4.2]],
      light: [['tball', 0.68, 0.68, 1.35, 0.3], ['fircone', 0.75, 0.75, 1.7, 0.4], ['daisy', 0.6, 0.6, 2.2, 0.2], ['snowm', 0.95, 0.95, 3.2, 0.7], ['leafp', 1.4, 1.2, 1.3, 0.3], ['fatball', 0.7, 0.7, 1.4, 0.4], ['conker', 0.75, 0.75, 1.2, 0.4]] },
  ];
  const HOUSE = 4, GARDEN = 5;              // where the kitchen and the garden are in that list
  // The garden, a stretch at a time: how far past the doors it starts, what is underfoot, and what comes, in order.
  const BEDS = [
    { at: 0, floor: 'slabs', plan: ['open', 'ramp', 'gate', 'rollers', 'pads', 'scatter', 'leap'], heavy: [0, 1, 7, 4], light: [0, 4, 5] },
    { at: 640, floor: 'lawn', plan: ['hill', 'tramp', 'mud', 'mega', 'scatter', 'leap', 'slick', 'rollers'], heavy: [2, 3, 8, 4], light: [0, 2, 3, 4, 6] },
    { at: 1700, floor: 'ice', plan: ['slick', 'mud', 'leap', 'slick', 'gate', 'mud', 'ramp'], heavy: [8, 4, 2], light: [3, 1, 4] },
    { at: 2350, floor: 'soil', plan: ['rollers', 'gate', 'mud', 'ramp', 'hill', 'mud', 'scatter', 'leap', 'gate', 'dip'], heavy: [5, 6, 9, 8, 0], light: [4, 1, 5, 6] },
    { at: 3450, floor: 'lawn', plan: ['tramp', 'mega', 'slick', 'hill', 'leap', 'gate', 'mud', 'tramp', 'scatter', 'rollers', 'mega'], heavy: [2, 3, 7, 0, 1, 4], light: [0, 2, 3, 4, 5, 6] },
  ], bedOf = (s) => { let i = 0; while (i + 1 < BEDS.length && s >= HOME.door + BEDS[i + 1].at) i++; return i; };

  /* ---------- maps ---------- */
  // The long road: the four places one after another, no end. Levels: one place, one land that never changes, a finish line.
  // land: which land. plan: what comes, in order. way: how the road bends. hard: how much is in the way, 0 to 1.
  // Then: 1 if it ends on a big jump over the line, and how heavy the going is (deep moon dust, soft sand).
  const LEVELS = [
    ['Out of the yard',   0, 260, ['start', 'kick']],
    ['Scrap Alley',       0, 480, ['start', 'scatter', 'kick']],
    ['The crusher run',   0, 750, ['start', 'leap'], 1],
    ['Into the quarry',   1, 1100, ['start', 'pads', 'ramp', 'dip']],
    ['Gravel Hill',       1, 1450, ['start', 'hill', 'pads', 'leap', 'kick']],
    ['Dynamite Road',     1, 1900, ['start', 'mega', 'mud', 'leap', 'hill'], 1],
    ['Down to the sea',   2, 2300, ['start', 'rollers', 'ramp', 'gate', 'leap', 'pads', 'hill', 'mega', 'scatter', 'slick']],
    ["Wreckers' Bay",     2, 2700, ['start', 'mega', 'rollers', 'stack', 'leap', 'hill', 'mud', 'ramp', 'gate', 'pads', 'dip', 'scatter']],
    ['High tide',         2, 3200, ['start', 'hill', 'mega', 'slick', 'leap', 'rollers', 'scatter', 'ramp', 'gate', 'mega', 'dip'], 1],
    ['Lift-off',          3, 3300, ['start', 'mega', 'ramp', 'leap', 'gate', 'hill', 'pads', 'mega', 'stack', 'rollers'], 0, 4.3],
    ['Crater country',    3, 3800, ['start', 'leap', 'mega', 'dip', 'ramp', 'scatter', 'hill', 'slick', 'mega', 'gate', 'rollers'], 0, 4.8],
    ['The dark side',     3, 4300, ['start', 'mega', 'leap', 'gate', 'hill', 'mega', 'scatter', 'ramp', 'pads', 'stack', 'dip', 'rollers'], 1, 5.2],
  ];
  const KINDS = ['ramp', 'leap', 'gate', 'hill', 'mega', 'scatter', 'pads', 'slick', 'rollers', 'stack', 'dip', 'mud'];
  const ROAD = { id: 'road', name: 'The long road', rooms: [0, 1, 2, 3].map((r) => ({ room: r, start: ROOMS[r].start })), end: 0, land: 41 };
  // Then two dozen more, round the four places twice again, three to a place, so there is always a next place to get to. The car has every part there is by then,
  // so the air is set thick enough on each that about one fair go in five gets over (../test2/tune.js with DRAG and ENDS). name, how long, coins for the star, how thick the air is.
  // After these it goes round the same two dozen.
  const MORE = [
    ['Back to the yard', 4400, 300, 1.84], ['Mind the dog', 4500, 285, 1.77], ['Cash only', 4600, 290, 1.91],
    ['Hard hats on', 4700, 305, 1.78], ['Falling rocks', 4800, 290, 2.3], ['The big hole', 4900, 280, 2.24],
    ['Sand everywhere', 5000, 265, 2.29], ['Donkey rides', 5100, 245, 1.72], ['Kiss me quick', 5200, 250, 2.0],
    ['One small step', 5300, 180, 4.85], ['No air up here', 5400, 143, 5.7], ['Moon dust', 5500, 165, 5.6],
    ['Spares or repair', 5550, 220, 2.72], ['No refunds', 5600, 200, 2.57], ['Skip Lane', 5650, 185, 2.74],
    ['Loose chippings', 5700, 205, 3.22], ['Rock bottom', 5750, 215, 2.77], ['The last blast', 5800, 175, 2.65],
    ['Low water', 5850, 155, 2.52], ['Shipwreck mile', 5900, 185, 2.7], ['Bucket and spade', 5950, 185, 2.97],
    ['No signal', 6000, 125, 6.1], ['Splashdown', 6050, 145, 6.1], ['Long way home', 6100, 130, 5.5],
  ];
  const TRIO = 3, placeOf = (n) => Math.floor((n - 1) / TRIO) % 4, leftHere = (n) => TRIO - 1 - ((n - 1) % TRIO);      // which place a level is in, and how many more there are after it before the next place
  // On the levels a boost comes round every so many metres and fuel more often than on the long road, so a go lasts.
  // They are long, so what lies about on them is worth less in the later places than it is out on the long road. Otherwise he would own every part by level fifteen.
  const PADS = [44, 60, 100, 230, 160, 99, 160, 140, 230, 60, 74, 71, 120], CANS = 0.5, PAYS = [1, 1.1, 1.25, 1.45];
  const payOf = (map, room) => (map.pays ? map.pays[room] : ROOMS[room].pay);
  // Stuck on one? From the sixth go at it a wind gets up behind him, and it builds until he is over.
  const windFor = (tries) => clamp(((tries | 0) - 4) * 0.06, 0, 0.6);
  function level(n, tries) {                // n from 1
    const L = LEVELS[n - 1], more = L ? 0 : (n - LEVELS.length - 1) % MORE.length, room = placeOf(n), m = MORE[more], q = L ? n : LEVELS.length + 1 + more, rr = rng(q * 131 + 7), wind = windFor(tries);
    const plan = L ? L[3] : ['start'].concat(KINDS.map((k) => [rr(), k]).sort((a, b) => a[0] - b[0]).map((k) => k[1]));
    return { id: 'level', n, name: L ? L[0] : m[0], rooms: [{ room, start: 0 }], end: L ? L[2] : m[1], land: 100 + q * 17, plan, finale: L ? !!L[4] : q % 3 === 0, wind, drag: ((L ? L[5] : m[3]) || 1) * (1 - wind), hard: clamp((q - 2) / 12, 0, 1), way: { k: clamp(0.35 + q * 0.09, 0, 1.1), p1: q * 1.9, p2: q * 2.7, from: 40, to: 190 }, give: { pad: PADS[Math.min(q, PADS.length) - 1], can: CANS }, pays: PAYS };
  }
  const kitchen = (round) => ({ id: 'kitchen', n: round || 1, name: 'The kitchen', rooms: [{ room: HOUSE, start: 0 }, { room: GARDEN, start: HOME.door }], end: HOME.end, land: 9, finale: true, hard: clamp(((round || 1) - 1) / 5, 0, 1), way: { k: 1.0, p1: 0.9, p2: 3.3, from: HOME.door + 70, to: HOME.door + 260 }, give: { pad: 200, can: 0.85, grow: 0 } });
  // The prize for crossing the line the first time, and what it is worth to do it again.
  const prize = (map, again) => { const k = map.id === 'kitchen' ? 25000 + 5000 * Math.min(12, map.n) : 40 + Math.pow(map.end / 165, 2.05) * 17, v = again ? k * 0.12 : k, step = v < 200 ? 5 : v < 2000 ? 50 : v < 20000 ? 100 : 500; return Math.round(v / step) * step; };
  // Three stars a level: over the line, enough coins on the way, and nothing hit hard. As bits: 1, 2 and 4.
  // The coin counts are a bit under what a fair driver picked up on each one (../test2/tune.js with STARS=1).
  const WANT = [27, 50, 52, 110, 140, 119, 160, 180, 225, 125, 133, 142], wantCoins = (map) => (map.id === 'kitchen' ? 380 : WANT[map.n - 1] || MORE[(map.n - LEVELS.length - 1) % MORE.length][2]);
  const MAY = [0, 1, 0, 1, 2, 2, 5, 7, 8, 4, 9, 9, 12, 12, 12], mayHit = (map) => (map.id === 'kitchen' ? 0 : MAY[map.n - 1] !== undefined ? MAY[map.n - 1] : Math.round(map.end / 800)), hitsOf = (run) => run.knocks + run.crashes - run.overs;      // a long road forgives a knock or two
  const starsOf = (run) => (run.won ? 1 | (run.got >= wantCoins(run.track.map) ? 2 : 0) | (hitsOf(run) <= mayHit(run.track.map) ? 4 : 0) : 0);
  const pickMap = (o, tries) => (!o || o.k === 'road' ? ROAD : o.k === 'kitchen' ? kitchen(o.n) : level(o.n || 1, tries));

  function roomAt(s) { let i = 0; while (i + 1 < ROOMS.length && s >= ROOMS[i + 1].start) i++; return i; }

  /* ---------- upgrades ---------- */
  // at: the level each new part gets bolted on. need: what has to happen before it can be bought.
  const MAX_LEVEL = 20;
  const UPS = {
    sling:  { name: 'Slingshot', does: 'Fires you harder',              base: 16, grow: 1.52, at: [3, 7, 12, 17], parts: ['Steel girders', 'Lorry springs', 'Rail launcher', 'Lightning cannon'] },
    wheels: { name: 'Wheels',    does: 'Rolls further, steers cleaner', base: 13, grow: 1.52, at: [1, 3, 6, 10, 14, 18], parts: ['Rear wheels', 'Front wheels', 'Rally tyres', 'Wide slicks', 'Monster truck', 'Neon turbines'] },
    body:   { name: 'Body',      does: 'Crashes shove you about less',  base: 18, grow: 1.52, at: [1, 4, 8, 12, 16, 20], parts: ['An armchair', 'Bumpers', 'Nose and mudguards', 'Doors, sort of', 'A proper hot rod', 'A steamroller'] },
    coins:  { name: 'Coins',     does: 'Coins pay more and come to you', base: 18, grow: 1.55, at: [2, 7, 12, 17], parts: ['Magnet', 'Coin shovel', 'Super magnets', 'Solid gold'] },
    engine: { name: 'Engine',    does: 'Keeps you moving',              base: 80, grow: 1.51, at: [1, 4, 8, 12, 16], parts: ['Lawnmower engine', 'A V8', 'Supercharger', 'Flame pipes', 'Jet turbine'], need: { up: 'wheels', level: 3, say: 'Needs four wheels' } },
    fuel:   { name: 'Fuel',      does: 'Engine runs for longer',        base: 80, grow: 1.51, at: [2, 7, 12, 17], parts: ['Jerry cans', 'Oil drums', 'Plasma cells', 'Reactor core'], need: { up: 'engine', level: 1, say: 'Needs an engine' } },
    wings:  { name: 'Wings',     does: 'Hang in the air for longer',    base: 120, grow: 1.50, at: [1, 6, 11, 16], parts: ['A plank', 'Race wing', 'Double decker', 'Jet wings'], need: { best: 350, say: 'Get to 350 m' } },
    rocket: { name: 'Rocket',    does: 'A big push when you want it',   base: 210, grow: 1.50, at: [1, 6, 11, 16], parts: ['Firework', 'Twin rockets', 'Missile rack', 'Shuttle booster'], need: { best: 700, say: 'Get to 700 m' } },
  };
  const UP_IDS = Object.keys(UPS);
  const tierOf = (id, level) => { let t = 0; for (const n of UPS[id].at) if (level >= n) t++; return t; };
  const cost = (id, level) => {
    const raw = UPS[id].base * Math.pow(UPS[id].grow, level), step = raw < 60 ? 1 : raw < 200 ? 5 : raw < 1000 ? 10 : raw < 10000 ? 50 : 100;
    return Math.round(raw / step) * step;
  };
  function locked(id, save) {               // why he can't have it yet, or nothing
    const n = UPS[id].need; if (!n || (save.up && save.up[id])) return '';
    if (n.up && ((save.up && save.up[n.up]) | 0) < n.level) return n.say;
    if (n.best && Math.max(save.best | 0, save.far | 0) < n.best) return n.say;
    return '';
  }

  //                no wheels, rear pair, all four, rally, slicks, monster, neon
  const ROLL  = [0.330, 0.235, 0.150, 0.128, 0.112, 0.096, 0.080];     // drag, as a share of its weight
  const LAT   = [5.4, 6.6, 8.6, 10.6, 12.4, 13.6, 15.0];               // fastest it will go sideways
  const RESP  = [2.0, 2.6, 3.8, 5.0, 6.2, 6.8, 8.0];                   // how quickly it answers the stick
  const GRIP  = [8.0, 10.5, 15, 21, 28, 32, 38];                        // hardest it can turn before it just slides
  const SLIDE = [0.62, 0.46, 0.27, 0.21, 0.15, 0.13, 0.11];            // how far the tail hangs out
  const YAWK  = [11, 18, 42, 60, 85, 90, 110], YAWC = [1.5, 2.6, 7, 9.5, 13, 14, 17];       // how the tail swings back: loose, then planted
  const ROUGH = [1, 0.7, 0.32, 0.18, 0.12, 0.05, 0.03];                // how much the ground throws it about
  // Those are for each set of tyres. How well it holds the road goes by the level, so every upgrade of the wheels takes a bit more of the slide out, not only the ones that bring new tyres.
  // With no wheels it slides about like a tea tray, and it is meant to. Let go of the stick after that and it slides 3.5 m at level 1, a bit less at every level, and under 2 m at 20 (../test2/grip.js).
  // It used to be nearly 4 m all the way up, whatever he bought: "Is the car on an ice rink?" K.hold = 0 puts that back.
  const ANSWER = [2.0, 2.66, 3.25, 3.85, 4.4, 4.9, 5.5, 6.0, 6.45, 6.9, 7.5, 8.0, 8.45, 8.9, 9.4, 9.9, 10.4, 10.9, 11.6, 12.1, 12.5];
  const HOLDS = [8.0, 11.5, 14.6, 18.3, 21.1, 24.5, 28.0, 31.0, 34.4, 38.2, 42.0, 45.2, 48.8, 52.7, 56.7, 61.4, 66.4, 71.5, 76.3, 79.2, 81.6];
  const TAIL = [0.62, 0.46, 0.36, 0.27, 0.245, 0.225, 0.205, 0.19, 0.175, 0.162, 0.15, 0.142, 0.135, 0.128, 0.122, 0.116, 0.11, 0.105, 0.10, 0.095, 0.09];
  const between = (P, l) => { const at = UPS.wheels.at; let i = 0; while (i < at.length && l >= at[i]) i++; const a = i ? at[i - 1] : 0; return i < at.length ? lerp(P[i], P[i + 1], (l - a) / (at[i] - a)) : P[i]; };      // part of the way from one set of tyres to the next
  function hold(l, w, more, x) {      // l: the level of the wheels, more: how many since these tyres. x: how much more the gold ones are worth
    if (!K.hold || !w) return { lat: LAT[w] + (more + x) * 0.15, resp: RESP[w], grip: GRIP[w], slide: SLIDE[w], yk: YAWK[w], yc: YAWC[w], rough: ROUGH[w] };
    return { lat: between(LAT, l) + (Math.max(0, l - UPS.wheels.at[5]) + x) * 0.15, resp: ANSWER[l] * (1 + 0.03 * x), grip: HOLDS[l] * (1 + 0.06 * x), slide: TAIL[l], yk: between(YAWK, l), yc: between(YAWC, l), rough: between(ROUGH, l) };
  }
  const SKID  = [0.30, 0.15, 0.05, 0.035, 0.03, 0.02, 0.02];           // speed lost to a hard landing

  function stats(levels) {
    const L = (k) => clamp((levels && levels[k]) | 0, 0, MAX_LEVEL), w = tierOf('wheels', L('wheels')), more = L('wheels') - (w ? UPS.wheels.at[w - 1] : 0), e = L('engine'), b = L('body'), r = L('rocket'), g = L('wings'), push = 1 - b / MAX_LEVEL;
    return {
      launch: 23.5 + 2.9 * L('sling'),
      wheels: w, roll: ROLL[w] * Math.pow(0.975, more), ...hold(L('wheels'), w, more, 0), skid: SKID[w] * Math.pow(0.95, b), air: 0.00165 * Math.pow(0.945, b),
      top: e ? 19 + 1.95 * e : 0, pull: e ? 8 + 0.8 * e : 0, charge: e ? 2.0 + 0.72 * L('fuel') + 0.04 * e : 0,
      push, roller: b >= MAX_LEVEL,         // how far a crash shoves him: all the way on a bare frame, not at all with the roller on. Then he flattens whatever it is
      hit: 0.60 * push, dent: 0.10 * Math.pow(0.90, b) * (b >= MAX_LEVEL ? 0 : 1), level: 0.34 + 0.016 * b + 0.012 * g, smash: 1 + 0.22 * b,
      float: 1 - 0.021 * g, glide: 0.020 * g, trick: 1 + 0.10 * g,
      shots: r ? tierOf('rocket', r) : 0, thrust: r ? 14 + 0.9 * r : 0,
      pay: 1 + 0.12 * L('coins'), reach: 1.15 + 0.17 * L('coins'),
    };
  }

  /* ---------- the lie of the land: the same every run, so he learns it ---------- */
  // How far the road's middle wanders to the right. The picture bends everything by this; the physics only feels the push.
  const CURVE = { a1: 25, f1: TAU / 760, p1: 0.6, a2: 6.2, f2: TAU / 290, p2: 2.1, from: 60, to: 320, k: 1 };
  function bends(way) {
    const C = Object.assign({}, CURVE, way), curve = (s) => (s <= C.from || !C.k ? 0 : C.k * ease(C.from, C.to, s) * (C.a1 * Math.sin(s * C.f1 + C.p1) + C.a2 * Math.sin(s * C.f2 + C.p2)));
    const bendOf = (s) => (curve(s + 4) - 2 * curve(s) + curve(s - 4)) / 16;     // how tightly it turns; positive is to the right
    return { way: C, curve, curveSlope: (s) => curve(s + 0.5) - curve(s - 0.5), bendOf, bankOf: (s) => clamp(bendOf(s) * 26, -0.13, 0.13) };      // the road leans into its bends
  }

  // Shape of a ramp from foot to lip. ../blender/rat.py bends its planks to the same line.
  const rise = (t) => t * t * (1.6 - 0.6 * t);

  function makeTrack(o) {                    // {seed: this run's coins and junk, st: this car's numbers, map: which one}
    const st = o.st || stats({}), map = o.map || ROAD, home = map.id === 'kitchen', R = rng(o.land === undefined ? map.land : o.land), Q = rng(o.seed), { way, curve, curveSlope, bendOf: sway, bankOf } = bends(map.way), bendOf = home ? (s) => (s < HOME.door ? throwOf(s) : sway(s)) : sway;
    const rooms = map.rooms, slotAt = (s) => { let i = 0; while (i + 1 < rooms.length && s >= rooms[i + 1].start) i++; return i; }, roomAt = (s) => rooms[slotAt(s)].room;
    const pick = (a, r) => a[((r || Q)() * a.length) | 0], between = (a, b, r) => a + (r || Q)() * (b - a);
    const segs = [], ramps = [], items = [];
    let cur = 0, id = 1, zone = -1, turn = 0, sinceBat = 0, sinceRkt = 0, sincePad = 0; const give = map.give, gapBat = K.batGap * (give ? give.can : 1), growBat = K.batGrow * (give ? give.can : 1) * (give && give.grow !== undefined ? give.grow : 1);

    // Roughly how fast this car will be going by then. Used to hang the coins where he will actually fly.
    const dec = st.roll * G + 1.2;
    const paceAt = (s) => Math.max(st.top * 0.97, Math.sqrt(Math.max(0, st.launch * st.launch - 1.6 * dec * s)), 15);

    function height(s) {
      let lo = 0, hi = segs.length - 1, h = 0;
      while (lo <= hi) {
        const m = (lo + hi) >> 1, g = segs[m];
        if (s < g.a) hi = m - 1;
        else if (s >= g.b) lo = m + 1;
        else { const t = (s - g.a) / (g.b - g.a); h = g.ha + (g.hb - g.ha) * t * t * (3 - 2 * t); break; }
      }
      if (home && s < HOME.door + 20) return h; const k = home ? ease(HOME.door + 20, HOME.door + 160, s) : ease(30, 160, s);            // long lazy swells under everything
      return h + k * (0.85 * Math.sin(s * 0.031 + 1.1) + 0.45 * Math.sin(s * 0.074 + 0.4));
    }
    const across = (s, x) => { if (home && s < HOME.door + 4) return 0; const a = Math.abs(x) - FLAT, b = bankOf(s); return ((a > 0 ? 0.125 * a * a : 0) - x * b) * (home ? ease(HOME.door + 4, HOME.door + 44, s) : 1); };      // indoors is flat: no banks
    function rampAt(s) {
      let lo = 0, hi = ramps.length - 1;
      while (lo <= hi) { const m = (lo + hi) >> 1, r = ramps[m]; if (s < r.s) hi = m - 1; else if (s >= r.s + r.len) lo = m + 1; else return r; }
      return null;
    }
    const rampLift = (s, x) => { const r = rampAt(s); return r && Math.abs(x - r.x) <= r.hw + 0.35 ? r.hgt * rise((s - r.s) / r.len) : 0; };
    const ground = (s, x) => height(s) + across(s, x) + rampLift(s, x);
    // Which way the ground points along the track. At the lip of a ramp, keep the ramp's own angle.
    function slope(s, x) {
      const h = ground(s, x), a = ground(s + 0.3, x), b = ground(s - 0.3, x);
      if (h - a > 0.5) return (h - b) / 0.3; if (h - b > 0.5 || b - h > 0.5) return (a - h) / 0.3;
      return (a - b) / 0.6;
    }

    /* ----- filling it in ----- */
    const put = (t, s, x, more) => { const it = Object.assign({ id: id++, t, s, x }, more); items.push(it); return it; };
    const thing = (kind, s, x, n) => {
      const room = roomAt(s), list = ROOMS[room][kind], own = room === GARDEN ? BEDS[bedOf(s)][kind] : null, d = own ? list[n === undefined ? pick(own) : own[n % own.length]] : n === undefined ? pick(list) : list[n % list.length];
      return put(kind, s, clamp(x, -FLAT - 1.6 + d[1], FLAT + 1.6 - d[1]), { model: d[0], hw: d[1], hl: d[2], h: d[3], solid: d[4] || 1, room, turn: Q() });
    };
    // Coins lie where they fell: loose handfuls, never a line.
    const taken = [];
    function coin(s, x, y, big) {
      for (let i = taken.length - 1; i >= 0 && i > taken.length - 26; i--) { const c = taken[i]; if (Math.abs(c[0] - s) < 1.7 && Math.abs(c[1] - x) < 1.7 && Math.abs((c[2] || 0) - (y || 0)) < 1.5) return false; }
      taken.push([s, x, y]); put(big ? 'big' : 'coin', s, clamp(x, -9.2, 9.2), y === undefined ? null : { y }); return true;
    }
    function handful(s, x, n, wide, long) { for (let i = 0, k = 0; i < n && k < n * 4; k++) { const a = Q() * TAU, r = Math.sqrt(Q()); if (coin(s + Math.cos(a) * r * long, x + Math.sin(a) * r * wide)) i++; } }
    function loose(s0, s1, n) { for (let i = 0; i < n; i++) coin(between(s0, s1), between(-8.4, 8.4)); }
    function sky(s0, x, y0, sl, n, wide) {                 // a cloud of coins along the way he will fly off this lip
      const g = G * ROOMS[roomAt(s0)].g * st.float, v0 = paceAt(s0), v = Math.max(13, Math.sqrt(v0 * v0 + 2 * K.ramp * 10)), c = 1 / Math.sqrt(1 + sl * sl), vy = v * sl * c, vh = v * c, T = (vy + Math.sqrt(vy * vy + 2 * g * y0)) / g;
      const push = -bendOf(s0) * v * v * K.bendAir;
      for (let i = 0; i < n; i++) { const t = T * between(0.16, 0.95), y = y0 + vy * t - 0.5 * g * t * t; coin(s0 + vh * t, x + push * t * t * 0.25 + between(-wide, wide), Math.max(1, height(s0) + y + REST + between(-0.9, 1.1)), i === 0); }
      return vh * T;
    }
    // Room left for the car in the row of things at s, if one more goes in at x.
    const roomy = (s, x, hw, hl) => {
      const half = FLAT + 1.6, row = [[x - hw, x + hw]]; for (let i = items.length - 1; i >= 0 && items[i].s > s - 130; i--) { const o = items[i]; if (o.t === 'heavy' && Math.abs(o.s - s) < o.hl + hl + 4.5) row.push([o.x - o.hw, o.x + o.hw]); }
      row.sort((a, b) => a[0] - b[0]); let at = -half, gap = 0; for (const [a, b] of row) { gap = Math.max(gap, a - at); at = Math.max(at, b); } return Math.max(gap, half - at) > 3.6;
    };
    const passable = (it) => {
      const half = FLAT + 1.6, row = []; for (let i = items.length - 1; i >= 0 && items[i].s > it.s - 130; i--) { const o = items[i]; if (o.t === 'heavy' && Math.abs(o.s - it.s) < o.hl + it.hl + 1.6) row.push([o.x - o.hw, o.x + o.hw]); }
      row.sort((a, b) => a[0] - b[0]); let at = -half, gap = 0; for (const [a, b] of row) { gap = Math.max(gap, a - at); at = Math.max(at, b); } return Math.max(gap, half - at) > 2 * CAR.hw + 0.65;
    };
    function clutter(s0, s1, n) { for (let i = 0; i < n; i++) { const s = between(s0, s1), x = between(-6.4, 6.4), rp = ramps.find((r) => s > r.s - 14 && s < r.s + r.len + 3 && Math.abs(x - r.x) < r.hw + 2); if (!rp && roomy(s, x, 1.3, 1.3)) thing('heavy', s, x); } }
    const junk = (s, x, bad) => { if (Q() < K.junk && (!bad || roomy(s, clamp(x, -6.5, 6.5), 1.35, 1.35))) thing(bad ? 'heavy' : 'light', s, x); };

    // The course, in order. The land never changes, so he gets to know it; the coins and the junk are different every time.
    // The first ramp is just out of reach of a frame with no wheels.
    const COURSE = [
      ['start', 'ramp', 'scatter', 'leap', 'hill', 'mega', 'open'],
      ['mud', 'ramp', 'dip', 'pads', 'leap', 'scatter', 'hill', 'slick', 'mega', 'rollers', 'gate'],
      ['rollers', 'ramp', 'gate', 'leap', 'pads', 'hill', 'mega', 'scatter', 'ramp', 'slick', 'rollers', 'hill', 'ramp', 'mud', 'mega'],
      ['ramp', 'scatter', 'leap', 'gate', 'hill', 'mega', 'pads', 'ramp', 'slick', 'leap', 'stack', 'rollers', 'ramp', 'dip', 'mega', 'open'],
    ];
    const LEN = { start: 50, kick: 78, leap: 140, open: 74, scatter: 70, ramp: 130, hill: 150, rollers: 120, mud: 100, stack: 84, gate: 96, pads: 104, mega: 250, slick: 80, dip: 110, tramp: 130 };
    const SECT = {
      start(s) { for (let i = 0; i < 9; i++) coin(between(5, 46), between(-5, 5)); junk(s + between(28, 44), pick([-1, 1]) * between(3, 5.5), Q() < 0.4); },
      leap(s, hard, r) {                     // off a ramp and out over a drop
        const x = pick([-2.6, 0, 2.6], r), len = 12, hgt = 3.2, at = s + 22, lip = at + len, d = between(5, 6.5, r); ramps.push({ s: at, len, hgt, x, hw: 2.3 }); put('ramp', at, x, { len, hgt, hw: 2.3 });
        segs.push({ a: lip, b: lip + 15, ha: 0, hb: -d }, { a: lip + 15, b: lip + 62, ha: -d, hb: -d }, { a: lip + 62, b: lip + 102, ha: -d, hb: 0 });
        handful(s + 8, x, 4, 2.4, 5); sky(lip, x, hgt + d, (hgt / len) * 1.4, 13, 3); loose(lip + 40, lip + 96, 4); if (Q() < 0.5 + hard * 0.5) junk(lip + between(24, 44), x + between(-2, 2), true); junk(at + between(0, 9), x > 0 ? x - 4.8 : x + 4.8, true);
      },
      open(s, hard) {                        // a bit of everything
        const x = between(-4.5, 4.5); handful(s + 22, x, 5 + ((Q() * 4) | 0), 2.6, 7); loose(s + 4, s + 70, 5);
        junk(s + between(34, 60), between(-6, 6), Q() < 0.35 + hard * 0.4); if (Q() < 0.5 + hard) junk(s + between(10, 66), between(-6, 6), Q() < hard);
      },
      scatter(s, hard) {                     // junk everywhere: pick a way through
        const n = 4 + ((hard * 4) | 0); let side = Q() < 0.5 ? -1 : 1;
        for (let i = 0; i < n; i++) { const at = s + 12 + (i * 54) / n; junk(at, side * between(1.2, 5.2), true); if (Q() < 0.4 + hard * 0.3) junk(at + between(-3, 3), -side * between(4.6, 6.6), Q() < 0.5); handful(at, -side * between(1.5, 4), 2, 1.6, 3); side = -side; }
      },
      ramp(s, hard, r) {
        const x = pick([-3.7, 0, 3.7], r), len = 12, hgt = 3.2, at = s + 20; ramps.push({ s: at, len, hgt, x, hw: 2.3 }); put('ramp', at, x, { len, hgt, hw: 2.3 });
        handful(s + 7, x * 0.6, 4, 2, 5); const far = sky(at + len, x, hgt, (hgt / len) * 1.4, 10, 2.6);
        if (Q() < 0.45 + hard * 0.5) junk(at + len + clamp(far, 20, 60) * 0.4, x + between(-1, 1), true); junk(at + between(2, 9), x > 0 ? x - 4.6 : x + 4.6, true);
      },
      mega(s) {
        const len = 24, hgt = 7, at = s + 34; put('pad', s + 8, between(-2, 2), { hw: 1.8, hl: 3 }); put('pad', s + 21, 0, { hw: 1.8, hl: 3 });
        ramps.push({ s: at, len, hgt, x: 0, hw: 4.2 }); put('ramp', at, 0, { len, hgt, hw: 4.2, mega: true }); sky(at + len, 0, hgt, (hgt / len) * 1.4, 26, 5);
      },
      hill(s, hard, r) {
        const first = !goal && s < 900, up = first ? 48 : between(50, 62, r), hgt = first ? 5 : between(6, 9.5, r), top = 5, down = between(42, 54, r);
        segs.push({ a: s + 6, b: s + 6 + up, ha: 0, hb: hgt }, { a: s + 6 + up, b: s + 6 + up + top, ha: hgt, hb: hgt }, { a: s + 6 + up + top, b: s + 6 + up + top + down, ha: hgt, hb: 0 });
        if (first || r() < 0.55) put('pad', s + 7, between(-3.6, 3.6), { hw: 1.8, hl: 3 }); handful(s + 6 + up + 3, between(-3, 3), 7, 4, 8); loose(s + 20, s + 130, 7); junk(s + between(26, 50), between(-5, 5), Q() < 0.3 + hard * 0.5); if (Q() < 0.4 + hard) junk(s + 14 + up + top + between(8, 30), between(-5, 5), true);
      },
      rollers(s, hard, r) {
        const n = 4, half = 13, hgt = between(1.5, 2.1, r);
        for (let i = 0; i < n; i++) { const a = s + 6 + i * half * 2; segs.push({ a, b: a + half, ha: 0, hb: hgt }, { a: a + half, b: a + half * 2, ha: hgt, hb: 0 }); if (Q() < 0.8) handful(a + half, between(-4.5, 4.5), 3, 1.8, 3); }
        junk(s + 6 + half * 4, between(-5, 5), Q() < 0.4 + hard * 0.4);
      },
      dip(s, hard, r) {
        const d = between(4, 6.5, r); segs.push({ a: s + 6, b: s + 42, ha: 0, hb: -d }, { a: s + 42, b: s + 58, ha: -d, hb: -d }, { a: s + 58, b: s + 92, ha: -d, hb: 0 }); handful(s + 50, between(-3, 3), 8, 4, 9); junk(s + between(44, 56), between(-5, 5), Q() < 0.4 + hard * 0.4); loose(s + 10, s + 100, 4);
      },
      mud(s, hard) {                         // wet ground: thread through it or lose your speed
        let side = Q() < 0.5 ? -1 : 1; const n = 4;
        for (let i = 0; i < n; i++) { const at = s + 16 + i * 21; put('mud', at, side * between(1.4, 3.4), { hw: between(3, 4.2), hl: between(4, 6.5), turn: Q() }); handful(at, -side * 5.2, 3, 1.3, 3); side = -side; }
        if (Q() < hard) junk(s + between(40, 80), between(-5, 5), true);
      },
      slick(s, hard) {                       // oil: the tail lets go
        for (let i = 0; i < 3; i++) put('oil', s + 16 + i * 20, between(-4, 4), { hw: between(1.5, 2.3), hl: between(1.8, 2.8), turn: Q() }); loose(s + 6, s + 72, 9); junk(s + 48, between(-5, 5), true); if (Q() < 0.4 + hard) junk(s + 66, between(-5, 5), true);
      },
      stack(s) {                             // something to smash
        const k = (Q() * 3) | 0, x = between(-2.5, 2.5), at = s + 24;
        if (Q() < 0.5) for (let r = 0; r < 3; r++) for (let c = 0; c <= r; c++) thing('light', at + r * 1.5, x + (c - r / 2) * 1.6, k); else for (let i = 0; i < 8; i++) thing('light', at + i * 3.1, x + Math.sin(i * 0.8 + k) * 3, k);
        handful(at + 34, x, 7, 3, 7); junk(s + 60, between(-6, 6), true);
      },
      gate(s, hard) {                        // a wall with one way through
        for (const at of [s + 26, s + 68]) { const gap = between(-4, 4); for (let x = -6.4; x <= 6.4; x += 2.6) if (Math.abs(x - gap) > 2.9 - hard * 0.25) thing('heavy', at + between(-1, 1), x); handful(at, gap, 3, 0.9, 4); }
      },
      tramp(s) {                             // two in a row, sunk in the lawn: up he goes
        let x = between(-3, 3); for (const at of [s + 22, s + 74]) { put('tramp', at, x, { hw: 3.4, hl: 3.4 }); const g = G * st.float, vy = K.hop, v = clamp(paceAt(at), 16, 60), T = (2 * vy) / g; for (let i = 0; i < 11; i++) { const t = T * between(0.14, 0.9); coin(at + v * t, x + between(-2.6, 2.6), height(at + v * t) + Math.max(1, vy * t - 0.5 * g * t * t + REST + between(-0.8, 1)), i === 0); } junk(at + between(10, 20), x + between(-2, 2), true); x = clamp(-x + between(-2, 2), -4.4, 4.4); }
      },
      pads(s) { let x = between(-3.5, 3.5); for (let i = 0; i < 3; i++) { put('pad', s + 14 + i * 30, x, { hw: 1.8, hl: 3 }); const nx = clamp(x + pick([-1, 1]) * between(2.5, 5), -4.2, 4.2); handful(s + 29 + i * 30, (x + nx) / 2, 4, 1.8, 5); x = nx; } },
    };

    // The whole kitchen at once. Every round there is more to get past, and more to smash.
    function indoors() {
      const n = map.n, more = map.hard, L = ROOMS[HOUSE], sg = n % 2 ? 1 : -1, lay = (name, z, x) => { let i = L.heavy.findIndex((d) => d[0] === name); if (i < 0) return thing('light', z, x, L.light.findIndex((d) => d[0] === name)); return roomy(z, clamp(x, -6.5, 6.5), 1.35, 1.35) ? thing('heavy', z, x, i) : null; };
      const flight = (z0, x, drop, vy, k, wide) => { const g = G * st.float, v = clamp(paceAt(z0), 13, 34), T = Math.min(2.4, (vy + Math.sqrt(vy * vy + 2 * g * drop)) / g), y0 = height(z0 - 0.5); for (let i = 0; i < k; i++) { const t = T * between(0.12, 0.92), z = z0 + v * t; coin(z, x + between(-wide, wide), Math.max(height(z) + 0.95, y0 + vy * t - 0.5 * g * t * t + REST + 0.6 + between(-0.7, 0.9)), i === 0); } };
      const lipped = (at, x, len, hgt, hw, how, k) => { ramps.push({ s: at, len, hgt, x, hw }); put('ramp', at, x, Object.assign({ len, hgt, hw }, how)); const v = clamp(paceAt(at + len), 13, 34); flight(at + len, x, hgt, v * ((hgt / len) * 1.4) * 0.92, k, hw > 3 ? 4 : 2.6); return at + len; };
      const board = (at, x) => { const l = lipped(at, x, 12, 3.2, 2.3, { board: true }, 10); lay('mug', at + between(2, 9), x > 0 ? x - 4.6 : x + 4.6); return l; }, pan = (at, x) => lipped(at, x, 12, 3.2, 2.3, { pan: true }, 10), tray = (at, x) => lipped(at, x, 24, 7, 4.2, { mega: true, tray: true }, 20);
      const pad = (z, x) => put('pad', z, x, { hw: 1.8, hl: 3 }), soap = (z, x, k) => put('oil', z, x, { hw: between(1.8, 2.5) * (k || 1), hl: between(2.2, 3.2) * (k || 1), turn: Q(), soap: true }), can = (z, x) => put('fuel', z, x), mess = (z, x, w, l, what) => put('mud', z, x, { hw: w, hl: l, turn: Q(), [what || 'gravy']: true });
      const pile = (z, x, what) => { for (const [a, b] of [[0, -0.66], [0, 0.66], [1.35, 0]]) lay(what || 'cube', z + a, x + b); }, spill = (z, x, k, what) => { for (let i = 0; i < k; i++) lay(what || 'sprout', z + between(-1.8, 1.8), x + between(-2, 2)); };
      const weave = (z0, z1, list, step_, k) => { let d = Q() < 0.5 ? -1 : 1; for (let z = z0; z < z1; z += step_) { if (Q() < 0.9) lay(pick(list), z + between(-2, 2), d * between(1, 5.4)); if (Q() < 0.35 + more * 0.5) lay(pick(list), z + between(-2, 2), -d * between(4, 6.5)); handful(z, -d * between(1.6, 4.4), k || 2, 1.6, 3); d = -d; } };
      const row = (z, list, gap) => { for (let x = -6.6; x <= 6.6; x += 2.2) if (Math.abs(x - gap) > 2.7) lay(pick(list), z + between(-0.6, 0.6), x); handful(z, gap, 3, 0.9, 4); };      // right across, with one way through
      { const [a, b, c, d] = HOME.sink, [e, f, g_, h] = HOME.drawer, W = HOME.top, B = HOME.table; segs.push({ a: -60, b: a, ha: W, hb: W }, { a, b, ha: W, hb: HOME.bed }, { a: b, b: c, ha: HOME.bed, hb: HOME.bed }, { a: c, b: d, ha: HOME.bed, hb: W }, { a: d, b: e, ha: W, hb: W }, { a: e, b: f, ha: W, hb: HOME.tray }, { a: f, b: g_, ha: HOME.tray, hb: HOME.tray }, { a: g_, b: h, ha: HOME.tray, hb: W }, { a: h, b: HOME.edge, ha: W, hb: W }, { a: HOME.edge, b: HOME.cloth, ha: W, hb: B }, { a: HOME.cloth, b: HOME.tail, ha: B, hb: B }, { a: HOME.tail, b: HOME.floor, ha: B, hb: 0 }); }
      // the first worktop, with somebody's chopping board for a ramp
      const lip = board(66, 3.4 * sg); for (let i = 0; i < 10; i++) coin(between(5, 60), between(-6, 6)); handful(57, 2 * sg, 4, 2, 5); loose(96, 146, 7);
      { const k = pick([-1, 1]), z = between(24, 34); if (Q() < 0.5) pile(z, k * 3.6); else lay('can', z, k * between(2.4, 5)); lay('applex', between(38, 50), -k * between(1, 5)); }
      lay(pick(['cube', 'can', 'bottle']), between(50, 62), -sg * between(2.5, 6)); lay('bottle', between(90, 98), between(-6, 6)); lay('can', between(116, 126), between(-6, 6)); if (Q() < 0.5 + more) lay('pillar', lip + between(12, 24), 3.4 * sg + between(-1, 1));
      if (Q() < 0.8) soap(between(100, 112), -sg * between(1.6, 5), 0.9); pad(122, between(-2, 2)); lay(pick(['mug', 'globe']), between(128, 142), between(-5, 5)); for (let i = 0; i < Math.round(more * 7); i++) lay(pick(['mug', 'can', 'bottle', 'cube', 'pillar', 'applex']), between(18, 144), between(-6, 6));
      // round the first corner, on washing-up liquid, and along to the sink
      soap(between(172, 182), between(-1, 3)); soap(between(194, 204), between(-3, 1)); loose(156, 218, 6); handful(186, 4.6, 5, 1.6, 9); lay('jar', between(160, 168), between(-5, 0)); pad(227, between(-2, 2)); weave(238, 262, ['mug', 'milkpan', 'jar', 'tinm'], 12);
      tray(256, 0); mess((HOME.sink[1] + HOME.sink[2]) / 2, 0, 11, (HOME.sink[2] - HOME.sink[1]) / 2, 'pool'); handful(298, 0, 5, 4, 8); can(303, sg * 5.5); if (Q() < 0.5) lay('bottle', 296, -sg * 4);
      loose(330, 416, 9); weave(336, 412, ['milkpan', 'mug', 'jar', 'tinm', 'can'], 19); spill(352, between(-4, 4), 4, 'egg'); pad(371, -sg * between(1.5, 4)); soap(between(386, 398), between(-4, 4));
      // the second corner is all flour, then the baking, and somebody has left the drawer open
      mess(442, -4.6, 3.6, 7, 'flour'); mess(464, 3.6, 3.2, 6, 'flour'); handful(452, 4.8, 5, 1.6, 6); handful(470, -4.4, 4, 1.6, 5); lay('mincep', between(476, 486), between(-5, 5)); pad(495, between(-2, 2));
      mess(512, sg * 4, 3.4, 6, 'flour'); weave(504, 532, ['milkpan', 'tinm', 'jar'], 13); spill(524, -sg * 3, 5, 'egg'); can(528, -sg * 6.2); tray(536, 0); pad(592, 0); handful(584, 0, 6, 4, 9); lay('milkpan', 578, sg * 4.5); spill(586, -sg * 4, 3, 'mincep');
      loose(642, 668, 5); weave(644, 666, ['mug', 'tinm', 'milkpan'], 11); soap(between(684, 692), between(-2, 3)); soap(between(706, 716), between(-3, 2)); handful(698, 4.8, 5, 1.6, 9); lay('jar', between(720, 728), between(-5, 5)); pad(734, 0);
      // the table
      loose(HOME.cloth + 2, HOME.tail - 4, 8); let side = Q() < 0.5 ? -1 : 1; const off = HOME.cloth - 155;
      for (const [z, what] of [[172, ['pud', 'globe']], [188, ['pillar', 'globe']], [204, ['pud', 'pillar']], [221, ['globe', 'pud']], [238, ['pillar', 'pud']]]) { if (Q() < 0.9) lay(pick(what), off + z + between(-3, 3), side * between(1.2, 5.2)); if (Q() < 0.3 + more * 0.6) lay(pick(what), off + z + between(3, 7), -side * between(2.5, 6)); handful(off + z, -side * between(1.5, 4), 2, 1.6, 3); side = -side; }
      for (let i = 0; i < 3; i++) lay('cracker', off + 164 + i * 28 + between(0, 22), between(-4.6, 4.6)); spill(off + between(166, 190), between(-4, 4), 5); spill(off + between(206, 240), between(-4, 4), 4); { const z = off + between(166, 240), x = pick([-1, 1]) * between(4, 6.5); lay('shaker', z, x); lay('shaker', z + 0.4, x + 1.35); }
      mess(off + between(176, 190), sg * between(2, 4), between(2.4, 3.2), between(3, 4.4)); mess(off + between(212, 230), -sg * between(2, 4), between(2.4, 3.2), between(3, 4.4)); can(off + 199, sg * 6.5);
      // off the end, over the beanbag
      flight(HOME.tail, between(-2, 2), HOME.table, 0, 14, 3); pad(882, between(-2, 2)); soap(between(912, 926), between(-2, 3)); handful(924, 4.8, 5, 1.6, 9); spill(942, -3, 5, 'satsuma');
      // the floor: presents, slippers, and whatever the children have left lying about
      loose(964, 1106, 12); weave(970, 996, ['gift1', 'gift2', 'slipper'], 13); pan(1006, -3.4 * sg); pile(1040, sg * 3.5, 'abc'); lay('trainer', 1052, -sg * 3.5); can(1058, sg * 6.4); weave(1064, 1104, ['gift2', 'gift1', 'trainer', 'slipper'], 14); for (let i = 0; i < 5 + more * 3; i++) lay('bauble', between(966, 1104), between(-7, 7)); for (let i = 0; i < 2; i++) lay('gonk', between(976, 1100), between(-5, 5)); pad(1088, between(-3, 3));
      soap(between(1130, 1140), between(-1, 3), 1.15); soap(between(1154, 1164), between(-3, 2), 1.15); handful(1144, 4.8, 5, 1.6, 9); lay('jar', 1172, between(-5, 5));
      weave(1194, 1244, ['slipper', 'trainer', 'milkpan', 'jar'], 13); pad(1216, between(-3, 3)); spill(1228, between(-4, 4), 5, 'satsuma'); loose(1184, 1248, 5); mess(1274, -4.2, 3.4, 6.5, 'flour'); mess(1296, 3.8, 3, 5.5, 'flour'); handful(1284, 4.8, 5, 1.6, 9); pad(1326, 0);
      // a wall of blocks, a jump, and back under the table for the doors
      row(1344, ['gift1', 'gift2', 'jar'], sg * between(1, 4)); row(1372, ['gift2', 'gift1', 'tinm'], -sg * between(1, 4)); pile(1356, 0, 'abc'); can(1386, -sg * 6.2); loose(1390, 1550, 13); pan(1404, sg * 3.4); lay('trainer', 1438, sg * 3); spill(1450, -sg * 3, 5, 'bauble'); pad(1462, between(-3, 3)); weave(1474, 1500, ['slipper', 'gift1', 'trainer'], 13); soap(1512, between(-3, 3), 1.1);
      for (let i = -1; i < 2; i++) lay('gonk', 1540 + Math.abs(i), i * 2.6); pad(1550, 0); loose(1552, 1590, 5); put('door', HOME.door, 0, { room: GARDEN });
      items.sort((a, b) => a.s - b.s); for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (it.t === 'heavy' && (!passable(it) || items.some((o) => o.t === 'pad' && Math.abs(o.s - it.s) < it.hl + 4.5 && Math.abs(o.x - it.x) < it.hw + 2.2))) items.splice(i, 1); }
    }

    SECT.kick = SECT.ramp;
    const goal = map.end || 0, over = map.finale ? 150 : 0;               // where the finish line is, if there is one, and room for a last jump at it
    function next() {
      if (goal && cur >= goal - 1) { cur += 400; return; }                      // past the line: bare ground to pull up on
      if (home && cur < HOME.door) { indoors(); cur = HOME.door; return; }
      const bed = home ? BEDS[bedOf(cur)] : null, slot = slotAt(cur), room = rooms[slot].room, door = goal - over || (rooms[slot + 1] ? rooms[slot + 1].start : Infinity), left = door - 40 - cur, hard = home ? 0.6 + 0.4 * map.hard : goal ? map.hard : clamp(cur / 3000, 0, 1), here = bed ? bed.at + 10 : slot;
      if (here !== zone) { zone = here; turn = 0; }
      if (goal && left < 34) { if (door - cur > 16) loose(cur + 4, door - 6, over ? 5 : 7); if (over) SECT.mega(door); cur = goal; return; }          // a clear run at the line, or one last jump over it
      if (left < 64 && !goal) { if (door - cur > 26) loose(cur + 4, door - 8, 5); put('door', door, 0, { room: rooms[slot + 1].room }); loose(door + 6, door + 34, 7); cur = door + 40; return; }
      const plan = bed ? bed.plan : map.plan || COURSE[room]; let kind = plan[turn % plan.length]; turn++;
      if (goal && turn > plan.length && kind === 'start') { kind = plan[turn++ % plan.length]; } if (LEN[kind] > left + (goal ? 30 : 4)) kind = left > 96 ? 'stack' : 'open';
      const from = items.length, len = LEN[kind]; SECT[kind](cur, hard, R);
      if (cur > 60 && kind !== 'mega' && kind !== 'gate' && kind !== 'tramp') clutter(cur + 8, cur + len - 4, ((0.35 + hard * 1.9) * (len / 80) * K.junk + Q() * 0.9) | 0);
      if (sinceBat > gapBat + cur * growBat && st.top) { put('fuel', cur + between(len * 0.5, len - 6), between(-6, 6)); sinceBat = 0; }
      if (sinceRkt > K.rktGap + cur * K.rktGrow && kind !== 'mega') { put('rkt', cur + len - 8, between(-6, 6)); sinceRkt = 0; }
      if (give && kind !== 'mega' && kind !== 'pads' && kind !== 'gate' && kind !== 'tramp') while (sincePad + len > give.pad) {         // one a little way into each stretch it falls in, with nothing lying on it
        const s = cur + clamp(give.pad - sincePad, 4, len - 8), x = between(-3.6, 3.6); if (!ramps.some((r) => s > r.s - 9 && s < r.s + r.len + 4)) { for (let i = items.length - 1; i >= from; i--) if (items[i].hw && items[i].t !== 'pad' && Math.abs(items[i].s - s) < items[i].hl + 5 && Math.abs(items[i].x - x) < items[i].hw + 2.4 && items[i].t !== 'ramp') items.splice(i, 1); put('pad', s, x, { hw: 1.8, hl: 3 }); }
        sincePad -= give.pad;
      } else if (give) sincePad = -len + 20;
      const part = items.splice(from).sort((a, b) => a.s - b.s); for (const it of part) items.push(it);
      for (let i = items.length - 1; i >= from; i--) if (items[i].t === 'heavy' && !passable(items[i])) items.splice(i, 1);      // never a wall of junk with no way through
      sinceBat += len; sinceRkt += len; sincePad += len; cur += len;
    }

    return { seed: o.seed, st, map, rooms, goal, walk: home ? walk : null, way, curve, curveSlope, bendOf, bankOf, slotAt, roomAt, items, ramps, height, across, ground, slope, rampAt, rampLift, ensure(s) { let any = false; while (cur < s) { next(); any = true; } if (any) items.sort((a, b) => a.s - b.s); }, get end() { return cur; } };
  }

  /* ---------- one run ---------- */
  function newRun(o) {
    const st = stats(o.levels), power = clamp(o.power, 0.05, 1), track = o.track || makeTrack({ seed: o.seed, st, map: o.map }), little = track.map.id === 'kitchen'; const free = st.top; if (little) { st.launch = Math.min(st.launch, 44); st.top = Math.min(st.top, 34); } track.ensure(400);      // little: it is only a small car, indoors. Once it is out of the doors it can open up
    return {
      st, free, track, t: 0, phase: 'sling', jx: 0, jy: 0,                                       // jx, jy: where the thumb is on the stick
      s: -PULL * power, x: 0, y: track.ground(-PULL * power, 0) + REST, v: 0, vx: 0, vy: 0, th: 0, om: 0, yaw: 0, yr: 0, tx: clamp((o.aim || 0) * 3, -3, 3), bump: 0,
      omega: (st.launch * (o.perfect ? 1.1 : 1)) / PULL, perfect: !!o.perfect, R: rng((o.seed || 1) * 7 + 5),
      air: false, airT: 0, airS: 0, spin: 0, peak: 0, tumble: 0, load: 1, nF: 0, nR: 0, slip: 0, drift: 0, slope: 0, side: 0, wet: 0, soak: 1, oil: 0,
      bat: st.charge, batMax: st.charge, shots: st.shots, burn: 0, shove: 0, kick: 1, stun: 0, idle: 0, flatT: 0,
      lo: 0, room: track.rooms[0].room, goal: track.goal, won: false, wonAt: 0, best: o.best || 0, last: o.last || 0, passedBest: !(o.best > 0), passedLast: !(o.last > 0),
      coins: 0, got: 0, smashed: 0, knocks: 0, airSum: 0, bigAir: 0, bigAirS: 0, jumps: 0, flips: 0, crashes: 0, overs: 0, topV: 0,
      done: false, events: [],
    };
  }

  function fire(run) {
    if (run.phase !== 'drive' || run.shots < 1 || run.burn > 0.15 || run.done) return false;
    run.shots--; run.burn = 1.15; run.idle = 0; run.events.push({ e: 'rocket' }); return true;
  }

  // Thrown over by a bad landing or something solid: it goes round once more in the air and comes down on its feet.
  function tumble(run, turn, up) {
    const g = G * ROOMS[run.room].g, T = (2 * up) / g; run.vy = up; run.om = turn / T; run.tumble = T; run.crashes++; run.air = true; run.airT = 0.3; run.airS = run.s; run.spin = 0;
  }

  function step(run) {
    const { st, track } = run, dt = DT, ev = run.events;
    run.t += dt;
    if (run.done) return;

    if (run.phase === 'sling') {              // the band: strongest at full stretch, gone at the posts
      run.v += -run.s * run.omega * run.omega * dt; run.s += run.v * dt; run.x += (run.tx - run.x) * Math.min(1, dt * 5); run.y = track.ground(run.s, run.x) + REST;
      if (run.s >= -0.05) { run.phase = 'drive'; run.om = -0.5; ev.push({ e: 'away', v: run.v }); }
      return;
    }

    track.ensure(run.s + 460);
    const R = ROOMS[run.room], pays = payOf(track.map, run.room), g = G * R.g * (run.air && run.tumble <= 0 ? st.float : 1), wasAir = run.air, flat = run.bat <= 0;

    /* ----- springs: front axle, back axle ----- */
    const c = Math.cos(run.th), sn = Math.sin(run.th); let N = 0, touch = 0, sl = 0, jolt = 0; run.nF = run.nR = 0;
    let fs = 0, fy = -g, tq = 0;
    if (run.tumble <= 0 || run.vy < 0) for (let i = 0; i < 2; i++) {
      const a = i ? -AX : AX, rx = c * a + sn * HANG, ry = sn * a - c * HANG, px = run.s + rx, py = run.y + ry, gy = track.ground(px, run.x), gap = gy - py;
      if (gap < -REACH - 0.4 || c < 0.15) continue;
      const m = track.slope(px, run.x), q = 1 / Math.sqrt(1 + m * m), ns = -m * q, ny = q, sq = gap * q + REACH; if (sq <= 0) continue;
      const arm = rx * ny - ry * ns; let vn = (run.v - run.om * ry) * ns + (run.vy + run.om * rx) * ny;
      touch++; sl += m;
      if (sq > STOP) {                       // right down on the bump stops: a hard knock, not a spring
        const over = Math.min(sq - STOP, 0.5); run.s += ns * over * 0.5; run.y += ny * over * 0.5;
        if (vn < 0) { const j = (-1.10 * vn) / (1 + (arm * arm) / INERT) * 0.62; run.v += j * ns; run.vy += j * ny; run.om += (j * arm) / INERT; jolt += j; vn *= 0.4; }
      }
      const f = Math.max(0, SPR * Math.min(sq, STOP) - DMP * vn); N += f; if (i) run.nR = f; else run.nF = f; fs += f * ns; fy += f * ny; tq += (f * arm) / INERT;
    }
    const down = touch > 0; if (down) { sl /= touch; run.slope = sl; }
    const load = clamp(N / G, 0, 2.4); run.load = load;

    /* ----- landing ----- */
    if (down && wasAir) {
      const long = run.airT, far = run.s - run.airS, off = wrap(run.th - Math.atan(sl)), turns = Math.floor((Math.abs(run.spin) + 1.1) / TAU), hard = Math.max(jolt, -run.vy + run.v * sl);
      run.air = false; run.airT = 0; const was = run.tumble > 0 || run.tumble === -1; run.tumble = 0; run.th = wrap(run.th);
      if (Math.abs(off) > 1.0 && !was) {     // nose or tail first: over it goes
        run.v *= 0.52; const turn = -off + (Math.abs(off) > 2 ? 0 : off > 0 ? TAU : -TAU) * 0; tumble(run, turn, 6.5); ev.push({ e: 'crash', hard, v: run.v }); return;
      }
      run.v -= run.v * clamp(st.skid * hard / 14, 0, 0.45);
      if (long > 0.34 && !was) {
        run.jumps++; run.airSum += long; if (far > run.bigAirS) { run.bigAirS = far; run.bigAir = long; }
        const neat = Math.abs(off) < 0.20 + 0.012 * st.level * 10 && long > 0.7, trick = turns * turns * 14 + (neat ? 3 : 0), pay = Math.round((Math.max(0, long - 0.5) * 7 + trick) * pays * st.pay * st.trick);
        run.coins += pay; run.flips += turns; if (turns || neat) run.shove = Math.max(run.shove, (0.16 + 0.12 * turns) * run.kick);
        ev.push({ e: 'land', long, far, hard, pay, turns, back: run.spin > 0, neat });
      } else if (hard > 4) ev.push({ e: 'tap', hard });
    } else if (jolt > 5 && !wasAir) ev.push({ e: 'tap', hard: jolt });

    /* ----- along the track ----- */
    const floor = R.id === 'garden' ? BEDS[bedOf(run.s)].floor : '', icy = floor === 'ice', heavy_ = floor === 'soil' ? K.soil : floor === 'lawn' ? K.lawn : icy ? 0.6 : 1, top = Math.max(st.top, 24), room4 = clamp((K.over - run.v / top) / (K.over - 1), 0, 1), q = 1 / Math.sqrt(1 + run.slope * run.slope), ramp = down ? track.rampAt(run.s) : null, onRamp = ramp && Math.abs(run.x - ramp.x) < ramp.hw + 0.35 && run.y - REST - track.height(run.s) - track.across(run.s, run.x) > track.rampLift(run.s, run.x) - 0.6;      // on it, not stood beside it
    run.kick = 0.35 + 0.65 * room4; let a = 0;
    if (down) {
      if (!flat && run.v < st.top) a += Math.min(st.pull, (st.top - run.v) * 1.6 + 1);
      if (run.v > 0.05) a -= st.roll * (track.map.drag || 1) * heavy_ * G * load * (flat && st.top ? 1 + K.tire * run.flatT : 1) * (run.v > st.top && st.top && !flat ? 0.6 : 1) + Math.abs(Math.sin(run.yaw)) * st.slide * 5;
      if (onRamp) { a += K.ramp * run.kick; if (run.v < K.climb) a = Math.max(a, 46); if (!run.onRamp) ev.push({ e: 'ramp', mega: ramp.hw > 3 }); }
      if (run.wet > 0) a -= (6 + run.v * 0.42) * run.soak;
      if (R.id === 'kitchen' && run.s > HOME.cloth && run.s < HOME.floor) a -= run.s < HOME.tail ? K.cloth : K.bag * G * Math.max(0, -run.slope) * q;
    }
    run.onRamp = !!onRamp;
    if (run.burn > 0) { a += st.thrust; run.burn -= dt; if (!down) fy += g * 0.55; }
    if (run.shove > 0) { a += K.pad * run.kick; run.shove -= dt; }
    if (run.won) { a -= 7 + run.v * 1.15; run.bat = run.burn = run.shove = 0; if (!down) fy -= g * 0.8; }                // over the line: the chute is out
    a -= st.air * run.v * run.v * (down ? 1 : 0.55);
    if (down) { fs += a * q; fy += a * run.slope * q; tq += clamp(a, -30, 40) * 0.30; } else fs += a;
    if (!down && run.tumble <= 0) { const lift = st.glide * clamp(run.v / 40, 0, 1.3) * G * R.g; if (run.vy < 0) fy += lift; }
    run.v += fs * dt; run.vy += fy * dt; if (run.v < 0) run.v = 0;
    if (run.v > run.topV) run.topV = run.v;
    if (flat && st.top) run.flatT += dt;
    if (!flat) { run.bat = Math.max(0, run.bat - dt * (!down || run.v > st.top + 0.5 ? 0.45 : 1)); if (run.bat === 0) ev.push({ e: 'flat' }); }

    /* ----- turning over ----- */
    if (!down) {
      if (run.tumble > 0) { run.tumble -= dt; if (run.tumble <= 0) { run.tumble = -1; run.om *= 0.15; } }
      else if (Math.abs(run.jy) > 0.42 && run.airT > 0.08) { run.om += (Math.sign(run.jy) * K.flip * (0.55 + 0.45 * Math.abs(run.jy)) - run.om) * Math.min(1, dt * 8); }
      else { const to = clamp(Math.atan2(run.vy, Math.max(run.v, 8)) * 0.7, -0.55, 0.6), e = wrap(to - run.th); run.om += (e * 26 * st.level - run.om * (1.2 + 6 * st.level)) * dt; }
      run.spin += run.om * dt;
    }
    run.om = clamp(run.om + tq * dt, -11, 11); run.th += run.om * dt; if (down) run.th = clamp(run.th, -1.15, 1.15);

    /* ----- sideways ----- */
    const side = (track.ground(run.s, run.x + 0.2) - track.ground(run.s, run.x - 0.2)) / 0.4, bend = track.bendOf(run.s), wasX = run.x; run.side = clamp(side, -1.4, 1.4);
    const grip = down ? st.grip * (run.oil > 0 ? 0.12 : icy ? K.ice : 1) * (run.wet > 0 ? 0.5 : 1) * (run.stun > 0 ? 0.25 : 1) * clamp(load, 0.25, 1.3) : 6 + st.level * 5, lat = (st.lat + 0.05 * run.v) * (down ? 1 : 0.8) * clamp(run.v / 9, 0, 1);
    let ax = clamp((run.jx * lat - run.vx) * (down ? st.resp : 2.2), -grip, grip) - bend * run.v * run.v * (down ? K.bend : K.bendAir);
    if (down) ax -= (G * R.g * run.side) / (1 + run.side * run.side);
    run.vx += ax * dt; if (down && run.v < 1.5) run.vx *= 1 - Math.min(1, dt * 6); run.x += run.vx * dt;
    const edge = RIM - CAR.hw; if (Math.abs(run.x) > edge) { const sgn = Math.sign(run.x), out = run.vx * sgn; run.x = sgn * edge; if (out > 0) { run.vx = -run.vx * 0.25; if (out > 5 && down) { run.v *= 0.97; ev.push({ e: 'scrape' }); } } }
    { const r = track.rampAt(run.s + 0.6); if (r && !run.onRamp) { const lift = r.hgt * rise(clamp((run.s + 0.6 - r.s) / r.len, 0, 1)), low = run.y - REST - track.height(run.s) - track.across(run.s, run.x); if (lift > low + 0.55 && Math.abs(run.x - r.x) < r.hw + CAR.hw * 0.8) { const sg = Math.sign(wasX - r.x) || 1; run.x = r.x + sg * (r.hw + CAR.hw * 0.8); run.vx = sg * 1.5; ev.push({ e: 'scrape' }); run.v *= 0.99; } } }       // into the side of a ramp

    /* ----- the tail ----- */
    if (down) {
      const hold = Math.abs(run.jx) > 0.72 && run.v > 13 && st.wheels > 1 && run.stun <= 0, sg = Math.sign(run.jx);
      if (hold && (run.drift === 0 || Math.sign(run.drift) === sg)) { run.drift += sg * dt; } else if (run.drift) { const d = Math.abs(run.drift); if (d > 0.75) { run.shove = Math.max(run.shove, Math.min(0.42, 0.12 + 0.14 * d) * run.kick); ev.push({ e: 'drift', d }); } run.drift = 0; }
      const to = Math.atan2(run.vx, Math.max(run.v, 9)) * 0.9 + run.jx * st.slide * clamp(run.v / 22, 0, 1) + (Math.abs(run.drift) > 0.3 ? sg * 0.20 : 0) + clamp(bend * run.v * 1.5, -0.2, 0.2), e = wrap(to - run.yaw), loose = run.oil > 0 ? 0.12 : icy ? 0.5 : 1;
      run.yr += (e * st.yk * loose - run.yr * st.yc * loose) * dt;
      // ruts and stones: random shoves, hardest on a bare frame
      run.bump -= dt; if (run.bump <= 0 && run.v > 4) { run.bump = 0.05 + run.R() * 0.16; const k = st.rough * clamp(run.v / 26, 0, 1.4) * (0.4 + 0.6 * load); run.yr += (run.R() - 0.5) * 7.5 * k; run.vy += run.R() * 2.3 * k; run.om += (run.R() - 0.5) * 2.6 * k; run.vx += (run.R() - 0.5) * 2.6 * k; }
    } else { run.drift = 0; const e = wrap(Math.atan2(run.vx, Math.max(run.v, 9)) * 0.8 - run.yaw); run.yr += (e * 5 - run.yr * 1.6) * dt; }
    run.yaw += run.yr * dt; run.slip = Math.abs(wrap(run.yaw));
    if (run.stun > 0) run.stun -= dt; if (run.oil > 0) run.oil -= dt; if (run.wet > 0) run.wet -= dt;

    run.s += run.v * dt; run.y += run.vy * dt;
    if (!down) {
      if (run.airT === 0 && run.tumble <= 0) { const gg = G * R.g * st.float, T = (2 * run.vy) / gg, max = R.g < 1 ? 3 : 2.1; if (T > max) run.vy = ((max + (T - max) * 0.30) * gg) / 2; }
      run.airT += dt; if (!run.air && run.airT > 0.05) { run.air = true; run.airS = run.s - run.v * run.airT; run.spin = 0; }
      const up = run.y - REST - track.ground(run.s, run.x); if (up > run.peak) run.peak = up; if (up < -1.2) { run.y = track.ground(run.s, run.x) + REST; run.vy = Math.max(run.vy, 0); }
      if (up < 0.30 && Math.abs(wrap(run.th)) > 1.35 && run.vy < 0 && run.tumble <= 0) { const off = wrap(run.th), hard = -run.vy; run.v *= 0.45; run.th = off; tumble(run, off > 0 ? TAU - off : -TAU - off, 7.5); ev.push({ e: 'crash', hard, v: run.v, roof: true }); }     // on the roof
    } else if (!run.air) run.airT = 0;

    /* ----- things on the track ----- */
    const items = track.items, low = run.y - REST;
    while (run.lo < items.length && items[run.lo].s < run.s - 14) run.lo++;
    for (let i = run.lo; i < items.length; i++) {
      const it = items[i], ds = it.s - run.s; if (ds > 16) break; if (it.gone) continue; const dx = it.x - run.x;
      switch (it.t) {
        case 'coin': case 'big': case 'fuel': case 'rkt': {
          if (it.y === undefined || it.y === null) it.y = track.ground(it.s, it.x) + 0.95;
          const dy = it.y - (low + 0.95), cash = it.t === 'coin' || it.t === 'big', reach = cash ? st.reach : 1.5;
          if (Math.abs(ds) < 1.7 + reach * 0.45 && Math.abs(dx) < CAR.hw * 0.7 + reach && Math.abs(dy) < 1.2 + reach * 0.75) {
            it.gone = true;
            if (cash) { const n = it.t === 'big' ? 8 : 1; run.got += n; run.coins += n * pays * st.pay; ev.push({ e: it.t, it }); }
            else if (it.t === 'fuel') { run.bat += K.batGive; run.batMax = Math.max(run.batMax, run.bat); run.flatT *= 0.4; ev.push({ e: 'fuel', it }); }
            else { run.shots = Math.min(5, run.shots + 1); if (!st.thrust) st.thrust = 15; ev.push({ e: 'rkt', it }); }
          }
          break;
        }
        case 'pad': if (down && Math.abs(ds) < it.hl + 1 && Math.abs(dx) < it.hw + 0.7) { it.gone = true; run.shove = Math.max(run.shove, K.padT); ev.push({ e: 'pad', it }); } break;
        case 'mud': if (down && Math.abs(ds) < it.hl && Math.abs(dx) < it.hw * 0.86) { if (run.wet <= 0) ev.push({ e: it.pool ? 'splash' : 'mud', it }); run.wet = 0.09; run.soak = it.pool ? K.soak : 1; } break;
        case 'tramp': if (down && Math.abs(ds) < it.hl && Math.abs(dx) < it.hw + 0.4) { it.gone = true; run.vy = Math.max(run.vy, 0) + K.hop; ev.push({ e: 'tramp', it }); } break;
        case 'oil': if (down && Math.abs(ds) < it.hl && Math.abs(dx) < it.hw + 0.3 && run.oil <= 0.2) { if (run.oil <= 0) { ev.push({ e: 'oil', it }); run.yr += (run.R() < 0.5 ? -1 : 1) * (5 + st.slide * 6); } run.oil = 0.75; } break;
        case 'heavy': case 'light': {
          if (Math.abs(ds) > it.hl + CAR.hl || Math.abs(dx) > it.hw + CAR.hw - 0.15 || low - track.ground(it.s, it.x) > it.h - 0.25) break;
          it.gone = true;
          if (st.roller) { it.flat = true; run.smashed++; const pay = Math.round((it.t === 'heavy' ? 4 : 1.6 * Math.max(0.5, it.solid)) * pays * st.pay * st.smash); run.coins += pay; ev.push({ e: 'flatten', it, pay }); }
          else if (it.t === 'light') { run.smashed++; run.v *= 1 - st.dent * it.solid; run.yr += (dx > 0 ? -1 : 1) * st.slide * 3 * it.solid * (0.25 + 0.75 * st.push); const pay = Math.round(1.6 * Math.max(0.5, it.solid) * pays * st.pay * st.smash); run.coins += pay; ev.push({ e: 'smash', it, pay }); }
          else {
            run.knocks++; const square = clamp(1.25 - Math.abs(dx) / (it.hw + CAR.hw), 0.45, 1), was = run.v, off = dx > 0 ? -1 : 1, p = st.push; run.v *= 1 - st.hit * square; run.stun = 0.25 * p; run.drift = 0;
            const over = was > 20 && square > 0.72 && st.hit > 0.22 && down;                    // hit it square and fast: over the top
            ev.push({ e: 'knock', it, v: was, over });
            run.vx = p < 1 ? lerp(run.vx, off * (3 + was * 0.10), p) : off * (3 + was * 0.10); run.yr += off * (4 + st.slide * 16) * square * p; if (over) { run.overs++; run.vx *= 0.4; tumble(run, -TAU - wrap(run.th), 7.5 + was * 0.03); run.s += 0.2; }
          }
          break;
        }
        case 'door': if (ds <= 0) { it.gone = true; run.room = it.room; st.top = Math.max(st.top, run.free); ev.push({ e: 'room', room: it.room }); } break;
      }
    }

    if (run.goal && !run.won && run.s >= run.goal) { run.won = true; run.wonAt = run.t; run.shots = 0; run.flatT = 0; ev.push({ e: 'won', v: run.v }); }
    if (!run.passedLast && run.s > run.last) { run.passedLast = true; if (run.last < run.best - 5) ev.push({ e: 'last' }); }
    if (!run.passedBest && run.s > run.best) { run.passedBest = true; ev.push({ e: 'best' }); }

    /* ----- stopping ----- */
    if (down && run.bat <= 0 && run.burn <= 0) {
      if (run.v < 6 && run.shots > 0 && !run.won) fire(run);          // never waste a rocket
      else if (run.v < 0.7) { run.idle += dt; if (run.idle > 0.35) finish(run); }
    } else run.idle = 0;
  }

  function finish(run) {
    run.done = true; run.v = run.vx = run.om = run.yr = 0; run.dist = Math.max(0, Math.floor(run.goal ? Math.min(run.s, run.goal) : run.s)); run.picked = Math.round(run.coins);
    run.bonus = Math.round(run.dist * K.dist * run.st.pay * (0.6 + 0.4 * payOf(run.track.map, run.room))); run.events.push({ e: 'stop' });
  }

  /* ---------- goals: one at a time, always something to aim for ---------- */
  // Set from a running average of his own recent runs, so each is a small stretch, never a wall.
  function recent(save, run) {
    const now = { got: run.got, smash: run.smashed, air: run.airSum, jump: run.bigAirS, dist: run.dist }, was = save.avg;
    save.avg = {}; for (const k in now) save.avg[k] = was ? was[k] * 0.5 + now[k] * 0.5 : now[k];
  }
  function newGoal(save, R) {
    R = R || Math.random; const n = save.goals || 0, A = save.avg || { got: 8, smash: 1, air: 1, jump: 14, dist: 60 };
    if (n === 0) return { t: 'dist', n: 20, pay: 14 };           // the first one is a gift: enough for a pair of wheels
    if (n === 1) return { t: 'dist', n: 75, pay: 12 };
    if (n === 3) return { t: 'flip', n: 1, pay: 40 };
    const kinds = ['coins', 'air', 'jump', 'coins', 'perfect', 'flip', 'smash'], t = kinds[(n * 2 + ((R() * 3) | 0)) % kinds.length];
    const round = (v, s) => Math.max(s, Math.round(v / s) * s), fine = (v) => (v < 100 ? 5 : v < 1000 ? 10 : 50), goal = { t, n: 1 };
    if (t === 'coins') goal.n = round(A.got * 1.02, 5); if (t === 'smash') goal.n = Math.max(1, Math.floor(A.smash * 0.9)); if (t === 'air') goal.n = Math.max(1, Math.floor(A.air));
    if (t === 'jump') goal.n = Math.max(15, Math.floor((A.jump * 1.02) / 5) * 5); if (t === 'dist') goal.n = round(A.dist * 1.02, fine(A.dist)); if (t === 'flip') goal.n = A.air > 5 ? 2 : 1;
    const pay = 6 + A.dist * 0.16 * (0.6 + 0.4 * ROOMS[roomAt(A.dist)].pay) * stats(save.up).pay; goal.pay = round(pay, pay < 40 ? 1 : fine(pay)); return goal;
  }
  function goalText(g) {
    return {
      coins: `Get ${g.n.toLocaleString('en-GB')} coins in a run`, smash: g.n > 1 ? `Smash ${g.n} things in a run` : 'Smash something in a run', air: `Spend ${g.n} second${g.n === 1 ? '' : 's'} in the air`, jump: `Land a ${g.n} m jump`,
      dist: `Go past ${g.n.toLocaleString('en-GB')} m`, perfect: 'Get a perfect launch', flip: g.n > 1 ? `Land ${g.n} flips in a run` : 'Land a flip',
    }[g.t];
  }
  const goalMet = (g, run) => ({ coins: run.got >= g.n, smash: run.smashed >= g.n, air: run.airSum >= g.n, jump: run.bigAirS >= g.n, dist: run.dist > g.n, perfect: run.perfect, flip: run.flips >= g.n }[g.t]);

  return { DT, K, G, FLAT, RIM, CAR, REST, PULL, AX, HOME, HOUSE, GARDEN, BEDS, bedOf, TURNS, TURN, walk, ROOMS, ROAD, LEVELS, MORE, TRIO, PADS, PAYS, payOf, placeOf, leftHere, windFor, level, kitchen, prize, wantCoins, mayHit, hitsOf, starsOf, pickMap, UPS, UP_IDS, MAX_LEVEL, CURVE, bends, rise, clamp, lerp, ease, wrap, rng, roomAt, tierOf, cost, locked, stats, makeTrack, newRun, step, fire, finish, recent, newGoal, goalText, goalMet };
});
