/* Long Shot: the game itself. Camera, fingers, launch, run, results, and bolting things on. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, { clamp, lerp, UPS, UP_IDS, CARS, ROOMS, TIER_AT, MAX_LEVEL, PULL, HALF, CAR, tierOf, cost, roomAt } = Sim;
  const canvas = document.querySelector('#view'), KEY = 'long-shot', calm = matchMedia('(prefers-reduced-motion: reduce)').matches, EDGE = HALF - CAR.hw;

  /* ---------- save ---------- */
  const fresh = () => ({ v: 1, coins: 0, up: {}, car: 'saloon', paint: 0, plate: 'DAD 1', best: 0, last: 0, runs: 0, goals: 0, goal: null, sound: true, buzz: true, gfx: 'auto', side: 'right', seen: {}, dpr: 0 });
  let save = fresh(), wiped = false;
  const stored = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; } };      // nothing yet, or storage is off
  const take = () => { const s = stored(); if (s) save = Object.assign(fresh(), s); if (save.owed) { save.coins += save.owed; save.owed = 0; } };      // owed: the game was closed before the last run's coins were collected
  take();
  const keep = () => { const s = stored(); if (wiped || (s && s.runs > save.runs)) return; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage is off: the game still plays */ } };      // a second copy left open must not undo newer progress
  if (!save.goal) save.goal = Sim.newGoal(save);

  /* ---------- picture ---------- */
  const low = save.gfx === 'low';
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.info.autoReset = true;
  LS.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 0.3, 1200), sound = LS.Sound();
  let world, car, sling, fx, ui, W = 1, H = 1, shape = 'tall', dpr = 1;

  /* ---------- state ---------- */
  let mode = 'load', run = null, view = null, track = null, seed = 1, prev = null, acc = 0, slow = 1, slowT = 0, shake = 0, paused = false, clock = 0, tMode = 0, late = 0;
  let pull = 0, pullTo = 0, swingT = 0, grab = null, aim = 0, needle = 0, lastNotch = 0, showing = null, over = null, wasGreen = false;
  const keys = {}, info = { ms: 16, n: 0, sum: 0, cut: 0 };
  const buzz = (p) => LS.buzz(save.buzz, p);

  function setMode(m) { mode = m; tMode = 0; ui.mode(m); }
  function newTrack() { seed = (Math.random() * 1e9) | 0; track = Sim.makeTrack(seed, Sim.stats(save.up, save.car)); return track; }
  function park() {                                    // back on the start line
    newTrack(); run = Sim.newRun({ levels: save.up, car: save.car, seed, track, power: 0.05, best: save.best, last: save.last }); run.s = 0; view = Object.create(run); view.s = 0; view.x = 0; view.y = run.y; view.v = 0; prev = null;
    world.set(track, seed, { best: save.best, last: save.last }); fx.clear(); car.build(save); car.settle(); sling.build(tierOf(save.up.sling | 0)); ui.marks(save.best, save.last); ui.idle(save.best); pull = pullTo = 0; aim = 0; over = null; slow = 1; slowT = 0; cut = true;
  }
  function goHome() { park(); setMode('home'); ui.home(save); coach(); }
  function coach() {
    if (mode !== 'home') return; const can = UP_IDS.some((id) => (save.up[id] | 0) < MAX_LEVEL && save.coins >= cost(id, save.up[id] | 0));
    if (save.runs === 0) ui.hint('pull', 'Pull the car back, then let go'); else if (can && Object.keys(save.up).length === 0) ui.hint('tap', 'Tap an upgrade to bolt it on'); else if (save.runs < 3) ui.hint('pull', 'Pull back further for more speed'); else ui.hint('');
  }

  /* ---------- pictures of parts for the buttons ---------- */
  const pics = {}, stage = new T.Scene(), stCam = new T.PerspectiveCamera(26, 1, 0.1, 100), SZ = 192;
  const PART = {
    sling: (n) => [['sling_' + n, [0, 0, 0]]], engine: (n) => [[['eng1', [0, 0, 0]]], [['eng2', [0, 0, 0]]], [['eng2', [0, 0, 0]], ['zoomies', [0, 0, 0]]], [['jet', [0, 0, 0]], ['fan', [0, 0.52, -0.2]]]][n - 1],
    battery: (n) => [['bat' + n, [0, 0, 0]]], wheels: (n) => [['wheel_' + n, [0, 0, 0]]], wings: (n) => (n === 4 ? [['jetwing', [0, 0, 0]]] : [['wing' + n, [0, 0, 0]]]), rocket: (n) => [['rkt' + n, [0, 0, 0]]], coins: (n) => [[['mag1', [0, 0, 0]]], [['scoop', [0, 0, 0]]], [['mag2', [0, 0, 0]]], [['bigcoin', [0, 0, 0]]]][n - 1],
  };
  const AIM = { sling: [0.5, 0.3, 1], engine: [0.9, 0.62, -1], battery: [1, 0.25, -0.55], wheels: [1, 0.22, -0.62], wings: [0.75, 0.55, 1], rocket: [0.9, 0.45, 0.85], coins: [0.7, 0.5, -1], cars: [0.85, 0.42, -1] };
  function pic(key) {
    if (pics[key]) return pics[key];
    const [id, n, p, body] = key.split(':'), g = new T.Group(), box = new T.Box3(), mat = id === 'sling' ? world.itemMat : id === 'coins' && n === '4' ? world.goldMat : car.mat, tri = [];
    const list = id === 'cars' ? [['car_' + n, [0, 0, 0]], ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => ['wheel_0', [x * 0.9, 0.48, z * 1.25], x < 0 ? Math.PI : 0])] : PART[id](+n);
    for (const [m, at, ry] of list) { const geo = LS.model(m), o = new T.Mesh(geo, mat); o.position.set(...at); o.rotation.y = ry || 0; g.add(o); const { lo, hi } = geo.userData; const a = id === 'battery' ? Math.max(0.6, lo[0]) : lo[0]; for (const x of [a, hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) { const v = new T.Vector3(x, y, z).applyAxisAngle(new T.Vector3(0, 1, 0), ry || 0).add(o.position); box.expandByPoint(v); tri.push(v); } }
    const P = LS.PAINTS[+(id === 'cars' ? p : p) || 0], was = [LS.U.uPaint.value.clone(), LS.U.uPaint2.value.clone(), LS.U.uFinish.value.clone(), LS.U.uBend.value]; LS.U.uPaint.value.set(P.a); LS.U.uPaint2.value.set(P.b); LS.U.uFinish.value.set(P.r === undefined ? 0.2 : P.r, P.m || 0, 0, 1); LS.U.uBend.value = 0; void body;
    const mid = box.getCenter(new T.Vector3()), d = new T.Vector3(...AIM[id]).normalize(); stCam.position.copy(mid).addScaledVector(d, 10); stCam.lookAt(mid); stCam.updateMatrixWorld(); let D = 1; const q = stCam.matrixWorldInverse, tn = Math.tan((13 * Math.PI) / 180); for (const v of tri) { const u = v.clone().applyMatrix4(q); D = Math.max(D, Math.max(Math.abs(u.x), Math.abs(u.y)) / tn + u.z + 10); }
    D *= id === 'cars' ? 0.9 : 0.97; stCam.position.copy(mid).addScaledVector(d, D); stCam.far = id === 'battery' ? D + 1 : 100; stCam.updateProjectionMatrix(); stCam.lookAt(mid); stCam.updateMatrixWorld(); stage.add(g);
    if (!stage.userData.lit) { stage.userData.lit = true; const k = new T.DirectionalLight('#FFF1D8', 3.2), f = new T.HemisphereLight('#FFFFFF', '#B08A5A', 1.7); k.position.set(-3, 6, 4); const b = new T.DirectionalLight('#FFFFFF', 1.6); b.position.set(4, 3, -5); stage.add(k, f, b); stage.environment = world.envs.indoor; stage.environmentIntensity = 0.9; }
    const cs = [0, 1].map((w) => { renderer.setClearColor(w ? '#ffffff' : '#000000', 1); renderer.setViewport(0, 0, SZ / dpr, SZ / dpr); renderer.setScissor(0, 0, SZ / dpr, SZ / dpr); renderer.setScissorTest(true); renderer.render(stage, stCam); const c = LS.canvas(SZ, SZ, () => {}), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, canvas.height - SZ, SZ, SZ, 0, 0, SZ, SZ); return x.getImageData(0, 0, SZ, SZ); });
    const A = cs[0].data, B = cs[1].data; for (let i = 0; i < A.length; i += 4) { const a = 255 - Math.max(0, Math.max(B[i] - A[i], B[i + 1] - A[i + 1], B[i + 2] - A[i + 2])); const k = a > 0 ? 255 / a : 0; A[i] = Math.min(255, A[i] * k); A[i + 1] = Math.min(255, A[i + 1] * k); A[i + 2] = Math.min(255, A[i + 2] * k); A[i + 3] = a; }
    const out = LS.canvas(SZ, SZ, () => {}); out.getContext('2d').putImageData(cs[0], 0, 0); stage.remove(g); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.setClearColor('#000', 1);
    LS.U.uPaint.value.copy(was[0]); LS.U.uPaint2.value.copy(was[1]); LS.U.uFinish.value.copy(was[2]); LS.U.uBend.value = was[3]; return (pics[key] = out);
  }

  /* ---------- buying ---------- */
  const owns = (id) => save.best >= ROOMS[CARS[id].room].start;
  function buy(id, tile) {
    if (mode !== 'home') return; const lv = save.up[id] | 0; if (lv >= MAX_LEVEL) { sound.play('no'); return; } const price = cost(id, lv);
    if (save.coins < price) { sound.play('no'); tile.classList.remove('shake'); void tile.offsetWidth; tile.classList.add('shake'); ui.hint('tap', `${ui.num(price - save.coins)} more coins for that`); clearTimeout(late); late = setTimeout(() => { if (mode === 'home') ui.hint(''); }, 1700); return; }
    save.coins -= price; save.up[id] = lv + 1; keep(); buzz(18); const t = tierOf(lv + 1); ui.hint('');
    if (t > tierOf(lv)) { unlock(id, t); return; }
    sound.play('buy'); tile.classList.remove('nice'); void tile.offsetWidth; tile.classList.add('nice'); car.kick(1.5); const p = spotOf(id); fx.sparks(p.x, p.y, p.z, 14, '#FFC94A', 7); fx.puff(p.x, p.y, p.z, 0, 0, 0, 0.3, 1.4, 3.4, '#FFE7A0', 0.7, true); ui.home(save);
  }
  const spotOf = (id) => (id === 'sling' ? sling.spot() : car.spot({ engine: tierOf(save.up.engine | 0) >= 4 ? 'deck' : 'hood', battery: [1.2, 0.65, 0], wheels: [1, 0.4, -1.25], wings: 'deck', rocket: 'roof', coins: 'nose' }[id]));
  const LOOKS = { sling: [[0.2, 0.3, 1], 21, [0, 2.6, 0]], engine: [[0.85, 0.62, -1], 6.2, 'hood'], battery: [[1, 0.34, -0.42], 6.0, [0.7, 0.6, 0]], wheels: [[1, 0.26, -0.62], 7.4, [0, 0.6, 0]], wings: [[0.72, 0.5, 1], 8, 'deck'], rocket: [[0.9, 0.42, 0.95], 7.4, 'roof'], coins: [[0.62, 0.36, -1], 7.2, 'nose'] };
  function unlock(id, t) {                               // the new part flies in and gets bolted on
    setMode('show'); const old = id === 'sling' ? [] : (car.parts()[id] || []).slice(), at = spotOf(id);
    if (old.length || id === 'sling') fx.dust(at.x, at.y, at.z, 12, '#E9DCC0', 5);
    if (id === 'sling') sling.build(t); else car.build(save); const L = (id === 'engine' && t === 4) ? [[0.8, 0.5, 1], 7.4, 'deck'] : id === 'wings' && t === 4 ? [[0.5, 0.42, 1], 11, 'deck'] : LOOKS[id];
    const objs = (id === 'sling' ? sling.rows : car.parts()[id]).map((o, i) => { const h = (o.userData.home || o.position).clone(), out = id === 'sling' ? new T.Vector3(0, 16, 0) : id === 'wheels' && o.userData.sx ? new T.Vector3(o.userData.sx * 7, 1.4, 0) : id === 'battery' ? new T.Vector3(7, 1.5, 0) : id === 'coins' ? new T.Vector3(0, 1.6, -8) : new T.Vector3(0, 7.5, 1.5); o.position.copy(h).add(out); return { o, h, out, d: i * 0.05, done: false }; });
    showing = { id, t, L, objs, at: 0.5, hit: false, until: 2.75 }; sound.play('whoosh'); ui.hint('');
  }
  function stepShow(dt) {
    const S = showing; if (!S) return; let left = 0; void dt;
    for (const p of S.objs) { const k = clamp((tMode - S.at - p.d) / 0.42, 0, 1), e = 1 - k * k * k; p.o.position.copy(p.h).addScaledVector(p.out, e); p.o.rotation.z = S.id === 'sling' ? 0 : e * 0.9; if (k < 1) left++; }
    if (!left && !S.hit) {
      S.hit = true; S.until = tMode + 1.75; sound.play('clunk'); setTimeout(() => sound.play('fanfare'), 520); buzz([40, 160, 12, 22, 12, 22, 12, 22, 12, 22, 30]); shake = 0.5; car.kick(2.6); const p = spotOf(S.id), ps = S.id === 'sling' ? [p, new T.Vector3(-p.x, p.y, p.z)] : S.id === 'wheels' ? [car.spot([1, 0.2, -1.25]), car.spot([1, 0.2, 1.25])] : [p];
      for (const q of ps) { fx.sparks(q.x, q.y, q.z, 30, '#FFC94A', S.id === 'sling' ? 17 : 11); fx.puff(q.x, q.y, q.z, 0, 0, 0, 0.32, 1.6, S.id === 'sling' ? 9 : 4.5, '#FFE7A0', 0.9, true); } if (S.id === 'sling' || S.id === 'wheels') fx.ring(0, 0.5, 0, S.id === 'sling' ? 11 : 5, '#FFE7A0');
      ui.reveal('New for the ' + UPS[S.id].name.toLowerCase(), UPS[S.id].parts[S.t - 1]);
    }
    if (tMode > S.until) endShow();
  }
  function endShow() { if (!showing) return; for (const p of showing.objs) { p.o.position.copy(p.h); if (showing.id !== 'sling') p.o.rotation.z = 0; } showing = null; ui.reveal(); setMode('home'); ui.home(save); coach(); }

  /* ---------- launch ---------- */
  const GREEN = [0.74, 0.94];
  function release() {
    if (mode !== 'pull') return; grab = null; sound.pull(0);
    if (pull < 0.12) { setMode('home'); pullTo = 0; ui.home(save); coach(); return; }
    const perfect = pull > 0.94 && needle >= GREEN[0] && needle <= GREEN[1], pw = clamp(pull, 0.05, 1);
    run = Sim.newRun({ levels: save.up, car: save.car, seed, track, power: pw, aim, perfect, best: save.best, last: save.last }); run.x = view.x; view = Object.create(run); prev = { s: run.s, x: run.x, y: run.y }; view.s = run.s; view.x = run.x; view.y = run.y; acc = 0;
    sound.play('launch', 0.45 + 0.55 * pw, sling.tier()); if (perfect) { sound.play('perfect'); ui.say('Perfect launch', 'gold'); } buzz(perfect ? [30, 30, 60] : 40); shake = 0.35 + pw * 0.4; save.runs++; setMode('run'); arm(); if (save.runs <= 2) ui.hint('steer', 'Slide your finger to steer');
  }
  // Steering is sliding, and on many phones sliding in from the edge means "back". So during a run the
  // first back does nothing and a second straight after it pauses. On the start line back works as normal.
  let guard = false, backAt = -9999;
  const arm = () => { if (!guard) try { history.pushState({ longShot: 1 }, ''); guard = true; } catch (e) { /* not allowed here */ } };
  addEventListener('popstate', () => { guard = false; const n = performance.now(); if (mode === 'run' && !paused) { if (n - backAt < 1500) pause(); backAt = n; arm(); } else if (ui.open) ui.closeSheet(); });
  function fire() { if (mode === 'run' && !paused && Sim.fire(run)) { save.seen.rocket = 1; buzz(60); } }

  /* ---------- fingers ---------- */
  const at = (e) => [e.clientX, e.clientY];
  canvas.addEventListener('pointerdown', (e) => {
    sound.wake(); if (paused) return; if (ui.open) { ui.closeSheet(); return; } const [x, y] = at(e);
    if (mode === 'show') { if (showing && showing.hit && tMode > showing.until - 1.2) endShow(); return; }
    if (mode === 'home') { grab = { id: e.pointerId, x, y, home: true }; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* already gone */ } }
    else if (mode === 'run' && !grab) { grab = { id: e.pointerId, x, y }; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* already gone */ } if (save.runs <= 2) ui.hint(''); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return; const [x, y] = at(e);
    if (mode === 'home' && y - grab.y > 7) { grab.y += 7; setMode('pull'); swingT = 0; lastNotch = 0; }
    if (mode === 'pull') { pullTo = clamp((y - grab.y) / Math.min(235, H * 0.27), 0, 1); aim = clamp((x - grab.x) / 110, -1, 1); }
    else if (mode === 'run' && !paused) { const d = x - grab.x; grab.x = x; run.tx = clamp(run.tx + (d * EDGE * 2) / clamp(W * 0.6, 190, 330), -EDGE, EDGE); }
  });
  const up = (e) => { if (!grab || e.pointerId !== grab.id) return; if (mode === 'pull') release(); grab = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', (e) => { if (mode === 'pull') { grab = null; pullTo = 0; setMode('home'); ui.home(save); sound.pull(0); } else up(e); });
  for (const t of ['touchstart', 'touchmove']) canvas.addEventListener(t, (e) => e.preventDefault(), { passive: false });     // no pull-to-refresh, no swipe-back
  document.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.querySelector('#rocket').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fire(); });
  document.addEventListener('pointerdown', () => sound.wake(), true);
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; keys[e.key] = true; if (e.key === ' ' || e.key === 'ArrowUp') { if (mode === 'run') { fire(); e.preventDefault(); } } if (e.key === 'Escape') { if (ui.open) ui.closeSheet(); else if (paused) resume(); } });
  addEventListener('keyup', (e) => { keys[e.key] = false; });

  /* ---------- what the rules say happened ---------- */
  let lastCoin = 0;
  function events() {
    const z = -run.s, y = run.y;
    for (const v of run.events.splice(0)) switch (v.e) {
      case 'away': fx.ring(run.x, y, z, 7, '#FFF1C8'); fx.dust(run.x, y, z + 2, 12, '#EADFC6', 7, -run.v * 0.4); shake = Math.max(shake, 0.4); break;
      case 'coin': case 'big': world.grab(v.it); fx.coin(v.it.x, v.it.y || y + 1, -v.it.s, -run.v * 0.75); sound.play(v.e); if (v.e === 'big') buzz(25); if (clock - lastCoin > 0.12) { lastCoin = clock; ui.bump(); } break;
      case 'bat': sound.play('bat'); ui.say('Battery boost', 'small'); fx.sparks(v.it.x, y + 1.4, -v.it.s, 16, '#9BFF6A', 10, -run.v * 0.8); buzz(20); break;
      case 'rkt': sound.play('rkt'); ui.say('Spare rocket', 'small'); fx.sparks(v.it.x, y + 1.4, -v.it.s, 16, '#FF8A2B', 10, -run.v * 0.8); buzz(20); break;
      case 'pad': sound.play('pad'); fx.sparks(run.x, y + 0.3, z, 12, '#FF8A2B', 12, -run.v * 0.6); buzz(15); car.pitch(0.8); break;
      case 'smash': world.knock(v.it, run, false); sound.play('smash', v.it.hw); fx.sparks(v.it.x, y + 0.8, -v.it.s, 7, '#FFF1C8', 9, -run.v * 0.7); fx.dust(v.it.x, y, -v.it.s, 3, '#EADFC6', 5, -run.v * 0.5); buzz(14); shake = Math.max(shake, 0.16); break;
      case 'knock': world.knock(v.it, run, true); sound.play('knock'); fx.sparks(lerp(run.x, v.it.x, 0.5), y + 0.8, z - 2, 18, '#FFC94A', 13, -run.v * 0.4); fx.dust(v.it.x, y, -v.it.s, 8, '#EADFC6', 7, -run.v * 0.3); buzz([50, 30, 30]); shake = Math.max(shake, 0.75); slow = 0.25; slowT = 0.09; car.pitch(-1.6); break;
      case 'land': { const k = clamp(v.hard / 26, 0, 1); sound.play('land', k); fx.ring(run.x, y, z, 4 + k * 5, '#FFF1C8'); fx.dust(run.x, y, z + 1, 6 + ((k * 10) | 0), '#EADFC6', 7, -run.v * 0.4); car.kick(1.2 + k * 3.4); shake = Math.max(shake, 0.2 + k * 0.5); buzz(20 + k * 30); if (v.long > 0.8) ui.say(`${v.long.toFixed(1)} second jump  +${ui.num(v.pay)}`, v.long > 2.2 ? '' : 'small'); break; }
      case 'tap': sound.play('land', 0.12); car.kick(0.6); break;
      case 'rocket': sound.play('rocket'); shake = Math.max(shake, 0.55); car.pitch(1.4); fx.dust(run.x, y, z + 2.5, 10, '#F3E9D6', 8, 6); break;
      case 'flat': sound.play('flat'); if (run.shots > 0) ui.say('Out of battery. Fire a rocket', 'small'); else ui.say('Battery flat', 'small'); break;
      case 'room': sound.play('room'); ui.say(ROOMS[v.room].name); buzz([20, 40, 20]); if (v.room === 5) ui.hint(''); break;
      case 'last': ui.say('Past your last run', 'small'); sound.play('green'); break;
      case 'best': sound.play('best'); ui.say('New best', 'gold'); fx.confetti(0, y + 6, z - 14, 110, -run.v * 0.7); buzz([40, 40, 40, 40, 90]); slow = 0.45; slowT = 0.32; break;
      case 'stop': finish(); break;
    }
  }

  function finish() {
    const d = run.dist, first = save.best === 0, isBest = d > save.best, was = save.best, met = save.goal && Sim.goalMet(save.goal, run), rows = [['Coins picked up', run.picked], ['Distance', run.bonus]]; let total = run.picked + run.bonus;
    if (met) { rows.push(['Goal: ' + Sim.goalText(save.goal).toLowerCase(), save.goal.pay, 'goal']); total += save.goal.pay; }
    const before = Object.keys(CARS).filter(owns), paints = LS.PAINTS.filter((p) => save.best >= (p.at || 0)).length; save.last = d; Sim.recent(save, run); if (isBest) save.best = d; const got = Object.keys(CARS).filter((c) => owns(c) && !before.includes(c)), np = LS.PAINTS.filter((p) => save.best >= (p.at || 0)); let news = null;
    if (np.length > paints) { const p = np[np.length - 1]; news = { a: 'New paint: ' + p.name.toLowerCase(), b: 'It is waiting in the garage' }; save.seen.paint = 0; }
    if (got.length) { news = { a: 'New car: ' + CARS[got[0]].name, b: CARS[got[0]].perk, pic: `cars:${got[0]}:${save.paint}` }; save.seen.cars = 0; }
    const next = ROOMS.find((r) => r.start > d), short = was - d; const verdict = isBest ? (first ? 'That is your first flag down' : `New best, ${ui.num(d - was)} m further`) : short < 40 ? `So close: ${ui.num(short)} m off your best` : next && next.start - d < 90 ? `Only ${ui.num(next.start - d)} m from ${next.name.toLowerCase()}` : `${ui.num(short)} m short of your best`;
    over = { total, rows, met, verdict, dist: d, gold: isBest, news, shown: false }; save.owed = total; keep(); world.stopFlag(run.s, run.x); setTimeout(() => { sound.play('flag'); buzz(30); }, 260); sound.play('stop'); setMode('stopped');
  }
  function collect() {
    if (mode !== 'over' || !over || over.done) return; const m = ui.stopSwing(); if (m) pay(m);
  }
  function pay(m) {
    over.done = true; sound.play(m === 3 ? 'best' : 'buy'); buzz(m === 3 ? [30, 30, 60] : 25); if (m === 3) fx.confetti(run.x, run.y + 5, -run.s, 60);
    const from = save.coins + Math.round(run.coins); save.coins += over.total * m; save.owed = 0; if (over.met) { save.goals++; save.goal = Sim.newGoal(save); } keep(); setTimeout(() => { sound.play('pay'); ui.purseTo(from, save.coins, 550); }, 260); setTimeout(() => { sound.play('whoosh'); ui.wipe(goHome); }, m === 3 ? 1250 : 950);
  }
  document.querySelector('#collect').addEventListener('click', collect);

  // The button says "Triple" and nothing else, on purpose. It shows the picture for five seconds, as an advert
  // would, then pays three times over. Leaving the game stops the clock; closing it pays the plain amount.
  const AD = 5, face = document.querySelector('#advert img'); let ad = -1;
  async function triple() {
    if (mode !== 'over' || !over || over.done) return; over.done = true; sound.play('tap'); buzz(18);
    try { await Promise.race([face.decode(), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* no picture: he still gets the coins */ }
    ad = face.naturalWidth ? 0 : AD; if (ad === 0) { ui.advert(AD); sound.hush(); }
  }
  function stepAd(dt) { ad += dt; if (ad < AD) { ui.advert(Math.ceil(AD - ad)); return; } ad = -1; ui.advert(0); sound.resume(); ui.stopSwing(3); pay(3); }
  document.querySelector('#triple').addEventListener('click', triple);

  /* ---------- pausing ---------- */
  function pause() { if (mode === 'run' || mode === 'pull') { if (mode === 'pull') { grab = null; pullTo = 0; sound.pull(0); setMode('home'); ui.home(save); } else { paused = true; grab = null; ui.app.classList.add('paused'); } } sound.hush(); keep(); }
  function resume() { paused = false; ui.app.classList.remove('paused'); sound.resume(); tick0 = 0; }
  document.querySelector('#resume').addEventListener('click', resume);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); return; } if (mode === 'home') { const s = stored(); if (s && s.runs > save.runs) { take(); goHome(); } } if (!paused) { if (ad < 0) sound.resume(); tick0 = 0; } });
  addEventListener('pagehide', keep);

  /* ---------- size ---------- */
  function wantDpr() { const d = window.devicePixelRatio || 1; return save.gfx === 'low' ? Math.min(d, 1) : save.gfx === 'high' ? Math.min(d, 2.25) : Math.min(d, save.dpr || 2); }
  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), was = shape; W = w; H = h; dpr = Math.max(wantDpr(), SZ / Math.min(w, h)); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; shape = ui.size(w, h, window.devicePixelRatio || 1); fx.size(h * dpr); cut = true;
    if (mode === 'home' || mode === 'pull' || mode === 'show') ui.idle(save.best | 0);      // the tape is wiped by a change of size
    if (was !== shape && mode === 'run' && run.t > 0.2) pause();     // folded or unfolded while driving
  }

  /* ---------- camera ---------- */
  const cp = new T.Vector3(0, 6, 14), cl = new T.Vector3(0, 1, 0), gp = new T.Vector3(), gl = new T.Vector3(), tmp = new T.Vector3(); let fov = 55, ox = 0, oy = 0, cut = true;
  function camera(dt) {
    const a = W / H, base = clamp((Math.atan(Math.tan((24.5 * Math.PI) / 180) / a) * 360) / Math.PI, 44, 72), x = view.x, y = view.y, s = view.s, z = -s, v = run.v, slim = a < 0.62; let f = base, k = 7, sx = 0, sy = 0; const sheetH = (id) => { const e = document.querySelector(id); return shape === 'wide' ? [e.offsetWidth, 0] : [0, e.offsetHeight]; };
    if (mode === 'home' || mode === 'load') {
      const w = Math.sin(clock * 0.35) * 0.05, [bx, by] = sheetH('#home'), big = (tierOf(save.up.wings | 0) + tierOf(save.up.rocket | 0) + tierOf(save.up.engine | 0)) / 12, r = (slim ? 13.4 : shape === 'wide' ? 13.5 : 14.5) * (1 + big * 0.14), an = 0.5 + w; gp.set(Math.sin(an) * r, slim ? 6.6 : 6.4, Math.cos(an) * r); gl.set(slim ? -0.45 : 0, 1.0 + big * 0.5, slim ? -0.26 : -0.5); f = Math.min(base, 58); sx = -bx / 2; sy = by / 2 - (shape === 'wide' ? 24 : 48); k = 4.5;
      if (ui.open === 'garage') { const [qx, qy] = sheetH('#sheet'), q = -0.9 + clock * 0.22, R = (slim ? 12.5 : 10.5) * (1 + big * 0.16); gp.set(Math.sin(q) * R, 3.8, Math.cos(q) * R); gl.set(0, 1.05 + big * 0.7, 0); sx = -qx / 2; sy = qy / 2; }
    } else if (mode === 'pull') { const p = pull; gp.set(x * 0.4, (slim ? 6.9 : 5.6) - p * 0.7, z + 9.8 + p * 1.5); gl.set(x * 0.3, slim ? -0.6 : 0.5, z - 11); f = base + 2 - p * 5; k = 8; }
    else if (mode === 'show') { const S = showing; if (S) { const [d, R, at] = S.L, c = S.id === 'sling' ? tmp.set(...at) : car.spot(at), n = Math.hypot(...d), q = (R * (slim ? 2 : 1.12)) / n, t = (tMode - 0.4) * 0.14; gp.set(c.x + (d[0] * Math.cos(t) - d[2] * Math.sin(t)) * q, c.y + d[1] * q, c.z + (d[2] * Math.cos(t) + d[0] * Math.sin(t)) * q); gl.copy(c); if (S.id !== 'sling') gl.lerp(tmp.set(x, y + 0.9, z), slim ? 0.45 : 0.2); f = Math.min(base, 50); k = 6.5; } }
    else if (mode === 'run') {
      const back = (slim ? 10.2 : 9.4) + v * 0.018 + (run.burn > 0 ? 1.4 : 0), hi = (slim ? 7.2 : 5.6) + v * 0.008 + (run.air ? 0.8 : 0), fx_ = slim ? 0.8 : 0.66, gy = track.height(Math.max(-30, s - back)); gp.set(x * fx_, Math.max(y * 0.96 + hi, gy + 3), z + back); gl.set(x * (fx_ - 0.1), y * 0.96 + (slim ? -1.0 : 0.4) - (run.air ? 0.8 : 0), z - 12.5);
      f = base + (calm ? 0 : clamp((v - 20) / 80, 0, 1) * 9 + (run.burn > 0 ? 5 : 0) + (run.shove > 0 ? 3 : 0)); k = 11;
    } else { // stopped, results
      const t = clamp((tMode + (mode === 'over' ? 1.35 : 0)) / 1.6, 0, 1), an = lerp(0.1, -2.45, t * t * (3 - 2 * t)) + Math.sin(tMode * 0.4) * 0.1 * t, q = mode === 'over' ? sheetH('#result') : [0, 0], R = (slim ? 18.5 : W > H ? 13.5 : 15) * (q[1] ? clamp(((slim ? 0.58 : 0.53) * H) / (H - q[1]), 1, 1.3) : 1);      // a taller panel (new car, new paint) leaves less room, so stand further back
       gp.set(x + Math.sin(an) * R, y + 4.6, z + Math.cos(an) * R); gp.y = Math.max(gp.y, track.height(-gp.z) + 2.8); gl.set(x + 0.7 * t, y + (slim ? 2.9 : 2.5), z - 0.6 * t); f = Math.min(base, 56); k = 3.4; sx = -q[0] / 2; sy = q[1] / 2 - (q[1] ? 10 : 0);
    }
    const e = cut ? 1 : 1 - Math.exp(-dt * k);
    if (mode === 'run' && !cut) { cp.z = gp.z + (cp.z - gp.z) * Math.exp(-dt * 16); cp.x += (gp.x - cp.x) * e; cp.y += (gp.y - cp.y) * (1 - Math.exp(-dt * 9)); cl.z = gl.z; cl.x += (gl.x - cl.x) * e; cl.y += (gl.y - cl.y) * (1 - Math.exp(-dt * 8)); } else { cp.lerp(gp, e); cl.lerp(gl, e); }
    fov += (f - fov) * (cut ? 1 : 1 - Math.exp(-dt * 6)); ox += (sx - ox) * (cut ? 1 : 1 - Math.exp(-dt * 7)); oy += (sy - oy) * (cut ? 1 : 1 - Math.exp(-dt * 7)); cut = false;
    shake = Math.max(0, shake - dt * 1.9); const sh = calm ? 0 : shake * shake * 0.55, rumble = calm ? 0 : mode === 'run' && !run.air ? clamp((v - 45) / 60, 0, 1) * 0.018 : mode === 'pull' && pull > 0.94 ? 0.02 : 0;
    cam.position.copy(cp); cam.position.x += (Math.random() - 0.5) * sh * 2 + (Math.random() - 0.5) * rumble; cam.position.y += (Math.random() - 0.5) * sh * 2 + (Math.random() - 0.5) * rumble; cam.lookAt(cl); if (mode === 'run' && !calm) cam.rotateZ(clamp(run.vx * -0.0042, -0.045, 0.045));
    cam.fov = fov; cam.setViewOffset(W, H, -ox, oy, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  /* ---------- the loop ---------- */
  let tick0 = 0, smokeT = 0;
  function frame(now) {
    requestAnimationFrame(frame); if (!tick0) { tick0 = now; return; } let dt = Math.min(0.05, (now - tick0) / 1000); const real = now - tick0; tick0 = now; if (document.hidden) return; step(dt, real);
  }
  function step(dt, real) {
    if (paused) dt = 0; clock += dt; tMode += dt; LS.U.uTime.value = clock;
    if (mode === 'pull') {
      const was = pull; pull += (pullTo - pull) * Math.min(1, dt * 22); view.s = -PULL * pull; view.x += (aim * 2.2 * pull - view.x) * Math.min(1, dt * 9); view.y = track.ground(view.s, view.x); run.tx = view.x; const n = Math.floor(pull * 12); if (n > lastNotch) { sound.play('notch', pull); buzz(8); } lastNotch = n; sound.pull(pull, Math.abs(pull - was) > 0.002);
      if (pull > 0.94) { swingT += dt; needle = 0.80 + 0.20 * Math.sin(swingT * 4.3 - 1.2); } else { swingT = 0; needle = pull * 0.62; } const g = pull > 0.94 && needle >= GREEN[0] && needle <= GREEN[1]; if (g && !wasGreen) sound.play('green'); wasGreen = g; ui.dial(needle, needle, g, pull > 0.94 ? 'Let go in the green' : 'Pull all the way back');
      if (!grab) release();
    } else if (mode === 'home' || mode === 'show') { pull += (0 - pull) * Math.min(1, dt * 12); view.s = -PULL * pull; view.x += -view.x * Math.min(1, dt * 8); view.y = track.ground(view.s, view.x); }
    else if (mode === 'run' && dt > 0) {
      if (keys.ArrowLeft || keys.a) run.tx = clamp(run.tx - 15 * dt, -EDGE, EDGE); if (keys.ArrowRight || keys.d) run.tx = clamp(run.tx + 15 * dt, -EDGE, EDGE); if (LS.auto) LS.auto(run, dt);
      if (slowT > 0) { slowT -= dt; if (slowT <= 0) slow = 1; } acc += dt * (calm ? 1 : slow);
      while (acc >= Sim.DT && !run.done) { prev.s = run.s; prev.x = run.x; prev.y = run.y; Sim.step(run); acc -= Sim.DT; } const k = run.done ? 1 : acc / Sim.DT; view.s = lerp(prev.s, run.s, k); view.x = lerp(prev.x, run.x, k); view.y = lerp(prev.y, run.y, k);
      // exhaust smoke, rocket trail, tyre dust
      smokeT -= dt; if (smokeT <= 0) { smokeT = 0.02; const z = -view.s; if (run.burn > 0) { const p = car.spot('roof'); fx.puff(p.x + (Math.random() - 0.5), p.y + 0.3, z + 2.6, (Math.random() - 0.5) * 3, 1 + Math.random() * 2, -run.v * 0.35, 0.75, 1.1, 4, '#F4EDE0', 0.34, false, 0, 1); fx.puff(p.x, p.y + 0.3, z + 2, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, -run.v * 0.5, 0.22, 0.6, 0.1, '#FFB040', 1, true); } else if (!run.air && Math.abs(run.vx) > 3 && run.v > 14) for (const sx of [-1, 1]) fx.puff(view.x + sx, view.y + 0.15, z + 1.7, sx * 1.2, 0.7, -run.v * 0.45, 0.4, 0.3, 1.2, LS.LOOK[run.room].fog, 0.2, false, 0, 1); }
      events(); if (mode === 'run' && save.runs <= 2 && run.t > 4.5) ui.hint('');
    } else if (mode === 'stopped') { acc = 0; if (tMode > 1.35) { setMode('over'); ui.result(over); } }
    if (mode === 'show') stepShow(dt); if (mode === 'over') { if (ad >= 0) stepAd(Math.min(250, real || dt * 1000) / 1000); else if (!over.done) ui.swing(dt); }
    if (mode === 'run' || mode === 'stopped') ui.hud(view, save.coins + run.coins, { call: run.bat <= 0 || (!save.seen.rocket && run.t > 3) });
    const mv = mode === 'run' ? run.v : 0; view.v = mv; const revs = mode === 'pull' ? pull * 34 : 0;
    car.update(mode === 'run' || mode === 'stopped' || mode === 'over' ? view : Object.assign(view, { vx: 0 }), dt * (mode === 'run' && !calm ? slow : 1), { revs, squat: mode === 'pull' ? pull * 0.05 : 0, show: mode === 'show' && showing ? showing.id : '' }); sling.update(view, Math.max(dt, 1e-4), mode === 'pull' ? pull : 0);
    if (mode === 'show') stepShow(0);
    camera(dt || 1e-4); world.update(view, dt, cam); fx.update(dt, view, cam, mv, calm); sound.drive(mode === 'run' ? run : null, car.tier(), dt);
    if (ad < 0) renderer.render(scene, cam); if (mode === 'run' && dt) watch(real);
  }
  // If frames come in slowly, trade sharpness for smoothness. It remembers for next time.
  function watch(ms) {
    if (save.gfx !== 'auto' || ms > 200) return; info.sum += ms; if (++info.n < 50) return; info.ms = info.sum / info.n; info.sum = info.n = 0;
    if (info.ms > 21 && run.t > 1) { if (dpr > 1.05) { save.dpr = Math.max(1, dpr * 0.82); resize(); cut = false; } else if (info.cut === 0) { info.cut = 1; world.shadowSize(1024); } else if (info.cut === 1) { info.cut = 2; world.shadowSize(0); } }
  }

  /* ---------- putting it on his home screen ---------- */
  // A browser that can install the game says so after a little play. The button shows then, and never once it is installed.
  let ask = null; const install = document.querySelector('#install');
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; install.hidden = false; });
  addEventListener('appinstalled', () => { ask = null; install.hidden = true; if (ui) ui.say('Now on your home screen', 'small'); });
  install.addEventListener('click', () => { if (!ask) return; const e = ask; ask = null; install.hidden = true; sound.play('tap'); Promise.resolve(e.prompt()).catch(() => {}); });

  /* ---------- opening up ---------- */
  const act = {
    buy, pic, save: () => save, owns, sound: (n, a) => sound.play(n, a), stats: () => ({ best: save.best, runs: save.runs }), fresh: (k) => save.seen[k] === 0,
    opened(id) { if (id === 'garage') { save.seen.cars = save.seen.paint = 1; keep(); } ui.hint(''); }, closed() { ui.home(save); coach(); },
    car(id) { save.car = id; keep(); sound.play('clunk'); buzz(30); car.build(save); car.kick(3); fx.dust(0, 0.6, 0, 16, '#EADFC6', 6); ui.home(save); const t = track; void t; }, paint(i) { save.paint = i; keep(); sound.play('smash', 1); car.paint(save); fx.sparks(0, 1.4, 0, 26, LS.PAINTS[i].a, 9); },
    plate(t) { save.plate = t || ' '; car.letter(save.plate); keep(); },
    set(k, v) { save[k] = v; if (k === 'sound') { sound.mute(!v); if (v) { sound.wake(); sound.play('coin'); } } if (k === 'buzz') buzz(40); if (k === 'side') ui.app.dataset.side = v; if (k === 'gfx') { save.dpr = 0; info.cut = 0; world.shadowSize(v === 'low' ? 1024 : 2048); resize(); } sound.play('tap'); keep(); },
    wipe() { wiped = true; try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ } save = fresh(); save.goal = Sim.newGoal(save); wiped = false; ui.closeSheet(); ui.app.dataset.side = 'right'; goHome(); },
  };
  const breathe = () => new Promise((r) => setTimeout(r, 0));
  async function open() {
    ui = LS.UI(act); ui.app.dataset.side = save.side; sound.mute(!save.sound); ui.load(0.1); try { await Promise.all([document.fonts.load('20px "Days One"'), document.fonts.load('800 15px "Nunito"')]); } catch (e) { /* system letters will do */ } await breathe();
    world = LS.World(scene, { renderer, low }); ui.load(0.3); await breathe(); car = LS.Car(scene); sling = LS.Launcher(scene); fx = LS.Fx(scene, { low }); resize(); ui.load(0.45); await breathe(); world.warm(0); ui.load(0.6); await breathe(); park(); world.update(view, 0, cam); ui.load(0.75); await breathe();
    try { await Promise.race([renderer.compileAsync(scene, cam), new Promise((r) => setTimeout(r, 4000))]); } catch (e) { /* it will compile as it goes */ } ui.load(0.9); await breathe(); ui.home(save); ui.load(1); addEventListener('resize', resize); goHome(); requestAnimationFrame(frame);
    // Unpack the later rooms while he is looking at the garage, so doorways never stutter.
    for (let r = 1; r < 6; r++) { await new Promise((q) => setTimeout(q, 350)); while (mode === 'run') await new Promise((q) => setTimeout(q, 600)); world.warm(r); const L = LS.LOOK[r]; renderer.initTexture(LS.painted(L.floor)); if (L.wall) renderer.initTexture(LS.painted(L.wall)); }
  }
  LS.game = { get save() { return save; }, set save(s) { save = s; }, get run() { return run; }, get mode() { return mode; }, get view() { return view; }, info, renderer, scene, cam, step, goHome, buy, fire, collect, triple, act, keep, sound, resize, get paused() { return paused; }, get dpr() { return dpr; }, get world() { return world; }, get car() { return car; } };
  open().catch((e) => { console.error(e); document.querySelector('#load p').textContent = 'This phone could not start the 3D picture. Try Chrome or Samsung Internet.'; });
})();
