/* Long Shot 2: the game itself. Camera, thumb, launch, run, results, and bolting things on. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, K = LS.Looks, { clamp, lerp, ease, wrap, UPS, UP_IDS, ROOMS, MAX_LEVEL, PULL, REST, tierOf, cost, locked } = Sim, MPH = 2.237;
  const $ = (q) => document.querySelector(q), canvas = $('#view'), KEY = 'long-shot-2', SHELF = 'long-shot-2-copies', calm = matchMedia('(prefers-reduced-motion: reduce)').matches, rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- save ---------- */
  const fresh = () => ({ v: 1, coins: 0, up: {}, paint: 0, plate: 'DAD 1', best: 0, last: 0, runs: 0, goals: 0, goal: null, sound: true, buzz: true, gfx: 'auto', side: 'right', seen: {}, dpr: 0, gen: 0,
    lvl: 1, map: { k: 'level', n: 1 }, far: 0, near: 0, tries: 0, star: [], rnd: 0, wear: K.fresh(), own: {}, box: [0, 0, 0], gifts: 0 });      // lvl: the level he is on. near: how far he has got on it. star: three bits a level. rnd: kitchens finished. box: chests waiting to be opened. gifts: chests his stars have earned him
  // A save from before there were levels gets everything it is missing, and keeps everything it had.
  const mend = (s) => { s = Object.assign(fresh(), s); s.far = Math.max(s.far | 0, s.best | 0); s.wear = Object.assign(K.fresh(), s.wear); s.own = s.own || {}; if (!s.map || !s.map.k) s.map = { k: 'level', n: 1 }; if (!Array.isArray(s.box)) s.box = [0, 0, 0]; if (!Array.isArray(s.star)) s.star = []; return s; };
  let save = fresh();
  const stored = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; } };      // nothing yet, or storage is off
  const take = () => { const s = stored(); if (s) save = mend(s); if (save.owed) { save.coins += save.owed; save.owed = 0; } };      // owed: the game was closed before the last run's coins were collected
  take();
  const newer = (a, b) => ((a.gen | 0) - (b.gen | 0) || a.runs - b.runs) > 0;      // gen goes up each time he loads a copy or starts over
  const keep = () => { const s = stored(); if (s && newer(s, save)) return; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage is off: the game still plays */ } };      // a second window left open must not undo newer progress
  // Copies he has asked for, and one made for him whenever something is about to be replaced. Newest first: four of his, two of ours.
  const copies = () => { try { const a = JSON.parse(localStorage.getItem(SHELF)); return Array.isArray(a) ? a.filter((q) => q && q.s && q.s.v === 1) : []; } catch (e) { return []; } };
  const mark = (s) => JSON.stringify([s.coins, s.best, s.runs, s.goals, s.paint, s.plate, s.lvl | 0, s.rnd | 0, s.own, s.wear, UP_IDS.map((i) => s.up[i] | 0)]);
  function shelve(why) {
    const q = { at: Date.now(), why, s: JSON.parse(JSON.stringify(save)) }, n = [0, 0], all = [q, ...copies().filter((c) => !(c.why === why && mark(c.s) === mark(save)))].filter((c) => ++n[+(c.why !== 'save')] <= (c.why === 'save' ? 4 : 2));
    try { localStorage.setItem(SHELF, JSON.stringify(all)); q.kept = true; } catch (e) { q.kept = false; } return q;
  }
  if (!save.goal) save.goal = Sim.newGoal(save);

  /* ---------- picture ---------- */
  const low = (LS.lite = save.gfx === 'low');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = T.CustomToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.info.autoReset = true;
  LS.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 0.4, 1200), sound = LS.Sound(), U = LS.U;
  let world, car, sling, chest, fx, ui, W = 1, H = 1, shape = 'tall', dpr = 1;

  /* ---------- state ---------- */
  let mode = 'load', run = null, view = null, track = null, seed = 1, prev = null, acc = 0, slow = 1, slowT = 0, shake = 0, paused = false, clock = 0, tMode = 0, late = 0, mood = '';
  let trial = null, spin = 0, spinV = 0, chute = false, sparkT = 0, bangs = 0, rough = 1;      // trial: what he is trying on in the garage
  let pull = 0, pullTo = 0, swingT = 0, grab = null, aim = 0, needle = 0, lastNotch = 0, showing = null, over = null, wasGreen = false, flipN = 0;
  const keys = {}, info = { ms: 16, n: 0, sum: 0, cut: 0 }, buzz = (p) => LS.buzz(save.buzz, p);

  function setMode(m) { mode = m; tMode = 0; ui.mode(m); if (m !== 'run') ui.stick(null); if (world && m !== 'over') world.clear(m === 'home' || m === 'show'); }      // nothing between him and the camera on the start line
  const long = () => track.map.id === 'road', done = (m) => (m.k === 'level' ? m.n < save.lvl : m.k === 'kitchen' ? m.n <= save.rnd : false);
  const marksFor = () => (long() ? { best: save.best, last: save.last } : { best: 0, last: save.map.k === 'level' && save.map.n === save.lvl ? save.near : 0 });      // on a level: how far he has got so far, until he has done it
  const triesAt = () => (save.map.k === 'level' && save.map.n === save.lvl ? save.tries : 0);      // how many goes he has had at the level he is on
  function newTrack() { seed = (Math.random() * 1e9) | 0; track = Sim.makeTrack({ seed, st: Sim.stats(save.up), map: Sim.pickMap(save.map, triesAt()) }); return track; }
  // The first time in the kitchen he is shown round: in through the back door, over the beanbag, down the table and along the worktop to where he is sitting.
  const TOUR = 6.2; let tour = 0; const endTour = () => { tour = 0; cut = true; ui.app.classList.remove('tour'); coach(); };
  function park() {                                    // back on the start line
    newTrack(); const F = marksFor(); chute = false; sparkT = 0; run = Sim.newRun({ levels: save.up, seed, track, power: 0.05, best: F.best, last: F.last }); run.s = 0; run.y = track.ground(0, 0) + REST; view = Object.create(run); view.s = view.x = view.v = view.th = view.yaw = 0; view.y = run.y; prev = null; mood = '';
    world.set(track, seed, F); fx.clear(); car.build(save); car.settle(); car.snap(); sling.build(tierOf('sling', save.up.sling | 0)); ui.way(track, F); ui.idle(long() ? save.best : 0); pull = pullTo = 0; aim = 0; over = null; slow = 1; slowT = 0; cut = true; flipN = 0;
  }
  function goHome() { park(); setMode('home'); ui.home(save); coach(); }
  const can = (id) => !locked(id, save) && (save.up[id] | 0) < MAX_LEVEL && save.coins >= cost(id, save.up[id] | 0);
  function coach() {
    if (mode !== 'home') return; if (save.runs === 0) ui.hint('pull', 'Drag him back, then let go'); else if (UP_IDS.some(can) && Object.keys(save.up).length === 0) ui.hint('tap', 'Tap a part to bolt it on'); else if (save.runs < 3) ui.hint('pull', 'Pull further, go faster'); else ui.hint('');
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
  const canPic = (kind, i) => kind === 'chest' ? LS.has('chest' + (i + 1)) : !!WORN[kind] && LS.has(WORN[kind](K.KIND[kind][i]));
  function pic(key) {
    if (pics[key]) return pics[key];
    const [id, n, p] = key.split(':'), worn = WORN[id] && id !== 'wear', g = new T.Group(), box = new T.Box3(), look = worn ? K.KIND[id][+n] : null, list = worn ? [[WORN[id](look), O]] : id === 'chest' ? [['chest' + (+n + 1), O], ['chestlid' + (+n + 1), LS.CHEST_LID[+n]]] : PART[id](+n), mat = id === 'chest' ? world.itemMat : worn && id !== 'hat' && id !== 'top' ? car.skin : id === 'sling' || (id === 'fuel' && n === '1') ? world.itemMat : id === 'coins' && n === '4' ? world.goldMat : car.mat, tri = [];
    for (const [m, at] of list) { const geo = LS.model(m), o = new T.Mesh(geo, mat); o.position.set(...at); g.add(o); const { lo, hi } = geo.userData; for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], id === 'bump' ? lo[2] + 0.5 : hi[2]]) { const v = new T.Vector3(x, y, z).add(o.position); box.expandByPoint(v); tri.push(v); } }
    const Q = LS.PAINTS[+p || 0], hold = ['uPaint', 'uPaint2', 'uFinish', 'uBend', 'uFloor', 'uMuddy', 'uCv', 'uS0', 'uPix', 'uFog', 'uShine', 'uDecoOn', 'uPane', 'uAmp'], was = hold.map((k) => (U[k].value.clone ? U[k].value.clone() : U[k].value)); U.uPaint.value.set(Q.a); U.uPaint2.value.set(Q.b); U.uFinish.value.set(Q.r === undefined ? 0.5 : Q.r, Q.m || 0, 0, 0.36); U.uShine.value.set(0, 0, 0, 0); U.uDecoOn.value = 0; U.uPane.value = 0; U.uAmp.value.set(0, 0); if (id === 'finish') LS.dress(Q, look, 0, 0.36); else if (worn) U.uFinish.value.w = 0.16; if (id === 'deco') LS.sticker(look.id, Q); U.uBend.value = 0; U.uCv.value.set(0, 0); U.uS0.value = -1e6; U.uFloor.value = -50; U.uMuddy.value = 0; U.uPix.value = 0.0024;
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
    const lv = save.up[id] | 0; if (lv >= MAX_LEVEL) { no(tile); return; } const price = cost(id, lv); if (save.coins < price) { no(tile, `${ui.num(price - save.coins)} more coins for that`); return; }
    save.coins -= price; save.up[id] = lv + 1; keep(); buzz(18); const t = tierOf(id, lv + 1); ui.hint(''); if (t > tierOf(id, lv)) { unlock(id, t); return; }
    sound.play('buy'); tile.classList.remove('nice'); void tile.offsetWidth; tile.classList.add('nice'); car.kick(1.5); const p = spotOf(id); fx.sparks(p.x, p.y, p.z, 14, '#FFB23A', 7); fx.puff(p.x, p.y, p.z, 0, 0, 0, 0.3, 1.4, 3.4, '#FFE0A0', 0.6, 1); ui.home(save);
  }
  const H0 = () => track.height(0);                      // how high the start line is: the worktop in the kitchen is a long way up
  const spotOf = (id) => (id === 'sling' ? sling.spot() : car.spot({ engine: tierOf('engine', save.up.engine | 0) >= 5 ? 'deck' : 'bay', fuel: [0.9, 0.85, 0], wheels: 'wheel', body: 'seat', wings: 'deck', rocket: 'hoop', coins: 'nose' }[id]));
  const LOOKS = { sling: [[0.10, 0.34, 1], 23, [0, 2.6, 0]], engine: [[-0.85, 0.55, -1], 7, 'bay'], fuel: [[-1, 0.4, -0.5], 6.4, [-0.6, 0.8, 0]], wheels: [[-1, 0.26, -0.62], 8, [0, 0.6, 0]], body: [[-0.8, 0.42, -1], 8.2, [0, 0.9, 0]], wings: [[-0.72, 0.45, 1], 9, 'deck'], rocket: [[-0.9, 0.4, 0.95], 8, 'hoop'], coins: [[-0.62, 0.36, -1], 7.4, 'nose'] };
  function unlock(id, t) {                               // the new part flies in and gets bolted on
    setMode('show'); const old = id === 'sling' ? [] : (car.parts()[id] || []).slice(), at = spotOf(id); if (old.length || id === 'sling') fx.dust(at.x, at.y - 0.4, at.z, 10, 5);
    if (id === 'sling') sling.build(t); else car.build(save); const L = id === 'engine' && t === 5 ? [[-0.8, 0.5, 1], 8, 'deck'] : id === 'wings' && t === 4 ? [[-0.5, 0.42, 1], 12, 'deck'] : id === 'body' && t === 6 ? [...LOOKS.body.slice(0, 2), 'nose'] : LOOKS[id];
    let set = id === 'sling' ? sling.rows : car.parts()[id]; if (id === 'wheels' && t === 2) set = set.filter((o) => o.userData.front); if (id === 'body' && t < 5) set = set.filter((o) => ({ 1: ['armchair'], 2: ['bumpers'], 3: ['nosebits', 'mudguard'], 4: ['doors'] }[t].includes(o.userData.name))); if (id === 'body' && t === 6) set = set.filter((o) => ['roller', 'yoke'].includes(o.userData.name)); if (id === 'body' && !set.length) set = car.parts().body || []; if (id === 'rocket' && t > 1) set = set.filter((o) => o.userData.name !== 'hoop');
    const objs = set.map((o, i) => { const out = id === 'sling' ? new T.Vector3(0, 16, 0) : id === 'wheels' && o.userData.sx ? new T.Vector3(o.userData.sx * 7, 1.4, 0) : id === 'fuel' ? new T.Vector3(0, 6, 0) : id === 'coins' ? new T.Vector3(0, 1.6, -8) : new T.Vector3(0, 7.5, 1.5); return { o, out, d: i * 0.05 }; });
    showing = { id, t, L, objs, at: 0.5, hit: false, until: 2.9 }; world.clear(true); sling.hide(id !== 'sling'); sound.play('whoosh'); ui.hint(''); stepShow(0);
  }
  function stepShow() {
    const S = showing; if (!S) return; if (S.id === 'chest') { stepChest(); return; } let left = 0;
    for (const p of S.objs) { const k = clamp((tMode - S.at - p.d) / 0.42, 0, 1), e = 1 - k * k * k; p.o.position.addScaledVector(p.out, e); if (S.id !== 'sling') p.o.rotation.z += e * 0.9; if (k < 1) left++; }
    if (!left && !S.hit) {
      S.hit = true; S.until = tMode + 1.9; sound.play('clunk'); setTimeout(() => sound.play('fanfare'), 520); buzz([40, 160, 12, 22, 12, 22, 12, 22, 12, 22, 30]); shake = 0.55; car.kick(3); const p = spotOf(S.id), ps = S.id === 'sling' ? [p, new T.Vector3(-p.x, p.y, p.z)] : S.id === 'wheels' ? [car.spot([1, 0.2, -1.25]), car.spot([1, 0.2, 1.25])] : [p];
      for (const q of ps) { fx.sparks(q.x, q.y, q.z, 40, '#FFB23A', S.id === 'sling' ? 17 : 12); fx.puff(q.x, q.y, q.z, 0, 0, 0, 0.32, 1.6, S.id === 'sling' ? 8 : 4.2, '#FFD890', 0.8, 1); } fx.dust(view.x, view.y - REST, 0, 16, S.id === 'sling' ? 9 : 6, 0, 1.2);
      ui.reveal(UPS[S.id].name, UPS[S.id].parts[S.t - 1]);
    }
  }
  function endShow() { if (!showing) return; showing = null; chest.hide(); world.clear(false); sling.hide(false); ui.reveal(); setMode('home'); ui.home(save); coach(); }

  /* ---------- launch ---------- */
  const GREEN = [0.78, 0.93];
  function release() {
    if (mode !== 'pull') return; grab = null; const back = Math.max(pull, pullTo); if (back < 0.12) { setMode('home'); pullTo = 0; ui.home(save); coach(); return; }
    const perfect = pull > 0.94 && needle >= GREEN[0] && needle <= GREEN[1], pw = clamp(back, 0.05, 1);     // where his finger got to: the car trails it a little
    const F = marksFor(); run = Sim.newRun({ levels: save.up, seed, track, power: pw, aim, perfect, best: F.best, last: F.last }); run.x = view.x; view = Object.create(run); prev = { s: run.s, x: run.x, y: run.y, th: 0, yaw: 0 }; Object.assign(view, prev); acc = 0; flipN = 0;
    sound.play('launch', 0.45 + 0.55 * pw, sling.tier()); if (perfect) { sound.play('perfect'); ui.say('Perfect launch', 'gold'); } buzz(perfect ? [30, 30, 60] : 40); shake = 0.35 + pw * 0.4; car.man.shock(0.5 + pw * 0.6); save.runs++; setMode('run'); arm(); if (save.runs <= 2) ui.hint('steer', 'Hold and slide to steer');
  }
  // On many phones sliding in from the edge means "back". So during a run the first back does nothing
  // and a second straight after it pauses. On the start line back works as normal.
  let guard = false, backAt = -9999;
  const arm = () => { if (!guard) try { history.pushState({ longShot: 1 }, ''); guard = true; } catch (e) { /* not allowed here */ } };
  addEventListener('popstate', () => { guard = false; const n = performance.now(); if (mode === 'run' && !paused) { if (n - backAt < 1500) pause(); backAt = n; arm(); } else if (ui.open) ui.closeSheet(); });
  function fire() { if (mode === 'run' && !paused && Sim.fire(run)) { save.seen.rocket = 1; buzz(60); } }

  /* ---------- the thumb ---------- */
  // Wherever he presses becomes the middle of the stick. Slide past the rim and the stick comes with him, so turning back is instant.
  const STICK = 54, at = (e) => [e.clientX, e.clientY], dead = (v) => { const a = Math.abs(v); return a < 0.10 ? 0 : Math.sign(v) * Math.min(1, (a - 0.10) / 0.80); };
  function stick(x, y) { let dx = x - grab.x, dy = y - grab.y; const d = Math.hypot(dx, dy); if (d > STICK) { grab.x += dx * (1 - STICK / d); grab.y += dy * (1 - STICK / d); dx *= STICK / d; dy *= STICK / d; } run.jx = dead(dx / STICK); run.jy = dead(dy / STICK); ui.stick(grab.x, grab.y, dx, dy, run.air); }
  canvas.addEventListener('pointerdown', (e) => {
    if (tour > 0) { endTour(); return; }
    sound.wake(); if (paused) return; const [x, y] = at(e); if (ui.open === 'garage') { grab = { id: e.pointerId, x, y, turn: true }; return; } if (ui.open) { ui.closeSheet(); return; }
    if (mode === 'show') { if (showing && showing.hit && tMode > showing.until - 1.3) endShow(); return; }
    if (mode === 'home') { grab = { id: e.pointerId, x, y }; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* already gone */ } }
    else if (mode === 'run' && !grab) { grab = { id: e.pointerId, x, y }; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* already gone */ } stick(x, y); if (save.runs <= 2) ui.hint(''); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return; const [x, y] = at(e); if (grab.turn) { spinV = -(x - grab.x) * 0.012; spin += spinV; grab.x = x; return; }
    if (mode === 'home' && y - grab.y > 7) { grab.y += 7; setMode('pull'); swingT = 0; lastNotch = 0; }
    if (mode === 'pull') { pullTo = clamp((y - grab.y) / Math.min(235, H * 0.27), 0, 1); aim = clamp((x - grab.x) / 110, -1, 1); } else if (mode === 'run' && !paused) stick(x, y);
  });
  const up = (e) => { if (!grab || e.pointerId !== grab.id) return; if (grab.turn) { grab = null; return; } if (mode === 'pull') release(); else if (run) { run.jx = run.jy = 0; ui.stick(null); } grab = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', (e) => { if (mode === 'pull') { grab = null; pullTo = 0; setMode('home'); ui.home(save); } else up(e); });
  for (const t of ['touchstart', 'touchmove']) canvas.addEventListener(t, (e) => e.preventDefault(), { passive: false });     // no pull-to-refresh, no swipe-back
  document.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('gesturestart', (e) => e.preventDefault());
  $('#rocket').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fire(); }); document.addEventListener('pointerdown', () => sound.wake(), true);
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; keys[e.key] = true; if (e.key === ' ') { if (mode === 'run') { fire(); e.preventDefault(); } } if (e.key === 'Escape') { if (ui.open) ui.closeSheet(); else if (paused) resume(); } }); addEventListener('keyup', (e) => { keys[e.key] = false; });

  /* ---------- what the rules say happened ---------- */
  let lastCoin = 0, lastFlat = 0, tug = false; const ears = { room: 0, line: 0, pull: 0, moving: false };
  // Over the line. The chute comes out by itself; everything else here is for show.
  function won(back, y, z) {
    chute = true; sparkT = 2.8; bangs = 0; world.gust(); sound.play('win'); sound.play('chute'); buzz([50, 40, 50, 40, 160]); slow = 0.32; slowT = 0.42; shake = Math.max(shake, 0.3); car.man.shock(0.9);
    ui.say(track.map.id === 'kitchen' ? 'Out the back door' : 'Over the line', 'gold'); for (const x of [-9, 9]) { fx.sparks(x, y + 1, z - 2, 46, '#FFC23A', 17, back * 0.5); fx.sparks(x, y + 3, z - 4, 26, '#FF6A2B', 13, back * 0.5); }
  }
  const SKY = ['#FF5A3A', '#FFC23A', '#7FE05A', '#5AC8FF', '#FF7AC0', '#FFF1C8'];
  function fireworks(dt) {
    if (sparkT <= 0) return; const was = Math.floor(sparkT / 0.30); sparkT -= dt; if (Math.floor(sparkT / 0.30) === was) return; const x = view.x * 0.6 + rnd(-6.5, 6.5), y = view.y + rnd(5.5, 11), z = -view.s - rnd(7, 17) - view.v * 0.25, c = SKY[bangs++ % SKY.length];
    for (let i = 0; i < (low ? 24 : 44); i++) { const a = Math.random() * 6.283, e = Math.asin(rnd(-1, 1)), v = rnd(9, 13); fx.spark(x, y, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + 5, Math.sin(a) * Math.cos(e) * v, rnd(0.6, 1.15), i % 5 ? c : '#FFF6DC'); if (i % 3 === 0) fx.puff(x, y, z, Math.cos(a) * Math.cos(e) * v * 0.8, Math.sin(e) * v * 0.8 + 4, Math.sin(a) * Math.cos(e) * v * 0.8, rnd(0.8, 1.3), 1.0, 0.25, c, 0.95, 1, 11, 0.9); } fx.puff(x, y, z, 0, 0, 0, 0.35, 2, 11, c, 0.8, 1); if (bangs % 2) sound.play('firework');
  }
  function events() {
    const z = -run.s, y = track.ground(run.s, run.x), back = -run.v;
    for (const v of run.events.splice(0)) switch (v.e) {
      case 'away': fx.dust(run.x, y, z + 2, 22, 9, back * 0.35, 1.5); fx.clods(run.x, y, z + 2, 18, 9, back * 0.2); shake = Math.max(shake, 0.55); break;
      case 'coin': case 'big': world.grab(v.it); fx.coin(v.it.x, v.it.y || y + 1, -v.it.s, back * 0.75); sound.play(v.e); if (v.e === 'big') { buzz(25); ui.say('+' + ui.num(8 * ROOMS[track.roomAt(run.s)].pay * run.st.pay), 'small'); } if (clock - lastCoin > 0.12) { lastCoin = clock; ui.bump(); } break;
      case 'fuel': sound.play('fuel'); ui.say('More fuel', 'small'); fx.sparks(v.it.x, y + 1.4, -v.it.s, 16, '#FF7A2B', 10, back * 0.8); buzz(20); break;
      case 'rkt': sound.play('rkt'); ui.say('Spare rocket', 'small'); fx.sparks(v.it.x, y + 1.4, -v.it.s, 16, '#FF8A2B', 10, back * 0.8); buzz(20); break;
      case 'pad': sound.play('pad'); fx.sparks(run.x, y + 0.3, z, 22, '#FF9A2B', 13, back * 0.6); fx.dust(run.x, y, z + 2, 8, 8, back * 0.3); buzz(18); car.pitch(1.4); shake = Math.max(shake, 0.25); break;
      case 'ramp': sound.play('ramp'); fx.sparks(run.x, y + 0.2, z, 12, '#FF9A2B', 9, back * 0.5); break;
      case 'mud': sound.play('mud'); fx.clods(run.x, y, z - 1, 22, 9, back * 0.45); buzz(25); break;
      case 'oil': sound.play('oil', v.it && v.it.soap); ui.say(v.it && v.it.soap ? 'Washing up liquid' : 'Oil', 'small'); car.dizzy(0.7); buzz(20); break;
      case 'drift': sound.play('drift'); fx.dust(run.x, y, z + 2, 10, 8, back * 0.3, 1.2); car.pitch(1.1); if (v.d > 1.1) ui.say('Drift boost', 'small'); break;
      case 'smash': world.knock(v.it, run, false); sound.play('smash', v.it.hw, v.it); fx.sparks(v.it.x, y + 0.8, -v.it.s, 8, '#FFC98A', 9, back * 0.7); fx.dust(v.it.x, y, -v.it.s, v.it.model === 'castle' ? 26 : 5, v.it.model === 'castle' ? 9 : 5, back * 0.5, v.it.model === 'castle' ? 1.6 : 1); buzz(14); shake = Math.max(shake, 0.2); break;
      case 'knock': world.knock(v.it, run, true); sound.play(v.over ? 'crash' : 'knock', clamp(v.v / 40, 0.3, 1), v.it); fx.sparks(lerp(run.x, v.it.x, 0.5), y + 0.8, z - 2, 34, '#FFA83A', 15, back * 0.3, y); fx.dust(v.it.x, y, -v.it.s, 12, 8, back * 0.3, 1.4); fx.clods(v.it.x, y, -v.it.s, 12, 8, back * 0.2); buzz([50, 30, 30]); shake = Math.max(shake, 0.6 + clamp(v.v / 60, 0, 0.4)); slow = 0.22; slowT = v.over ? 0.16 : 0.09; car.pitch(-2.2); if (v.over || v.v > 26) car.crash(run.v); else car.dizzy(0.8); if (v.v > 5) sound.say('crash'); break;
      case 'crash': sound.play('crash', 1); fx.dust(run.x, y, z, 26, 10, back * 0.4, 1.7); fx.clods(run.x, y, z, 20, 10, back * 0.3); fx.sparks(run.x, y + 0.3, z, 34, '#FFA83A', 14, back * 0.4, y); buzz([60, 40, 60]); shake = 1; slow = 0.25; slowT = 0.14; car.crash(run.v); ui.say(v.roof ? 'On his head' : 'Ouch', 'small'); flipN = 0; sound.say('crash'); break;
      case 'land': {
        const k = clamp(v.hard / 26, 0, 1); sound.play('land', k); fx.dust(run.x, y, z + 1, 8 + ((k * 18) | 0), 7 + k * 4, back * 0.35, 1 + k * 0.7); fx.clods(run.x, y, z + 1, 6 + ((k * 16) | 0), 6 + k * 5, back * 0.3); if (car.tier().wheels < 2) fx.sparks(run.x, y + 0.1, z + 1, 22, '#FFA83A', 11, back * 0.4, y);
        car.kick(1.4 + k * 4); shake = Math.max(shake, 0.2 + k * 0.6); buzz(20 + k * 30); flipN = 0;
        if (v.turns) { sound.play('trick', v.turns); ui.say(`${v.turns > 3 ? v.turns + ' ' : ['', '', 'Double ', 'Triple '][v.turns]}${v.back ? (v.turns > 1 ? 'backflip' : 'Backflip') : v.turns > 1 ? 'front flip' : 'Front flip'}${v.turns > 3 ? 's' : ''}  +${ui.num(v.pay)}`, 'gold'); } else if (v.long > 1.1) ui.say(`${Math.round(v.far)} m jump  +${ui.num(v.pay)}`, v.long > 2 ? '' : 'small'); break;
      }
      case 'tap': sound.play('land', 0.12); car.kick(0.7); if (car.tier().wheels < 2) { sound.play('clatter'); fx.sparks(run.x, y + 0.1, z, 8, '#FFA83A', 7, back * 0.5, y); } break;
      case 'scrape': sound.play('scrape'); fx.sparks(run.x + Math.sign(run.x) * 0.9, y + 0.4, z, 12, '#FFA83A', 8, back * 0.5, y); break;
      case 'rocket': sound.play('rocket'); shake = Math.max(shake, 0.65); car.pitch(1.8); fx.dust(run.x, y, z + 2.5, 14, 10, 8, 1.4); break;
      case 'flat': if (run.won) break; sound.play('flat'); ui.say(run.shots > 0 ? 'Out of fuel. Fire a rocket' : 'Out of fuel', 'small'); break;
      case 'room': sound.play('room'); ui.say(ROOMS[v.room].name); buzz([20, 40, 20]); break;
      case 'flatten': world.knock(v.it, run, false); sound.play('squash', v.it.hw, v.it); fx.sparks(v.it.x, y + 0.5, -v.it.s, 16, '#FFC98A', 11, back * 0.5); fx.dust(v.it.x, y, -v.it.s, 12, 9, back * 0.4, 1.4); buzz(35); shake = Math.max(shake, 0.42); car.kick(1.2); if (clock - lastFlat > 1.4) { lastFlat = clock; ui.say(`Flattened  +${ui.num(v.pay)}`, 'small'); } break;
      case 'won': won(back, y, z); break;
      case 'last': ui.say(long() ? 'Past your last run' : 'Further than last time', 'small'); sound.play('green'); break;
      case 'best': sound.play('best'); ui.say('New best', 'gold'); for (const x of [-9, 9]) { fx.sparks(x, y + 7, z - 6, 40, '#FFC23A', 14, back * 0.7); fx.sparks(x, y + 4, z - 9, 24, '#FF6A2B', 12, back * 0.7); } buzz([40, 40, 40, 40, 90]); slow = 0.45; slowT = 0.3; break;
      case 'stop': finish(); break;
    }
  }

  const bits3 = (b) => (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1), allStars = () => save.star.reduce((n, b) => n + bits3(b | 0), 0);
  function finish() {
    const M = track.map, road = long(), d = run.dist, won_ = run.won, again = done(save.map), first = road && save.best === 0, isBest = road && d > save.best, was = save.best, met = road && save.goal && Sim.goalMet(save.goal, run), rows = [['Coins picked up', run.picked], ['Distance', run.bonus]]; let total = run.picked + run.bonus, prize = 0, title = '', stars = null, verdict = '', of = 0;
    if (met) { rows.push(['Goal: ' + Sim.goalText(save.goal).toLowerCase(), save.goal.pay, 'goal']); total += save.goal.pay; }
    const shut = UP_IDS.filter((id) => locked(id, save)), paints = () => K.PAINT.filter((p, i) => p.at !== undefined && K.free('paint', i, save)), had = paints().length; if (road) { save.last = d; Sim.recent(save, run); if (isBest) save.best = d; } save.far = Math.max(save.far, d);
    let news = null; const open_ = shut.find((id) => !locked(id, save)), now = paints(); if (now.length > had) news = { a: 'New paint: ' + now[now.length - 1].name.toLowerCase(), b: 'It is in the garage' }; if (open_) news = { a: `You can buy ${UPS[open_].name === 'Wings' ? 'wings' : 'a rocket'} now`, b: UPS[open_].does, pic: `${open_}:1:${save.paint}` };
    if (road) { const next = ROOMS.find((r) => r.start > d), short = was - d; verdict = isBest ? (first ? 'First one in the book' : `New best, ${ui.num(d - was)} m further`) : short < 40 ? `So close: ${ui.num(short)} m off your best` : next && next.start - d < 90 ? `Only ${ui.num(next.start - d)} m from ${next.name.toLowerCase()}` : `${ui.num(short)} m short of your best`; }
    else if (won_) {
      prize = Sim.prize(M, again); rows.push([again ? 'Over the line again' : 'Finish line prize', prize, 'goal']); const b = Sim.starsOf(run);
      if (M.id === 'level') {
        const old = save.star[M.n - 1] | 0; for (let i = 0; i < M.n; i++) save.star[i] = save.star[i] | 0; save.star[M.n - 1] = old | b; stars = { b, old, got: run.got, want: Sim.wantCoins(M), hits: Sim.hitsOf(run), may: Sim.mayHit(M) }; title = `Level ${M.n} done`;
        if (M.n >= save.lvl) { save.lvl = M.n + 1; save.near = save.tries = 0; save.map = { k: 'level', n: M.n + 1 }; const N = Sim.pickMap(save.map); verdict = `Next: ${N.name}, ${ui.num(N.end)} m`; } else verdict = b & ~old ? 'Another star for that one' : 'Still got it';
        while (K.gift(save.gifts)[0] <= allStars()) save.box[K.gift(save.gifts++)[1]]++;
      } else { title = 'Out the back door'; verdict = M.n > save.rnd ? 'Next time there is more in the way' : 'Still got it'; save.rnd = Math.max(save.rnd, M.n); save.map = { k: 'kitchen', n: Math.max(M.n, Math.min(save.rnd, M.n) + 1) }; }
    } else {
      of = M.end; const short = M.end - d, old = save.near; verdict = short <= Math.max(12, M.end * 0.04) ? `So close: ${ui.num(short)} m short of the line` : !again && M.id === 'level' && d > old && old > 0 ? `Further than ever, ${ui.num(short)} m to go` : `${ui.num(short)} m short of the line`; if (M.id === 'level' && M.n === save.lvl) { save.near = Math.max(old, d); if (Sim.windFor(++save.tries) && !Sim.windFor(save.tries - 1)) verdict = 'The wind has got up behind you'; }
    }
    over = { total, prize, rows, met, verdict, title, stars, of, dist: d, gold: isBest || won_, news, facts: [['Top speed', `${Math.round(run.topV * MPH)} mph`], ['Longest jump', `${Math.round(run.bigAirS)} m`], ['Flips', run.flips]] }; mood = isBest || won_ ? 'glad' : 'sad'; save.owed = total + prize; keep(); { const [a, R] = END(), cost = (q) => { const s1 = run.s - Math.cos(a) * R, x1 = run.x + Math.sin(a) * R * q; return (world.blocked(run.s, run.x, s1, x1) ? 50 : 0) + Math.abs(x1); }; over.side = cost(1) < cost(-1) - 0.5 ? 1 : -1; }      /* whichever side keeps the camera over the road, where nothing is in the way */ world.stopFlag(run.s, run.x, W / H < 0.62 ? 0.76 : 0.66, over.side > 0); setTimeout(() => { sound.play('flag'); buzz(30); }, 260); sound.play('stop'); if (!won_ && of && of - d <= Math.max(12, of * 0.04)) sound.play('aww'); setMode('stopped');
  }
  const END = () => (W / H < 0.62 ? [2.78, 17.5] : W > H ? [2.52, 12] : [2.55, 13.5]);      // where the camera ends up: how far round, how far off
  function collect() { if (mode !== 'over' || !over || over.done) return; const m = ui.stopSwing(); if (m) pay(m); }
  function pay(m) {
    over.done = true; sound.play(m === 3 ? 'jackpot' : 'buy'); buzz(m === 3 ? [30, 30, 60] : 25); if (m === 3) { const y = view.y; fx.sparks(view.x, y + 3, -view.s, 60, '#FFC23A', 15); }
    const from = save.coins + Math.round(run.coins); save.coins += over.total * m + over.prize; save.owed = 0; if (over.met) { save.goals++; save.goal = Sim.newGoal(save); } keep(); setTimeout(() => { sound.play('pay'); ui.purseTo(from, save.coins, 550); }, 260); setTimeout(() => { sound.play('whoosh'); ui.wipe(() => { if (due()) { turnOver(); return; } goHome(); moments(); }); }, m === 3 ? 1250 : 950);      /* the card is there as the shutter lifts, so a quick thumb cannot get in before it */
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
  const onNow = (k) => (k === 'paint' ? save.paint : save.wear[k] | 0), put = (k, i) => { if (k === 'paint') save.paint = i; else save.wear[k] = i; };
  const dressed = () => (!trial ? save : Object.assign({}, save, trial.k === 'paint' ? { paint: trial.i } : { wear: Object.assign({}, save.wear, { [trial.k]: trial.i }) }));
  const SPOT = { get hat() { return car.crown; }, get top() { return car.tip; }, bump: [0, 0.7, -2.3], car: [0, 0.9, 0], paint: [0, 0.9, 0], finish: [0, 0.9, 0], deco: [0, 0.9, 0] }, NOISE = { paint: 'spray', finish: 'spray', deco: 'sticker', hat: 'hat', top: 'hat', bump: 'wrench', car: 'bolt' };
  function poof(k, big) { const p = car.spot(SPOT[k]); fx.puff(p.x, p.y, p.z, 0, 0, 0, 0.3, 1.2, big ? 7 : 3.2, '#FFE3B0', 0.55, 1); if (big || k === 'car' || k === 'paint' || k === 'finish') { fx.dust(0, H0() + 0.4, 0, big ? 22 : 10, big ? 9 : 6, 0, big ? 1.5 : 1.1); if (k === 'paint' || k === 'finish') for (let i = 0; i < 12; i++) fx.puff(rnd(-1, 1), H0() + rnd(0.6, 1.5), rnd(-2, 2), rnd(-2, 2), rnd(0.4, 1.6), rnd(-2, 2), rnd(0.5, 0.9), 0.5, 2.2, K.PAINT[dressed().paint].a, 0.30, 0, -0.4, 2); } }
  // Tap something and it goes straight on the car. If it is his, it stays on; if not, there is a price, and it comes off again when he leaves.
  function tryOn(k, i) { if (mode !== 'home') return; const same = trial ? trial.k === k && trial.i === i : onNow(k) === i; if (same) { sound.play('tap'); return; } if (K.has(k, i, save)) { trial = null; put(k, i); keep(); } else trial = { k, i }; car.build(dressed()); car.kick(1.2); sound.play(NOISE[k]); buzz(12); poof(k); ui.refresh(); }
  function buyLook() {
    if (!trial || mode !== 'home') return; const { k, i } = trial, q = K.KIND[k][i]; if (K.shut(k, i, save) || save.coins < q.p) { sound.play('no'); return; }
    const from = save.coins; save.coins -= q.p; K.give(k, i, save); put(k, i); trial = null; keep(); car.build(save); car.kick(2.4); buzz([20, 40, 40]); sound.play('buy'); sound.play('fanfare'); poof(k, true); const p = car.spot(SPOT[k]); fx.sparks(p.x, p.y, p.z, 40, '#FFC23A', 11); mood = 'glad'; setTimeout(() => { if (mode === 'home') mood = ''; }, 1700); ui.purseTo(from, save.coins, 500); ui.refresh();
  }
  const GLOW = ['#FFF0CF', '#7FE05A', '#5AC8FF', '#FFC23A'];
  function openChest(n) {
    if (mode !== 'home') return; const C = K.CHEST[n], free = save.box[n] > 0, got = K.draw(n, save); if (!got && !free) { sound.play('no'); return; } if (!free && save.coins < C.p) { sound.play('no'); return; }
    if (free) save.box[n]--; else save.coins -= C.p; trial = null; if (!got) { save.coins += C.p; keep(); ui.closeSheet(); ui.say(`Empty. ${ui.num(C.p)} coins instead`, 'small'); sound.play('pay'); ui.home(save); return; }      // nothing left in it that he has not got: he has the price of it in coins
    K.give(got.k, got.i, save); keep(); ui.closeSheet(); setMode('show'); ui.hint(''); world.clear(true); sling.hide(true); chest.show(n, H0(), GLOW[K.grade(K.KIND[got.k][got.i])]); showing = { id: 'chest', n, got, L: [[-0.52, 0.52, -1], 7.6, [0, 0.9, -4.4]], hit: false, step: 0, until: 9 };
  }
  // It drops in front of him, rattles twice, and the lid comes off. Whatever was in it is on the car when the dust clears.
  function stepChest() {
    const S = showing, t = tMode, on = (at, f) => { if (t >= at && S.step < at) f(); }; chest.step(t);
    on(0.42, () => { sound.play('clunk'); fx.dust(0, H0(), -4.4, 20, 8, 0, 1.3); shake = 0.5; buzz(40); car.kick(1.6); }); on(0.95, () => { sound.play('rattle'); buzz(20); }); on(1.45, () => { sound.play('rattle'); buzz(30); shake = 0.2; });
    on(1.98, () => { sound.play('chest'); shake = 0.45; buzz([30, 30, 60]); { const c = GLOW[K.grade(K.KIND[S.got.k][S.got.i])]; fx.sparks(0, H0() + 1.4, -4.4, 60, c, 13); } for (let i = 0; i < 4; i++) fx.puff(rnd(-0.5, 0.5), H0() + 1.5, -4.4 + rnd(-0.4, 0.4), 0, 3 + i, 0, 0.6, 1, 4.5, '#FFE08A', 0.6, 1); });
    on(3.05, () => { const { k, i } = S.got, q = K.KIND[k][i], g = K.grade(q), at = SPOT[k]; chest.hide(); fx.dust(0, H0(), -4.4, 14, 7, 0, 1.2); put(k, i); keep(); car.build(save); car.kick(3); poof(k, true); S.hit = true; S.L = k === 'hat' ? [[-0.62, 0.22, -1], 5.0, [0, 2.0, 0.2]] : k === 'top' ? [[-0.7, 0.24, 1], 6.4, [0.4, 1.7, 1.2]] : [[-0.8, 0.42, -1], 8.2, [0, 0.9, 0]]; const p = car.spot(at); fx.sparks(p.x, p.y, p.z, 50 + g * 30, GLOW[g], 12); sound.play('fanfare'); buzz([20, 30, 20, 30, 120]); ui.reveal(K.GRADE[g], q.name); S.until = t + 2.6; });
    S.step = t;
  }
  // Somewhere else to drive. The kitchen is a big download, so it is only fetched when he goes there.
  async function travel(m) {
    if (mode !== 'home') return; ui.closeSheet(); sound.play('whoosh'); if (m.k === 'kitchen' && !LS.homeReady) { ui.busy('Letting himself in the back door'); try { await LS.loadHome(); } catch (e) { ui.busy(); ui.say('Could not get to the kitchen', 'small'); return; } ui.busy(); }
    ui.wipe(() => { save.map = { k: m.k, n: m.n || 1 }; const new_ = m.k === 'kitchen' && !save.seen.home && !calm; if (m.k === 'kitchen') save.seen.home = 1; keep(); goHome(); const M = track.map; if (new_) { tour = TOUR; ui.app.classList.add('tour'); ui.hint(''); sound.play('tour'); } ui.say(M.id === 'level' ? M.name : M.id === 'road' ? 'How far can you get?' : 'Mind the crockery', M.id === 'level' ? '' : 'small'); });
  }
  // Things worth stopping him for when he gets back to the start line. Worked out from the save, so closing the game never loses one.
  function moments() {
    if (mode !== 'home' || ui.open || ui.told()) return;
    if (App.ask && save.runs > 0 && (save.seen.app | 0) < 2) { save.seen.app = (save.seen.app | 0) + 1; keep(); ui.moment({ img: 'icon-192.png', title: 'Put it on your phone', text: 'It gets its own icon, fills the whole screen and works with no signal. Everything you have earned comes with it.', yes: 'Install', no: 'Later' }, putOn); return; }
    if (save.lvl > 3 && !save.seen.kitchen) { save.seen.kitchen = 1; keep(); sound.play('fanfare'); ui.moment({ art: 'present', title: 'There is a present for you', text: 'It has turned up on the map. No idea who it is from.', yes: 'Open it', no: 'Later' }, () => travel({ k: 'kitchen', n: 1 })); return; }
    if (save.rnd > 0 && !K.has('hat', PAPER, save)) { K.give('hat', PAPER, save); keep(); sound.play('fanfare'); ui.moment({ pic: canPic('hat', PAPER) ? `hat:${PAPER}:0` : '', title: 'A paper crown', text: 'It fell out of a cracker on the way through.', yes: 'Put it on', no: 'Later' }, () => tryOn('hat', PAPER)); return; }
    if (save.gifts > (save.told | 0)) { const n = K.gift(save.told | 0)[1]; save.told = (save.told | 0) + 1; keep(); if (!save.box[n]) { moments(); return; } sound.play('fanfare'); ui.moment({ pic: canPic('chest', n) ? `chest:${n}:0` : '', title: K.CHEST[n].name, text: `That is for ${K.gift(save.told - 1)[0]} stars. ${K.CHEST[n].does}.`, yes: 'Open it', no: 'Later' }, () => openChest(n)); }
  }
  const PAPER = K.HAT.findIndex((q) => q.id === 'paper');

  /* ---------- pausing ---------- */
  function pause() { if (mode === 'run' || mode === 'pull') { if (mode === 'pull') { grab = null; pullTo = 0; setMode('home'); ui.home(save); } else { paused = true; grab = null; run.jx = run.jy = 0; ui.stick(null); ui.app.classList.add('paused'); } } sound.hush(); keep(); }
  function resume() { paused = false; ui.app.classList.remove('paused'); sound.resume(); tick0 = 0; }
  $('#resume').addEventListener('click', resume);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); return; } if (mode === 'home') { const s = stored(); if (s && newer(s, save)) { take(); goHome(); } } if (!paused) { if (ad < 0) sound.resume(); tick0 = 0; } App.newer(); });
  addEventListener('pagehide', keep);

  /* ---------- size ---------- */
  function wantDpr() { const d = window.devicePixelRatio || 1; return save.gfx === 'low' ? Math.min(d, 1) : save.gfx === 'high' ? Math.min(d, 2.25) : Math.min(d, save.dpr || 1.75); }
  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), was = shape; W = w; H = h; dpr = Math.max(wantDpr(), SZ / Math.min(w, h)); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; shape = ui.size(w, h, window.devicePixelRatio || 1); fx.size(h * dpr); cut = true;
    if (mode === 'stopped' || mode === 'over') world.flagSize(W / H < 0.62 ? 0.76 : 1);
    if (mode === 'home' || mode === 'pull' || mode === 'show') ui.idle(long() ? save.best | 0 : 0);      // the tape is wiped by a change of size
    if (was !== shape && mode === 'run' && run.t > 0.2) pause();     // folded or unfolded while driving
  }

  /* ---------- camera ---------- */
  // It works in the straight-road world, then gets moved over to where the bend puts that spot.
  const cp = new T.Vector3(0, 6, 14), cl = new T.Vector3(0, 1, 0), gp = new T.Vector3(), gl = new T.Vector3(), tmp = new T.Vector3(); const orb = { a: -2.52, r: 10, h: 3 }; let fov = 55, ox = 0, oy = 0, cut = true, lag = 0, tilt = 0, rise = 0;
  const sheetH = (id) => { const e = $(id); return shape === 'wide' ? [e.offsetWidth, 0] : [0, e.offsetHeight]; };
  function camera(dt) {      // orbit: circling him, so the camera never cuts through the car
    const a = W / H, slim = a < 0.62, x = view.x, y = view.y, s = view.s, z = -s, v = run.v, base = clamp((Math.atan(Math.tan((19.5 * Math.PI) / 180) / a) * 360) / Math.PI, 40, 70); let f = base, k = 7, sx = 0, sy = 0, roll = 0;
    const orbit = mode === 'home' || mode === 'load' || mode === 'pull', h0 = H0();
    if (orbit) {
      const [bx, by] = sheetH('#home'), p = pull, m = mode === 'pull', big = (tierOf('wings', save.up.wings | 0) + tierOf('rocket', save.up.rocket | 0) + tierOf('engine', save.up.engine | 0)) / 13; let A = -2.72 + Math.sin(clock * 0.35) * 0.07, R = (slim ? 8.0 : shape === 'wide' ? 7.4 : 7.8) * (1 + big * 0.34 + car.man.g.position.y * 0.10), h = 1.95 + big * 0.9; gl.set(0, h0 + 1.22 + big * 0.25 + car.man.g.position.y * 0.40, 0.1); f = Math.min(base, 50); sx = -bx / 2; sy = by / 2 - (shape === 'wide' ? 24 : 40); k = 4.5; if (tierOf('body', save.up.body | 0) > 5) { R *= 1.10; gl.z = -0.75; }
      if (ui.open) { const [qx, qy] = sheetH('#sheet'), tab = ui.open === 'garage' ? ui.tab : ''; if (tab) { if (!grab) { spin += spinV + dt * 0.22; spinV *= Math.exp(-dt * 3); } A = -2.45 - spin; } else A = -0.9 - clock * 0.22; A = orb.a + wrap(A - orb.a); R = (slim ? 11.5 : 10) * (1 + big * 0.16); h = 3.4; gl.set(0, h0 + 1.05 + big * 0.7, 0); if (tab === 'hat') { R = slim ? 7.6 : 6.6; h = 3.2; gl.y = h0 + 1.75; } if (tab === 'top') { R = slim ? 9.8 : 8.2; h = 3.2; gl.set(0.42, h0 + 1.75, 1.35); } sx = -qx / 2; sy = qy / 2 - (tab ? 18 : 0); }
      if (m) { A = 0; R = 11 + p * 1.8; h = (slim ? 6.4 : 5.2) - p * 0.9; gl.set(x * 0.3, h0 + (slim ? 0.2 : 0.7), z - 11); f = base + 2 - p * 6; sx = sy = 0; k = 8; }
      const e = cut ? 1 : 1 - Math.exp(-dt * (m ? 9 : 5)); if (cut) orb.a = A; orb.a = wrap(orb.a); orb.a += wrap(A - orb.a) * e; orb.r += (R - orb.r) * e; orb.h += (h - orb.h) * e; gp.set(x * (m ? 0.4 : 1) + Math.sin(orb.a) * orb.r, h0 + orb.h, z + Math.cos(orb.a) * orb.r);
    }
    if (tour > 0 && orbit) {
      tour -= dt; const u = clamp(1 - tour / TOUR, 0, 1), q = u * u * (3 - 2 * u), w = ease(0.82, 1, q), at = lerp(track.goal - 5, -gp.z, q), hi = (s_) => track.height(clamp(s_, 0, track.goal)); let top_ = 0; for (let i = -2; i <= 3; i++) top_ = Math.max(top_, hi(at - i * 9)); gp.set(lerp(Math.sin(q * 6.5) * 3.2, gp.x, w), lerp(lerp(8.5, 4.6, q) + (top_ + hi(at) * 1.5) / 2.5, gp.y, w), -at); tmp.set(Math.sin(q * 6.5 + 0.5) * 2, hi(at - 26) + 2.4, -(at - 30)); gl.lerpVectors(tmp, gl, w); sx *= w; sy *= w; f = lerp(base + 6, f, w); cut = true;
      if (tour <= 0) { cut = false; ui.app.classList.remove('tour'); coach(); }
    }
    if (orbit) { /* done above */ } else if (mode === 'show') { const S = showing; if (S) { const [d, R, at] = S.L, c = S.id === 'sling' ? tmp.set(at[0], at[1] + h0, at[2]) : car.spot(at), n = Math.hypot(...d), q = (R * (S.id === 'sling' ? (slim ? 1.9 : 1.12) : slim ? 1.34 : 0.92)) / n, t = (tMode - 0.4) * (S.id === 'sling' ? 0.03 : 0.14); gp.set(c.x + (d[0] * Math.cos(t) - d[2] * Math.sin(t)) * q, c.y + d[1] * q, c.z + (d[2] * Math.cos(t) + d[0] * Math.sin(t)) * q); gl.copy(c); if (S.id !== 'sling') gl.lerp(tmp.set(x, y + 0.9, z), 0.24); f = S.id === 'sling' && slim ? 63 : Math.min(base, 48); k = 6.5; } }
    else if (mode === 'run') {
      // well back and up, so he can see what is coming; it drops behind when he shoots off and swings wide in a slide
      const far_ = clamp((v - 14) / 60, 0, 1), up_ = view.y - REST - track.ground(s, x), back = (slim ? 18.5 : 16.5) + far_ * 3.5 + clamp(up_ * 0.35, 0, 3.5), hi = (slim ? 9.0 : 7.4) + far_ * 0.8, fw = slim ? 0.62 : 0.55, gy = track.height(Math.max(-30, s - back)); rise += ((run.air ? clamp(up_, 0, 14) : 0) - rise) * (1 - Math.exp(-dt * 5)); lag += (clamp(v * 0.055, 0, 4) - lag) * (1 - Math.exp(-dt * 3));
      gp.set(x * fw, Math.max(y + hi - up_ * 0.35, gy + 3.4), z + back + lag); gl.set(x * (fw + 0.06), y - rise * 0.52 - (slim ? 1.2 : 0.4), z - (slim ? 15 : 14)); roll = clamp(run.vx * -0.0032 - (Math.abs(run.drift) > 0.3 ? Math.sign(run.drift) * 0.02 : 0), -0.05, 0.05);
      f = base + (calm ? 0 : far_ * 6 + (run.burn > 0 ? 7 : 0) + (run.shove > 0 ? 4 : 0)); k = 8;
    } else { // stopped, results
      const t = clamp((tMode + (mode === 'over' ? 1.35 : 0)) / 1.6, 0, 1), [A1, R1] = END(), an = lerp(0.1, A1 * (over ? over.side : -1), t * t * (3 - 2 * t)) + Math.sin(tMode * 0.4) * 0.1 * t, q = mode === 'over' ? sheetH('#result') : [0, 0], R = R1 * (q[1] ? clamp(((slim ? 0.58 : 0.53) * H) / (H - q[1]), 1, 1.35) : 1);      // a taller panel leaves less room, so stand further back
      gp.set(x + Math.sin(an) * R, y + 3.4, z + Math.cos(an) * R); gp.y = Math.max(gp.y, world.land(clamp(-gp.z, -40, 1e9), gp.x) + 2.4); for (let i = 1; i < 7; i++) { const u = i / 7, need = world.land(clamp(-lerp(gp.z, z, u), -40, 1e9), lerp(gp.x, x, u)) + 0.5, line = lerp(gp.y, y + 0.6, u); if (need > line) gp.y += Math.min(6, (need - line) / (1 - u)); } gl.set(x + 0.7 * t, y + (slim ? 1.9 : 1.6), z - 0.6 * t); f = Math.min(base, 52); k = 3.4; sx = -q[0] / 2; sy = q[1] / 2 - (q[1] ? 10 : 0);
    }
    const e = cut ? 1 : 1 - Math.exp(-dt * k);
    if (orbit && !cut) { cp.copy(gp); cl.lerp(gl, 1 - Math.exp(-dt * (mode === 'pull' ? 9 : 5))); } else if (mode === 'run' && !cut) { cp.z = gp.z + (cp.z - gp.z) * Math.exp(-dt * 13); cp.x += (gp.x - cp.x) * e; cp.y += (gp.y - cp.y) * (1 - Math.exp(-dt * 6)); cl.z = gl.z + (cl.z - gl.z) * Math.exp(-dt * 16); cl.x += (gl.x - cl.x) * e; cl.y += (gl.y - cl.y) * (1 - Math.exp(-dt * 7)); } else { cp.lerp(gp, e); cl.lerp(gl, e); }
    fov += (f - fov) * (cut ? 1 : 1 - Math.exp(-dt * 6)); ox += (sx - ox) * (cut ? 1 : 1 - Math.exp(-dt * 7)); oy += (sy - oy) * (cut ? 1 : 1 - Math.exp(-dt * 7)); tilt += (roll - tilt) * (cut ? 1 : 1 - Math.exp(-dt * 6)); cut = false;
    shake = Math.max(0, shake - dt * 1.9); const sh = calm ? 0 : shake * shake * 0.6, rough = mode === 'run' && !run.air && run.phase === 'drive' ? run.st.rough * clamp(v / 26, 0, 1.2) * 0.030 + clamp((v - 45) / 60, 0, 1) * 0.02 : mode === 'pull' && pull > 0.94 ? 0.02 : 0, r = calm ? 0 : rough, j = () => (Math.random() - 0.5) * (sh * 2 + r * 2);
    LS.wind(s); cam.position.copy(cp); cam.position.x += LS.windAt(-cp.z) + j(); cam.position.y += j() - LS.dropAt(-cp.z) * 0.4; tmp.copy(cl); tmp.x += LS.windAt(-cl.z) * (mode === 'run' ? 1.2 : 1); cam.lookAt(tmp); cam.rotateZ(tilt + (sh ? (Math.random() - 0.5) * sh * 0.05 : 0));
    cam.fov = fov; cam.setViewOffset(W, H, -ox, oy, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uPix.value = (2 * Math.tan((fov * Math.PI) / 360)) / (H * dpr); U.uFloor.value = track.ground(s, x);
  }

  /* ---------- the loop ---------- */
  let tick0 = 0, puffT = 0, skidT = 0;
  function frame(now) { requestAnimationFrame(frame); if (!tick0) { tick0 = now; return; } const real = now - tick0, dt = Math.min(0.05, real / 1000); tick0 = now; if (document.hidden) return; step(dt, real); }
  const near = (a, b, k) => a + wrap(b - a) * k;
  // Dirt off the wheels, sparks off bare metal, smoke off whatever is burning.
  function muck(dt) {
    const z = -view.s, v = run.v, y = view.y - REST, t = car.tier(), ground = !run.air; puffT -= dt; skidT -= dt;
    if (ground && v > 3) {
      const slide = clamp(Math.abs(run.slip) * 2 + Math.abs(run.drift) * 0.8 + (run.wet > 0 ? 0.6 : 0) + (run.shove > 0 ? 0.4 : 0), 0, 1.5); fx.trail(run, car.touch, t.wheels < 2 ? 0.10 : t.wheels > 4 ? 0.26 : 0.13, clamp((t.wheels < 2 ? 0.62 : 0.26) + slide * 0.35, 0, 0.85), run.airT === 0 && run.air === false && muck.was); muck.was = false;
      if (puffT <= 0) { puffT = low ? 0.05 : 0.022; const big = clamp(v / 40, 0.25, 1.2); for (const p of car.touch) { if (Math.random() < 0.35 + slide * 0.4 + (t.wheels < 2 ? 0.3 : 0)) fx.puff(p.x + rnd(-0.2, 0.2), y + 0.25, p.z + 0.3, rnd(-1.4, 1.4) + Math.sign(p.x - view.x) * 1.0, rnd(0.6, 2.4), -v * 0.42, rnd(0.6, 1.3), rnd(0.35, 0.7), rnd(1.6, 3.2) * (0.6 + big * 0.5) * (1 + slide * 0.4), fx.dirt, 0.20 + 0.16 * big + slide * 0.14, 0, -0.5, 1.6); if (Math.random() < 0.16 + slide * 0.35 + (run.wet > 0 ? 0.8 : 0)) fx.clods(p.x, y, p.z, 1, 4 + v * 0.10, -v * 0.35); } }
      if (skidT <= 0 && t.wheels < 2) { skidT = 0.016; for (const p of car.skids()) if (Math.random() < clamp(v / 16, 0.1, 0.95) * clamp(run.load, 0.2, 1.4)) fx.spark(p.x + rnd(-0.1, 0.1), y + 0.06, p.z, rnd(-3, 3) + run.vx * 0.3, rnd(0.6, 5), -v * rnd(0.1, 0.55), rnd(0.18, 0.5), Math.random() < 0.3 ? '#FFE2A0' : '#FF9A2E', y); }
    } else muck.was = true;
    if (run.burn > 0) { const p = car.spot('hoop'); for (let i = 0; i < 2; i++) fx.puff(p.x + rnd(-0.6, 0.6), p.y + 0.3, p.z + 1.6, rnd(-1.6, 1.6), rnd(0.4, 2.6), -v * 0.30, rnd(0.8, 1.4), 1.0, 4.6, '#B9AFA2', 0.30, 0, -0.4, 1); fx.spark(p.x, p.y + 0.3, p.z + 1.4, rnd(-5, 5), rnd(-5, 5), -v * 0.2 + rnd(4, 12), rnd(0.2, 0.5), '#FFA83A'); }
    else if (t.engine && run.bat > 0 && Math.random() < dt * (t.engine === 1 ? 26 : 16)) { const p = car.spot(t.engine === 1 ? [0.42, 0.95, -1.1] : [Math.random() < 0.5 ? 0.75 : -0.75, 0.8, -1.2]); fx.puff(p.x, p.y, p.z, rnd(-0.4, 0.4), rnd(0.8, 1.8), -v * 0.25, rnd(0.5, 1), 0.22, 1.5, t.engine === 1 ? '#5F5A55' : '#7D766E', 0.34, 0, -0.8, 1.4); }
  }
  function step(dt, real) {
    if (paused) dt = 0; clock += dt; tMode += dt; U.uTime.value = clock;
    if (mode === 'pull') {
      const was = pull; pull += (pullTo - pull) * Math.min(1, dt * 22); view.s = -PULL * pull; view.x += (aim * 2.2 * pull - view.x) * Math.min(1, dt * 9); view.y = track.ground(view.s, view.x) + REST; const n = Math.floor(pull * 12); if (n > lastNotch) { sound.play('notch', pull); buzz(8); } lastNotch = n; tug = Math.abs(pull - was) > 0.002;
      if (Math.abs(pull - was) > 0.003) { const p = car.touch[Math.random() < 0.5 ? 0 : 1]; fx.puff(p.x, view.y - REST + 0.2, p.z, rnd(-1, 1), rnd(0.3, 1.2), rnd(-1, 1), 0.8, 0.4, 1.6, fx.dirt, 0.25, 0, -0.4, 1.6); }
      if (pull > 0.94) { swingT += dt; needle = 0.80 + 0.20 * Math.sin(swingT * 4.8 - 1.2); } else { swingT = 0; needle = pull * 0.62; } const g = pull > 0.94 && needle >= GREEN[0] && needle <= GREEN[1]; if (g && !wasGreen) sound.play('green'); wasGreen = g; ui.dial(needle, g, pull > 0.94 ? 'Let go in the green' : 'Pull all the way back'); if (!grab) release();
    } else if (mode === 'home' || mode === 'show') { pull += (0 - pull) * Math.min(1, dt * 12); view.s = -PULL * pull; view.x += -view.x * Math.min(1, dt * 8); view.y = track.ground(view.s, view.x) + REST; }
    else if (mode === 'run' && dt > 0) {
      if (keys.ArrowLeft || keys.a || keys.ArrowRight || keys.d || keys.ArrowDown || keys.s || keys.ArrowUp || keys.w || keys.on) { const L = keys.ArrowLeft || keys.a ? 1 : 0, R = keys.ArrowRight || keys.d ? 1 : 0, D = keys.ArrowDown || keys.s ? 1 : 0, P = keys.ArrowUp || keys.w ? 1 : 0; run.jx += (R - L - run.jx) * Math.min(1, dt * 14); run.jy = D - P; keys.on = !!(L || R || D || P); if (!keys.on) run.jx = run.jy = 0; } if (LS.auto) LS.auto(run, dt);
      if (slowT > 0) { slowT -= dt; if (slowT <= 0) slow = 1; } acc += dt * (calm ? 1 : slow);
      while (acc >= Sim.DT && !run.done) { prev.s = run.s; prev.x = run.x; prev.y = run.y; prev.th = run.th; prev.yaw = run.yaw; Sim.step(run); acc -= Sim.DT; } const k = run.done ? 1 : acc / Sim.DT; view.s = lerp(prev.s, run.s, k); view.x = lerp(prev.x, run.x, k); view.y = lerp(prev.y, run.y, k); view.th = near(prev.th, run.th, k); view.yaw = near(prev.yaw, run.yaw, k);
      if (run.air && run.tumble <= 0) { const n = Math.floor((Math.abs(run.spin) + 0.6) / 6.2832); if (n > flipN) { flipN = n; sound.play('whirl', n); ui.say(n > 1 ? 'x' + n : 'Flip', 'small'); } }
      events(); fireworks(dt * slow); if (mode === 'run' && run.phase === 'drive') muck(dt * slow); if (mode === 'run' && save.runs <= 2 && run.t > 5) ui.hint('');
    } else if (mode === 'stopped' || mode === 'over') { fireworks(dt); if (mode === 'over') { /* standing still */ } else { acc = 0; view.s = run.s; view.x = run.x; view.y = run.y; view.th = run.th; view.yaw = run.yaw; if (tMode > (run.won ? 2.3 : 1.35)) { setMode('over'); ui.result(over); } } }
    if (mode === 'show' && showing && tMode > showing.until) endShow(); if (mode === 'over') { if (ad >= 0) stepAd(Math.min(250, real || dt * 1000) / 1000); else if (!over.done) ui.swing(dt); }
    if (mode === 'run' || mode === 'stopped') ui.hud(view, save.coins + run.coins, { call: run.bat <= 0 || (!save.seen.rocket && run.t > 3), mph: run.v * MPH });
    const mv = mode === 'run' ? run.v : 0, still = mode !== 'run'; view.v = mv; if (still) { view.vx = 0; view.vy = 0; if (mode !== 'stopped' && mode !== 'over') { view.th = 0; view.yaw = 0; } }
    car.update(view, dt * (mode === 'run' && !calm ? slow : 1), { revs: mode === 'pull' ? pull * 34 : 0, squat: mode === 'pull' ? pull * 0.05 : 0, pull: mode === 'pull' ? pull : 0, show: mode === 'show' && showing ? showing.id : '', mood: mode === 'show' && showing && (showing.hit || showing.id === 'chest') ? 'glad' : mood, look: mode === 'show' && showing && showing.hit && showing.L[0][2] > 0 && showing.id !== 'sling' && showing.id !== 'chest' ? 1.7 : 0, still, cut, chute }); sling.update(view, Math.max(dt, 1e-4), mode === 'pull' ? pull : 0); if (mode === 'show') stepShow();
    camera(dt || 1e-4); world.update(view, dt, cam); fx.update(dt, view, cam, mv, calm); { const g = track.goal ? clamp(1 - Math.abs(track.goal - view.s) / 130, 0, 1) : 0; ears.room = track.roomAt(Math.max(0, view.s)); ears.line = track.goal ? (mode === 'run' ? g : mode === 'stopped' || mode === 'over' ? g * 0.35 : 0) : 0; ears.pull = mode === 'pull' ? pull : 0; ears.moving = tug; sound.drive(mode === 'run' ? run : null, car.tier(), dt || 0.001, ears); } if (ad < 0) renderer.render(scene, cam); if (mode === 'run' && dt) watch(real);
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

  /* ---------- opening up ---------- */
  function swap(to) {                                  // a different save takes over: one he loaded, or a new start
    const s = stored(); save = Object.assign(mend(JSON.parse(JSON.stringify(to))), { gen: Math.max(save.gen | 0, s ? s.gen | 0 : 0) + 1 }); if (save.owed) { save.coins += save.owed; save.owed = 0; } if (!save.goal) save.goal = Sim.newGoal(save);
    keep(); sound.mute(!save.sound); ui.closeSheet(); ui.app.dataset.side = save.side; if (save.map.k === 'kitchen' && !LS.homeReady) save.map = { k: 'level', n: save.lvl }; goHome();
  }
  const act = {
    buy, pic, save: () => save, sound: (n, a) => sound.play(n, a), stats: () => ({ best: Math.max(save.best, save.far), runs: save.runs }), app: () => (App.is() || !App.own ? '' : App.ask ? 'ask' : 'menu'), putOn, opened(id) { ui.hint(''); trial = null; if (id === 'garage') { spin = 0; spinV = 0; save.seen.garage = 1; world.clear(true); sling.hide(true, true); } }, closed() { if (trial) { trial = null; car.build(save); } if (mode !== 'home') return; sling.hide(false); ui.home(save); coach(); }, canPic,
    trial: () => trial, dropTrial() { if (trial) { trial = null; car.build(save); } }, refresh: (top) => ui.refresh(top), tryOn, buyLook, openChest, travel, stars: allStars, onNow, plate(t) { save.plate = t || ' '; car.letter(save.plate); keep(); },
    set(k, v) { save[k] = v; if (k === 'sound') { sound.mute(!v); if (v) { sound.wake(); sound.play('coin'); } } if (k === 'buzz') buzz(40); if (k === 'side') ui.app.dataset.side = v; if (k === 'gfx') { save.dpr = 0; info.cut = 0; world.shadowSize(v === 'low' ? 1024 : 2048); resize(); } sound.play('tap'); keep(); },
    wipe() { if (save.runs || save.coins) shelve('over'); swap({}); }, copies, copy: () => shelve('save'),
    load(s) { s = JSON.parse(JSON.stringify(s)); for (const id in s.up) if (!UPS[id]) delete s.up[id]; else s.up[id] = Math.min(MAX_LEVEL, s.up[id] | 0); s.plate = String(s.plate || ' ').replace(/[^\p{L}\p{N} -]/gu, '').slice(0, 8) || ' '; if (save.runs || save.coins) shelve('load'); const { sound: a, buzz: b, side, gfx, dpr } = save; swap(Object.assign({}, s, { sound: a, buzz: b, side, gfx, dpr })); sound.play('pay'); buzz(40); ui.say('Loaded', 'small'); },      // how this phone is set up stays as it is
  };
  const breathe = () => new Promise((r) => setTimeout(r, 0));
  async function open() {
    ui = LS.UI(act); ui.app.dataset.side = save.side; sound.mute(!save.sound); ui.load(0.1); if (save.map.k === 'kitchen') try { await LS.loadHome(); } catch (e) { save.map = { k: 'level', n: save.lvl }; } try { await Promise.all([document.fonts.load('20px Stencil'), document.fonts.load('800 15px Barlow'), LS.loadPics()]); } catch (e) { if (!LS.pics.road_n) throw e; } await breathe();
    world = LS.World(scene, { renderer, low }); ui.load(0.3); await breathe(); car = LS.Car(scene); sling = LS.Launcher(scene); chest = LS.Chest(scene, world.itemMat); fx = LS.Fx(scene, { low }); resize(); ui.load(0.45); await breathe(); world.warm(0); ui.load(0.6); await breathe(); park(); camera(1); world.update(view, 0, cam); ui.load(0.75); await breathe();
    try { await Promise.race([renderer.compileAsync(scene, cam), new Promise((r) => setTimeout(r, 5000))]); } catch (e) { /* it will compile as it goes */ } ui.load(0.9); await breathe(); ui.home(save); ui.load(1); addEventListener('resize', resize); goHome(); requestAnimationFrame(frame); setTimeout(() => { if (!App.newer()) moments(); }, 900); setTimeout(() => sound.load(), 250);
    // Unpack the later places while he is looking at the start line, so nothing stutters on the way.
    for (let r = 1; r < 4; r++) { await new Promise((q) => setTimeout(q, 350)); while (mode === 'run') await new Promise((q) => setTimeout(q, 600)); world.warm(r); }
  }
  LS.game = { get save() { return save; }, set save(s) { save = s; }, get run() { return run; }, get mode() { return mode; }, get view() { return view; }, info, renderer, scene, cam, step, goHome, buy, fire, collect, triple, act, keep, sound, resize, get paused() { return paused; }, get dpr() { return dpr; }, get world() { return world; }, get car() { return car; }, get fx() { return fx; }, get track() { return track; }, get ui() { return ui; }, get chest() { return chest; }, get over() { return over; }, get showing() { return showing; }, travel, tryOn, buyLook, openChest, moments, set map(m) { save.map = m; goHome(); } };
  open().catch((e) => { console.error(e); $('#load p').textContent = 'This phone could not start the 3D picture. Try Chrome or Samsung Internet.'; });
})();
