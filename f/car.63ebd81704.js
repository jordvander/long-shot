/* Long Shot 2: the wreck, and the thing that fires it. The driver is in driver.js. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, { tierOf, clamp, lerp, REST, AX } = Sim, rnd = (a, b) => a + Math.random() * (b - a);

  // Where things bolt on. x right, y up, z backwards (he drives towards minus z). y = 0 is the ground once all four wheels are on.
  const HP = { bay: [0, 1.0, -1.25], deck: [0, 1.12, 1.52], hoop: [0, 1.98, 1.30], nose: [0, 0.52, -2.06], side: [0, 0.62, 0.05], seat: [0, 1.2, 0.35], tail: [0, 0.6, 2.1], wheel: [1, 0.4, -1.25], floor: [0, 0.4, 0] };
  const WHEEL = [[0, 0.95, 0], [0.46, 0.96, 0], [0.46, 0.96, 0], [0.53, 0.92, 0.05], [0.55, 0.94, 0.07], [0.78, 1.04, 0.42], [0.68, 1.00, 0.22]];      // radius, half track, how much they lift him
  const OWN_FEET = { m3: [0.385, 0.905, 0] };      // a car with wheels of its own rolls on them until something better than a barrow's goes on
  const PIPES = { m3: [[-0.366, 0.378, 2.36, 0.15], [0.366, 0.378, 2.36, 0.15]] };      // where the fire comes out of a car with exhausts of its own, when there is no rocket for it to come out of
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, RUST = [0.55, 0.52, 0.47, 0.40, 0.33, 0.16, 0.14];                 // each better body has less rust on it

  LS.PAINTS = LS.Looks.PAINT;

  /* ---------- flames: one draw call for all of them ---------- */
  class Flames {
    constructor(scene) {
      const pts = [], n = 12; for (let i = 0; i <= n; i++) { const u = i / n; pts.push(new T.Vector2(Math.max(0.001, Math.pow(1 - u, 0.75) * (0.75 + 1.1 * u * (1 - u) * 2)), u)); }
      const g = new T.LatheGeometry(pts, 14).rotateX(Math.PI / 2), U = LS.U;
      const m = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide, uniforms: { uTime: U.uTime, ...LS.bendU() },
        vertexShader: `varying float vU, vF; varying vec3 vK; uniform float uTime; ${LS.WIND}
          void main(){ vU = position.z; vK = instanceColor; vec3 p = position; float id = float(gl_InstanceID);
            p.xy *= 1.0 + 0.18 * sin(uTime * 61.0 + position.z * 11.0 + id * 2.1); p.xy += 0.13 * vU * vec2(sin(uTime * 47.0 + id), cos(uTime * 39.0 + id * 1.7));
            vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0); vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(normal.xy, normal.z * 0.2));
            vF = abs(dot(n, normalize(-mvPosition.xyz))); ${LS.BEND} }`,
        fragmentShader: `varying float vU, vF; varying vec3 vK;
          void main(){ float a = pow(vF, 1.6) * pow(1.0 - vU, 1.15); vec3 c = mix(vec3(1.0, 0.95, 0.78), vK, smoothstep(0.0, 0.5, vU + (1.0 - vF) * 0.6)); gl_FragColor = vec4(c * a * 1.3, 1.0); }`,
      });
      this.m = new T.InstancedMesh(g, m, 28); this.m.frustumCulled = false; this.m.renderOrder = 6;
      for (let i = 0; i < 28; i++) this.m.setColorAt(i, new T.Color('#fff')); scene.add(this.m);
      this.n = 0; this.L = new T.Matrix4(); this.W = new T.Matrix4(); this.c = new T.Color(); this.q = new T.Quaternion(); this.e = new T.Euler(); this.p = new T.Vector3(); this.s = new T.Vector3();
    }
    begin() { this.n = 0; }
    add(parent, x, y, z, r, len, col, rx, ry) {
      if (len < 0.02 || this.n >= 28) return;
      this.L.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx || 0, ry || 0, 0)), this.s.set(r, r, len));
      this.m.setMatrixAt(this.n, this.W.multiplyMatrices(parent.matrixWorld, this.L)); this.m.setColorAt(this.n++, this.c.set(col));
      if (LS.hot && len > 0.2) { const E = this.W.elements; if (r > 0.1) { LS.hot(E[12] + E[8] * 0.42, E[13] + E[9] * 0.42, E[14] + E[10] * 0.42, 1.5 + len * 0.95, col, 0.20); LS.hot(E[12] + E[8] * 0.10, E[13] + E[9] * 0.10, E[14] + E[10] * 0.10, 0.5 + r * 5.5, '#FFE9B8', 0.5); } else LS.hot(E[12] + E[8] * 0.4, E[13] + E[9] * 0.4, E[14] + E[10] * 0.4, 0.35 + len * 0.9, col, 0.32); }
    }
    end() { this.m.count = this.n; this.m.visible = this.n > 0; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
  }

  const BULK = /^(frame|hotrod|shell_|wheel_|barrow|pramwheel|armchair|crateseat|wing|jetwing|plankwing|roller|jet$)/;
  LS.Car = function (scene, who, other) {      // who: the one driving, to begin with. other: this is somebody else's car, in a race, and what it wears must not touch the player's
    const P0 = other ? LS.ownPaint() : null, mat = LS.toy(true, null, false, P0 && { key: '', uniforms: P0 }), skin = LS.toy(true, null, false, LS.stickers(P0 || undefined)), root = new T.Group(), body = new T.Group(), wheels = [], flames = new Flames(scene), V = (a) => new T.Vector3(...a);
    root.add(body); scene.add(root); const man = LS.Driver(scene, body, mat, who, P0); if (!other) LS.Styles.watch(scene);
    let tier = {}, feet = 0, tops = null, sort = '', back = 0, pool = 0, roller = null, mast = null, bend = 0, bendV = 0, R = [0.46, 0.44], parts = {}, spin = 0, fan = null, wingL = null, wingR = null, fold = 1, nudge = 0, shaky = [], pivot = REST, lift = 0, sag = -0.36, pitch0 = 0, clock = 0;
    let by = 0, bv = 0, bp = 0, bpv = 0, roll = 0, was = null, upF = 0, upR = 0, axS = 0, ayS = 0, azS = 0; const touch = [new T.Vector3(), new T.Vector3()], skid = [];
    const plateC = LS.canvas(440, 128, () => {}), plate = new T.Mesh(new T.PlaneGeometry(0.60, 0.175), LS.bend(new T.MeshStandardMaterial({ map: LS.tex(plateC, { clamp: true }), roughness: 0.7, side: T.DoubleSide }), 'plain')); plate.castShadow = true;
    const hang = new T.Group(); plate.position.y = -0.10; hang.add(plate); hang.position.set(0.12, 0.66, 2.13); body.add(hang);
    const glow = new T.Mesh(new T.PlaneGeometry(4.6, 6.8).rotateX(-Math.PI / 2), LS.bend(new T.MeshBasicMaterial({ map: LS.dot(), color: '#48E4FF', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 'basic')); glow.renderOrder = 3; root.add(glow);
    const SKIN = /^(hotrod|nosebits|doors|shell_|lid_)/, PANEL = /^(frame|nosebits|doors|hoop|stand|perch|bumpers)$/; let own = false;      // own: he has chosen how it looks
    const mesh = (n, p, parent) => { const m = new T.Mesh(own && PANEL.test(n) ? LS.painted(n) : LS.model(n), SKIN.test(n) ? skin : mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.position.set(...p); m.userData.home = m.position.clone(); (parent || body).add(m); m.userData.name = n; return m; };
    parts.frame = [mesh('frame', [0, 0, 0])];
    /* ----- the parachute that stops him past the line: an old army one, patched ----- */
    const chute = (() => {
      const g = new T.Group(), N = 14, geo = new T.SphereGeometry(1, N * 2, 9, 0, 6.2832, 0, 1.32).rotateX(Math.PI / 2), P0 = geo.attributes.position, R = Sim.rng(4); for (let i = 0; i < P0.count; i++) { const x = P0.getX(i), y = P0.getY(i), a = Math.atan2(y, x), k = 1 + 0.05 * Math.cos(a * N) * Math.hypot(x, y); P0.setX(i, x * k); P0.setY(i, y * k); } geo.computeVertexNormals();
      const cv = LS.canvas(512, 128, (x, W, H) => { for (let i = 0; i < N; i++) { x.fillStyle = i % 2 ? '#A5341F' : '#D9CCA8'; x.fillRect((i * W) / N, 0, W / N + 1, H); } for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(60,38,18,${R() * 0.22})`; x.beginPath(); x.ellipse(R() * W, R() * H, 4 + R() * 40, 3 + R() * 16, 0, 0, 7); x.fill(); } x.fillStyle = '#6E7A52'; x.fillRect(W * 0.62, H * 0.45, 34, 30); x.strokeStyle = '#1B1712'; x.setLineDash([4, 4]); x.lineWidth = 2; x.strokeRect(W * 0.62 + 2, H * 0.45 + 2, 30, 26); });
      const cap = new T.Mesh(geo, LS.bend(new T.MeshStandardMaterial({ map: LS.tex(cv, { clamp: false }), side: T.DoubleSide, roughness: 0.95 }), 'plain')); cap.castShadow = true; cap.frustumCulled = false; g.add(cap);
      const pts = []; for (let i = 0; i < N; i++) { const a = (i / N) * 6.2832, r = Math.sin(1.32), z = Math.cos(1.32); pts.push(0, 0, -2.3, Math.cos(a) * r, Math.sin(a) * r, z); } const lines = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pts, 3)), LS.bend(new T.LineBasicMaterial({ color: '#2A231A' }), 'line')); lines.frustumCulled = false; g.add(lines);
      g.visible = false; root.add(g); let k = 0, kv = 0, fall = 0, t = 0;
      return { g, step(run, dt, o) {
        const on = o.chute ? 1 : 0; if (!on && k < 0.01) { g.visible = false; k = kv = fall = 0; return; } t += dt; kv += ((on - k) * 210 - kv * 13) * Math.min(dt, 0.03); k = clamp(k + kv * Math.min(dt, 0.03), 0, 1.35); if (!on) k = Math.max(0, k - dt * 6); fall += ((run.v < 4 ? 1 : 0) - fall) * Math.min(1, dt * 2.2);
        g.visible = k > 0.02; const q = 1.75 * k, e = 1 - fall; cap.scale.set(q * (1 + fall * 0.25), q * (1 - fall * 0.55), q * (0.95 - fall * 0.35)); lines.scale.set(q * (1 + fall * 0.25), q * (1 - fall * 0.55), q); g.position.set(Math.sin(t * 2.1) * 0.35 * e, lerp(1.35 + Math.sin(t * 3.3) * 0.22, 0.15 - pivot + REST, fall), 2.0 + q * 2.3); g.rotation.set(Math.sin(t * 3.3) * 0.06 * e - fall * 0.35, Math.sin(t * 2.1) * 0.10 * e, Math.sin(t * 1.7) * 0.2);
      } };
    })();

    // where the number plate hangs: on whichever bumper he has bought, or off the frame
    const TAG = { sleeper: [0, 0.67, 2.385], tyres: [0, 0.675, 2.20], chrome: [0, 0.665, 2.335], bull: [0, 0.665, 2.345], spikes: [0, 0.675, 2.20], gold: [0, 0.525, 2.235] };
    // only: which look of each part to put on. gold: which of them are past level 20, and showing it
    const PLAIN = /^(hotrod|nosebits|doors|shell_|lid_|bmp_|frame|hoop|stand|perch|bumpers)/;      // the paint on these is his to choose, so they never turn
    function build(save, only, gold) {
      for (const k in parts) if (k !== 'frame') for (const m of parts[k]) m.removeFromParent(); parts = { frame: parts.frame };
      for (const w of wheels) w.removeFromParent(); wheels.length = 0; if (wingL) { wingL.removeFromParent(); wingR.removeFromParent(); wingL = wingR = null; } fan = null; tier = {}; shaky = [];
      for (const id of Sim.UP_IDS) tier[id] = only ? only[id] | 0 : tierOf(id, (save.up && save.up[id]) | 0); const K = LS.Looks, wear = Object.assign(K.fresh(), save.wear, { bump: K.bumpOf(save) }), pickOf = (k) => { const q = K.KIND[k][wear[k]]; return q ? q.id : ''; }, shell = LS.has('shell_' + pickOf('car')) ? pickOf('car') : ''; sort = shell; roller = null; mast = null; const sty = LS.Styles.idFor(save); own = !!((save.paint | 0) || wear.finish || wear.deco || sty || (K.CAR[wear.car] || K.CAR[0]).stock); for (const m of parts.frame || []) if (m.userData.name === 'frame') m.geometry = own ? LS.painted('frame') : LS.model('frame');
      const t = tier, P = (id, n, at, parent) => { const m = mesh(n, HP[at] || at || [0, 0, 0], parent); (parts[id] = parts[id] || []).push(m); return m; }, loose = (m, k) => { shaky.push([m, k, shaky.length * 1.7]); return m; }, both = (id, n, x, y, z) => { for (const s of [1, -1]) { const m = P(id, n, [s * x, y, z]); m.scale.x = s; loose(m, 0.10); } };
      const mine = t.wheels < 3 && OWN_FEET[shell]; feet = mine ? 3 : t.wheels; const [r, x, up] = mine || WHEEL[shell === 'classic' && t.wheels === 3 ? 4 : t.wheels]; lift = up; R = feet > 2 ? [r, r] : [0.46, 0.44];
      if (feet) for (const back of [1, 0]) { if (!back && feet < 2) break; for (const sx of [1, -1]) {
        const w = new T.Group(), rr = R[back ? 0 : 1], s = mesh(mine ? 'wheel_' + shell : t.wheels > 2 ? (shell === 'classic' && t.wheels < 5 ? 'wheel_wire' : 'wheel_' + (t.wheels - 2)) : back ? 'barrow' : 'pramwheel', [0, 0, 0], w); s.scale.x = sx; w.position.set(sx * (feet > 2 ? x : back ? 0.96 : 0.94), rr, back ? 1.25 : -1.25); if (mine && LS.has('cal_' + shell)) { const c = mesh('cal_' + shell, [0, 0, 0], w); c.scale.x = sx; c.rotation.x = back ? Math.PI / 2 : -Math.PI / 2; } w.userData = { front: !back, home: w.position.clone(), sx, r: rr, wob: feet < 3 ? 0.10 : 0 }; root.add(w); wheels.push(w); (parts.wheels = parts.wheels || []).push(w);
      } }
      const bump = (t.body >= 2 || K.plain(save)) && LS.has('bmp_' + pickOf('bump')) ? pickOf('bump') : ''; if (shell) { const S_ = loose(P('body', 'shell_' + shell), 0.008); if (!t.engine && LS.has('lid_' + shell)) loose(P('body', 'lid_' + shell), 0.008); tops = LS.has('shell_' + shell + 'top') ? P('body', 'shell_' + shell + 'top', 0, S_) : null; }      // the bonnet is only on while there is no engine to come through it
      else if (t.body < 5) P('body', t.body ? 'armchair' : 'crateseat'); else P('body', bump ? 'hotrod_bare' : 'hotrod');
      const OWN = { ioniq: [0, 1.04, 2.095, 1], comic: [0, 0.70, 2.165], ink: [0, 0.62, 2.30], sketch: [0, 0.70, 2.235], anime: [0, 0.72, 2.21], classic: [0, 0.74, 2.22], m3: [0, 0.655, 2.40] }[shell]; hang.position.set(...(OWN && (!bump || OWN[3]) ? OWN.slice(0, 3) : TAG[bump] || [0.12, 0.66, 2.13]));      /* these bodies have a place for the plate. 1: it stays there whatever bumper he buys */ if (bump) loose(P('body', 'bmp_' + bump), 0.02); else if (t.body >= 2 && t.body < 5 && !OWN) loose(P('body', 'bumpers'), 0.02);      /* they would cover the lights and the faces */ if (t.body >= 6 && LS.has('roller')) { P('body', 'yoke'); roller = P('body', 'roller', [0, 0.68, -3.02]); }
      if (!shell && t.body >= 3 && t.body < 5) { loose(P('body', 'nosebits'), 0.02); if (own) for (const s of [1, -1]) { const m = new T.Mesh(LS.painted('mudguard', [s * 0.95, 0.46, -1.25, s]), skin); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData = { home: m.position.clone(), name: 'mudguard' }; body.add(m); parts.body.push(m); loose(m, 0.03); } else both('body', 'mudguard', 0.95, 0.46, -1.25); } if (!shell && t.body === 4) loose(P('body', 'doors'), 0.03);
      if (t.engine === 1) loose(P('engine', 'mower'), 0.05); if (t.engine === 2) loose(P('engine', 'v8'), 0.02); if (t.engine >= 3) { P('engine', 'v8b'); loose(P('engine', 'eng2', [0, 1.12, -1.28]), 0.012); } if (t.engine >= 4) P('engine', 'zoomies', [0, 1.05, -1.28]);
      if ((t.engine >= 5 || t.wings === 1 || t.wings === 2 || t.wings === 3) && t.body < 5) P(t.wings ? 'wings' : 'engine', 'stand');
      if (t.engine >= 5) { P('engine', 'jet', [0, 1.06, 1.62]); fan = P('engine', 'fan', [0, 1.58, 1.42]); }
      if (t.fuel === 1) P('fuel', 'jerry'); if (t.fuel === 2) P('fuel', 'drums'); if (t.fuel >= 3) P('fuel', 'bat' + t.fuel, 'side');
      if (t.wings === 1) loose(P('wings', 'plankwing', [0, 1.14, 1.40]), 0.09); if (t.wings === 2 || t.wings === 3) loose(P('wings', 'wing' + t.wings, [0, 1.12, 1.42]), 0.02);
      if (t.wings >= 4) for (const s of [1, -1]) { const g = new T.Group(); g.position.set(s * 0.92, 1.10, 0.62); g.scale.x = s; const m = mesh('jetwing', [0, 0, 0], g); body.add(g); (parts.wings = parts.wings || []).push(m); if (s > 0) wingR = m; else wingL = m; }
      nudge = t.rocket === 1 && pickOf('hat') ? 0.22 : 0; if (t.rocket) { P('rocket', 'hoop'); P('rocket', 'rkt' + t.rocket, [HP.hoop[0], HP.hoop[1], HP.hoop[2] + nudge]); }      // room for the brim of his hat
      if (roller) { if (t.coins) loose(P('coins', t.coins > 2 ? 'mag2' : 'mag1', [0, 1.80, -2.16]), 0.05); }      // the drum is where the shovel was, so the magnet goes up on the sign
      else { if (t.coins === 1) loose(P('coins', 'mag1', 'nose'), 0.08); if (t.coins >= 2 && !bump) loose(P('coins', 'scoop', 'nose'), 0.03); if (t.coins >= 3) P('coins', 'mag2', 'nose'); if (t.coins >= 4) P('coins', 'crest', [0, 0.72, -1.70]); }
      const high = t.rocket >= 4 || (t.body >= 5 && (t.engine >= 5 || t.rocket >= 2)); man.g.position.y = high ? 1.05 : 0; back = shell === 'm3' && !high ? 0.36 : 0; man.seat(...(back ? [back, 0.10, 0.25] : [0, 0, 1])); for (const m of parts.frame) m.visible = shell !== 'm3'; if (tops) tops.visible = !(high || t.engine >= 5 || t.rocket || t.wings); if (high) loose(P('body', 'perch'), 0.02);      // a bar stool on a ram, or nobody would see him over all that
      const top = pickOf('top'); if (LS.has('aerial')) { mast = new T.Group(); mast.position.set(...(t.wings >= 3 || t.rocket >= 2 ? [0.66, 0.66, -1.80] : [0.62, 0.66, 1.78])); body.add(mast); (parts.top = parts.top || []).push(mast); if (top && LS.has('top_' + top)) { mesh('aerial', [0, 0, 0], mast); const q = mesh('top_' + top, [0, 1.70, 0], mast); q.userData.top = true; } else mast.visible = false; }
      for (const id in parts) if (gold && gold[id]) for (const g of parts[id]) g.traverse((m) => { if (m.isMesh && m.userData.name && !PLAIN.test(m.userData.name)) m.geometry = LS.gilded(m.userData.name); });
      man.change(pickOf('man')); man.wear(pickOf('hat')); paint(save); letter(save.plate); if (!other) LS.Styles.dress(api, sty); { const st = (K.CAR[wear.car] || K.CAR[0]).stock; pool = st && st.glow ? 0.36 : 0; glow.material.color.set(pool ? st.glow : t.wheels === 6 || t.fuel >= 3 ? '#48E4FF' : '#FF8A2B'); } if (!other) LS.Styles.wear(save, t);
    }
    // Colour, finish and stickers. "As found" is the paint the car came with, rust and all, getting tidier as the body does.
    function paint(save) {
      const K = LS.Looks, w = Object.assign(K.fresh(), save.wear), st = (K.CAR[w.car] || K.CAR[0]).stock, q = K.PAINT[save.paint] || K.PAINT[0], F = K.FINISH[w.finish] || K.FINISH[0], p = st && !(save.paint | 0) ? Object.assign({}, q, st) : q, f = st && !(w.finish | 0) ? Object.assign({ rust: 0, clean: 0.85 }, st, save.paint | 0 ? { r: q.r === undefined ? st.r : q.r, m: q.m === undefined ? st.m : q.m } : null) : st && st.coat ? Object.assign({}, F, { rust: 0, clean: st.clean, coat: F.r < 0.4 && F.m < 1 ? 1 : 0 }) : F /* one that comes lacquered stays as clean as it came, whatever he has it done in */, U = LS.U, gold = tier.coins >= 4 ? 1 : 0; LS.dress(p, f, gold, RUST[tierOf('body', (save.up && save.up.body) | 0)], P0); const d = K.DECO[w.deco], hue = K.GLOW[w.glow]; LS.sticker(d ? d.id : '', p, P0); LS.Volt.set(P0 || U, st && st.volt && !(w.deco | 0) ? (hue && hue.id && hue.id !== 'rainbow' ? hue.hex : st.volt) : '');
    }
    function letter(text) {
      const x = plateC.getContext('2d'), Q = Sim.rng(9); x.fillStyle = '#D9A928'; x.fillRect(0, 0, 440, 128); x.strokeStyle = '#1B1712'; x.lineWidth = 6; x.strokeRect(8, 8, 424, 112); x.fillStyle = '#1B1712'; x.font = '92px Stencil, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText((text || 'DAD 1').toUpperCase(), 220, 70, 392);
      for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${Q() < 0.6 ? '96,44,18' : '60,40,22'},${Q() * 0.5})`; x.beginPath(); x.ellipse(Q() * 440, Q() < 0.5 ? Q() * 26 : 128 - Q() * 34, 2 + Q() * 20, 1 + Q() * 9, 0, 0, 7); x.fill(); } (plate.userData.std || plate.material).map.needsUpdate = true;
    }

    // Feels where the ground is under one axle, so the wheels stay on it while the body moves.
    const HANG = REST - 0.1144; function gapAt(run, a) { const c = Math.cos(run.th), n = Math.sin(run.th), px = run.s + c * a + n * HANG, py = run.y + n * a - c * HANG; return run.track.ground(px, run.x) - py + 0.1144; }

    function update(run, dt, o) {
      if (o.show) for (const m of parts[o.show] || []) { m.position.copy(m.userData.home); m.rotation.z = 0; }      // a new part on its way in starts each frame from where it belongs
      clock += dt; const s = run.s, v = run.v, air = run.air ? run.airT : 0, drive = run.phase === 'drive', d3 = Math.max(dt, 1 / 240);
      // what the driver feels, from how the car's speed has changed
      if (!was || o.cut) was = { v, vx: run.vx, vy: run.vy }; const k = Math.min(1, dt * 26), ax = clamp((run.vx - was.vx) / d3, -60, 60), ay = clamp((run.vy - was.vy) / d3, -70, 90), az = clamp((v - was.v) / d3, -70, 70); was.v = v; was.vx = run.vx; was.vy = run.vy; axS += (ax - axS) * k; ayS += (ay - ayS) * k; azS += (az - azS) * k;
      const none = feet === 0, one = feet === 1, held = !drive; pivot += ((run.air ? 1.02 : REST) - pivot) * Math.min(1, dt * 9);
      const want = none ? -0.36 : one ? -0.16 : 0, tilt = one ? -0.119 : 0, q = Math.min(1, dt * 7); sag += (want - sag) * q; pitch0 += (tilt - pitch0) * q;
      bv += (-by * 190 - bv * 11) * dt; by = clamp(by + bv * dt, -0.24, 0.24); bpv += (-bp * 130 - bpv * 11) * dt; bp += bpv * dt;
      const gF = run.air ? -0.11 : clamp(gapAt(run, AX), -0.11, 0.24), gR = run.air ? -0.11 : clamp(gapAt(run, -AX), -0.11, 0.24), w = Math.min(1, dt * 40); upF += (gF - upF) * w; upR += (gR - upR) * w;
      const lay = run.air ? 0 : Math.atan(clamp(run.side || 0, -0.7, 0.7)), hurt = run.air && run.tumble > 0; roll += (lay + clamp(axS * 0.0042, -0.13, 0.13) + (run.air ? clamp(run.vx * -0.022, -0.3, 0.3) : 0) - roll) * Math.min(1, dt * 11);
      const rattle = (none ? 1 : one ? 0.7 : feet === 2 ? 0.45 : 0.2) * (run.air ? 0.2 : 1), hum = (v > 2 && !run.air ? Math.sin(clock * 83) * 0.012 * rattle * Math.min(1, v / 18) : 0) + (tier.engine && (held || run.bat > 0) ? Math.sin(clock * (tier.engine === 1 ? 74 : 97)) * (tier.engine === 1 ? 0.011 : 0.005) * (1 + (o.revs || 0) * 0.03) : 0);
      const dig = none ? Math.max(0, Math.min(upF, upR)) : 0; root.position.set(run.x, run.y + pivot - REST + dig, -s); root.rotation.set(run.th + (hurt ? 0 : 0), -run.yaw, roll, 'YXZ');
      body.position.y = -pivot + lift + sag + by + hum; body.rotation.set(pitch0 + bp + (o.squat || 0), 0, 0);
      spin += v * dt + (o.revs || 0) * dt * 0.4; const steer = clamp(-(run.jx || 0) * 0.46, -0.46, 0.46);
      for (const [i, m] of wheels.entries()) { const u = m.userData; m.children[0].rotation.x = -spin / u.r; m.rotation.y = u.front && drive ? steer : 0; m.rotation.z = u.wob ? Math.sin((spin / u.r) * 1.0 + i * 1.9) * u.wob * Math.min(1, v / 9) : 0; m.position.set(u.home.x, u.home.y - pivot + clamp(u.front ? upF : upR, -0.11, 0.24), u.home.z); }
      for (const [m, a, p] of shaky) { const n = Math.min(1, v / 22) * (run.air ? 0.35 : 1) + (o.revs || 0) * 0.012; m.rotation.z = (Math.sin(clock * 39 + p) * 0.6 + Math.sin(clock * 61 + p * 2)) * a * 0.5 * n; m.rotation.x = Math.sin(clock * 47 + p * 3) * a * 0.3 * n; }
      { const V = (P0 || LS.U).uVolt.value, b = run.burn > 0 ? Math.min(1, run.burn * 5) : 0; V.y += (b - V.y) * Math.min(1, dt * 9); V.x = (V.x + dt * (calm ? 0.25 : 1 + Math.min(70, v) * 0.022 + V.y * 2)) % 4000; V.z = (V.z + v * dt) % 1000; }      // the lightning crawls round it, quicker when he is moving; and what the paint reflects goes by
      hang.rotation.set(clamp(-azS * 0.012, -0.7, 0.9) + (run.air ? 0.35 * Math.sin(clock * 9) : 0), 0, 0.10 + Math.sin(clock * 31) * 0.06 * Math.min(1, v / 20));
      if (roller) roller.rotation.x = -spin / 0.68;
      if (mast && mast.visible) { bendV += (-bend * 160 - bendV * 5 + azS * 1.1 - ayS * 0.25) * Math.min(dt, 0.02); bend = clamp(bend + bendV * Math.min(dt, 0.02), -0.7, 0.7); mast.rotation.set(-bend * 0.5, 0, Math.sin(clock * 23) * 0.05 * Math.min(1, v / 20) + clamp(axS * 0.006, -0.3, 0.3)); }
      chute.step(run, dt, o); if (fan) fan.rotation.z += dt * (6 + v * 0.7 + (o.revs || 0)); if (wingR) { fold += ((run.air || o.show === 'wings' ? 0 : 1) - fold) * Math.min(1, dt * 7); wingR.rotation.z = wingL.rotation.z = lerp(-0.08, 1.22, fold); }
      man.floor(run.track.ground(s, run.x)); man.update({ jx: run.jx || 0, air: Math.max(air, run.tumble > 0 ? 1 : 0), v, vy: run.vy, ax: axS, ay: ayS, az: azS, wild: run.tumble > 0, pull: o.pull || 0, rough: run.air ? 0.1 : rattle, mood: o.mood || '', still: !!o.still, look: o.look || 0, hold: o.hold || null }, dt);
      if (other) P0.uFloor.value = run.track.ground(s, run.x); else LS.Styles.step(dt, wheels, man);
      root.updateMatrixWorld(true);
      for (let i = 0; i < 2; i++) { const m = wheels[i]; if (m) touch[i].setFromMatrixPosition(m.matrixWorld); else body.localToWorld(touch[i].set(i ? -0.46 : 0.46, 0.33, 1.7)); }
      if (!other) LS.Styles.run(dt, run, () => api.spot('hoop'));
      // fire
      const on = drive && run.bat > 0 && !run.done, kf = (on ? 0.35 + 0.65 * clamp(v / Math.max(20, run.st.top), 0, 1) : 0) + (o.revs ? 0.5 : 0) + (run.shove > 0 ? 0.5 : 0), burn = Math.max(run.burn > 0 ? Math.min(1, run.burn * 5) : 0, other ? 0 : LS.Styles.trying()), e = tier.engine, jet = other ? (F_, b_, x, y, z, r, len) => F_.add(b_, x, y, z, r, len, '#FF7A1F') : LS.Styles.flame; flames.begin();
      if (e >= 4) for (const sx of [-1, 1]) for (const y of [0.40, 0.17, -0.06, -0.29]) flames.add(body, sx * 1.3, 1.81, -0.68 - y, 0.085, 0.6 * kf * (0.7 + 0.3 * Math.sin(clock * 50 + y * 30)), '#FF6A1A', 0.75, sx * 0.5);
      else if (e >= 2) for (const sx of [-1, 1]) for (const z of [-1.55, -1.25, -0.95]) flames.add(body, sx * 0.70, 0.80, z, 0.055, 0.34 * Math.max(0, kf - 0.45) * (0.6 + 0.4 * Math.sin(clock * 44 + z * 20)), '#FF7A1F', 0.2, sx * 1.2);
      if (e >= 5) flames.add(body, 0, 1.58, 2.90, 0.3, (1.2 + 2.2 * kf) * (kf > 0 ? 1 : 0), '#4AA6FF');
      const rk = HP.hoop, F = [[], [[0, 0.24, 0.55 + nudge, 0.12]], [[-0.56, 0.28, 0.84, 0.15], [0.56, 0.28, 0.84, 0.15]], [[-0.56, 0.34, 0.76, 0.2], [0.56, 0.34, 0.76, 0.2]], [[0, 0.5, 1.34, 0.34], [-0.58, 0.32, 1.2, 0.17], [0.58, 0.32, 1.2, 0.17]]][tier.rocket] || [];
      if (burn) { if (F.length) for (const [i, [x, y, z, r]] of F.entries()) jet(flames, body, x, rk[1] + y, rk[2] + z, r, (2.8 + tier.rocket * 0.8) * burn, i); else if (PIPES[sort]) for (const [i, [x, y, z, r]] of PIPES[sort].entries()) jet(flames, body, x, y, z, r, 2.7 * burn, i); else jet(flames, body, 0, 0.9, 2.3, 0.26, 3.2 * burn, 0); } flames.end();
      const gl = Math.max((pool || (tier.wheels === 6 ? 0.55 : tier.fuel >= 3 ? 0.35 : 0)) * (run.air ? 0.4 : 1) + burn * 0.5, other ? 0 : LS.Styles.under(glow, burn) * (run.air ? 0.4 : 1)); glow.material.opacity = gl; glow.visible = gl > 0.01; glow.position.y = 0.09 - pivot;
    }

    const api = {
      hide(v) { root.visible = !v; if (v) flames.m.visible = false; }, get hidden() { return !root.visible; },
      // Four or more in a race: 1, only the big shapes of somebody else's car throw a shadow, which nobody can tell from all of it; 2, too far off for its shadow to be drawn at all. 0: as it was
      shade(n) { root.traverse((q) => { if (!q.isMesh) return; const u = q.userData; if (u.cast === undefined) u.cast = q.castShadow; q.castShadow = u.cast && (!n || (n < 2 && (BULK.test(u.name || '') || q.parent === chute.g))); }); },
      root, body, mat, skin, man, plate, build, paint, letter, update, wheels, touch, tier: () => tier, feet: () => feet, parts: () => parts,
      // the corners of the frame that drag along the ground until he has wheels to hold them up
      skids() { skid.length = 0; if (feet > 1) return skid; const z = feet ? [-1.95] : [-1.9, 1.75]; for (const a of z) for (const x of [-0.5, 0.5]) skid.push(body.localToWorld(V([x, 0.32, a]))); return skid; },
      kick(n) { bv -= n; man.jolt(n * 0.5); }, pitch(n) { bpv += n; }, crash(v) { man.throwCap(v); man.dizzy(1.5); }, dizzy(t) { man.dizzy(t); },
      spot(at) { return body.localToWorld(V(at === 'hoop' && !tier.rocket ? [0, PIPES[sort] ? 0.36 : 0.55, 0.9] : HP[at] || at)); },      // with no rocket to come out of, the fire is out of the back of the car
      HP, get crown() { return [0, 2.5 + man.g.position.y, 0.35 + back]; }, get tip() { return mast ? [mast.position.x, 2.3, mast.position.z] : [0.62, 2.3, 1.78]; },
      settle() { by = bv = bp = bpv = roll = upF = upR = axS = ayS = azS = 0; was = null; pivot = REST; man.settle(); }, snap() { sag = feet === 0 ? -0.36 : feet === 1 ? -0.16 : 0; pitch0 = feet === 1 ? -0.119 : 0; },
    }; return api;
  };

  /* ---------- a bendy tube: rubber bands, power beams, lightning ---------- */
  class Tube {
    constructor(n, sides, mat) {
      const g = new T.BufferGeometry(), ix = []; this.n = n; this.k = sides;
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * sides * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * sides * 3), 3));
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); ix.push(a, b, a + sides, b, b + sides, a + sides); }
      g.setIndex(ix); this.m = new T.Mesh(g, mat); this.m.frustumCulled = false; this.d = new T.Vector3(); this.u = new T.Vector3(); this.w = new T.Vector3();
    }
    set(pts, r, flat) {      // flat: squashed like an old inner tube
      const { n, k, d, u, w } = this, P = this.m.geometry.attributes.position, N = this.m.geometry.attributes.normal, h = flat || 1;
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; d.subVectors(b, a).normalize(); u.set(0, 1, 0); if (Math.abs(d.y) > 0.95) u.set(1, 0, 0); w.crossVectors(d, u).normalize(); u.crossVectors(w, d);
        for (let j = 0; j < k; j++) { const q = (j / k) * 6.2832, c = Math.cos(q) * h, s = Math.sin(q), x = w.x * c + u.x * s, y = w.y * c + u.y * s, z = w.z * c + u.z * s, o = i * k + j; P.setXYZ(o, pts[i].x + x * r, pts[i].y + y * r, pts[i].z + z * r); N.setXYZ(o, x, y, z); }
      }
      P.needsUpdate = N.needsUpdate = true;
    }
  }

  const HOOK = [[-0.42, 3.0], [-0.55, 3.4], [-0.72, 3.4], [-1.05, 2.5], [-0.95, 3.5]], X0 = 7.75;
  // lane: { x: the middle of it, half: how far out its posts are, slim: how thick they are, first: nobody on its left, so it brings that post too }. No lane: the one he always had
  LS.Launcher = function (scene, lane) {
    const mid = lane ? lane.x : 0, wide = lane ? lane.half : X0, slim = (lane && lane.slim) || 1, far = lane ? 0 : 8;
    const mat = LS.toy(false), g = Object.assign(new T.Group(), { name: 'sling' }), rows = []; scene.add(g);
    const rubber = LS.bend(new T.MeshStandardMaterial({ color: '#2A2622', roughness: 0.62 }), 'plain'), glowM = LS.bend(new T.MeshBasicMaterial({ color: '#48E4FF', transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 'basic'), haloM = LS.bend(new T.MeshBasicMaterial({ color: '#1E7FFF', transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 'basic');
    const N = 34, bands = [new Tube(N, 10, rubber), new Tube(N, 10, rubber)]; for (const b of bands) { b.m.castShadow = true; g.add(b.m); }
    const beams = []; for (let i = 0; i < far; i++) { const a = new Tube(12, 5, glowM), b = new Tube(12, 5, haloM); a.m.renderOrder = b.m.renderOrder = 5; g.add(a.m, b.m); beams.push([a, b]); }
    let tier = -1, rich = false, zr = 2.4, zv = 0, py = 0.8, heat = 0, flick = 0, gy = 0;
    let away = false; const pts = Array.from({ length: N }, () => new T.Vector3()), bp = Array.from({ length: 12 }, () => new T.Vector3());
    function build(t, gold) {
      if (t === tier && !!gold === rich) return; tier = t; rich = !!gold; for (const m of rows) m.removeFromParent(); rows.length = 0;
      for (const z of t === 3 ? [0, -11, -22] : [0]) for (const s of [1, -1]) { if (lane && s < 0 && !lane.first) continue; const h = new T.Group(); h.position.set(mid + s * wide, 0, z); h.scale.set(s * slim, 1, slim); h.userData.s = s; const m = new T.Mesh(gold ? LS.gilded('sling_' + t) : LS.model('sling_' + t), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; h.add(m); h.userData.home = h.position.clone(); g.add(h); rows.push(h); }
      for (const b of bands) b.m.visible = t < 3; rubber.color.set(['#25211D', '#7A2A1A', '#B98A1E'][t] || '#fff'); glowM.color.set(t === 4 ? '#F3C6FF' : '#7FF0FF'); haloM.color.set(t === 4 ? '#B53BFF' : '#1E9BFF');
    }
    function update(run, dt, pull, at) {      // at: how far along whoever is looking has got, when it is not their own catapult
      g.visible = (at === undefined ? run.s : at) < 130 && !away; if (!g.visible) return;
      const held = run.phase === 'sling', [hx, hy] = HOOK[Math.max(0, tier)], back = -run.s + 2.3; gy = run.track.ground(0, mid + wide) - 0.16; for (const h of rows) h.userData.home.y = run.track.ground(-h.position.z, lane ? h.position.x : X0) - 0.16;
      heat += ((held ? pull : 0) - heat) * Math.min(1, dt * (held ? 9 : 5)); flick += dt;
      if (tier < 3) {
        if (held) { zr = back; zv = -run.v; py += (0.62 - py) * Math.min(1, dt * 20); } else { zv += (-(zr - 0.4) * 520 - zv * 6) * dt; zr = clamp(zr + zv * dt, -6, 8); py += (hy - 0.9 - py) * Math.min(1, dt * 9); }
        const w = held ? 0.80 : 0.80 + Math.min(3, Math.max(0, 1 - Math.abs(zr) / 3)) * 2.2, cx = held ? run.x : mid + (run.x - mid) * Math.max(0, 1 - run.s / 20);
        for (const [n, b] of bands.entries()) {
          for (let i = 0; i < N; i++) {
            const u = i / (N - 1), p = pts[i], q = Math.abs(u - 0.5) * 2, side = u < 0.5 ? -1 : 1, e = clamp((q - 0.2) / 0.8, 0, 1), hum = Math.sin(e * 3.14) * Math.sin(flick * 60 + side + n) * 0.05 * heat - Math.sin(e * 3.14) * (0.42 - 0.34 * heat) * (held ? 1 : 0.4) * (1 - 0.25 * n);      // q: 0 behind him, 1 at the hooks
            p.set(lerp(cx + side * w * Math.min(1, q / 0.2), mid + side * (wide + hx * slim), e), lerp(gy + 0.16 + py + n * 0.17, gy + hy + (n ? 0.22 : -0.1), e) + hum, lerp(zr + (e === 0 ? 0.10 * Math.cos((q / 0.2) * 1.5708) : 0), 0, e));
          }
          b.set(pts, (0.13 + tier * 0.012) * (1 - 0.4 * clamp(-run.s / 12, 0, 1)), 0.45);
        }
      }
      const live = tier >= 3 && heat > 0.02; let n = 0;
      glowM.opacity = clamp(heat * 1.4, 0, 1) * (0.75 + 0.25 * Math.sin(flick * 70)); haloM.opacity = glowM.opacity * 0.4;
      const beam = (a, b, jag, r) => { const [c, h] = beams[n++]; for (let i = 0; i < 12; i++) { const u = i / 11, k = Math.sin(u * 3.14) * jag; bp[i].set(lerp(a.x, b.x, u) + (Math.random() - 0.5) * k, lerp(a.y, b.y, u) + (Math.random() - 0.5) * k, lerp(a.z, b.z, u) + (Math.random() - 0.5) * k); } c.set(bp, r); h.set(bp, r * 3.4); c.m.visible = h.m.visible = true; };
      if (live) {
        for (const h of rows) { const s = h.userData.s; beam({ x: h.position.x + s * hx, y: gy + (tier === 4 ? 4.4 : hy), z: h.position.z }, { x: run.x + s * 0.75, y: run.y + 0.2, z: -run.s + (tier === 4 ? 0.6 : 0) }, tier === 4 ? 1.5 : 0.12, 0.05 + heat * 0.05); }
        if (tier === 4) { beam({ x: -X0, y: gy + 4.9, z: 0 }, { x: X0, y: gy + 4.9, z: 0 }, 2.2, 0.05 * heat + 0.02); beam({ x: -X0, y: gy + 4.9, z: 0 }, { x: run.x, y: run.y + 1.0, z: -run.s }, 2, 0.04); }
      }
      for (let i = n; i < far; i++) beams[i][0].m.visible = beams[i][1].m.visible = false;
      for (const h of rows) { h.rotation.x = held && tier < 3 ? 0.05 * heat : h.rotation.x * (1 - Math.min(1, dt * 8)); h.rotation.z = held && tier < 3 && !lane ? h.userData.s * 0.03 * heat : h.rotation.z * (1 - Math.min(1, dt * 8)); h.position.x = h.userData.home.x + (heat > 0.9 && held ? (Math.random() - 0.5) * 0.04 : 0); h.position.y = h.userData.home.y; }
    }
    return { g, build, update, rows, hide(v, all) { away = !!(v && all); for (const b of bands) b.m.visible = !v && tier < 3; }, tier: () => tier, spot: () => new T.Vector3(mid + wide, 3.16 + gy, 0), show(v) { away = !v; g.visible = v; } };
  };
})();
