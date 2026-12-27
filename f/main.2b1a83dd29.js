/* Long Shot 2: the game itself. Camera, thumb, launch, run, results, and bolting things on. */
(function () {
  'use strict';
  if (window.LongShotStop) return;      // a file is missing, and the page is about to open again (index.html)
  const T = window.THREE, LS = window.LS, Sim = window.Sim, K = LS.Looks, { clamp, lerp, ease, wrap, UPS, UP_IDS, ROOMS, GARDEN, HOME, PULL, REST, tierOf, goldOf, cost, locked } = Sim, MPH = 2.237;
  const $ = (q) => document.querySelector(q), canvas = $('#view'), KEY = 'long-shot-2', SHELF = 'long-shot-2-copies', calm = matchMedia('(prefers-reduced-motion: reduce)').matches, rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- save ---------- */
  const fresh = () => ({ v: 1, coins: 0, up: {}, paint: 0, plate: 'DAD 1', name: '', best: 0, last: 0, runs: 0, goals: 0, goal: null, sound: true, buzz: true, gfx: 'auto', side: 'right', seen: {}, dpr: 0, gen: 0,
    lvl: 1, map: { k: 'level', n: 1 }, far: 0, near: 0, tries: 0, star: [], rnd: 0, kit: 0, hrnd: 0, hkit: 0, wear: K.fresh(), own: {}, show: {}, box: [0, 0, 0], gifts: 0 });      // kit: how far round the kitchen he has got this time. lvl: the level he is on. near: how far he has got on it. star: three bits a level. rnd: kitchens finished. box: chests waiting to be opened. gifts: chests his stars have earned him. show: the look he has picked for a part he has bolted on, when it is not the newest (0 hides it)
  // A save from before there were levels gets everything it is missing, and keeps everything it had.
  // The kitchen used to be one worktop, 360 m of it. It goes all the way round and out down the garden now, so goes at it start afresh. The paper crown from the old one is still his.
  const mend = (s) => { const old = (s.rnd | 0) > 0 && s.kit === undefined; s = Object.assign(fresh(), s); s.far = Math.max(s.far | 0, s.best | 0); s.wear = Object.assign(K.fresh(), s.wear); s.own = s.own || {}; s.show = Object.assign({}, s.show); s.suit = Object.assign({}, s.suit); s.extra = Object.assign({}, s.extra); s.name = LS.called(s.name); if (!s.map || !s.map.k) s.map = { k: 'level', n: 1 }; if (!Array.isArray(s.box)) s.box = [0, 0, 0]; if (!Array.isArray(s.star)) s.star = []; if (old) { const i = K.HAT.findIndex((q) => q.id === 'paper'); if (!K.has('hat', i, s)) K.give('hat', i, s); s.rnd = 0; if (s.map.k === 'kitchen') s.map = { k: 'kitchen', n: 1 }; }
    const his_ = K.mine(s.wear.man | 0); if (his_ >= 0 && !s.ride && !s.seen.m3) { const ride = { all: s.wear.car | 0 }; s = Object.assign(K.swap(his_, s), { ride }); } return s; };      // whoever has already got somebody at the wheel who has a car of his own now: he is in it, the once
  let save = fresh();
  const stored = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; } };      // nothing yet, or storage is off
  const take = () => { const s = stored(); if (s) save = mend(s); if (save.owed) { save.coins += save.owed; save.owed = 0; } };      // owed: the game was closed before the last run's coins were collected
  take();
  const newer = (a, b) => ((a.gen | 0) - (b.gen | 0) || a.runs - b.runs) > 0;      // gen goes up each time he loads a copy or starts over
  const keep = () => { const s = stored(); if (s && newer(s, save)) return; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage is off: the game still plays */ } };      // a second window left open must not undo newer progress
  // Copies he has asked for, and one made for him whenever something is about to be replaced. Newest first: four of his, two of ours.
  const copies = () => { try { const a = JSON.parse(localStorage.getItem(SHELF)); return Array.isArray(a) ? a.filter((q) => q && q.s && q.s.v === 1) : []; } catch (e) { return []; } };
  const mark = (s) => JSON.stringify([s.coins, s.best, s.runs, s.goals, s.paint, s.plate, s.lvl | 0, s.rnd | 0, s.kit | 0, s.own, s.wear, s.show || {}, s.extra || {}, s.suit || {}, UP_IDS.map((i) => s.up[i] | 0)]);
  function shelve(why) {
    const q = { at: Date.now(), why, s: JSON.parse(JSON.stringify(save)) }, n = [0, 0], all = [q, ...copies().filter((c) => !(c.why === why && mark(c.s) === mark(save)))].filter((c) => ++n[+(c.why !== 'save')] <= (c.why === 'save' ? 4 : 2));
    try { localStorage.setItem(SHELF, JSON.stringify(all)); q.kept = true; } catch (e) { q.kept = false; } return q;
  }
  if (!save.goal) save.goal = Sim.newGoal(save);

  /* ---------- picture ---------- */
  const low = (LS.lite = save.gfx === 'low'); if (window.LIGHT === 'pick') LS.setLook(save.light || window.LOOK || 'ahead');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = T.CustomToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.info.autoReset = true;
  LS.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 0.4, 1200), sound = LS.Sound(), U = LS.U;
  let world, car, sling, chest, trips, fx, ui, roam, moon = null, yard = null, race = { on: false }, W = 1, H = 1, shape = 'tall', dpr = 1;

  /* ---------- state ---------- */
  // What shows on the car: the newest of every part he has bought, unless he has picked an older one or hidden it. It drives the same whatever it looks like, and sounds it too.
  const rigged = {}; let peek = '';      // peek: a part just bought for a car he keeps as it comes. It is seen going on, and then it is out of sight again
  const partOf = (id, s) => { const up = save.up[id] | 0, t = tierOf(id, up), rich = goldOf(up) > 0; return peek === id ? [t, rich] : K.partOf(s || dressed(), id, t, UPS[id].at.length, rich); }, shows = (id) => partOf(id)[0];
  // Past level 20 a part turns solid gold, and that is one more look for it: gilt says whether it shows, lookNo and newest count it as the one after the last part. lookNo is 0 for whatever is not on the car, or is the car's own.
  const gilt = (id) => partOf(id)[1], left = (id) => id !== 'sling' && peek !== id && K.plain(dressed()) && K.extras(dressed())[id] === undefined, lookNo = (id) => (left(id) ? 0 : shows(id) + (gilt(id) ? 1 : 0)), newest = (id) => tierOf(id, save.up[id] | 0) + (goldOf(save.up[id]) ? 1 : 0);
  function fit(s) { let look = {}, gold = {}; for (const id of UP_IDS) { rigged[id] = tierOf(id, race.on ? Sim.RACER[id] | 0 : save.up[id] | 0); [look[id], gold[id]] = partOf(id, s); } if (race.on) { look = race.looksOf(save); gold = race.goldsOf(save); }      /* in a race every car is as strong as the next, and shows whatever is the better of the two */ car.build(s, look, gold); hull = null;
    if (!K.plain(s)) rigged.wheels = Math.max(rigged.wheels, car.feet()); else { rigged.wheels = Math.max(rigged.wheels, 4); if (look.body < 6) rigged.body = Math.min(rigged.body, 5); } }      // whatever he has got to himself, a car with wheels on sounds as if it has, and one with no roller on it does not rumble
  let mode = 'load', run = null, view = null, track = null, seed = 1, prev = null, acc = 0, slow = 1, slowT = 0, shake = 0, paused = false, clock = 0, tMode = 0, late = 0, mood = '';
  const eye = LS.Orbit(), fingers = new Map();      // eye: the camera that goes round one part of the car. fingers: every finger on the picture
  let hull = null, hullR = 0, hullAt = '';      // the corners of the car on the start line, and how far off to stand for all of them to be in the picture
  let trial = null, spin = 0, spinV = 0, spinT = 9, part = null, chute = false, sparkT = 0, bangs = 0, rough = 1;      // trial: what he is trying on in the garage
  let pull = 0, pullTo = 0, swingT = 0, grab = null, aim = 0, needle = 0, lastNotch = 0, showing = null, over = null, wasGreen = false, flipN = 0;
  const keys = {}, info = { ms: 16, n: 0, sum: 0, cut: 0 }, buzz = (p) => LS.buzz(save.buzz, p);

  function setMode(m) { mode = m; tMode = 0; ui.mode(m); if (m !== 'run') ui.stick(null); if (world && m !== 'over') world.clear(m === 'home' || m === 'show'); if (yard) yard.show(m !== 'trip'); }      // nothing between him and the camera on the start line
  const long = () => track.map.id === 'road', done = (m) => (m.k === 'level' ? m.n < save.lvl : m.k === 'kitchen' ? m.n <= save.rnd : m.k === 'cheese' ? save.orb > 0 : m.k === 'house' ? m.n <= save.hrnd : false);
  const lane = () => (race.on ? race.lane : 0), marksFor = () => (race.on ? { best: 0, last: 0 } : long() ? { best: save.best, last: save.last } : { best: 0, last: save.map.k === 'level' && save.map.n === save.lvl ? save.near : save.map.k === 'kitchen' ? save.kit : save.map.k === 'cheese' ? save.far2 | 0 : save.map.k === 'house' ? save.hkit : 0 });      // on a level: how far he has got so far, until he has done it
  const triesAt = () => (save.map.k === 'level' && save.map.n === save.lvl ? save.tries : 0);      // how many goes he has had at the level he is on
  function newTrack() { if (race.on) { seed = race.seed; return (track = Sim.makeTrack({ seed, st: Sim.stats(race.levels(save)), map: race.map })); } seed = (Math.random() * 1e9) | 0; track = Sim.makeTrack({ seed, st: Sim.stats(save.up), map: Sim.pickMap(save.map, triesAt()) }); return track; }
  // The first time in the kitchen he is shown round: up the garden, in through the back door, over the table and round the room to where he is sitting.
  const TOUR = 9; let tour = 0; const endTour = () => { tour = 0; cut = true; ui.app.classList.remove('tour'); coach(); setTimeout(moments, 600); };
  function showRound() { const up = track.map.id === 'cheese', t = up ? 'cheese' : track.map.inn ? 'toured' : 'flown'; if ((!up && track.map.id !== 'kitchen' && !track.map.inn) || (save.seen[t] | 0) > (up ? 1 : 0)) return; save.seen[t] = up ? 2 : 1; keep(); if (calm) return; tour = up ? LS.FAR_TOUR : TOUR; ui.app.classList.add('tour'); ui.hint(''); sound.play('tour'); }
  function park() {                                    // back on the start line
    if (save.map.k === 'cheese' && !LS.farReady) save.map = { k: 'level', n: save.lvl }; newTrack(); const F = marksFor(); chute = false; sparkT = 0; const x0 = lane(); run = Sim.newRun({ levels: race.on ? race.levels(save) : save.up, seed, track, power: 0.05, best: F.best, last: F.last, lane: x0 }); run.s = 0; run.y = track.ground(0, x0) + REST; view = Object.create(run); view.s = view.v = view.th = view.yaw = 0; view.x = x0; view.y = run.y; prev = null; mood = '';
    world.set(track, seed, F); if (yard) yard.set(save); fx.clear(); fit(save); car.settle(); car.snap(); sling.build(shows('sling'), gilt('sling')); sling.show(!race.on); if (race.on) race.park(track); ui.app.classList.toggle('racing', race.on); ui.way(track, F); ui.idle(long() ? save.best : 0); pull = pullTo = 0; aim = 0; over = null; slow = 1; slowT = 0; cut = true; flipN = 0;
  }
  function goHome() { if (race.on) { race.stop(); hold = null; } if (tour > 0) { tour = 0; ui.app.classList.remove('tour'); } park(); setMode('home'); ui.home(save); coach(); stockUp(); if (standIn()) men(); }
  // There are a great many things in the kitchen and the garden. They are unpacked a few at a time while he is standing still, so nothing stutters on the way.
  let stocked = '';
  async function stockUp() {
    if (stocked === track.map.id || !world.indoors) return; stocked = track.map.id; const l = world.stock().reverse(), nap = (t) => new Promise((r) => setTimeout(r, t));
    while (l.length) { if (tour > 0 || !/home|ready|over/.test(mode)) { await nap(400); continue; } const t = performance.now(); while (l.length && performance.now() - t < 4) LS.model(l.pop()); await nap(24); }
  }
  const his = (a, b) => (car && car.man.who ? b : a);      // what is said about Dad, and what is said when it is one of the others
  const can = (id) => !locked(id, save) && save.coins >= cost(id, save.up[id] | 0);
  const GATES = LS.Looks.YARD.findIndex((q) => q.id === 'gates');
  function coach() {
    ui.app.classList.toggle('first', save.runs === 0); ui.app.classList.toggle('gated', LS.Looks.out(GATES, save)); if (mode === 'ready' && race.on) { ui.hint('pull', race.t < 0 ? 'Pull back and hold. Let go on Go' : 'Pull back and let go'); return; } if (mode === 'ready') { ui.hint('pull', save.runs === 0 ? his('Drag him back, then let go', 'Drag back, then let go') : save.runs < 3 ? 'Pull further, go faster' : his('Pull him back', 'Pull back')); return; }
    if (mode !== 'home') return; if (save.runs > 0 && UP_IDS.some(can) && Object.keys(save.up).length === 0) ui.hint('tap', 'Tap a part to bolt it on'); else ui.hint('');
  }
  // Play puts the camera behind him, and only then can he be pulled back. Back, or the phone's own back, goes to the start screen again.
  function play() { if (mode !== 'home' || ui.open || ui.told() || tour > 0) return; clearTimeout(late); sound.play('whoosh'); buzz(15); fingers.clear(); setMode('ready'); arm(); coach(); }
  function toStart() { fingers.clear(); grab = null; pullTo = 0; setMode('home'); ui.home(save); coach(); }
  function back() { if (race.on) return; if (mode === 'ready') { sound.play('tap'); toStart(); } else if (mode === 'roam' && !rv.out) { rv.out = true; sound.play('whoosh'); clearTimeout(late); ui.hint(''); ui.stick(null); fingers.clear(); rv.jx = rv.jy = rv.push = 0; ui.wipe(() => { rv.out = false; if (mode !== 'roam') return; cut = true; toStart(); }); } }

  /* ---------- a look round the kitchen without the car ---------- */
  const rv = { jx: 0, jy: 0, push: 0, out: false }, thumb = matchMedia('(pointer: coarse)').matches;
  function lookRound() {
    if (mode !== 'home' || ui.open || ui.told() || tour > 0 || !world.indoors) return; clearTimeout(late); sound.play('whoosh'); fingers.clear(); rv.jx = rv.jy = rv.push = 0; roam.start(cam); setMode('roam'); arm();
    ui.hint('tap', thumb ? 'Left thumb to move, right thumb to look' : 'Drag to look. W, A, S and D to move'); late = setTimeout(() => { if (mode === 'roam') ui.hint(''); }, 5500);
  }

  /* ---------- pictures of parts for the buttons ---------- */
  const pics = {}, stage = new T.Scene(), stCam = new T.PerspectiveCamera(26, 1, 0.1, 100), SZ = 192, O = [0, 0, 0];
  const PART = {
    sling: (n) => [['sling_' + n, O]], wheels: (n) => [[n === 1 ? 'barrow' : n === 2 ? 'pramwheel' : 'wheel_' + (n - 2), O]], body: (n) => [[['armchair', O]], [['bumpers', O]], [['nosebits', O]], [['doors', O]], [['hotrod', O]], [['roller', [0, 0.68, -3.02]], ['yoke', O]]][n - 1],
    coins: (n) => [[['mag1', O]], [['scoop', O]], [['mag2', O]], [['bigcoin', O]]][n - 1], engine: (n) => [[['mower', O]], [['v8', O]], [['v8b', O], ['eng2', [0, 1.12, -1.28]]], [['eng2', O], ['zoomies', O]], [['jet', O], ['fan', [0, 0.52, -0.2]]]][n - 1],
    fuel: (n) => [[n === 1 ? 'fuelcan' : n === 2 ? 'drums' : 'bat' + n, O]], wings: (n) => [[n === 1 ? 'plankwing' : n === 4 ? 'jetwing' : 'wing' + n, O]], rocket: (n) => [['rkt' + n, O]],
  };
  const AIM = { sling: [0.35, 0.3, 1], engine: [0.9, 0.5, -1], fuel: [1, 0.3, -0.6], wheels: [1, 0.22, -0.62], wings: [0.75, 0.5, 1], rocket: [0.9, 0.45, 0.85], coins: [0.7, 0.5, -1], body: [0.85, 0.45, -1], car: [0.95, 0.42, -0.85], hat: [0.75, 0.35, -0.9], top: [-0.45, 0.25, 1], bump: [1, 0.5, -1], finish: [0.75, 0.52, -1], deco: [1, 0.50, -0.62], chest: [-0.45, 0.5, -1] };
  // Things he can wear, for the garage: the model, what colour and finish to show it in, and which sticker.
  const WORN = { car: (q) => (q.id ? 'shell_' + q.id : 'hotrod'), hat: (q) => 'hat_' + q.id, top: (q) => 'top_' + q.id, bump: (q) => 'bmp_' + q.id, finish: () => 'shell_saloon', deco: () => 'shell_saloon' }, CLOSE = { finish: 0.60, deco: 0.72 };
  const ALSO = { m3: [['shell_m3top', O], ...[1, -1].flatMap((s) => [-1.25, 1.25].map((z) => ['wheel_m3', [s * 0.905, 0.385, z], s]))] };      // what else belongs in the picture of it. The last number: 1, or -1 for the other way round
  const canPic = (kind, i) => kind === 'style' || kind === 'boost' || kind === 'glow' || (kind === 'chest' ? LS.has('chest' + (i + 1)) : !!WORN[kind] && LS.has(WORN[kind](K.KIND[kind][i])));
  function pic(key) {
    if (pics[key]) return pics[key]; if (/^(style|boost|glow):/.test(key)) return (pics[key] = LS.Styles.card(key)); if (/^yard:/.test(key)) return yard.pic(+key.slice(5));
    const [id, n_, p] = key.split(':'), rich = !!UPS[id] && +n_ > UPS[id].at.length, n = rich ? String(+n_ - 1) : n_, worn = WORN[id] && id !== 'wear', g = new T.Group(), box = new T.Box3(), look = worn ? K.KIND[id][+n] : null, list = worn ? [[WORN[id](look), O], ...(id === 'car' ? [...(LS.has('lid_' + look.id) ? [['lid_' + look.id, O]] : []), ...(ALSO[look.id] || [])] : [])] : id === 'chest' ? [['chest' + (+n + 1), O], ['chestlid' + (+n + 1), LS.CHEST_LID[+n]]] : rich && id === 'coins' ? PART.coins(3) : PART[id](+n), mat = id === 'chest' ? world.itemMat : worn && id !== 'hat' && id !== 'top' ? car.skin : id === 'sling' || (id === 'fuel' && n === '1') ? world.itemMat : id === 'coins' && n === '4' && !rich ? world.goldMat : car.mat, tri = [];
    for (const [m, at, sx] of list) { const geo = rich ? LS.gilded(m) : LS.model(m), o = new T.Mesh(geo, mat); o.position.set(...at); if (sx) o.scale.x = sx; g.add(o); let { lo, hi } = geo.userData; if (m === 'hat_bowl' && LS.bowl) { o.add(LS.bowl()); lo = [Math.min(lo[0], -0.4), lo[1], Math.min(lo[2], -0.45)]; hi = [Math.max(hi[0], 0.4), Math.max(hi[1], 0.76), Math.max(hi[2], 0.34)]; } for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], id === 'bump' ? lo[2] + 0.5 : hi[2]]) { const v = new T.Vector3(x, y, z).add(o.position); box.expandByPoint(v); tri.push(v); } }
    const own_ = id === 'car' && look.stock; if (own_ && own_.style) return (pics[key] = LS.Styles.portrait(own_.style, own_, WORN.car(look)));      // a drawn car has its picture drawn too
    const Q = own_ || LS.PAINTS[+p || 0], hold = ['uPaint', 'uPaint2', 'uFinish', 'uBend', 'uFloor', 'uMuddy', 'uCv', 'uS0', 'uPix', 'uFog', 'uShine', 'uDecoOn', 'uPane', 'uAmp', 'uBolt', 'uVolt', 'uCoat'], was = hold.map((k) => (U[k].value.clone ? U[k].value.clone() : U[k].value)); U.uPaint.value.set(Q.a); U.uPaint2.value.set(Q.b); U.uFinish.value.set(Q.r === undefined ? 0.5 : Q.r, Q.m || 0, 0, 0.36); U.uShine.value.set(0, 0, 0, 0); U.uDecoOn.value = 0; U.uPane.value = 0; U.uAmp.value.set(0, 0); LS.Volt.set(U, (own_ && own_.volt) || ''); U.uCoat.value = 0; U.uVolt.value.set(3.0, 0, 0, 0); if (id === 'finish') LS.dress(Q, look, 0, 0.36); else if (own_ && own_.volt) LS.dress(own_, own_, 0, 0); else if (worn) U.uFinish.value.w = 0.16; if (id === 'deco') LS.sticker(look.id, Q); U.uBend.value = 0; U.uCv.value.set(0, 0); U.uS0.value = -1e6; U.uFloor.value = -50; U.uMuddy.value = 0; U.uPix.value = 0.0024;
    const mid = box.getCenter(new T.Vector3()), d = new T.Vector3(...AIM[id]).normalize(); stCam.position.copy(mid).addScaledVector(d, 10); stCam.lookAt(mid); stCam.updateMatrixWorld(); let D = 1; const q = stCam.matrixWorldInverse, tn = Math.tan((13 * Math.PI) / 180); for (const v of tri) { const u = v.clone().applyMatrix4(q); D = Math.max(D, Math.max(Math.abs(u.x), Math.abs(u.y)) / tn + u.z + 10); }
    D *= 0.96 * (CLOSE[id] || 1); if (CLOSE[id]) { mid.z -= id === 'finish' ? 0.75 : 0.45; mid.y += 0.05; } stCam.position.copy(mid).addScaledVector(d, D); stCam.lookAt(mid); stCam.updateMatrixWorld(); stage.add(g);
    if (!stage.userData.lit) { stage.userData.lit = true; const k = new T.DirectionalLight('#FFD9A8', 4.6), f = new T.HemisphereLight('#D9DEE6', '#8A6A48', 2.0); k.position.set(-3, 6, 4); const b = new T.DirectionalLight('#FFF0DC', 2.4); b.position.set(4, 3, -5); stage.add(k, f, b); stage.environment = world.envs.dusk; stage.environmentIntensity = 1.1; }
    const cs = [0, 1].map((w) => { renderer.setClearColor(w ? '#ffffff' : '#000000', 1); renderer.setViewport(0, 0, SZ / dpr, SZ / dpr); renderer.setScissor(0, 0, SZ / dpr, SZ / dpr); renderer.setScissorTest(true); renderer.render(stage, stCam); const c = LS.canvas(SZ, SZ, () => {}), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, canvas.height - SZ, SZ, SZ, 0, 0, SZ, SZ); return x.getImageData(0, 0, SZ, SZ); });
    const A = cs[0].data, B = cs[1].data; for (let i = 0; i < A.length; i += 4) { const a = 255 - Math.max(0, Math.max(B[i] - A[i], B[i + 1] - A[i + 1], B[i + 2] - A[i + 2])); const k = a > 0 ? 255 / a : 0; A[i] = Math.min(255, A[i] * k); A[i + 1] = Math.min(255, A[i + 1] * k); A[i + 2] = Math.min(255, A[i + 2] * k); A[i + 3] = a; }
    const out = LS.canvas(SZ, SZ, () => {}); out.getContext('2d').putImageData(cs[0], 0, 0); stage.remove(g); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.setClearColor('#000', 1);
    hold.forEach((k, i) => { if (U[k].value && U[k].value.copy) U[k].value.copy(was[i]); else U[k].value = was[i]; }); if (id === 'deco') car.paint(dressed()); return (pics[key] = out);
  }

  /* ---------- buying ---------- */
  function no(tile, text) { sound.play('no'); tile.classList.remove('shake'); void tile.offsetWidth; tile.classList.add('shake'); if (!text) return; ui.hint('tap', text); clearTimeout(late); late = setTimeout(() => { if (mode === 'home') ui.hint(''); }, 1900); }
  function buy(id, tile) {
    if (mode !== 'home') return; const why = locked(id, save); if (why) { no(tile, why); return; }
    const lv = save.up[id] | 0, price = cost(id, lv); if (save.coins < price) { no(tile, `${ui.num(price - save.coins)} more coins for that`); return; }
    save.coins -= price; save.up[id] = lv + 1; keep(); buzz(18); const t = tierOf(id, lv + 1), turned = goldOf(lv + 1) === 1; ui.hint(''); if (t > tierOf(id, lv) || turned) { delete save.show[id]; if (K.plain(save) && id !== 'sling') { if (left(id)) peek = id; else K.add(save, id, turned ? t + 1 : t); } keep(); unlock(id, turned ? t + 1 : t); return; }
    sound.play('buy'); tile.classList.remove('nice'); void tile.offsetWidth; tile.classList.add('nice'); car.kick(1.5); const p = spotOf(id); fx.sparks(p.x, p.y, p.z, 14, '#FFB23A', 7); fx.puff(p.x, p.y, p.z, 0, 0, 0, 0.3, 1.4, 3.4, '#FFE0A0', 0.6, 1); ui.home(save);
  }
  const H0 = () => track.height(0);                      // how high the start line is: the worktop in the kitchen is a long way up
  const spotOf = (id) => (id === 'sling' ? sling.spot() : car.spot({ engine: shows('engine') >= 5 ? 'deck' : 'bay', fuel: [0.9, 0.85, 0], wheels: 'wheel', body: 'seat', wings: 'deck', rocket: 'hoop', coins: 'nose' }[id]));
  const LOOKS = { sling: [[0.10, 0.34, 1], 23, [0, 2.6, 0]], engine: [[-0.85, 0.55, -1], 7, 'bay'], fuel: [[-1, 0.4, -0.5], 6.4, [-0.6, 0.8, 0]], wheels: [[-1, 0.26, -0.62], 8, [0, 0.6, 0]], body: [[-0.8, 0.42, -1], 8.2, [0, 0.9, 0]], wings: [[-0.72, 0.45, 1], 9, 'deck'], rocket: [[-0.9, 0.4, 0.95], 8, 'hoop'], coins: [[-0.62, 0.36, -1], 7.4, 'nose'] };
  const partName = (id, t) => UPS[id].parts[t - 1] || (id === 'coins' ? 'Twenty-four carat' : 'Solid gold');
  function unlock(id, no_) {                               // the new part flies in and gets bolted on. One past the last of them is the same part again, in solid gold
    const t = Math.min(no_, UPS[id].at.length);
    setMode('show'); const old = id === 'sling' ? [] : (car.parts()[id] || []).slice(), at = spotOf(id); if (old.length || id === 'sling') fx.dust(at.x, at.y - 0.4, at.z, 10, 5);
    if (id === 'sling') sling.build(t, gilt(id)); else fit(save); const L = id === 'engine' && t === 5 ? [[-0.8, 0.5, 1], 8, 'deck'] : id === 'wings' && t === 4 ? [[-0.5, 0.42, 1], 12, 'deck'] : id === 'body' && t === 6 ? [...LOOKS.body.slice(0, 2), 'nose'] : LOOKS[id];
    let set = id === 'sling' ? sling.rows : car.parts()[id]; if (id === 'wheels' && t === 2) set = set.filter((o) => o.userData.front); if (id === 'body' && t < 5) set = set.filter((o) => ({ 1: ['armchair'], 2: ['bumpers'], 3: ['nosebits', 'mudguard'], 4: ['doors'] }[t].includes(o.userData.name))); if (id === 'body' && t === 6) set = set.filter((o) => ['roller', 'yoke'].includes(o.userData.name)); if (id === 'body' && !set.length) set = car.parts().body || []; if (id === 'rocket' && t > 1) set = set.filter((o) => o.userData.name !== 'hoop'); { const all = set; set = set.filter((o) => !all.includes(o.parent)); }
    const objs = set.map((o, i) => { const out = id === 'sling' ? new T.Vector3(0, 16, 0) : id === 'wheels' && o.userData.sx ? new T.Vector3(o.userData.sx * 7, 1.4, 0) : id === 'fuel' ? new T.Vector3(0, 6, 0) : id === 'coins' ? new T.Vector3(0, 1.6, -8) : new T.Vector3(0, 7.5, 1.5); return { o, out, d: i * 0.05 }; });
    showing = { id, t, name: partName(id, no_), rich: no_ > t, L, objs, at: 0.5, hit: false, until: 2.9 }; world.clear(true); sling.hide(id !== 'sling'); sound.play('whoosh'); ui.hint(''); stepShow(0);
  }
  function stepShow() {
    const S = showing; if (!S) return; if (S.id === 'chest') { stepChest(); return; } if (S.id === 'yard') return; let left = 0;
    for (const p of S.objs) { const k = clamp((tMode - S.at - p.d) / 0.42, 0, 1), e = 1 - k * k * k; p.o.position.addScaledVector(p.out, e); if (S.id !== 'sling') p.o.rotation.z += e * 0.9; if (k < 1) left++; }
    if (!left && !S.hit) {
      S.hit = true; S.until = tMode + 1.9; sound.play('clunk'); setTimeout(() => sound.play('fanfare'), 520); buzz([40, 160, 12, 22, 12, 22, 12, 22, 12, 22, 30]); shake = 0.55; car.kick(3); const p = spotOf(S.id), ps = S.id === 'sling' ? [p, new T.Vector3(-p.x, p.y, p.z)] : S.id === 'wheels' ? [car.spot([1, 0.2, -1.25]), car.spot([1, 0.2, 1.25])] : [p];
      for (const q of ps) { fx.sparks(q.x, q.y, q.z, 40, '#FFB23A', S.id === 'sling' ? 17 : 12); fx.puff(q.x, q.y, q.z, 0, 0, 0, 0.32, 1.6, S.id === 'sling' ? 8 : 4.2, '#FFD890', 0.8, 1); } fx.dust(view.x, view.y - REST, 0, 16, S.id === 'sling' ? 9 : 6, 0, 1.2);
      if (S.rich) { sound.play('jackpot'); for (const q of ps) fx.sparks(q.x, q.y + 0.4, q.z, 70, '#FFE07A', S.id === 'sling' ? 20 : 14); } ui.reveal(UPS[S.id].name, S.name);
    }
  }
  function endShow() { if (!showing) return; const was = peek, at = was && spotOf(was); peek = ''; showing = null; eye.on = false; world.space(0); fingers.clear(); ui.found(false); chest.hide(); world.clear(false); sling.hide(false); ui.reveal(); setMode('home'); ui.home(save); coach();
    if (was) { fit(save); fx.puff(at.x, at.y, at.z, 0, 0, 0, 0.3, 1.4, 5, '#FFE3B0', 0.55, 1); fx.dust(0, H0() + 0.4, 0, 12, 6, 0, 1.1); car.kick(1.2); sound.play('hat'); clearTimeout(late); ui.hint('tap', 'Fitted, just out of sight'); late = setTimeout(() => { if (mode === 'home') coach(); }, 4200); } }

  /* ---------- launch ---------- */
  const GREEN = [0.78, 0.93];
  function release() {
    if (mode !== 'pull') return; grab = null; const back = Math.max(pull, pullTo); if (back < 0.12) { pullTo = 0; setMode('ready'); coach(); return; }
    if (race.on && race.t < 0) { pullTo = 0; setMode('ready'); coach(); ui.say('Too soon', 'small'); sound.play('no'); buzz(40); return; }      // the catch is still on
    const perfect = pull > 0.94 && needle >= GREEN[0] && needle <= GREEN[1], pw = clamp(back, 0.05, 1);     // where his finger got to: the car trails it a little
    const F = marksFor(); run = Sim.newRun({ levels: race.on ? race.levels(save) : save.up, seed, track, power: pw, aim: race.on ? 0 : aim, perfect, best: F.best, last: F.last, lane: lane() }); if (race.on) { race.endless(run); run.seat = race.me.i; } run.x = view.x; view = Object.create(run); prev = { s: run.s, x: run.x, y: run.y, th: 0, yaw: 0 }; Object.assign(view, prev); acc = 0; flipN = 0;
    sound.play('launch', 0.45 + 0.55 * pw, sling.tier()); if (perfect) { sound.play('perfect'); ui.say('Perfect launch', 'gold'); } buzz(perfect ? [30, 30, 60] : 40); shake = 0.35 + pw * 0.4; car.man.shock(0.5 + pw * 0.6); save.runs++; setMode('run'); arm(); if (save.runs <= 2) ui.hint('steer', 'Hold and slide to steer');
  }
  // On many phones sliding in from the edge means "back". So during a run the first back does nothing
  // and a second straight after it pauses. On the start line back works as normal.
  let guard = false, backAt = -9999;
  const arm = () => { if (!guard) try { history.pushState({ longShot: 1 }, ''); guard = true; } catch (e) { /* not allowed here */ } };
  addEventListener('popstate', () => { guard = false; const n = performance.now(); if (LS.Selfie && LS.Selfie.on) { LS.Selfie.back(); if (LS.Selfie.on) arm(); return; } if (mode === 'run' && !paused) { if (n - backAt < 1500) pause(); backAt = n; arm(); } else if (ui.open) ui.closeSheet(); else back(); });
  function fire() { if (mode === 'run' && !paused && Sim.fire(run)) { save.seen.rocket = 1; buzz(60); } }

  /* ---------- the thumb ---------- */
  // Wherever he presses becomes the middle of the stick. Slide past the rim and the stick comes with him, so turning back is instant.
  const STICK = 54, at = (e) => [e.clientX, e.clientY], dead = (v) => { const a = Math.abs(v); return a < 0.10 ? 0 : Math.sign(v) * Math.min(1, (a - 0.10) / 0.80); };
  function stick(x, y) { let dx = x - grab.x, dy = y - grab.y; const d = Math.hypot(dx, dy); if (d > STICK) { grab.x += dx * (1 - STICK / d); grab.y += dy * (1 - STICK / d); dx *= STICK / d; dy *= STICK / d; } run.jx = dead(dx / STICK); run.jy = dead(dy / STICK); ui.stick(grab.x, grab.y, dx, dy, run.air); }
  canvas.addEventListener('pointerdown', (e) => {
    if (tour > 0) { endTour(); return; }
    sound.wake(); if (paused) return; const [x, y] = at(e); if (yard.tap()) return; if (ui.open && ui.open !== 'garage' && ui.open !== 'yard') { ui.closeSheet(); return; }
    if (eye.on || mode === 'home' || mode === 'roam') {      // turning something round, or looking about
      const f = { x, y, t: performance.now(), stick: mode === 'roam' && e.pointerType !== 'mouse' && x < W * 0.46 && ![...fingers.values()].some((q) => q.stick) }; fingers.set(e.pointerId, f); eye.rest(); spinV = 0; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* already gone */ } if (f.stick) ui.stick(x, y, 0, 0, false); return;
    }
    if (mode === 'show') { if (showing && showing.hit && tMode > showing.until - 1.3) endShow(); return; }
    if (mode === 'ready' && !grab) { grab = { id: e.pointerId, x, y }; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* already gone */ } }
    else if (mode === 'run' && !grab) { grab = { id: e.pointerId, x, y }; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* already gone */ } stick(x, y); if (save.runs <= 2) ui.hint(''); }
  });
  canvas.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId); if (f) { finger(f, ...at(e)); return; }
    if (!grab || e.pointerId !== grab.id) return; const [x, y] = at(e);
    if (mode === 'ready' && y - grab.y > 7) { grab.y += 7; setMode('pull'); swingT = 0; lastNotch = 0; }
    if (mode === 'pull') { pullTo = clamp((y - grab.y) / Math.min(235, H * 0.27), 0, 1); aim = clamp((x - grab.x) / 110, -1, 1); } else if (mode === 'run' && !paused) stick(x, y);
  });
  // One finger on the picture has moved. Two of them close in or back off.
  function finger(f, x, y) {
    const dx = x - f.x, dy = y - f.y, now = performance.now(), dt = clamp((now - f.t) / 1000, 0.004, 0.1); f.t = now;
    if (f.stick) { let a = dx, b = dy; const d = Math.hypot(a, b); if (d > STICK) { f.x += a * (1 - STICK / d); f.y += b * (1 - STICK / d); a *= STICK / d; b *= STICK / d; } rv.jx = dead(a / STICK); rv.jy = -dead(b / STICK); ui.stick(f.x, f.y, a, b, false); return; }
    f.x = x; f.y = y; if (mode === 'roam') { const k = (thumb ? 3.4 : 2.6) / Math.min(W, H, 700); roam.look(dx * k, -dy * k); return; }
    if (eye.on) { const o = [...fingers.values()].find((q) => q !== f), k = o ? 0.5 : 1; if (o) { const was = Math.hypot(x - dx - o.x, y - dy - o.y), is = Math.hypot(x - o.x, y - o.y); if (was > 24 && is > 24) eye.pinch(was / is); } eye.drag(dx * 0.0085 * k, dy * 0.0065 * k, dt); if (!f.far && (f.far = (f.sum = (f.sum || 0) + Math.abs(dx)) > 40)) { save.seen.turn = (save.seen.turn | 0) + 1; if (ui.open === 'garage') { clearTimeout(late); ui.hint(''); } } return; }
    if (mode === 'home') { const a = -dx * 0.0095; spin = wrap(spin + a); spinT = 0; spinV += (a / dt - spinV) * 0.4; }
  }
  const lift = (id) => { const f = fingers.get(id); if (!f) return false; fingers.delete(id); if (f.stick) { rv.jx = rv.jy = 0; ui.stick(null); } else if (performance.now() - f.t > 90) { eye.rest(); spinV = 0; } if (eye.on && !fingers.size) eye.let(); return true; };
  canvas.addEventListener('wheel', (e) => { const d = clamp(e.deltaY * (e.deltaMode ? 18 : 1), -120, 120); if (eye.on) eye.pinch(Math.exp(d * 0.0016)); else if (mode === 'roam') rv.push = clamp(rv.push - d * 0.012, -1.6, 1.6); else return; e.preventDefault(); }, { passive: false });
  const up = (e) => { if (lift(e.pointerId)) return; if (!grab || e.pointerId !== grab.id) return; if (mode === 'pull') release(); else if (run) { run.jx = run.jy = 0; ui.stick(null); } grab = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', (e) => { if (mode === 'pull') { grab = null; pullTo = 0; setMode('ready'); coach(); } else up(e); });
  for (const t of ['touchstart', 'touchmove']) canvas.addEventListener(t, (e) => e.preventDefault(), { passive: false });     // no pull-to-refresh, no swipe-back
  document.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('gesturestart', (e) => e.preventDefault());
  $('#drink').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!paused) race.use(); }); $('#rocket').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fire(); }); document.addEventListener('pointerdown', () => sound.wake(), true);
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (LS.Selfie && LS.Selfie.on) { if (e.key === 'Escape') LS.Selfie.back(); return; } keys[e.key] = true; if (e.key === ' ') { if (mode === 'run') { fire(); e.preventDefault(); } } if (race.on && mode === 'run' && !e.repeat && /^(e|E|Enter|Shift)$/.test(e.key)) race.use(); if (e.key === 'Escape') { if (ui.open) ui.closeSheet(); else if (paused) resume(); else back(); } if ((e.key === 'Enter' || e.key === ' ') && mode === 'home' && e.target === document.body) { e.preventDefault(); play(); } }); addEventListener('keyup', (e) => { keys[e.key] = false; });
  addEventListener('blur', () => { for (const k in keys) if (k !== 'on') keys[k] = false; });

  /* ---------- what the rules say happened ---------- */
  let lastCoin = 0, lastFlat = 0, tug = false; const ears = { room: 0, line: 0, pull: 0, moving: false };
  // Over the line. The chute comes out by itself; everything else here is for show.
  function won(back, y, z) {
    chute = true; sparkT = 2.8; bangs = 0; world.gust(); sound.play('win'); sound.play('chute'); buzz([50, 40, 50, 40, 160]); if (!race.on) { slow = 0.32; slowT = 0.42; } shake = Math.max(shake, 0.3); car.man.shock(0.9);
    if (race.on) came = race.rank(race.me); ui.say(race.on ? CAME[came] : track.map.inn ? 'Who left that light on?' : track.map.id === 'kitchen' ? 'Out the garden gate' : 'Over the line', 'gold'); for (const x of [-9 - track.wide, 9 + track.wide]) { fx.sparks(x, y + 1, z - 2, 46, '#FFC23A', 17, back * 0.5); fx.sparks(x, y + 3, z - 4, 26, '#FF6A2B', 13, back * 0.5); }
  }
  const SKY = ['#FF5A3A', '#FFC23A', '#7FE05A', '#5AC8FF', '#FF7AC0', '#FFF1C8'];
  function fireworks(dt) {
    if (sparkT <= 0) return; const was = Math.floor(sparkT / 0.30); sparkT -= dt; if (Math.floor(sparkT / 0.30) === was) return; const x = view.x * 0.6 + rnd(-6.5, 6.5), y = view.y + rnd(5.5, 11), z = -view.s - rnd(7, 17) - view.v * 0.25, c = SKY[bangs++ % SKY.length];
    for (let i = 0; i < (low ? 24 : 44); i++) { const a = Math.random() * 6.283, e = Math.asin(rnd(-1, 1)), v = rnd(9, 13); fx.spark(x, y, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + 5, Math.sin(a) * Math.cos(e) * v, rnd(0.6, 1.15), i % 5 ? c : '#FFF6DC'); if (i % 3 === 0) fx.puff(x, y, z, Math.cos(a) * Math.cos(e) * v * 0.8, Math.sin(e) * v * 0.8 + 4, Math.sin(a) * Math.cos(e) * v * 0.8, rnd(0.8, 1.3), 1.0, 0.25, c, 0.95, 1, 11, 0.9); } fx.puff(x, y, z, 0, 0, 0, 0.35, 2, 11, c, 0.8, 1); if (bangs % 2) sound.play('firework');
  }
  const splosh = (x, y, z, back) => { for (let i = 0; i < 34; i++) { const a = rnd(0, 6.283), v = rnd(2, 8); fx.spark(x + rnd(-1, 1), y + 0.2, z + rnd(-1.5, 1), Math.cos(a) * v, rnd(5, 14), Math.sin(a) * v + back * 0.4, rnd(0.35, 0.8), i % 3 ? '#CFE6EE' : '#8FB4C4', y); } for (let i = 0; i < 10; i++) fx.puff(x + rnd(-1.2, 1.2), y + 0.4, z + rnd(-1, 1), rnd(-3, 3), rnd(2, 6), back * 0.35 + rnd(-2, 2), rnd(0.5, 0.9), 0.8, 3.4, '#DCEAF0', 0.42, 0, 5, 1.2); };
  const hush = () => { const k = track.map.inn && track.map.inn.keep; return !!k && run.s > k[0] - 40 && run.s < k[1]; };      // one stretch of the living room, where nobody makes a joke
  function events() {
    const z = -run.s, y = track.ground(run.s, run.x), back = -run.v;
    for (const v of run.events.splice(0)) { if (race.on) race.mine(v); if (moon.event(v, y, z, back)) continue; switch (v.e) {
      case 'away': yard.launch(); fx.dust(run.x, y, z + 2, 22, 9, back * 0.35, 1.5); fx.clods(run.x, y, z + 2, 18, 9, back * 0.2); shake = Math.max(shake, 0.55); break;
      case 'coin': case 'big': world.grab(v.it); fx.coin(v.it.x, v.it.y || y + 1, -v.it.s, back * 0.75); sound.play(v.e); if (v.e === 'big') { buzz(25); ui.say('+' + ui.num(8 * Sim.payOf(track.map, track.roomAt(run.s)) * run.st.pay), 'small'); } if (clock - lastCoin > 0.12) { lastCoin = clock; ui.bump(); } break;
      case 'fuel': sound.play('fuel'); ui.say('More fuel', 'small'); fx.sparks(v.it.x, y + 1.4, -v.it.s, 16, '#FF7A2B', 10, back * 0.8); buzz(20); break;
      case 'rkt': sound.play('rkt'); ui.say('Spare rocket', 'small'); fx.sparks(v.it.x, y + 1.4, -v.it.s, 16, '#FF8A2B', 10, back * 0.8); buzz(20); break;
      case 'pad': sound.play('pad'); fx.sparks(run.x, y + 0.3, z, 22, '#FF9A2B', 13, back * 0.6); fx.dust(run.x, y, z + 2, 8, 8, back * 0.3); buzz(18); car.pitch(1.4); shake = Math.max(shake, 0.25); break;
      case 'ramp': sound.play('ramp'); fx.sparks(run.x, y + 0.2, z, 12, '#FF9A2B', 9, back * 0.5); break;
      case 'mud': sound.play('mud'); if (v.it && v.it.flour) for (let i = 0; i < 16; i++) fx.puff(run.x + rnd(-1.4, 1.4), y + 0.3, z - rnd(0, 2), rnd(-3, 3), rnd(1, 5), back * rnd(0.2, 0.5), rnd(0.7, 1.4), 0.7, rnd(2.4, 4.2), '#F3EDE0', 0.5, 0, 1, 1.4); else fx.clods(run.x, y, z - 1, 22, 9, back * 0.45); buzz(25); break;
      case 'splash': sound.play('splash'); splosh(run.x, y, z - 1, back); buzz(35); shake = Math.max(shake, 0.3); break;
      case 'tramp': sound.play('tramp'); fx.dust(run.x, y, z + 1, 8, 8, back * 0.3); buzz([20, 30, 40]); car.kick(2.4); shake = Math.max(shake, 0.3); break;
      case 'bonk': car.dizzy(1.2); car.kick(2); break;
      case 'oil': if (v.it && v.it.t === 'spill') { sound.play('oil'); car.dizzy(1.0); buzz([30, 20, 40]); break; } { const w = !v.it ? '' : v.it.soap ? 'soap' : track.map.id === 'kitchen' && v.it.s > HOME.door ? 'ice' : ''; sound.play('oil', w); ui.say(v.it && v.it.say ? v.it.say : w === 'soap' ? 'Washing up liquid' : w ? 'Black ice' : 'Oil', 'small'); } car.dizzy(0.7); buzz(20); break;
      case 'drift': sound.play('drift'); fx.dust(run.x, y, z + 2, 10, 8, back * 0.3, 1.2); car.pitch(1.1); if (v.d > 1.1) ui.say('Drift boost', 'small'); break;
      case 'smash': world.knock(v.it, run, false); sound.play('smash', v.it.hw, v.it); fx.sparks(v.it.x, y + 0.8, -v.it.s, 8, '#FFC98A', 9, back * 0.7); fx.dust(v.it.x, y, -v.it.s, v.it.model === 'castle' ? 26 : 5, v.it.model === 'castle' ? 9 : 5, back * 0.5, v.it.model === 'castle' ? 1.6 : 1); buzz(14); shake = Math.max(shake, 0.2); break;
      case 'knock': world.knock(v.it, run, true); sound.play(v.over ? 'crash' : 'knock', clamp(v.v / 40, 0.3, 1), v.it); fx.sparks(lerp(run.x, v.it.x, 0.5), y + 0.8, z - 2, 34, '#FFA83A', 15, back * 0.3, y); fx.dust(v.it.x, y, -v.it.s, 12, 8, back * 0.3, 1.4); fx.clods(v.it.x, y, -v.it.s, 12, 8, back * 0.2); buzz([50, 30, 30]); shake = Math.max(shake, 0.6 + clamp(v.v / 60, 0, 0.4)); slow = 0.22; slowT = v.over ? 0.16 : 0.09; car.pitch(-2.2); if (v.over || v.v > 26) car.crash(run.v); else car.dizzy(0.8); if (v.v > 5) sound.say('crash'); break;
      case 'crash': sound.play('crash', 1); fx.dust(run.x, y, z, 26, 10, back * 0.4, 1.7); fx.clods(run.x, y, z, 20, 10, back * 0.3); fx.sparks(run.x, y + 0.3, z, 34, '#FFA83A', 14, back * 0.4, y); buzz([60, 40, 60]); shake = 1; slow = 0.25; slowT = 0.14; car.crash(run.v); flipN = 0; if (!hush()) { ui.say(v.roof ? his('On his head', 'Wrong way up') : 'Ouch', 'small'); sound.say('crash'); } break;
      case 'land': {
        const k = clamp(v.hard / 26, 0, 1); sound.play('land', k); fx.dust(run.x, y, z + 1, 8 + ((k * 18) | 0), 7 + k * 4, back * 0.35, 1 + k * 0.7); fx.clods(run.x, y, z + 1, 6 + ((k * 16) | 0), 6 + k * 5, back * 0.3); if (car.feet() < 2) fx.sparks(run.x, y + 0.1, z + 1, 22, '#FFA83A', 11, back * 0.4, y);
        car.kick(1.4 + k * 4); shake = Math.max(shake, 0.2 + k * 0.6); buzz(20 + k * 30); flipN = 0;
        if (v.turns) { sound.play('trick', v.turns); ui.say(`${v.turns > 3 ? v.turns + ' ' : ['', '', 'Double ', 'Triple '][v.turns]}${v.back ? (v.turns > 1 ? 'backflip' : 'Backflip') : v.turns > 1 ? 'front flip' : 'Front flip'}${v.turns > 3 ? 's' : ''}  +${ui.num(v.pay)}`, 'gold'); } else if (v.long > 1.1) ui.say(`${Math.round(v.far)} m jump  +${ui.num(v.pay)}`, v.long > 2 ? '' : 'small'); break;
      }
      case 'tap': sound.play('land', 0.12); car.kick(0.7); if (car.feet() < 2) { sound.play('clatter'); fx.sparks(run.x, y + 0.1, z, 8, '#FFA83A', 7, back * 0.5, y); } break;
      case 'scrape': sound.play('scrape'); fx.sparks(run.x + Math.sign(run.x) * 0.9, y + 0.4, z, 12, '#FFA83A', 8, back * 0.5, y); break;
      case 'rocket': sound.play('rocket'); shake = Math.max(shake, 0.65); car.pitch(1.8); fx.dust(run.x, y, z + 2.5, 14, 10, 8, 1.4); break;
      case 'flat': if (run.won) break; sound.play('flat'); ui.say(run.shots > 0 ? 'Out of fuel. Fire a rocket' : 'Out of fuel', 'small'); break;
      case 'room': sound.play('room'); if (v.room === GARDEN) ui.say('Out the back door', 'gold'); else ui.say(ROOMS[v.room].name); buzz([20, 40, 20]); break;
      case 'flatten': world.knock(v.it, run, false); sound.play('squash', v.it.hw, v.it); fx.sparks(v.it.x, y + 0.5, -v.it.s, 16, '#FFC98A', 11, back * 0.5); fx.dust(v.it.x, y, -v.it.s, 12, 9, back * 0.4, 1.4); buzz(35); shake = Math.max(shake, 0.42); car.kick(1.2); if (clock - lastFlat > 1.4 && !hush()) { lastFlat = clock; ui.say(`Flattened  +${ui.num(v.pay)}`, 'small'); } break;
      case 'won': won(back, y, z); break;
      case 'last': ui.say(long() ? 'Past your last run' : 'Further than last time', 'small'); sound.play('green'); break;
      case 'best': sound.play('best'); ui.say('New best', 'gold'); for (const x of [-9, 9]) { fx.sparks(x, y + 7, z - 6, 40, '#FFC23A', 14, back * 0.7); fx.sparks(x, y + 4, z - 9, 24, '#FF6A2B', 12, back * 0.7); } buzz([40, 40, 40, 40, 90]); slow = 0.45; slowT = 0.3; break;
      case 'stop': finish(); break;
    } }
  }

  const bits3 = (b) => (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1), allStars = () => save.star.reduce((n, b) => n + bits3(b | 0), 0);
  // The end of a race: what place he came, and what that pays.
  const CAME = ['', 'You win!', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth']; let came = 0;      // came: what he was told as he crossed the line
  function raced() {
    const r = race.result(run); over = { race: true, me: race.me, on: 0, total: 0, prize: 0, rows: [], met: false, verdict: '', title: '', stars: null, of: 0, dist: run.dist, gold: false, news: null, facts: [] }; card(r);
    save.owed = over.total + over.prize; save.race = Object.assign({ n: 1, runs: 0, wins: 0 }, save.race); save.race.runs++; if (r.p === 1) save.race.wins++; keep(); if (!going) { standBy(); sound.play('stop'); if (r.low) sound.play('aww'); } setMode('stopped');
  }
  const card = (r) => { Object.assign(over, { place: r.p, total: run.picked + r.extra, prize: r.prize, rows: r.rows, verdict: r.verdict, title: r.title, gold: r.gold, facts: r.facts, fixed: race.fixed }); mood = r.p === 1 ? 'glad' : r.low ? 'sad' : ''; };
  // Word that somebody was over the line before him, or was not after all, can come in late if a signal was down just then. What he has been told is put right, until he has taken his coins.
  function recount() {
    const p = race.rank(race.me); if (p !== came && mode !== 'over') ui.say(CAME[p], 'gold'); came = p; if (!over || over.me !== race.me || over.done || race.fixed === over.fixed) return;
    const was = over.place; card(race.result(run)); save.owed = over.total + over.prize; save.race.wins += (over.place === 1) - (was === 1); keep(); if (mode === 'over') ui.result(over, true);
  }
  // Whichever side keeps the camera over the road, where nothing is in the way
  function standBy() { const [a, R] = END(), cost = (q) => { const s1 = run.s - Math.cos(a) * R, x1 = run.x + Math.sin(a) * R * q; return (world.blocked(run.s, run.x, s1, x1) ? 50 : 0) + Math.abs(x1); }; over.side = cost(1) < cost(-1) - 0.5 ? 1 : -1; world.stopFlag(run.s, run.x, W / H < 0.62 ? 0.76 : 0.66, over.side > 0); setTimeout(() => { sound.play('flag'); buzz(30); }, 260); }
  function finish() {
    if (race.on) { raced(); return; } const M = track.map, road = long(), d = run.dist, won_ = run.won, again = done(save.map), first = road && save.best === 0, isBest = road && d > save.best, was = save.best, met = road && save.goal && Sim.goalMet(save.goal, run), rows = [['Coins picked up', run.picked], ['Distance', run.bonus]]; let total = run.picked + run.bonus, prize = 0, on = 0, title = '', stars = null, verdict = '', of = 0;
    if (met) { rows.push(['Goal: ' + Sim.goalText(save.goal).toLowerCase(), save.goal.pay, 'goal']); total += save.goal.pay; }
    const shut = UP_IDS.filter((id) => locked(id, save)), paints = () => K.PAINT.filter((p, i) => p.at !== undefined && K.free('paint', i, save)), had = paints().length; if (road) { save.last = d; Sim.recent(save, run); if (isBest) save.best = d; } save.far = Math.max(save.far, d);
    let news = null; const open_ = shut.find((id) => !locked(id, save)), now = paints(); if (now.length > had) news = { a: 'New paint: ' + now[now.length - 1].name.toLowerCase(), b: 'It is in the garage' }; if (open_) news = { a: `You can buy ${UPS[open_].name === 'Wings' ? 'wings' : 'a rocket'} now`, b: UPS[open_].does, pic: `${open_}:1:${save.paint}` };
    if (road) { const next = ROOMS.find((r) => r.start > d), short = was - d; verdict = isBest ? (first ? 'First one in the book' : `New best, ${ui.num(d - was)} m further`) : short < 40 ? `So close: ${ui.num(short)} m off your best` : next && next.start - d < 90 ? `Only ${ui.num(next.start - d)} m from ${next.name.toLowerCase()}` : `${ui.num(short)} m short of your best`; }
    else if (won_) {
      prize = Sim.prize(M, again); rows.push([again ? 'Over the line again' : 'Finish line prize', prize, 'goal']); const b = Sim.starsOf(run);
      if (M.id === 'level') {
        const old = save.star[M.n - 1] | 0; for (let i = 0; i < M.n; i++) save.star[i] = save.star[i] | 0; save.star[M.n - 1] = old | b; stars = { b, old, got: run.got, want: Sim.wantCoins(M), hits: Sim.hitsOf(run), may: Sim.mayHit(M) }; title = `Level ${M.n} done`;
        if (M.n >= save.lvl) { on = M.n; save.lvl = M.n + 1; save.near = save.tries = 0; save.map = { k: 'level', n: M.n + 1 }; const N = Sim.pickMap(save.map); verdict = `Next: ${N.name}, ${ui.num(N.end)} m`; } else verdict = b & ~old ? 'Another star for that one' : 'Still got it';
        while (K.gift(save.gifts)[0] <= allStars()) save.box[K.gift(save.gifts++)[1]]++;
      } else if (M.inn) { title = 'All the way through'; verdict = M.n > save.hrnd ? 'Next time there is more in the way' : 'Still got it'; save.hkit = 0; save.hrnd = Math.max(save.hrnd, M.n); save.map = { k: 'house', n: Math.max(M.n, Math.min(save.hrnd, M.n) + 1) };
      } else if (M.id === 'cheese') [title, verdict] = moon.over(save); else { title = 'Out the gate'; verdict = M.n > save.rnd ? 'Next time there is more in the way' : 'Still got it'; save.kit = 0; save.rnd = Math.max(save.rnd, M.n); save.map = { k: 'kitchen', n: Math.max(M.n, Math.min(save.rnd, M.n) + 1) }; }
    } else {
      const kit = M.id === 'kitchen', inn = !!M.inn; of = M.end; const short = M.end - d, old = kit ? save.kit : M.id === 'cheese' ? save.far2 | 0 : inn ? save.hkit | 0 : save.near, line = kit ? 'the garden gate' : inn ? 'the lamp' : 'the line', nextR = inn && track.rooms.find((r) => r.start > d); if (inn) save.hkit = Math.max(old, d); if (kit) save.kit = Math.max(old, d); if (M.id === 'cheese') { save.far2 = Math.max(old, d); verdict = moon.short(d, old, M.end, again); } else verdict = nextR ? `${ui.num(nextR.start - d)} m short of ${ROOMS[nextR.room].name.replace(/^The/, 'the')}` : kit && d < HOME.door ? `${ui.num(HOME.door - d)} m short of the back door` : short <= Math.max(12, M.end * 0.04) ? `So close: ${ui.num(short)} m short of ${line}` : !again && (kit || inn || M.id === 'level') && d > old && old > 0 ? `Further than ever, ${ui.num(short)} m to go` : `${ui.num(short)} m short of ${line}`; if (M.id === 'level' && M.n === save.lvl) { save.near = Math.max(old, d); if (Sim.windFor(++save.tries) && !Sim.windFor(save.tries - 1)) verdict = 'The wind has got up behind you'; }
    }
    if (M.id === 'kitchen' && d > HOME.door && !save.seen.out) { save.seen.out = 1; prize += 5000; rows.push(['First time out the back door', 5000, 'goal']); }
    over = { on, total, prize, rows, met, verdict, title, stars, of, dist: d, gold: isBest || won_, news, facts: [['Top speed', `${Math.round(run.topV * MPH)} mph`], ['Longest jump', `${Math.round(run.bigAirS)} m`], ['Flips', run.flips]] }; mood = isBest || won_ ? 'glad' : 'sad'; save.owed = total + prize; keep(); if (!going) { standBy(); sound.play('stop'); if (!won_ && of && of - d <= Math.max(12, of * 0.04)) sound.play('aww'); } setMode('stopped');
  }
  const END = () => (W / H < 0.62 ? [2.78, 17.5] : W > H ? [2.52, 12] : [2.55, 13.5]);      // where the camera ends up: how far round, how far off
  function collect() { if (mode !== 'over' || !over || over.done) return; const m = ui.stopSwing(); if (m) pay(m); }
  function pay(m) {
    over.done = true; sound.play(m === 3 ? 'jackpot' : 'buy'); buzz(m === 3 ? [30, 30, 60] : 25); if (m === 3) { const y = view.y; fx.sparks(view.x, y + 3, -view.s, 60, '#FFC23A', 15); }
    const from = save.coins + Math.round(run.coins); save.coins += over.total * m + over.prize; save.owed = 0; if (over.met) { save.goals++; save.goal = Sim.newGoal(save); } keep(); setTimeout(() => { sound.play('pay'); ui.purseTo(from, save.coins, 550); }, 260); setTimeout(() => { sound.play('whoosh'); ui.wipe(() => { if (bound) { goHome(); arrive(); return; } if (over.race) { const n = race.n; goHome(); ui.openSheet('race'); void n; return; } if (due()) { turnOver(); return; } if (over.on) { setOff(over.on); return; } goHome(); moments(); }); }, m === 3 ? 1250 : 950);      /* the card is there as the shutter lifts, so a quick thumb cannot get in before it */
  }
  $('#collect').addEventListener('click', collect);

  // The button says "Triple" and nothing else, on purpose. It shows the picture for five seconds, as an advert
  // would, then pays three times over. Leaving the game stops the clock; closing it pays the plain amount.
  const AD = 5, face = $('#advert img'); let ad = -1;
  async function triple() {
    if (mode !== 'over' || !over || over.done) return; over.done = true; sound.play('tap'); buzz(18);
    try { await Promise.race([face.decode(), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* no picture: he still gets the coins */ }
    ad = face.naturalWidth ? 0 : AD; if (ad === 0) { ui.advert(AD); sound.hush(); }
  }
  function stepAd(dt) { ad += dt; if (ad < AD) { ui.advert(Math.ceil(AD - ad)); return; } ad = -1; ui.advert(0); sound.resume(); ui.stopSwing(3); pay(3); }
  $('#triple').addEventListener('click', triple);

  /* ---------- the garage: only ever how it looks ---------- */
  const onNow = (k) => (k === 'paint' ? save.paint : k === 'man' ? K.MAN.findIndex((q) => q.id === car.man.who) : k === 'bump' ? K.bumpOf(save) : save.wear[k] | 0), put = (k, i) => { if (k === 'paint') save.paint = i; else if (k === 'car' || k === 'man') { const s = k === 'car' ? K.swap(i, save) : K.sit(i, save); save.paint = s.paint; save.wear = s.wear; if (s.suit) save.suit = s.suit; if (s.ride) save.ride = s.ride; } else if (k === 'bump' && K.plain(save)) K.add(save, 'bump', i); else save.wear[k] = i; };
  const bumped = (i) => { const s = Object.assign({}, save); K.add(s, 'bump', i); return s; }, dressed = () => (!trial ? save : trial.k === 'car' ? K.swap(trial.i, save) : trial.k === 'bump' && K.plain(save) ? bumped(trial.i) : Object.assign({}, save, trial.k === 'paint' ? { paint: trial.i } : { wear: Object.assign({}, save.wear, { [trial.k]: trial.i }) }));
  // Who he has picked to drive. Danny and Jordan are a file each, so somebody else may be sat there until theirs is down: then they swap, if he is on the start line.
  const chosen = () => (K.MAN[save.wear.man | 0] || K.MAN[0]).id, standIn = () => car.man.who !== chosen();
  const seat = () => { if (mode === 'home' && standIn() && LS.manHere(chosen())) { fit(dressed()); ui.refresh(); } }, men = async () => { for (const q of K.MAN) { while (mode === 'run' || mode === 'pull') await new Promise((r) => setTimeout(r, 600)); await LS.loadMan(q.id).then(seat, () => {}); } };
  const SPOT = { get hat() { return car.crown; }, get man() { const c = car.crown; return [0, c[1] - 0.95, c[2] - 0.35]; }, get top() { return car.tip; }, bump: [0, 0.7, -2.3], car: [0, 0.9, 0], paint: [0, 0.9, 0], finish: [0, 0.9, 0], deco: [0, 0.9, 0], style: [0, 0.9, 0], boost: [0, 1.6, 1.8], glow: [0, 0.6, 0] }, NOISE = { paint: 'spray', finish: 'spray', deco: 'sticker', style: 'spray', boost: 'rocket', glow: 'spray', hat: 'hat', top: 'hat', bump: 'wrench', car: 'bolt', man: 'boing' };
  function poof(k, big) { const p = car.spot(SPOT[k]); fx.puff(p.x, p.y, p.z, 0, 0, 0, 0.3, 1.2, big ? 7 : k === 'man' ? 5 : 3.2, '#FFE3B0', 0.55, 1); if (big || k === 'car' || k === 'paint' || k === 'finish') { fx.dust(0, H0() + 0.4, 0, big ? 22 : 10, big ? 9 : 6, 0, big ? 1.5 : 1.1); if (k === 'paint' || k === 'finish') for (let i = 0; i < 12; i++) fx.puff(rnd(-1, 1), H0() + rnd(0.6, 1.5), rnd(-2, 2), rnd(-2, 2), rnd(0.4, 1.6), rnd(-2, 2), rnd(0.5, 0.9), 0.5, 2.2, K.PAINT[dressed().paint].a, 0.30, 0, -0.4, 2); } }
  // What a part takes up, in the car's own measurements, and the side to stand to see it best. The camera glides over there and stops.
  const bx = new T.Box3(), bv = new T.Vector3(), bm = new T.Matrix4();
  let dots = [];      // the corners of every piece looked at, for working out how far off to stand
  function room4(list) {      // the box round some of the pieces on the car, wherever they are bolted
    bx.makeEmpty(); dots = []; car.root.updateMatrixWorld(true); bm.copy(car.body.matrixWorld).invert(); const one = (m) => { const u = m.isMesh && m.visible && m.geometry.userData; if (!u || !u.lo) return; for (let i = 0; i < 8; i++) { bx.expandByPoint(bv.set((i & 1 ? u.hi : u.lo)[0], (i & 2 ? u.hi : u.lo)[1], (i & 4 ? u.hi : u.lo)[2]).applyMatrix4(m.matrixWorld).applyMatrix4(bm)); dots.push(bv.x, bv.y, bv.z); } };
    for (const o of list) if (o) o.traverse(one); return bx.isEmpty() ? null : [bx.min.toArray(), bx.max.toArray()];
  }
  const grow = (b, x, y, z) => [[b[0][0] - x, b[0][1] - y, b[0][2] - z], [b[1][0] + x, b[1][1] + y, b[1][2] + z]];
  function frameOf(k) {
    const P = car.parts(), all = Object.values(P).flat(), up_ = car.crown[1], drum = car.tier().body > 5; let W_ = room4(all) || [[-1.3, 0, -2.4], [1.3, 2, 2.4]]; const every = dots.concat([-0.6, up_ + 0.35, 0.3, 0.6, up_ + 0.35, 0.3]); W_ = [[Math.min(W_[0][0], -1.2), Math.max(-0.05, W_[0][1]), W_[0][2]], [Math.max(W_[1][0], 1.2), Math.max(W_[1][1], up_ + 0.3), W_[1][2]]];
    const named = (q) => { const l = []; car.root.traverse((m) => { if (q.test((m.userData && (m.userData.n || m.userData.name)) || '')) l.push(m); }); return l; }, face = [[-0.72, up_ - 1.05, car.crown[2] - 0.8], [0.72, up_ + 0.1, car.crown[2] + 0.65]];
    if (k === 'hat') { const h = room4(named(/^hat_/)); return { box: h ? [[Math.min(h[0][0], face[0][0]), face[0][1] + 0.2, face[0][2]], [Math.max(h[1][0], face[1][0]), Math.max(h[1][1], face[1][1]) + 0.05, face[1][2]]] : face, a: -2.66, e: 0.10, near: 0.74, wide: 1.15 }; }
    if (k === 'man') { const h = room4(named(/^hat_/)); const z = car.crown[2] - 0.35; return { box: [[-0.66, up_ - 1.42, z - 0.55], [0.66, Math.max(up_ + 0.08, h ? h[1][1] + 0.04 : 0), z + 0.5]], a: shows('engine') > 2 || (drum && shows('coins') > 3) ? 2.5 : -2.84, e: 0.07, near: 0.90, wide: 1.55 }; }      // his face and his jumper, from the front. With a big engine or the horn stood in the way, from further round the other side
    if (k === 'top') { const m = car.tip, h = room4(named(/^top_/)); return { box: h ? grow(h, 0.18, 0.18, 0.18) : [[m[0] - 0.5, m[1] - 1.1, m[2] - 0.5], [m[0] + 0.5, m[1] + 0.2, m[2] + 0.5]], a: m[2] < 0 ? 2.35 : 2.0, e: 0.08, near: 0.86, wide: 1.5 }; }
    if (k === 'bump') { const h = room4(named(/^(bmp_|bumpers$)/)) || W_, z = h[0][2]; return drum ? { box: [[h[0][0], h[0][1], h[1][2] - 0.6], [h[1][0], Math.max(h[1][1], 0.95), h[1][2]]], a: -0.42, e: 0.16, near: 0.90, wide: 1.2 } : { box: [[h[0][0], h[0][1], z], [h[1][0], Math.max(h[1][1], 0.95), z + 0.7]], a: -2.72, e: 0.14, near: 0.90, wide: 1.2 }; }      // the drum hides the front one, so that is looked at from behind
    if (k === 'plate') { const h = room4(named(/^(bmp_|bumpers$)/)), z = h ? h[1][2] : 2.13; return { box: [[-0.62, 0.32, z - 0.3], [0.62, 0.95, z + 0.05]], a: 0.22, e: 0.10, near: 1.2, wide: 1.2 }; }
    if (k === 'sling') return { box: [[6.1, -0.3, -1.5], [9.3, 5.3, 1.5]], a: 2.62, e: 0.10, near: 0.95, wide: 1.2 };
    if (UPS[k]) {      // something bolted on. With nothing there to look at, the whole car
      const l = (P[k] || []).filter((m) => !/^(hoop|stand|perch)$/.test(m.userData.name || '')), h = room4(l); if (h && k !== 'wheels' && k !== 'body') return { box: grow(h, 0.1, 0.1, 0.1), a: { engine: P.engine && shows('engine') >= 5 ? -0.95 : -2.35, fuel: -1.80, wings: -0.62, rocket: -0.70, coins: -2.55 }[k], e: { engine: 0.30, fuel: 0.12, coins: 0.14 }[k] || 0.24, near: 0.95, wide: 1.1 };
      return { box: W_, pts: every, a: k === 'wheels' ? -1.90 : -2.45, e: k === 'wheels' ? 0.10 : 0.24, near: 0.88, wide: 1.0 };
    }
    if (k === 'boost') return { box: [[-1.1, 0.1, -1.6], [1.1, Math.max(2.2, up_), 5.0]], a: -1.05, e: 0.20, near: 0.90, wide: 1.1 };
    if (k === 'deco') return { box: W_, pts: every, a: -1.98, e: 0.20, near: 0.88, wide: 1.0 };
    if (k === 'finish') return { box: W_, pts: every, a: -2.28, e: 0.26, near: 0.86, wide: 1.0 };
    if (k === 'glow') return { box: W_, pts: every, a: -2.10, e: 0.12, near: 0.88, wide: 1.0 };
    return { box: W_, pts: every, a: -2.45, e: 0.24, near: 0.92, wide: 1.0 };
  }
  // close: he has picked one, so go right in. If he has turned the car himself and is still on the same sort of thing, his view is left alone.
  function look4(k, close) { sling.hide(k !== 'sling', k !== 'sling'); const f = frameOf(k), same = part && part.k === k; const [lo, hi] = f.box, mid = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2), all = f.pts || [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [(i & 1 ? hi : lo)[0], (i & 2 ? hi : lo)[1], (i & 4 ? hi : lo)[2]]); part = Object.assign(f, { k, close: !!close, whole: !!f.pts, mid, pts: all.map((v, i) => v - mid[i % 3]) }); if (!eye.on) { eye.on = true; eye.from(cp, cl); eye.aim(f.a, f.e); } else if (!(same && eye.free)) eye.aim(f.a, f.e); }
  // Somebody whose file is not here yet: he is told, and they get in when it is. If it cannot be had, whoever is in the seat stays there.
  let calling = '';
  async function callFor(q, then) {
    calling = q.id; let here = true; const t = setTimeout(() => ui.busy(`${q.name} is on the way`), 200); try { await Promise.race([LS.loadMan(q.id), new Promise((_, no) => setTimeout(no, 20000))]); } catch (e) { here = false; } clearTimeout(t); if (calling !== q.id) return; calling = ''; ui.busy();
    if (here) then(); else { sound.play('no'); clearTimeout(late); ui.hint('tap', `Could not get hold of ${q.name}`); late = setTimeout(() => ui.hint(''), 3600); }
  }
  // Tap something and it goes straight on the car. If it is his, it stays on; if not, there is a price, and it comes off again when he leaves.
  function tryOn(k, i) { if (mode !== 'home') return; if (k === 'man' && !LS.manHere(K.MAN[i].id)) { callFor(K.MAN[i], () => tryOn(k, i)); return; } const same = trial ? trial.k === k && trial.i === i : onNow(k) === i && (k !== 'man' || !standIn()); if (same) { sound.play('tap'); return; } if (K.has(k, i, save)) { trial = null; put(k, i); keep(); } else trial = { k, i }; fit(dressed()); if (ui.open === 'garage') look4(k, true); if (k === 'man') car.man.hello(part && part.a > 0 ? -1 : 1); car.kick(1.2); sound.play(NOISE[k]); buzz(12); poof(k); ui.refresh(); }
  // Which look of a part he has bolted on is the one that shows. All of them are his already.
  function wearPart(id, t) {
    if (mode !== 'home' || lookNo(id) === t) { sound.play('tap'); return; } if (K.plain(save) && id !== 'sling') K.add(save, id, t); else if (t >= newest(id)) delete save.show[id]; else save.show[id] = t; keep();
    if (id === 'sling') sling.build(shows(id), gilt(id)); else fit(save); look4(id, true); car.kick(1.2); sound.play(t ? 'wrench' : 'hat'); buzz(12); const p = spotOf(id); fx.puff(p.x, p.y, p.z, 0, 0, 0, 0.3, 1.2, 3.6, '#FFE3B0', 0.5, 1); if (t) fx.sparks(p.x, p.y, p.z, 16, '#FFB23A', 8); ui.refresh();
  }
  // Everything that hides the car taken off it in one go, or the newest of everything put back.
  const HIDES = ['body', 'engine', 'coins', 'fuel', 'rocket', 'wings'];
  const allHid = () => { const l = HIDES.filter((id) => tierOf(id, save.up[id] | 0)); return !!l.length && l.every((id) => save.show[id] === 0); };      // he has some of them, and has hidden every one
  function bare(off) { if (off) { for (const id of HIDES) if (tierOf(id, save.up[id] | 0)) save.show[id] = 0; } else save.show = {}; keep(); sling.build(shows('sling'), gilt('sling')); fit(save); }
  // The car he is in, or the one he is trying on: just as it comes, or with his upgrades on show. If he had taken every one of them off, putting them back means the lot.
  function asIs(on) {
    const i = dressed().wear.car | 0; if (mode !== 'home' || !i) return; if (K.plain(save, i) === on && !(on ? Object.keys(K.extras(save, i)).length : allHid())) { sound.play('tap'); return; }
    K.asIs(save, i, on); if (!on && allHid()) for (const id of HIDES) delete save.show[id]; keep(); fit(dressed()); look4(ui.tab, false); car.kick(1.6); sound.play(on ? 'hat' : 'wrench'); buzz(18); fx.dust(0, H0() + 0.4, 0, 14, 7, 0, 1.2); ui.refresh();
  }
  function strip(off) {
    if (mode !== 'home') return; bare(off); look4('parts', false); car.kick(1.6); sound.play('wrench'); buzz(18); fx.dust(0, H0() + 0.4, 0, 14, 7, 0, 1.2); ui.refresh();
  }
  function buyLook() {
    if (!trial || mode !== 'home') return; const { k, i } = trial, q = K.KIND[k][i]; if (K.shut(k, i, save) || save.coins < q.p) { sound.play('no'); return; }
    const from = save.coins; save.coins -= q.p; K.give(k, i, save); put(k, i); trial = null; keep(); fit(save); car.kick(2.4); buzz([20, 40, 40]); sound.play('buy'); sound.play('fanfare'); poof(k, true); const p = car.spot(SPOT[k]); fx.sparks(p.x, p.y, p.z, 40, '#FFC23A', 11); mood = 'glad'; setTimeout(() => { if (mode === 'home') mood = ''; }, 1700); ui.purseTo(from, save.coins, 500); ui.refresh();
  }
  const GLOW = ['#FFF0CF', '#7FE05A', '#5AC8FF', '#FFC23A'];
  function openChest(n) {
    if (mode !== 'home') return; const C = K.CHEST[n], free = save.box[n] > 0, got = K.draw(n, save); if (!got && !free) { sound.play('no'); return; } if (!free && save.coins < C.p) { sound.play('no'); return; }
    if (free) save.box[n]--; else save.coins -= C.p; trial = null; if (!got) { save.coins += C.p; keep(); ui.closeSheet(); ui.say(`Empty. ${ui.num(C.p)} coins instead`, 'small'); sound.play('pay'); ui.home(save); return; }      // nothing left in it that he has not got: he has the price of it in coins
    K.give(got.k, got.i, save); keep(); ui.closeSheet(); setMode('show'); ui.hint(''); world.clear(true); sling.hide(true); chest.show(n, H0(), GLOW[K.grade(K.KIND[got.k][got.i])]); showing = { id: 'chest', n, got, L: [[-0.52, 0.52, -1], 7.6, [0, 0.9, -4.4]], hit: false, step: 0, until: 9 };
  }
  // It drops in front of him, rattles twice, and the lid comes off. Whatever was in it is held up on the car for him to look at, and he says whether it stays on. It is his either way.
  function stepChest() {
    const S = showing, t = tMode, on = (at, f) => { if (t >= at && S.step < at) f(); }; chest.step(t);
    on(0.42, () => { sound.play('clunk'); fx.dust(0, H0(), -4.4, 20, 8, 0, 1.3); shake = 0.5; buzz(40); car.kick(1.6); }); on(0.95, () => { sound.play('rattle'); buzz(20); }); on(1.45, () => { sound.play('rattle'); buzz(30); shake = 0.2; });
    on(1.98, () => { sound.play('chest'); shake = 0.45; buzz([30, 30, 60]); { const c = GLOW[K.grade(K.KIND[S.got.k][S.got.i])]; fx.sparks(0, H0() + 1.4, -4.4, 60, c, 13); } for (let i = 0; i < 4; i++) fx.puff(rnd(-0.5, 0.5), H0() + 1.5, -4.4 + rnd(-0.4, 0.4), 0, 3 + i, 0, 0.6, 1, 4.5, '#FFE08A', 0.6, 1); });
    on(3.05, () => { const { k, i } = S.got, q = K.KIND[k][i], g = K.grade(q), at = SPOT[k]; chest.hide(); fx.dust(0, H0(), -4.4, 14, 7, 0, 1.2); trial = { k, i }; fit(dressed()); car.kick(3); poof(k, true); S.hit = true; part = null; world.space(19); look4(k, true); const p = car.spot(at); fx.sparks(p.x, p.y, p.z, 50 + g * 30, GLOW[g], 12); sound.play('fanfare'); buzz([20, 30, 20, 30, 120]); ui.reveal(K.GRADE[g], q.name, true); S.until = 1e9; });
    on(PICK, () => ui.found(true));      /* a moment later than the name, so a thumb already on its way down picks nothing */
    S.step = t;
  }
  const PICK = 3.95;
  function putAway(on) { const S = showing; if (!S || S.id !== 'chest' || !S.hit || tMode < PICK) return; const { k, i } = S.got; trial = null; if (on) { put(k, i); keep(); } fit(save); if (on) { car.kick(1.6); poof(k); sound.play(NOISE[k] || 'bolt'); buzz(20); } else sound.play('tap'); endShow(); }
  // Somewhere else to drive. The kitchen is a big download, so it is only fetched when he goes there.
  async function travel(m) {
    if (mode !== 'home') return; ui.closeSheet(); sound.play('whoosh'); if (m.k === 'kitchen' && !LS.homeReady) { ui.busy(his('Letting himself in the back door', 'Letting themselves in the back door')); try { await LS.loadHome(); } catch (e) { ui.busy(); ui.say('Could not get to the kitchen', 'small'); return; } ui.busy(); }
    if (m.k === 'house' && !LS.roomsReady) { ui.busy('Through the kitchen and up the hall'); try { await LS.loadRooms(); } catch (e) { ui.busy(); ui.say('Could not get to the house', 'small'); return; } ui.busy(); }
    if (m.k === 'cheese' && !LS.farReady) { ui.busy('Going up'); try { await LS.loadFar(); } catch (e) { ui.busy(); ui.say('Could not get to the moon', 'small'); return; } ui.busy(); }
    ui.wipe(() => { save.map = { k: m.k, n: m.n || 1 }; if (m.k === 'house') save.seen.house = 1; if (m.k === 'kitchen') save.seen.home = 1; keep(); goHome(); const M = track.map; showRound(); ui.say(M.id === 'level' ? M.name : M.id === 'road' ? 'How far can you get?' : M.id === 'cheese' ? 'Nobody has driven here since 1972' : M.inn ? 'Wipe your wheels' : 'Mind the crockery', M.id === 'level' ? '' : 'small'); });
  }
  // Things worth stopping him for when he gets back to the start line. Worked out from the save, so closing the game never loses one.
  let called = false;      // he opened a race link with the game already open
  addEventListener('hashchange', () => { const c = LS.Net && LS.Net.can && window.RACE !== 'off' && LS.Net.hash(); if (!c || !ui) return; history.replaceState(null, '', location.pathname); if (LS.Net.racing) return; if (ui.open) ui.closeSheet(); LS.Net.to(c, save); save.seen.race = 1; keep(); called = true; if (!ui.told()) moments(); });
  function moments() {
    if (bound) { hurry(); return; } if (mode !== 'home' || ui.open || ui.told() || tour > 0) return;
    if (ui.putBack()) return; if (LS.Pals && LS.Pals.card(ui)) return; if (called) { called = false; ui.openSheet('race'); return; }
    if (save.runs > 2 && !save.seen.race && LS.raceOpen(save) && LS.Net && LS.Net.can) { save.seen.race = 1; keep(); sound.play('fanfare'); ui.moment({ faces: ['dad', 'danny', 'jordan', 'tyla', 'callum'], title: 'Race each other', text: 'One of you hosts a party and gets a code. The others type it in, the host presses Start. It is the red Race button.', yes: 'Show me', no: 'Later' }, () => ui.openSheet('race')); return; }
    if (save.runs > 2 && save.seen.race && !save.seen.pals && LS.Pals && LS.Pals.can && LS.raceOpen(save)) { save.seen.pals = 1; keep(); sound.play('fanfare'); ui.moment({ art: 'pals', title: 'See who is playing', text: 'Add your friends once. After that you can see when they are on and ask them to race. It comes up on their screen, whatever they are doing in the game.', yes: 'Show me', no: 'Later' }, () => ui.openSheet('pals')); return; }
    if (App.ask && save.runs > 0 && (save.seen.app | 0) < 2) { save.seen.app = (save.seen.app | 0) + 1; keep(); ui.moment({ img: 'icon-192.png', title: 'Put it on your phone', text: 'It gets its own icon, fills the whole screen and works with no signal. Everything you have earned comes with it.', yes: 'Install', no: 'Later' }, putOn); return; }
    if (save.lvl > 3 && !save.seen.kitchen) { save.seen.kitchen = 1; keep(); sound.play('fanfare'); ui.moment({ art: 'present', title: 'There is a present for you', text: 'It has turned up on the map. No idea who it is from.', yes: 'Open it', no: 'Later' }, () => travel({ k: 'kitchen', n: 1 })); return; }
    if ((save.kit > 0 || save.rnd > 0) && !save.seen.house && save.map.k !== 'house' && !LS.roomsOff()) { save.seen.house = 1; keep(); sound.play('fanfare'); ui.moment({ art: 'present', title: 'Somebody has left the kitchen door open', text: 'There is a whole house through there, and nobody has put anything away.', yes: 'Go and look', no: 'Later' }, () => travel({ k: 'house', n: 1 })); return; }
    if (K.has('car', OURS, save) && !save.seen.ours) { save.seen.ours = 1; keep(); sound.play('fanfare'); const under = shows('body') > 5 || shows('engine') > 2 || shows('coins') > 1; ui.moment({ pic: `car:${OURS}:0`, title: 'That is your car', text: under ? 'Your own Ioniq 9 has turned up in the yard, just as it comes. Your upgrades still work, and Cars, in the garage, puts them on show.' : 'Your own Ioniq 9 has turned up in the yard. Everything you have bolted on goes with it.', yes: 'Get in', no: 'Later' }, () => { if (under) K.asIs(save, OURS, true); tryOn('car', OURS); }); return; }
    if (save.rnd > 0 && !K.has('hat', PAPER, save)) { K.give('hat', PAPER, save); keep(); sound.play('fanfare'); ui.moment({ pic: canPic('hat', PAPER) ? `hat:${PAPER}:0` : '', title: 'A paper crown', text: 'It fell out of a cracker on the way through.', yes: 'Put it on', no: 'Later' }, () => tryOn('hat', PAPER)); return; }
    if (moon.card(save)) return;
    const met = save.seen.men, unmet = ['tyla', 'callum'].filter((k) => !save.seen[k] && chosen() !== k);      // whoever has turned up since he last looked. Not somebody he has at the wheel already
    if (save.runs > 5 && !(met && !unmet.length)) { save.seen.men = save.seen.tyla = save.seen.callum = 1; keep(); sound.play('fanfare'); ui.moment(Object.assign(!met ? { faces: ['danny', 'jordan', 'tyla', 'callum'], title: 'Everybody wants a go', text: 'Danny, Jordan, Tyla and Callum can drive now. They are in the garage, under Driver.' } : unmet.length > 1 ? { faces: unmet, title: 'Tyla and Callum want a go', text: 'They can drive now. They are in the garage, under Driver.' } : unmet[0] === 'tyla' ? { faces: unmet, title: 'Tyla wants a go', text: 'She can drive now. She is in the garage, under Driver.' } : { faces: unmet, title: 'Callum wants a go', text: 'He can drive now. He is in the garage, under Driver.' }, { yes: 'Open the garage', no: 'Later' }), () => { ui.tab = 'man'; ui.openSheet('garage'); }); return; }
    if (save.runs > 5 && !save.seen.m3) { save.seen.m3 = 1; keep(); sound.play('fanfare'); ui.moment({ pic: `car:${K.mine(K.MAN.findIndex((q) => q.car))}:0`, title: 'Callum has brought his own car', text: 'It is free, and anybody can drive it. You can keep any car just as it comes now, too. Your upgrades still work, they just do not show.', yes: 'Show me', no: 'Later' }, () => { ui.tab = 'car'; ui.openSheet('garage'); }); return; }
    if (!save.seen.yard && !world.indoors && save.coins >= K.YARD[0].p && !(save.own.yard && save.own.yard.length)) {      // more coins than the car needs for once: there is something else to spend them on
      save.seen.yard = 1; keep(); sound.play('fanfare'); ui.moment({ art: 'yard', title: 'Do the place up', text: 'This place could do with a bit of work. You can buy things for the start line now, and they stay there.', yes: 'Have a look', no: 'Later' }, () => ui.openSheet('yard')); return;
    }
    if (save.gifts > (save.told | 0)) { const n = K.gift(save.told | 0)[1]; save.told = (save.told | 0) + 1; keep(); if (!save.box[n]) { moments(); return; } sound.play('fanfare'); ui.moment({ pic: canPic('chest', n) ? `chest:${n}:0` : '', title: K.CHEST[n].name, text: `That is for ${K.gift(save.told - 1)[0]} stars. ${K.CHEST[n].does}.`, yes: 'Open it', no: 'Later' }, () => openChest(n)); }
  }

  /* ---------- off to a party ---------- */
  // He has said yes to somebody who wants to race, or somebody he asked has said yes to him. Off he goes from wherever he is, and whatever he was in the middle of is paid for first, once over.
  // to: the party's code, or nothing for the one he has already. soft: only when he has finished what he is doing.
  let bound = null, going = false;      // going: the shutter is coming down on whatever he was doing
  function joinUp(c, soft) { if (LS.Net.racing || (soft && bound && !bound.soft)) return; bound = { c: c || '', soft: !!soft }; hurry(); }
  function hurry() {
    if (!bound || going) return; if (LS.Net.racing) { bound = null; return; } if (ad >= 0 || (over && over.done) || mode === 'load' || (hold && mode === 'home')) return;      // he is being paid just now, or the shutter is on its way
    if (mode === 'home' && tour <= 0) { arrive(); return; } if (bound.soft) return; if (mode === 'trip') { leave(); return; } if (mode === 'show' && (!showing || showing.id !== 'chest')) return;      // something being bolted on takes a second or two
    going = true; if (paused) resume(); sound.play('whoosh'); ui.wipe(() => {
      if (ad >= 0 || (over && over.done) || mode === 'trip') { going = false; return; } grab = null; fingers.clear(); ui.stick(null); ui.hint(''); clearTimeout(late); rv.jx = rv.jy = rv.push = 0; rv.out = false;
      if (mode === 'show') { trial = null; fit(save); endShow(); }      /* what was in the chest is his already: it is in the garage */ else bank(); going = false; goHome(); arrive();
    });
  }
  // What this go was worth, as if it had stopped here. A race against the computer that he walks out of is not one he has lost: he has the coins he picked up, and that is all.
  function bank() {
    if (mode === 'run' && race.on && !run.won) { save.coins += Math.round(run.coins); keep(); return; } if (mode === 'run') { if (!run.done) Sim.finish(run); events(); } if ((mode !== 'stopped' && mode !== 'over') || !over || over.done) return;
    over.done = true; save.coins += over.total + over.prize; save.owed = 0; if (over.met) { save.goals++; save.goal = Sim.newGoal(save); } keep();
  }
  function arrive() {
    const b = bound, N = LS.Net; bound = null; if (!b || N.racing) return; ui.putBy(); if (LS.Selfie) LS.Selfie.away(); N.use(act); save.seen.race = 1; keep();
    if (b.c) { if (ui.open === 'race') { if (N.room !== b.c || !N.inside) N.join(b.c); return; } if (ui.open) ui.closeSheet(); N.to(b.c, save); ui.openSheet('race'); return; }
    if (ui.open !== 'race') { if (ui.open) ui.closeSheet(); ui.openSheet('race'); } if (!N.room) N.host();
  }
  setInterval(() => { if (bound) hurry(); }, 250);
  // He asks somebody to race: into the party he is looking at, or else one of his own, which makes him the host
  function party() { const N = LS.Net; ui.putBy(); if (LS.Selfie) LS.Selfie.away(); if (tour > 0) endTour(); N.use(act); if (ui.open === 'race') { if (!N.room) N.host(); return; } if (ui.open) ui.closeSheet(); N.host(); save.seen.race = 1; ui.openSheet('race'); }
  // Somebody he asked is on their way. true: he is there to meet them. Otherwise he goes as soon as this go is over, or when he says so
  function come() { if (ui.open === 'race') return true; joinUp('', true); return !bound; }
  const PAPER = K.HAT.findIndex((q) => q.id === 'paper'), OURS = K.CAR.findIndex((q) => q.id === 'ioniq');

  /* ---------- on to the next level ---------- */
  // His own car drives over the map to the next level, so he sees how far he has got and how many there are before the next place. A tap hurries it along.
  const FLAT = { ground: () => 0, height: () => 0, across: () => 0, map: { id: 'trip' }, goal: 0, roomAt: () => 0 }; let cam0 = 0;
  function setOff(n) {
    const S = trips.start(n, save); if (calm) S.t = S.end; setMode('trip'); world.clear(false); sling.g.visible = false; fx.clear(); fit(save); car.settle(); car.snap(); mood = 'glad'; cut = true; cam0 = 0; shake = 0;
    view = Object.create(run); Object.assign(view, { track: FLAT, air: false, airT: 0, tumble: 0, th: 0, vx: 0, vy: 0, jx: 0, side: 0, phase: 'drive', done: false, burn: 0, shove: 0, wet: 0, drift: 0, slip: 0, bat: 0, y: REST });
    U.uBend.value = 0; U.uAmp.value.set(0, 0); U.uCv.value.set(0, 0); U.uS0.value = 0; U.uFloor.value = 0; U.uPane.value = 0; if (U.uMuddy) U.uMuddy.value = 0.25; ui.route(n); sound.play('paper');
  }
  function stepTrip(dt) {
    const S = trips.step(dt), T0 = S.t, moving = S.u > 0 && S.u < 1, slim = W / H < 0.62; view.s = -S.z; view.x = S.x; view.v = S.v; view.yaw = S.yaw; view.jx = S.turn; view.bat = moving ? 1 : 0; view.t = T0;
    if (moving && !S.off) { S.off = true; sound.play('whirl', 1); car.pitch(0.8); fx.dust(S.x, 0, S.z + 2, 12, 6, 4, 1); buzz(20); }
    if (moving && S.a !== S.b && S.u > 0.5 && !S.over) { S.over = true; sound.play('room'); ui.say(ROOMS[S.b].name); ui.route(S.n, true); buzz([20, 40, 20]); }
    if (T0 >= S.end && !S.shown) { S.shown = true; if (S.a !== S.b && !S.over) { S.over = true; ui.route(S.n, true); } world.pin(S.B[0] + (S.side > 0 ? 3.5 : -6.4), S.B[1] - 0.6, 0.95); setTimeout(() => { if (mode === 'trip') { sound.play('flag'); buzz(30); } }, 190); ui.routeEnd(S.n + 1); sound.play('stop'); car.kick(0.8); }
    if (T0 >= S.end + trips.HOLD) leave();
    car.update(view, dt, { revs: moving ? 0 : 2, squat: 0, pull: 0, show: '', mood, look: S.shown ? 1.7 : 0, still: !moving, cut, chute: false });
    if (moving && S.v > 3) for (const p of car.touch) if (Math.random() < dt * 34) fx.puff(p.x + rnd(-0.2, 0.2), 0.25, p.z + 0.3, rnd(-1.4, 1.4), rnd(0.6, 2), rnd(0, 2), rnd(0.5, 1.1), 0.4, rnd(1.6, 3), fx.dirt, 0.34, 0, -0.5, 1.6);
    trips.camera(cam, slim, shape === 'wide', cut); const a = W / H, base = clamp((Math.atan(Math.tan((19.5 * Math.PI) / 180) / a) * 360) / Math.PI, 36, 58); cam.fov = base; cam.setViewOffset(W, H, shape === 'wide' ? -W * 0.06 : 0, shape === 'wide' ? 0 : -H * 0.03, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uPix.value = (2 * Math.tan((base * Math.PI) / 360)) / (H * dpr); cut = false; fov = base;
    world.tableTop(cam, dt, S.x, S.z, S.a, S.b, ease(0.35, 0.65, S.u)); fx.update(dt, view, cam, S.v, calm); ears.room = S.u > 0.5 ? S.b : S.a; ears.line = 0; ears.pull = 0; ears.moving = false; sound.drive(view, rigged, dt || 0.001, ears); renderer.render(scene, cam);
  }
  function leave() { if (mode !== 'trip' || cam0) return; cam0 = 1; sound.play('whoosh'); ui.wipe(() => { trips.stop(); ui.route(0); sling.g.visible = true; goHome(); moments(); }); }
  document.addEventListener('pointerdown', () => { const S = trips && trips.now; if (mode !== 'trip' || !S || S.t < 0.4) return; if (S.t < S.end) S.t = S.end; else if (S.t > S.end + 0.35) leave(); });

  /* ---------- pausing ---------- */
  function pause() { if (race.linked) { grab = null; run.jx = run.jy = 0; ui.stick(null); if (mode === 'pull') pullTo = 0; } else if (mode === 'run' || mode === 'pull') { if (mode === 'pull') { grab = null; pullTo = 0; setMode('ready'); coach(); } else { paused = true; grab = null; run.jx = run.jy = 0; ui.stick(null); ui.app.classList.add('paused'); } } sound.hush(); keep(); }
  function resume() { paused = false; ui.app.classList.remove('paused'); sound.resume(); tick0 = 0; }
  $('#resume').addEventListener('click', resume);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); return; } if (mode === 'home' || mode === 'ready') { const s = stored(); if (s && newer(s, save)) { take(); goHome(); } } fingers.clear(); rv.jx = rv.jy = 0; ui.stick(null); if (!paused) { if (ad < 0) sound.resume(); tick0 = 0; } App.newer(); });
  addEventListener('pagehide', keep);

  /* ---------- size ---------- */
  function wantDpr() { const d = window.devicePixelRatio || 1; return save.gfx === 'low' ? Math.min(d, 1) : save.gfx === 'high' ? Math.min(d, 2.25) : Math.min(d, save.dpr || 1.75); }
  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), was = shape; W = w; H = h; dpr = Math.max(wantDpr(), SZ / Math.min(w, h)); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; shape = ui.size(w, h, window.devicePixelRatio || 1); fx.size(h * dpr); cut = true;
    if (mode === 'stopped' || mode === 'over') world.flagSize(W / H < 0.62 ? 0.76 : 1);
    if (mode === 'home' || mode === 'ready' || mode === 'pull' || mode === 'show') ui.idle(long() ? save.best | 0 : 0);      // the tape is wiped by a change of size
    if (was !== shape && mode === 'run' && run.t > 0.2) pause();     // folded or unfolded while driving
  }

  /* ---------- camera ---------- */
  // It works in the straight-road world, then gets moved over to where the bend puts that spot.
  const cp = new T.Vector3(0, 6, 14), cl = new T.Vector3(0, 1, 0), gp = new T.Vector3(), gl = new T.Vector3(), tmp = new T.Vector3(); const G = (v) => ({ v, d: 0 }), orb = { a: G(-2.72), r: G(10), h: G(3) }, aimed = { x: G(0), y: G(1), z: G(0) }, fly = new T.Vector3(), flyTo = new T.Vector3(), near_ = new T.Vector3(); let circling = false, scout = null, fov = 55,      /* scout: where a camera without the car is, for the world to draw round */
    ox = 0, oy = 0, cut = true, lag = 0, tilt = 0, rise = 0;
  const sheetH = (id) => { const e = $(id); return shape === 'wide' ? [e.offsetWidth, 0] : [0, e.offsetHeight]; };
  // Round one part of the car, in the garage or fresh out of a chest.
  function closeUp(dt) {
    const f = W / H < 0.62 ? (part.whole ? 60 : 44) : 36, [qx, qy] = ui.open ? sheetH('#sheet') : [0, $('#found').offsetHeight], top_ = ui.open ? 58 : 14, low_ = ui.open ? 0 : 74, wide = shape === 'wide', free = [(W - qx - 20) / W, clamp((H - qy - top_ - low_) / H, 0.2, 1)];
    car.body.localToWorld(near_.set(...part.mid)); eye.step(dt, near_, eye.fit(part.pts, f, W / H, free[0], free[1]) * (part.close ? part.near : part.wide), 18.5, (x, z) => Math.max(track.ground(view.s, view.x) + 0.3, world.land(clamp(-z, -40, 1e9), x) + 0.5), gp, gl);
    cp.copy(gp); cl.copy(gl); return [f, -qx / 2, (qy + low_ - top_) / 2 - (wide ? 0 : 4)];
  }
  // Looking round without the car: the room holds still, and the camera goes where he points it.
  function wander(dt) {
    LS.wind(0); roam.place(cam); const e = 1 - Math.exp(-dt * 5), a = W / H; fov += (clamp((Math.atan(Math.tan((27 * Math.PI) / 180) / Math.max(0.55, a)) * 360) / Math.PI, 50, 74) - fov) * e; ox -= ox * e; oy -= oy * e; tilt = shake = 0; circling = false;
    cam.fov = fov; cam.setViewOffset(W, H, -ox, oy, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uPix.value = (2 * Math.tan((fov * Math.PI) / 360)) / (H * dpr); U.uFloor.value = track.ground(0, 0); scout = roam.eye; cut = false;
  }
  // With a whole body on, the nose sticks out further than the frame does. Back off until every corner is above the panel and between the edges.
  function roomFor(least, a, h, look, fov_, bx_, by_, drop) {
    if (!hull) { room4(Object.values(car.parts()).flat()); hull = []; for (let i = 0; i < dots.length; i += 3) { bv.set(dots[i], dots[i + 1], dots[i + 2]).applyMatrix4(car.body.matrixWorld); hull.push(bv.x - view.x, bv.y - H0(), bv.z + view.s); } hullAt = ''; }
    const key = [W, H, bx_, by_, least.toFixed(1)].join(); if (key === hullAt) return hullR; hullAt = key; const t = Math.tan((fov_ * Math.PI) / 360), low = H / 2 - by_ / 2 - drop - 12, side = (W - bx_) / 2 - 5, sa = Math.sin(a), ca = Math.cos(a); let r = least;
    for (; r < least * 1.6; r += 0.15) {
      const X = sa * r, Y = h, Z = ca * r, fx_ = look[0] - X, fy = look[1] - Y, fz = look[2] - Z, n = Math.hypot(fx_, fy, fz), f = [fx_ / n, fy / n, fz / n], m = Math.hypot(f[0], f[2]), rt = [-f[2] / m, 0, f[0] / m], up = [rt[1] * f[2] - rt[2] * f[1], rt[2] * f[0] - rt[0] * f[2], rt[0] * f[1] - rt[1] * f[0]]; let fits = true;
      for (let i = 0; i < hull.length && fits; i += 3) { const x = hull[i] - X, y = hull[i + 1] - Y, z = hull[i + 2] - Z, d = x * f[0] + y * f[1] + z * f[2], q = H / 2 / (t * Math.max(0.1, d)); if (-(x * up[0] + y * up[1] + z * up[2]) * q > low || Math.abs(x * rt[0] + z * rt[2]) * q > side + (hull[i + 2] > 0.4 ? 26 : 0)) fits = false;      /* the tail may go over the edge a little, the nose not */ }
      if (fits) break;
    }
    return (hullR = r);
  }
  function camera(dt) {      // orbit: circling him, so the camera never cuts through the car
    scout = null; if (mode === 'roam') { wander(dt); return; }
    const a = W / H, slim = a < 0.62, x = view.x, y = view.y, s = view.s, z = -s, v = run.v, base = clamp((Math.atan(Math.tan((19.5 * Math.PI) / 180) / a) * 360) / Math.PI, 40, 70); let f = base, k = 7, sx = 0, sy = 0, roll = 0;
    const L0 = lane(), rig = eye.on, orbit = !rig && (mode === 'home' || mode === 'load' || mode === 'ready' || mode === 'pull'), h0 = H0();
    if (rig) { circling = false; [f, sx, sy] = part ? closeUp(dt) : yard.look(dt, W, H, shape === 'wide', ui.open ? sheetH('#sheet') : null, gp, gl); }
    if (orbit) {
      if (!circling) { circling = true; const X = cp.x - x, Z = cp.z - z; orb.a = G(Math.atan2(X, Z)); orb.r = G(Math.hypot(X, Z)); orb.h = G(cp.y - h0); for (const q of ['x', 'y', 'z']) aimed[q] = G(cl[q]); }      // from wherever it was
      const [bx, by] = sheetH('#home'), p = pull, m = mode === 'pull' || mode === 'ready', big = (shows('wings') + shows('rocket') + shows('engine')) / 13; let A = -2.72 + Math.sin(clock * 0.35) * 0.07, R = (slim ? 8.0 : shape === 'wide' ? 7.4 : 7.8) * (1 + big * 0.34 + car.man.g.position.y * 0.10), h = 1.95 + big * 0.9; gl.set(0, h0 + 1.22 + big * 0.25 + car.man.g.position.y * 0.40, 0.1); f = Math.min(base, 50); sx = -bx / 2; sy = by / 2 - (shape === 'wide' ? 24 : 40); k = 4.5; { const drum = shows('body') > 5, sq = shape === 'square'; if (drum) { R *= 1.10; gl.z = -0.75; } if (!m && !ui.open && (sq || (!drum && K.CAR[dressed().wear.car | 0].id))) { if (!drum) gl.z = -0.5; gl.y += slim ? 0.30 : 0.12; R = roomFor(R, -2.72, h, [0, gl.y - h0, gl.z], f, bx, by, shape === 'wide' ? 24 : 40); } }      /* unfolded, Play leaves less height, so there any car gets the room it needs */
      if (ui.open) { const [qx, qy] = sheetH('#sheet'); A = -0.9 - clock * 0.22; R = (slim ? 11.5 : 10) * (1 + big * 0.16); h = 3.4; gl.set(0, h0 + 1.05 + big * 0.7, 0); sx = -qx / 2; sy = qy / 2; }
      else if (!m) { if (!fingers.size) { spinT += dt; spin = wrap(spin + spinV * dt); spinV *= Math.exp(-dt * 3.2); if (spinT > 3) spin *= Math.exp(-dt * 1.5); } A += spin; } else { spin = spinV = 0; }      /* he can turn himself round on the start screen; left alone, it swings back */
      if (m) { A = 0; R = 11 + p * 1.8; h = (slim ? 6.4 : 5.2) - p * 0.9; { const k_ = ease(1.75, 0.2, Math.abs(wrap(orb.a.v))); gl.set(L0 + (x - L0) * 0.3, h0 + lerp(1.2, slim ? 0.2 : 0.7, k_), z - 11 * k_); }      /* he stays in the middle of the picture until it is nearly behind him */ f = base + 2 - p * 6; sx = sy = 0; k = 8; }
      const q = mode === 'pull' ? 0.22 : mode === 'ready' ? 0.42 : fingers.size || spinT < 3 ? 0.16 : 0.46; if (cut) { orb.a = G(A); orb.r = G(R); orb.h = G(h); aimed.x = G(gl.x); aimed.y = G(gl.y); aimed.z = G(gl.z); }
      orb.a.v = wrap(orb.a.v); LS.glide(orb.a, orb.a.v + wrap(A - orb.a.v), q, dt); LS.glide(orb.r, R, q, dt); LS.glide(orb.h, h, q, dt); { const w = m ? Math.min(q, 0.26) : Math.min(q, 0.2); LS.glide(aimed.x, gl.x, w, dt); LS.glide(aimed.y, gl.y, w, dt); LS.glide(aimed.z, gl.z, w, dt); } gl.set(aimed.x.v, aimed.y.v, aimed.z.v); gp.set(m ? L0 + (x - L0) * 0.4 + Math.sin(orb.a.v) * orb.r.v : x + Math.sin(orb.a.v) * orb.r.v, h0 + orb.h.v + 5.6 * ease(0.46, 0.92, Math.abs(Math.sin(orb.a.v))), z + Math.cos(orb.a.v) * orb.r.v);      /* up and over the slingshot, which stands on either side of him */
    } else if (!rig) circling = false;
    if (tour > 0 && orbit) {
      tour -= dt; const u = clamp(1 - tour / TOUR, 0, 1), q = u * (1.12 - 0.12 * u * u) + 0.16 * u * (1 - u) * (0.5 - u), w = ease(0.86, 1, u); if (track.map.id === 'cheese') { scout = null; LS.farFly(clamp(1 - tour / LS.FAR_TOUR, 0, 1), H0(), fly, flyTo); } else scout = roam.fly(Math.min(1, q / 0.97), fly, flyTo); gp.lerpVectors(fly, gp, w); gl.lerpVectors(flyTo, gl, w); sx *= w; sy *= w; f = lerp(base + 5, f, w); cut = true; if (tour <= 0) scout = null;
      if (tour <= 0) { cut = false; ui.app.classList.remove('tour'); coach(); setTimeout(moments, 600); }
    }
    if (orbit || rig) { /* done above */ } else if (mode === 'grid') { race.look(gp, gl, slim); f = Math.min(base, 56); k = 9; } else if (mode === 'show') { const S = showing; if (S) { const [d, R, at] = S.L, c = S.id === 'sling' ? tmp.set(at[0], at[1] + h0, at[2]) : car.spot(at), n = Math.hypot(...d), q = (R * (S.id === 'sling' ? (slim ? 1.9 : 1.12) : slim ? 1.34 : 0.92)) / n, t = (tMode - 0.4) * (S.id === 'sling' ? 0.03 : 0.14); gp.set(c.x + (d[0] * Math.cos(t) - d[2] * Math.sin(t)) * q, c.y + d[1] * q, c.z + (d[2] * Math.cos(t) + d[0] * Math.sin(t)) * q); gl.copy(c); if (S.id !== 'sling') gl.lerp(tmp.set(x, y + 0.9, z), 0.24); f = S.id === 'sling' && slim ? 63 : Math.min(base, 48); k = 6.5; } }
    else if (mode === 'run') {
      // well back and up, so he can see what is coming; it drops behind when he shoots off and swings wide in a slide
      const far_ = clamp((v - 14) / 60, 0, 1), up_ = view.y - REST - track.ground(s, x), back = (slim ? 18.5 : 16.5) + far_ * 3.5 + clamp(up_ * 0.35, 0, 3.5), hi = (slim ? 9.0 : 7.4) + far_ * 0.8, fw = slim ? 0.62 : 0.55, gy = track.height(Math.max(-30, s - back)); rise += ((run.air ? clamp(up_, 0, 14) : 0) - rise) * (1 - Math.exp(-dt * 5)); lag += (clamp(v * 0.055, 0, 4) - lag) * (1 - Math.exp(-dt * 3));
      const wx = track.wide ? x - clamp(x * (1 - fw), -3.4, 3.4) : x * fw;      // a wide road: the camera goes most of the way with him
      gp.set(wx, Math.max(y + hi - up_ * 0.35, gy + 3.4), z + back + lag); gl.set(track.wide ? wx + (x - wx) * 0.16 : x * (fw + 0.06), y - rise * 0.52 - (slim ? 1.2 : 0.4), z - (slim ? 15 : 14)); roll = clamp(run.vx * -0.0032 - (Math.abs(run.drift) > 0.3 ? Math.sign(run.drift) * 0.02 : 0), -0.05, 0.05);
      f = base + (calm ? 0 : far_ * (6 + 2 * LS.air.wide) + (run.burn > 0 ? 7 + 4 * LS.air.wide : 0) + (run.shove > 0 ? 4 + 2 * LS.air.wide : 0)); k = 8;
    } else { // stopped, results
      const t = clamp((tMode + (mode === 'over' ? 1.35 : 0)) / 1.6, 0, 1), [A1, R1] = END(), an = lerp(0.1, A1 * (over ? over.side : -1), t * t * (3 - 2 * t)) + Math.sin(tMode * 0.4) * 0.1 * t, q = mode === 'over' ? sheetH('#result') : [0, 0], R = R1 * (q[1] ? clamp(((slim ? 0.58 : 0.53) * H) / (H - q[1]), 1, 1.35) : 1);      // a taller panel leaves less room, so stand further back
      gp.set(x + Math.sin(an) * R, y + 3.4, z + Math.cos(an) * R); gp.y = Math.max(gp.y, world.land(clamp(-gp.z, -40, 1e9), gp.x) + 2.4); for (let i = 1; i < 7; i++) { const u = i / 7, need = world.land(clamp(-lerp(gp.z, z, u), -40, 1e9), lerp(gp.x, x, u)) + 0.5, line = lerp(gp.y, y + 0.6, u); if (need > line) gp.y += Math.min(6, (need - line) / (1 - u)); } gl.set(x + 0.7 * t, y + (slim ? 1.9 : 1.6), z - 0.6 * t); f = Math.min(base, 52); k = 3.4; sx = -q[0] / 2; sy = q[1] / 2 - (q[1] ? 10 : 0);
    }
    const e = cut ? 1 : 1 - Math.exp(-dt * k);
    if (orbit || rig) { cp.copy(gp); cl.copy(gl); } else if (mode === 'run' && !cut) { cp.z = gp.z + (cp.z - gp.z) * Math.exp(-dt * 13); cp.x += (gp.x - cp.x) * e; cp.y += (gp.y - cp.y) * (1 - Math.exp(-dt * 6)); cl.z = gl.z + (cl.z - gl.z) * Math.exp(-dt * 16); cl.x += (gl.x - cl.x) * e; cl.y += (gl.y - cl.y) * (1 - Math.exp(-dt * 7)); } else { cp.lerp(gp, e); cl.lerp(gl, e); }
    fov += (f - fov) * (cut ? 1 : 1 - Math.exp(-dt * 6)); ox += (sx - ox) * (cut ? 1 : 1 - Math.exp(-dt * 7)); oy += (sy - oy) * (cut ? 1 : 1 - Math.exp(-dt * 7)); tilt += (roll - tilt) * (cut ? 1 : 1 - Math.exp(-dt * 6)); cut = false;
    shake = Math.max(0, shake - dt * 1.9); const sh = calm ? 0 : shake * shake * 0.6, rough = mode === 'run' && !run.air && run.phase === 'drive' ? run.st.rough * clamp(v / 26, 0, 1.2) * 0.030 + clamp((v - 45) / 60, 0, 1) * 0.02 : mode === 'pull' && pull > 0.94 ? 0.02 : 0, r = calm ? 0 : rough, j = () => (Math.random() - 0.5) * (sh * 2 + r * 2);
    LS.wind(s); LS.foldAt(cam.position.copy(cp)); cam.position.x += LS.windAt(-cp.z) + j(); cam.position.y += j() - LS.dropAt(-cp.z) * 0.4; LS.foldAt(tmp.copy(cl)); tmp.x += LS.windAt(-cl.z) * (mode === 'run' ? 1.2 : 1); cam.lookAt(tmp); cam.rotateZ(tilt + (sh ? (Math.random() - 0.5) * sh * 0.05 : 0));
    cam.fov = fov; cam.setViewOffset(W, H, -ox, oy, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uPix.value = (2 * Math.tan((fov * Math.PI) / 360)) / (H * dpr); U.uFloor.value = track.ground(s, x);
  }

  /* ---------- a race ---------- */
  // n: which one. seats: everybody in it, him included, in the same order on every phone. Nobody: he races k robots, or as many as he picked last time.
  let hold = null;
  async function toRace(n, o, k, z) {
    if (mode !== 'home' || hold) return false; hold = o || {}; const seats = hold.seats || (() => { const id = race.idOf(save), a = race.crew([{ id, name: save.name || race.CREW[id].name }], clamp(k || (save.race && save.race.solo) || race.LEAST - 1, 1, race.SEATS - 1), race.IDS, hold.no); a.splice((Math.random() * (a.length + 1)) | 0, 0, { kind: 'me', save }); return a; })(), who = [...new Set(seats.map((s) => (s.id === undefined ? race.idOf(s.save) : s.id)))];
    save.race = Object.assign({ n: 1, runs: 0, wins: 0 }, save.race, { n }); keep(); if (ui.open) ui.closeSheet(); ui.hint('');
    try { if (!who.every((id) => LS.manHere(id))) { ui.busy('Fetching the others'); await Promise.race([Promise.all(who.map((id) => LS.loadMan(id))), new Promise((r) => setTimeout(r, hold.link ? 1500 : 20000))]); } } catch (e) { /* somebody else sits in for them */ }
    const more = seats.map((s) => LS.dreamFor(s.save)).filter(Boolean); if (more.length) { ui.busy('Fetching the others'); await Promise.race([Promise.all(more), new Promise((r) => setTimeout(r, hold.link ? 1500 : 20000))]); } ui.busy('');
    const go = () => { if (!hold) return; race.set(Object.assign({ n, z: z === undefined ? save.race.size : z, seed: (Math.random() * 1e9) | 0 }, hold, { seats })); park(); setMode('grid'); cut = true; arm(); sound.play('grid'); }; sound.play('whoosh'); ui.wipe(go);
  }

  /* ---------- the loop ---------- */
  let tick0 = 0, puffT = 0, skidT = 0;
  function frame(now) { requestAnimationFrame(frame); if (!tick0) { tick0 = now; return; } const real = now - tick0, dt = Math.min(race.on ? 0.25 : 0.05, real / 1000); tick0 = now; if (document.hidden || (LS.Selfie && LS.Selfie.on)) return; step(dt, real); }      // nothing of the yard shows behind the photos, so the phone has only the camera to see to
  const near = (a, b, k) => a + wrap(b - a) * k;
  // Dirt off the wheels, sparks off bare metal, smoke off whatever is burning.
  function muck(dt) {
    const z = -view.s, v = run.v, y = view.y - REST, t = car.tier(), on = car.feet(), ground = !run.air; puffT -= dt; skidT -= dt;
    if (ground && v > 3) {
      const slide = clamp(Math.abs(run.slip) * 2 + Math.abs(run.drift) * 0.8 + (run.wet > 0 ? 0.6 : 0) + (run.shove > 0 ? 0.4 : 0), 0, 1.5); fx.trail(run, car.touch, on < 2 ? 0.10 : on > 4 ? 0.26 : 0.13, clamp((on < 2 ? 0.62 : 0.26) + slide * 0.35, 0, 0.85), run.airT === 0 && run.air === false && muck.was); muck.was = false;
      if (puffT <= 0) { puffT = low ? 0.05 : 0.022; const big = clamp(v / 40, 0.25, 1.2); for (const p of car.touch) { if (Math.random() < 0.35 + slide * 0.4 + (on < 2 ? 0.3 : 0)) fx.puff(p.x + rnd(-0.2, 0.2), y + 0.25, p.z + 0.3, rnd(-1.4, 1.4) + Math.sign(p.x - view.x) * 1.0, rnd(0.6, 2.4), -v * 0.42, rnd(0.6, 1.3), rnd(0.35, 0.7), rnd(1.6, 3.2) * (0.6 + big * 0.5) * (1 + slide * 0.4), fx.dirt, 0.20 + 0.16 * big + slide * 0.14, 0, -0.5, 1.6); if (Math.random() < 0.16 + slide * 0.35 + (run.wet > 0 ? 0.8 : 0)) fx.clods(p.x, y, p.z, 1, 4 + v * 0.10, -v * 0.35); } }
      if (skidT <= 0 && on < 2) { skidT = 0.016; for (const p of car.skids()) if (Math.random() < clamp(v / 16, 0.1, 0.95) * clamp(run.load, 0.2, 1.4)) fx.spark(p.x + rnd(-0.1, 0.1), y + 0.06, p.z, rnd(-3, 3) + run.vx * 0.3, rnd(0.6, 5), -v * rnd(0.1, 0.55), rnd(0.18, 0.5), Math.random() < 0.3 ? '#FFE2A0' : '#FF9A2E', y); }
    } else muck.was = true;
    if (run.burn > 0) { const p = car.spot('hoop'); if (!LS.Styles.burn(fx, p, v)) { for (let i = 0; i < 2; i++) fx.puff(p.x + rnd(-0.6, 0.6), p.y + 0.3, p.z + 1.6, rnd(-1.6, 1.6), rnd(0.4, 2.6), -v * 0.30, rnd(0.8, 1.4), 1.0, 4.6, '#B9AFA2', 0.30, 0, -0.4, 1); fx.spark(p.x, p.y + 0.3, p.z + 1.4, rnd(-5, 5), rnd(-5, 5), -v * 0.2 + rnd(4, 12), rnd(0.2, 0.5), '#FFA83A'); } }
    else if (t.engine && run.bat > 0 && Math.random() < dt * (t.engine === 1 ? 26 : 16)) { const p = car.spot(t.engine === 1 ? [0.42, 0.95, -1.1] : [Math.random() < 0.5 ? 0.75 : -0.75, 0.8, -1.2]); fx.puff(p.x, p.y, p.z, rnd(-0.4, 0.4), rnd(0.8, 1.8), -v * 0.25, rnd(0.5, 1), 0.22, 1.5, t.engine === 1 ? '#5F5A55' : '#7D766E', 0.34, 0, -0.8, 1.4); }
  }
  function step(dt, real) {
    if (paused) dt = 0; clock += dt; tMode += dt; U.uTime.value = clock; if (mode === 'trip') { stepTrip(dt || 1e-4); return; }
    if (race.on) { slow = 1; slowT = 0; if (race.me.fin) recount(); if (mode === 'grid' && race.t >= -race.COUNT - 0.35) { setMode('ready'); coach(); } if (race.t > race.LATE && (mode === 'ready' || mode === 'pull')) { if (mode === 'ready') { pull = pullTo = 0.62; setMode('pull'); } else pullTo = Math.max(pullTo, 0.3); release(); } }      /* nobody holds a race up: after a bit the catch goes by itself */
    if (mode === 'pull') {
      const was = pull; pull += (pullTo - pull) * Math.min(1, dt * 22); view.s = -PULL * pull; view.x += (lane() + (race.on ? aim * 0.8 : aim * 2.2) * pull - view.x) * Math.min(1, dt * 9); view.y = track.ground(view.s, view.x) + REST; const n = Math.floor(pull * 12); if (n > lastNotch) { sound.play('notch', pull); buzz(8); } lastNotch = n; tug = Math.abs(pull - was) > 0.002;
      if (Math.abs(pull - was) > 0.003) { const p = car.touch[Math.random() < 0.5 ? 0 : 1]; fx.puff(p.x, view.y - REST + 0.2, p.z, rnd(-1, 1), rnd(0.3, 1.2), rnd(-1, 1), 0.8, 0.4, 1.6, fx.dirt, 0.25, 0, -0.4, 1.6); }
      if (pull > 0.94) { swingT += dt; needle = race.on ? race.needle() : 0.80 + 0.20 * Math.sin(swingT * 4.8 - 1.2); } else { swingT = 0; needle = race.on ? race.needle() * 0.9 : pull * 0.62; } const g = pull > 0.94 && needle >= GREEN[0] && needle <= GREEN[1]; if (g && !wasGreen) sound.play('green'); wasGreen = g; ui.dial(needle, g, race.on && pull > 0.94 ? (race.t < 0 ? 'Hold it' : 'Let go!') : pull > 0.94 ? 'Let go in the green' : 'Pull all the way back'); if (!grab) release();
    } else if (mode === 'home' || mode === 'ready' || mode === 'show' || mode === 'roam' || mode === 'grid') { pull += (0 - pull) * Math.min(1, dt * 12); view.s = -PULL * pull; view.x += (lane() - view.x) * Math.min(1, dt * 8); view.y = track.ground(view.s, view.x) + REST; }
    else if (mode === 'run' && dt > 0) {
      if (keys.ArrowLeft || keys.a || keys.ArrowRight || keys.d || keys.ArrowDown || keys.s || keys.ArrowUp || keys.w || keys.on) { const L = keys.ArrowLeft || keys.a ? 1 : 0, R = keys.ArrowRight || keys.d ? 1 : 0, D = keys.ArrowDown || keys.s ? 1 : 0, P = keys.ArrowUp || keys.w ? 1 : 0; run.jx += (R - L - run.jx) * Math.min(1, dt * 14); run.jy = D - P; keys.on = !!(L || R || D || P); if (!keys.on) run.jx = run.jy = 0; } if (LS.auto) LS.auto(run, dt);
      if (slowT > 0) { slowT -= dt; if (slowT <= 0) slow = 1; } acc += dt * (calm ? 1 : slow);
      while (acc >= Sim.DT && !run.done) { prev.s = run.s; prev.x = run.x; prev.y = run.y; prev.th = run.th; prev.yaw = run.yaw; Sim.step(run); acc -= Sim.DT; } const k = run.done ? 1 : acc / Sim.DT; view.s = lerp(prev.s, run.s, k); view.x = lerp(prev.x, run.x, k); view.y = lerp(prev.y, run.y, k); view.th = near(prev.th, run.th, k); view.yaw = near(prev.yaw, run.yaw, k);
      if (run.air && run.tumble <= 0) { const n = Math.floor((Math.abs(run.spin) + 0.6) / 6.2832); if (n > flipN) { flipN = n; sound.play('whirl', n); ui.say(n > 1 ? 'x' + n : 'Flip', 'small'); } }
      events(); fireworks(dt * slow); if (mode === 'run' && run.phase === 'drive') { muck(dt * slow); moon.step(dt * slow); } if (mode === 'run' && save.runs <= 2 && run.t > 5) ui.hint('');
    } else if (mode === 'stopped' || mode === 'over') { fireworks(dt); if (mode === 'over') { /* standing still */ } else { acc = 0; view.s = run.s; view.x = run.x; view.y = run.y; view.th = run.th; view.yaw = run.yaw; if (tMode > (run.won ? 2.3 : 1.35)) { setMode('over'); ui.result(over); } } }
    if (mode === 'show' && showing && tMode > showing.until) endShow(); if (mode === 'over') { if (ad >= 0) stepAd(Math.min(250, real || dt * 1000) / 1000); else if (!over.done) ui.swing(dt); }
    if (mode === 'run' || mode === 'stopped') ui.hud(view, save.coins + run.coins, { call: run.bat <= 0 || (!save.seen.rocket && run.t > 3), mph: run.v * MPH });
    const mv = mode === 'run' ? run.v : 0, still = mode !== 'run'; view.v = mv; if (still) { view.vx = 0; view.vy = 0; if (mode !== 'stopped' && mode !== 'over') { view.th = 0; view.yaw = 0; } }
    car.update(view, dt * (mode === 'run' && !calm ? slow : 1), { revs: mode === 'pull' ? pull * 34 : 0, squat: mode === 'pull' ? pull * 0.05 : 0, pull: mode === 'pull' ? pull : 0, show: mode === 'show' && showing ? showing.id : '', mood: mode === 'show' && showing && (showing.hit || showing.id === 'chest') ? 'glad' : mood, look: mode === 'show' && showing && showing.hit && showing.L[0][2] > 0 && showing.id !== 'sling' && showing.id !== 'chest' ? 1.7 : 0, still, cut, chute, hold: race.on ? race.me.grip : null }); sling.update(view, Math.max(dt, 1e-4), mode === 'pull' ? pull : 0); if (mode === 'show') stepShow();
    if (mode === 'roam') { const on = (...k) => (k.some((q) => keys[q]) ? 1 : 0), X = on('d', 'D', 'ArrowRight') - on('a', 'A', 'ArrowLeft'), Y = on('w', 'W', 'ArrowUp') - on('s', 'S', 'ArrowDown'); rv.push *= Math.exp(-dt * 4); roam.step(dt || 1e-4, clamp(rv.jx + X, -1, 1), clamp(rv.jy + Y + rv.push, -1.6, 1.6), on('e', 'E', ' ') - on('q', 'Q')); }
    camera(dt || 1e-4); if (race.on) race.step(dt, cam); yard.update(dt, view, cam); world.update(view, dt, cam, scout); fx.update(dt, view, cam, mv, calm); { const g = track.goal ? clamp(1 - Math.abs(track.goal - view.s) / 130, 0, 1) : 0; ears.room = track.roomAt(Math.max(0, scout ? scout.s : view.s)); if (ears.room === Sim.CHEESE) ears.room = 3; ears.room = ROOMS[ears.room].hear || ears.room; ears.line = track.goal ? (mode === 'run' ? g : mode === 'stopped' || mode === 'over' ? g * 0.35 : 0) : 0; ears.pull = mode === 'pull' ? pull : 0; ears.moving = tug; sound.drive(mode === 'run' ? run : null, rigged, Math.min(0.05, dt || 0.001), ears); } if (ad < 0) renderer.render(scene, cam); if (track.map.inn && LS.tele) LS.tele(canvas, clock); if (mode === 'run' && dt) watch(real);
  }
  // If frames come in slowly, trade sharpness for smoothness. It remembers for next time.
  function watch(ms) {
    if (save.gfx !== 'auto' || ms > 200) return; info.sum += ms; if (++info.n < 45) return; info.ms = info.sum / info.n; info.sum = info.n = 0;
    if (info.ms > 20 && run.t > 1) { if (dpr > 1.05) { save.dpr = Math.max(1, dpr * 0.82); resize(); cut = false; } else if (info.cut === 0) { info.cut = 1; world.shadowSize(1024); } else if (info.cut === 1) { info.cut = 2; world.shadowSize(0); } }
  }

  /* ---------- putting it on his home screen ---------- */
  // A browser that can install the game says so after a little play. The button shows then, and never once it is installed.
  const App = window.LongShotApp || { own: false, ask: null, is: () => false }, install = $('#install');
  // Asks the phone not to clear his progress when it runs short of room. Browsers that know the game is installed say yes without bothering him.
  const safeKeep = () => { try { if (App.own && 'onbeforeinstallprompt' in window && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* not allowed here */ } };
  function putOn() { const e = App.ask; if (!e) return; App.ask = null; install.hidden = true; sound.play('tap'); asking = true; Promise.resolve(e.prompt()).then(safeKeep).catch(() => {}).then(() => { asking = false; }); }
  let asking = false;
  App.on = () => { install.hidden = false; setTimeout(moments, 600); };
  App.done = () => { install.hidden = true; safeKeep(); if (ui) ui.say('Now on your home screen', 'small'); };
  if (App.ask) App.on(); if (App.is()) safeKeep(); install.addEventListener('click', putOn);
  // A newer game has come down in the background. It opens behind the shutter while he is on the start line with nothing going on, or as he gets back there after a go.
  // Everything is saved first, and it never happens twice in ten minutes, whatever the page is up to.
  const due = () => { if (!App.fresh || asking) return false; try { return Date.now() - (+sessionStorage.getItem('long-shot-new') || 0) > 6e5; } catch (e) { return true; } };
  function turnOver() { try { sessionStorage.setItem('long-shot-new', Date.now()); } catch (e) { /* no matter */ } App.fresh = false; $('#wipe').style.cssText = 'animation:none;transform:none'; keep(); location.reload(); }
  App.newer = () => { if (!due() || mode !== 'home' || ui.open || ui.told() || grab || tour > 0 || document.hidden) return false; ui.wipe(turnOver); return true; };
  // Any quiet moment will do: the garage shut, a card read, back from looking round. If something is open he is told, and one tap gets it.
  setInterval(() => { if (due() && !App.newer()) ui.fresh(); }, 1000);

  /* ---------- opening up ---------- */
  function swap(to) {                                  // a different save takes over: one he loaded, or a new start
    const s = stored(); save = Object.assign(mend(JSON.parse(JSON.stringify(to))), { gen: Math.max(save.gen | 0, s ? s.gen | 0 : 0) + 1 }); if (save.owed) { save.coins += save.owed; save.owed = 0; } if (!save.goal) save.goal = Sim.newGoal(save);
    keep(); sound.mute(!save.sound); ui.closeSheet(); ui.app.dataset.side = save.side; if ((save.map.k === 'kitchen' && !LS.homeReady) || (save.map.k === 'house' && (LS.roomsOff() || !LS.roomsReady))) save.map = { k: 'level', n: save.lvl }; goHome();
  }
  const act = {
    buy, pic, toRace, race: () => race, keep: () => keep(), lobby: () => ui.open === 'race', sheet: () => ui.open, mode: () => mode, joinUp, party, come, buzz: (p) => buzz(p), arm: () => arm(), moments: () => moments(), selfie() { if (ui.open) ui.closeSheet(); if (LS.Selfie) LS.Selfie.open(act); }, save: () => save, sound: (n, a) => sound.play(n, a), stats: () => ({ best: Math.max(save.best, save.far), runs: save.runs }), app: () => (App.is() || !App.own ? '' : App.ask ? 'ask' : 'menu'), version: () => (App.own ? App.check() : null), putOn, opened(id) { ui.hint(''); trial = null; if (id === 'race' && LS.Net) { save.seen.race = 1; LS.Net.enter(act); } if (id === 'pals') LS.Pals.opened(); if (id === 'yard') { spin = spinV = 0; fingers.clear(); yard.opened(); } if (id === 'garage') { spin = 0; spinV = 0; fingers.clear(); save.seen.garage = 1; world.clear(true); world.space(19); sling.hide(true, true); act.tabbed(ui.tab); if ((save.seen.turn | 0) < 2) { clearTimeout(late); late = setTimeout(() => { if (ui.open === 'garage' && eye.on) { ui.hint('tap', his('Drag him to turn him round', 'Drag to look round')); late = setTimeout(() => ui.hint(''), 3600); } }, 900); } } }, closed() { if (LS.Net) LS.Net.leave(); save.roomT = 0; yard.closed(); world.space(0); eye.on = false; fingers.clear(); part = null; if (trial) { trial = null; fit(save); } if (mode !== 'home') return; sling.hide(false); ui.home(save); coach(); }, canPic,
    yard: () => yard, trial: () => trial, dropTrial() { if (trial) { trial = null; fit(save); } }, tabbed(k) { look4(k, false); if (k === 'man') { men(); save.seen.men = save.seen.tyla = save.seen.callum = 1; } }, play, back, lookRound, putAway, shows, lookNo, newest, partName, wearPart, strip, asIs, plain: () => K.plain(dressed()), allHid, car: () => dressed().wear.car | 0, refresh: (top) => ui.refresh(top), tryOn, sits: (i) => put('man', i), buyLook, openChest, travel, moonBought() { moon.bought(save); keep(); }, stars: allStars, onNow, plate(t) { save.plate = t || ' '; car.letter(save.plate); keep(); },
    set(k, v) { save[k] = v; if (k === 'sound') { sound.mute(!v); if (v) { sound.wake(); sound.play('coin'); } } if (k === 'buzz') buzz(40); if (k === 'side') ui.app.dataset.side = v; if (k === 'gfx') { save.dpr = 0; info.cut = 0; world.shadowSize(v === 'low' ? 1024 : 2048); resize(); } if (k === 'light') LS.setLook(v); sound.play('tap'); keep(); },
    wipe() { if (save.runs || save.coins) shelve('over'); swap({}); }, copies, copy: () => shelve('save'),
    load(s) { s = JSON.parse(JSON.stringify(s)); for (const id in s.up) if (!UPS[id]) delete s.up[id]; else s.up[id] = clamp(s.up[id] | 0, 0, 999); s.plate = String(s.plate || ' ').replace(/[^\p{L}\p{N} -]/gu, '').slice(0, 8) || ' '; if (save.runs || save.coins) shelve('load'); const { sound: a, buzz: b, side, gfx, dpr, light, name } = save; swap(Object.assign({}, s, { sound: a, buzz: b, side, gfx, dpr, light, name })); sound.play('pay'); buzz(40); ui.say('Loaded', 'small'); },      // how this phone is set up stays as it is
  };
  const breathe = () => new Promise((r) => setTimeout(r, 0));
  async function open() {
    if (save.map.k === 'cheese') try { await LS.loadFar(); } catch (e) { /* park() puts him on a level instead */ }
    ui = LS.UI(act); ui.app.dataset.side = save.side; ui.app.classList.toggle('hasrace', LS.raceOpen(save)); ui.app.classList.toggle('haspals', !!LS.Pals && LS.Pals.can && LS.raceOpen(save)); sound.mute(!save.sound); ui.load(0.1); if (save.map.k === 'kitchen') try { await LS.loadHome(); } catch (e) { save.map = { k: 'level', n: save.lvl }; } if (save.map.k === 'house') try { if (LS.roomsOff()) throw 0; await LS.loadRooms(); } catch (e) { save.map = { k: 'level', n: save.lvl }; } try { await Promise.all([document.fonts.load('20px Stencil'), document.fonts.load('800 15px Barlow'), LS.loadPics(), LS.yardFirst(save), Promise.race([LS.loadMan(chosen()).catch(() => {}), new Promise((r) => setTimeout(r, 15000))])]); } catch (e) { if (!LS.pics.road_n) throw e; } await breathe();
    world = LS.World(scene, { renderer, low }); ui.load(0.3); await breathe(); car = LS.Car(scene, chosen()); sling = LS.Launcher(scene); chest = LS.Chest(scene, world.itemMat); trips = LS.Trip(scene, world); roam = LS.Roam(world); fx = LS.Fx(scene, { low }); race = LS.Race({ scene, world, fx, sound, ui, low, buzz, get car() { return car; }, run: () => run, view: () => view, pull: () => pull, driving: () => mode === 'run', shake(n) { shake = Math.max(shake, n); }, });
    yard = LS.Yard(scene, world, { renderer, low, fx, sound, ui, buzz, eye, keep, cp, cl, act, pic, get mode() { return mode; }, get track() { return track; }, get dpr() { return dpr; }, get sling() { return sling; }, racing: () => race.on, begin(q) { showing = q; setMode('show'); }, end: endShow, shake(n) { shake = Math.max(shake, n); } }); moon = LS.FarPlay({ ui, sound, fx, buzz, canPic, keep, travel, tryOn, run: () => run, track: () => track, car: () => car, world: () => world, shake(n) { shake = Math.max(shake, n); } }); moon.dress(save, () => { if (mode === 'home') fit(save); }); resize(); ui.load(0.45); await breathe(); world.warm(0); ui.load(0.6); await breathe(); park(); camera(1); world.update(view, 0, cam); ui.load(0.75); await breathe();
    try { await Promise.race([renderer.compileAsync(scene, cam), new Promise((r) => setTimeout(r, 5000))]); } catch (e) { /* it will compile as it goes */ } ui.load(0.9); await breathe(); ui.home(save); ui.load(1); addEventListener('resize', resize); goHome(); if (LS.Pals) LS.Pals.start(act); const asked = LS.Net && LS.Net.can && window.RACE !== 'off' && (LS.Net.asked || LS.Net.back(save)); if (asked) { if (LS.Net.asked) LS.Net.to(asked, save); keep(); ui.app.classList.add('hasrace'); ui.openSheet('race'); } else showRound(); requestAnimationFrame(frame); setTimeout(() => { if (!asked && !App.newer()) moments(); }, 900); setTimeout(() => sound.load(), 250);
    // Unpack the later places while he is looking at the start line, so nothing stutters on the way.
    for (let r = 1; r < 4; r++) { await new Promise((q) => setTimeout(q, 350)); while (mode === 'run') await new Promise((q) => setTimeout(q, 600)); world.warm(r); }
    await new Promise((q) => setTimeout(q, 3500)); men();      // and the other two drivers, once that has settled
  }
  LS.game = { get save() { return save; }, set save(s) { save = s; }, get run() { return run; }, get mode() { return mode; }, get view() { return view; }, info, renderer, scene, cam, step, goHome, buy, fire, collect, triple, act, keep, sound, resize, get paused() { return paused; }, get dpr() { return dpr; }, get world() { return world; }, get car() { return car; }, get fx() { return fx; }, get track() { return track; }, get ui() { return ui; }, get chest() { return chest; }, get over() { return over; }, get showing() { return showing; }, get trips() { return trips; }, get yard() { return yard; }, get roam() { return roam; }, get race() { return race; }, toRace, get eye() { return eye; }, get touring() { return tour > 0; }, endTour, play, back, lookRound, putAway, setOff, travel, tryOn, buyLook, openChest, moments, set map(m) { save.map = m; goHome(); } };
  open().catch((e) => { console.error(e); $('#load p').textContent = 'This phone could not start the 3D picture. Try Chrome or Samsung Internet.'; });
})();
