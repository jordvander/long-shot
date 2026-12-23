/* Long Shot: the car, everything bolted to it, and the machine that launches it. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, { tierOf, clamp, lerp } = Sim;

  // Where parts bolt on, for each body. x right, y up, z backwards (the car drives towards minus z).
  const HP = {
    saloon: { hood: [0, 1.15, -1.28], roof: [0, 1.86, 0.27], deck: [0, 1.16, 1.62], tail: [0, 0.62, 2.16], side: [0, 0.6, 0], nose: [0, 0.56, -2.2], wing: [0.98, 1.06, 0.25], plate: [0, 0.8, 2.175] },
    pickup: { hood: [0, 1.2, -1.28], roof: [0, 1.95, -0.1], deck: [0, 1.2, 1.62], tail: [0, 0.5, 2.2], side: [0, 0.6, 0], nose: [0, 0.6, -2.34], wing: [1.05, 1.16, 0.5], plate: [0, 0.76, 2.205] },
    wedge: { hood: [0, 1.0, -1.28], roof: [0, 1.6, 0.2], deck: [0, 1.17, 1.62], tail: [0, 0.6, 2.18], side: [0, 0.6, 0], nose: [0, 0.5, -2.2], wing: [1.0, 1.06, 0.25], plate: [0, 0.89, 2.215] },
  };
  const WHEEL = [[0.48, 0.90, 0], [0.53, 0.90, 0.05], [0.55, 0.92, 0.07], [0.78, 1.02, 0.42], [0.68, 0.98, 0.22]]; // radius, half track, body lift

  LS.PAINTS = [
    { name: 'Signal red', a: '#E63B2E', b: '#FBF4E4' }, { name: 'Racing green', a: '#0F6B45', b: '#FFC62B' },
    { name: 'Sky and orange', a: '#7DBDE8', b: '#F4731C' }, { name: 'Midnight', a: '#1C3F86', b: '#F6F3EC' },
    { name: 'Sunshine', a: '#FFC01E', b: '#1B1D22' }, { name: 'Tangerine', a: '#F2661B', b: '#F6F3EC' },
    { name: 'Black and gold', a: '#1A1C21', b: '#E9B03A' }, { name: 'Ice white', a: '#F1EFE8', b: '#2F6FD6' },
    { name: 'Candy violet', a: '#7B2FC0', b: '#FF8FC0', r: 0.22, m: 0.55, at: 500 }, { name: 'Stealth', a: '#4B5058', b: '#8CFF5A', r: 0.72, m: 0, at: 1200 },
    { name: 'Mirror chrome', a: '#EEF2F5', b: '#E63B2E', r: 0.05, m: 1, at: 2400 }, { name: 'Solid gold', a: '#F6B73A', b: '#1B1D22', r: 0.13, m: 1, at: 5000 },
  ];

  const V = (a) => new T.Vector3(...a);

  /* ---------- flames: one draw call for all of them ---------- */
  class Flames {
    constructor(scene) {
      const pts = [], n = 12; for (let i = 0; i <= n; i++) { const u = i / n; pts.push(new T.Vector2(Math.max(0.001, Math.pow(1 - u, 0.75) * (0.75 + 1.1 * u * (1 - u) * 2)), u)); }
      const g = new T.LatheGeometry(pts, 14).rotateX(Math.PI / 2);
      const m = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide, uniforms: { uTime: LS.U.uTime, uBend: LS.U.uBend },
        vertexShader: `varying float vU, vF; varying vec3 vK; uniform float uTime, uBend;
          void main(){ vU = position.z; vK = instanceColor; vec3 p = position; float id = float(gl_InstanceID);
            p.xy *= 1.0 + 0.16 * sin(uTime * 61.0 + position.z * 11.0 + id * 2.1); p.xy += 0.10 * vU * vec2(sin(uTime * 47.0 + id), cos(uTime * 39.0 + id * 1.7));
            vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0); vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(normal.xy, normal.z * 0.2));
            vF = abs(dot(n, normalize(-mvPosition.xyz))); ${LS.BEND} }`,
        fragmentShader: `varying float vU, vF; varying vec3 vK;
          void main(){ float a = pow(vF, 1.6) * pow(1.0 - vU, 1.15); vec3 c = mix(vec3(1.0, 0.97, 0.86), vK, smoothstep(0.0, 0.55, vU + (1.0 - vF) * 0.55)); gl_FragColor = vec4(c * a * 1.35, 1.0); }`,
      });
      this.m = new T.InstancedMesh(g, m, 28); this.m.frustumCulled = false; this.m.renderOrder = 6;
      for (let i = 0; i < 28; i++) this.m.setColorAt(i, new T.Color('#fff')); scene.add(this.m);
      this.n = 0; this.L = new T.Matrix4(); this.W = new T.Matrix4(); this.c = new T.Color(); this.q = new T.Quaternion(); this.e = new T.Euler();
    }
    begin() { this.n = 0; }
    add(parent, x, y, z, r, len, col, rx, ry) {
      if (len < 0.02 || this.n >= 28) return;
      this.L.compose(new T.Vector3(x, y, z), this.q.setFromEuler(this.e.set(rx || 0, ry || 0, 0)), new T.Vector3(r, r, len));
      this.m.setMatrixAt(this.n, this.W.multiplyMatrices(parent.matrixWorld, this.L)); this.m.setColorAt(this.n++, this.c.set(col));
    }
    end() { this.m.count = this.n; this.m.visible = this.n > 0; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
  }

  LS.Car = function (scene) {
    const mat = LS.toy(true), root = new T.Group(), body = new T.Group(), wheels = [], flames = new Flames(scene);
    root.add(body); scene.add(root);
    let tier = {}, kind = 'saloon', hp = HP.saloon, R = 0.48, lift = 0, parts = {}, spin = 0, fan = null, wingsL = null, wingsR = null, fold = 1;
    let by = 0, bv = 0, bp = 0, bpv = 0, roll = 0, yaw = 0, lastV = 0, drop = 0;
    const plateC = LS.canvas(440, 128, () => {}), plate = new T.Mesh(new T.PlaneGeometry(0.62, 0.18), LS.bend(new T.MeshStandardMaterial({ map: LS.tex(plateC, { clamp: true }), roughness: 0.45 }), 'plain'));
    body.add(plate);
    const glow = new T.Mesh(new T.PlaneGeometry(4.4, 6.6).rotateX(-Math.PI / 2), LS.bend(new T.MeshBasicMaterial({ map: LS.dot(), color: '#48E4FF', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 'basic'));
    glow.position.y = 0.09; glow.renderOrder = 3; root.add(glow);

    const mesh = (n, p, parent) => { const m = new T.Mesh(LS.model(n), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.position.set(...p); m.userData.home = m.position.clone(); (parent || body).add(m); m.userData.name = n; return m; };

    function build(save, only) {
      for (const k in parts) for (const m of parts[k]) m.removeFromParent();
      for (const w of wheels) w.removeFromParent(); wheels.length = 0; if (wingsL) { wingsL.removeFromParent(); wingsR.removeFromParent(); wingsL = wingsR = null; } fan = null;
      kind = HP[save.car] ? save.car : 'saloon'; hp = HP[kind]; parts = {}; tier = {};
      for (const id of Sim.UP_IDS) tier[id] = tierOf((save.up && save.up[id]) | 0);
      if (only) for (const id in tier) if (!(id in only)) tier[id] = 0; else tier[id] = only[id];
      const t = tier, P = (id, n, at, parent) => { const m = mesh(n, hp[at] || at, parent); (parts[id] = parts[id] || []).push(m); return m; };
      const [r, x, up] = WHEEL[t.wheels]; R = r; lift = up;
      parts.body = [mesh('car_' + kind, [0, 0, 0])];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const w = new T.Group(), s = mesh('wheel_' + t.wheels, [0, 0, 0], w); if (sx < 0) s.rotation.y = Math.PI;
        w.position.set(sx * x, r, sz * 1.25); w.userData = { front: sz < 0, home: w.position.clone(), sx }; root.add(w); wheels.push(w);
      }
      parts.wheels = wheels.slice(); if (t.wheels >= 2) P('wheels', 'flares', [0, 0, 0]);
      if (t.wheels === 3) P('wheels', 'lift', [0, 0.78, 0], root);
      if (t.engine >= 1) P('engine', t.engine === 1 ? 'eng1' : 'eng2', 'hood');
      if (t.engine >= 1 && t.engine <= 2) P('engine', 'pipes', 'tail');
      if (t.engine >= 3) P('engine', 'zoomies', 'hood');
      if (t.engine >= 4) { P('engine', 'jet', 'deck'); fan = P('engine', 'fan', [hp.deck[0], hp.deck[1] + 0.52, hp.deck[2] - 0.2]); }
      if (t.battery) P('battery', 'bat' + t.battery, 'side');
      if (t.wings) P('wings', 'wing' + Math.min(3, t.wings), 'deck');
      if (t.wings >= 4) for (const s of [1, -1]) { const g = new T.Group(); g.position.set(s * hp.wing[0], hp.wing[1], hp.wing[2]); g.scale.x = s; const m = mesh('jetwing', [0, 0, 0], g); body.add(g); parts.wings.push(m); if (s > 0) wingsR = m; else wingsL = m; }
      if (t.rocket) P('rocket', 'rkt' + t.rocket, 'roof');
      if (t.coins === 1) P('coins', 'mag1', 'nose'); if (t.coins >= 2) P('coins', 'scoop', 'nose'); if (t.coins >= 3) P('coins', 'mag2', 'nose'); if (t.coins >= 4) P('coins', 'crest', 'nose');
      plate.position.set(...hp.plate); body.position.y = lift;
      paint(save); letter(save.plate);
      glow.material.color.set(t.wheels === 4 || t.battery >= 3 ? '#48E4FF' : '#FF8A2B');
    }
    function paint(save) {
      const p = LS.PAINTS[save.paint] || LS.PAINTS[0]; LS.U.uPaint.value.set(p.a); LS.U.uPaint2.value.set(p.b); LS.U.uFinish.value.set(p.r === undefined ? 0.2 : p.r, p.m || 0, tier.coins >= 4 ? 1 : 0, 1);
    }
    function letter(text) {
      const x = plateC.getContext('2d'); x.fillStyle = '#FFCF24'; x.fillRect(0, 0, 440, 128); x.strokeStyle = '#1B1D22'; x.lineWidth = 7; x.strokeRect(7, 7, 426, 114);
      x.fillStyle = '#15171B'; x.font = '88px "Days One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText((text || 'DAD 1').toUpperCase(), 220, 70, 392); plate.material.map.needsUpdate = true;
    }

    function update(run, dt, o) {
      const { track } = run, s = run.s, v = run.v, sl = run.air ? 0 : clamp((track.ground(s + 1.2, run.x) - track.ground(s - 1.2, run.x)) / 2.4, -0.9, 0.9);
      const air = run.air, accel = clamp((v - lastV) / Math.max(dt, 1e-3), -60, 60); lastV = v;
      // springs: the body squats, dives, leans and bounces over the wheels
      bv += (-by * 190 - bv * 13) * dt; by = clamp(by + bv * dt, -0.24, 0.2);
      bpv += ((clamp(accel, -40, 34) * 0.0021 - bp) * 130 - bpv * 13) * dt; bp += bpv * dt;
      roll += (clamp(run.vx * -0.016, -0.2, 0.2) - roll) * Math.min(1, dt * 10); yaw += (clamp(Math.atan2(run.vx, Math.max(v, 12)) * 0.95, -0.55, 0.55) - yaw) * Math.min(1, dt * 14);
      const aim = air ? clamp(run.vy / Math.max(v, 20), -0.5, 0.42) : Math.atan(sl); drop += (aim - drop) * Math.min(1, dt * (air ? 5 : 22));
      root.position.set(run.x, run.y + (o.hop || 0), -s); root.rotation.set(drop, -yaw + (o.turn || 0), air ? roll * 1.6 : 0, 'YXZ');
      const hum = v > 2 && !air ? Math.sin(run.t * 90) * 0.006 * Math.min(1, v / 40) : 0;
      body.position.y = lift + by + hum + (air ? 0.07 : 0); body.rotation.set(bp + (o.squat || 0), 0, roll * 0.8);
      spin -= (v / R) * dt + (o.revs || 0) * dt; const steer = clamp(-(run.tx - run.x) * 0.16, -0.42, 0.42);
      for (const w of wheels) { w.children[0].rotation.x = spin; w.rotation.y = w.userData.front && run.phase === 'drive' ? steer : 0; w.position.y = w.userData.home.y - (air ? 0.09 : 0); }
      if (fan) fan.rotation.z += dt * (6 + v * 0.7 + (o.revs || 0));
      if (wingsR) { fold += ((air || o.show === 'wings' ? 0 : 1) - fold) * Math.min(1, dt * 7); const a = lerp(-0.10, 1.34, fold); wingsR.rotation.z = wingsL.rotation.z = a; }
      // fire
      root.updateMatrixWorld(true);
      const on = run.phase === 'drive' && run.bat > 0 && !run.done, k = (on ? 0.35 + 0.65 * clamp(v / run.st.top, 0, 1) : 0) + (o.revs ? 0.5 : 0) + (run.shove > 0 ? 0.5 : 0), burn = run.burn > 0 ? Math.min(1, run.burn * 5) : 0;
      flames.begin();
      if (tier.engine >= 3) for (const sx of [-1, 1]) for (const y of [0.40, 0.17, -0.06, -0.29]) flames.add(body, sx * 1.3, hp.hood[1] + 0.76, hp.hood[2] - y + 0.6, 0.085, 0.55 * k * (0.7 + 0.3 * Math.sin(run.t * 50 + y * 30)), '#FF6A1A', 0.75, sx * 0.5);
      else if (tier.engine >= 1) for (const sx of [-0.62, -0.42, 0.42, 0.62]) flames.add(body, sx, hp.tail[1] - 0.2, hp.tail[2] + 0.16, 0.07, 0.5 * Math.max(0, k - 0.35) * tier.engine, '#FF7A1F', 0.1);
      if (tier.engine >= 4) flames.add(body, 0, hp.deck[1] + 0.52, hp.deck[2] + 1.3, 0.3, (1.2 + 2.2 * k) * (k > 0 ? 1 : 0), '#3FA8FF');
      const rk = hp.roof, F = [[], [[0, 0.24, 0.52, 0.12]], [[-0.56, 0.28, 0.72, 0.15], [0.56, 0.28, 0.72, 0.15]], [[-0.56, 0.34, 0.74, 0.2], [0.56, 0.34, 0.74, 0.2]], [[0, 0.5, 1.34, 0.34], [-0.58, 0.32, 1.2, 0.17], [0.58, 0.32, 1.2, 0.17]]][tier.rocket] || [];
      if (burn) { if (F.length) for (const [x, y, z, r] of F) flames.add(body, x, rk[1] + y, rk[2] + z, r, (2.6 + tier.rocket * 0.7) * burn, '#FF7A1F'); else flames.add(body, 0, 0.9, 2.3, 0.26, 3 * burn, '#FF7A1F'); }
      flames.end();
      const g = (tier.wheels === 4 ? 0.55 : tier.battery >= 3 ? 0.35 : 0) * (air ? 0.4 : 1) + burn * 0.5; glow.material.opacity = g; glow.visible = g > 0.01; glow.position.y = 0.1; glow.rotation.x = 0;
    }

    return {
      root, body, mat, build, paint, letter, update, wheels, tier: () => tier, parts: () => parts, hp: () => hp, lift: () => lift,
      kick(n) { bv -= n; }, pitch(n) { bpv += n; },
      spot(at) { return body.localToWorld(V(hp[at] || at)); },
      settle() { by = bv = bp = bpv = roll = yaw = drop = 0; lastV = 0; },
    };
  };

  /* ---------- a bendy tube: rubber bands, power beams, lightning ---------- */
  class Tube {
    constructor(n, sides, mat) {
      const g = new T.BufferGeometry(), ix = []; this.n = n; this.k = sides;
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * sides * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * sides * 3), 3));
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); ix.push(a, b, a + sides, b, b + sides, a + sides); }
      g.setIndex(ix); this.m = new T.Mesh(g, mat); this.m.frustumCulled = false; this.d = new T.Vector3(); this.u = new T.Vector3(); this.w = new T.Vector3();
    }
    set(pts, r) {
      const { n, k, d, u, w } = this, P = this.m.geometry.attributes.position, N = this.m.geometry.attributes.normal;
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; d.subVectors(b, a).normalize(); u.set(0, 1, 0); if (Math.abs(d.y) > 0.95) u.set(1, 0, 0); w.crossVectors(d, u).normalize(); u.crossVectors(w, d);
        for (let j = 0; j < k; j++) { const q = (j / k) * 6.2832, c = Math.cos(q), s = Math.sin(q), x = w.x * c + u.x * s, y = w.y * c + u.y * s, z = w.z * c + u.z * s, o = i * k + j; P.setXYZ(o, pts[i].x + x * r, pts[i].y + y * r, pts[i].z + z * r); N.setXYZ(o, x, y, z); }
      }
      P.needsUpdate = N.needsUpdate = true;
    }
  }

  const HOOK = [[-0.42, 3.0], [-0.55, 3.4], [-0.72, 3.4], [-1.05, 2.5], [-0.95, 3.5]], X0 = 7.75;
  LS.Launcher = function (scene) {
    const mat = LS.toy(false), g = new T.Group(), rows = []; scene.add(g);
    const rubber = LS.bend(new T.MeshStandardMaterial({ color: '#E2392B', roughness: 0.5 }), 'plain'), glowM = LS.bend(new T.MeshBasicMaterial({ color: '#48E4FF', transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 'basic'), haloM = LS.bend(new T.MeshBasicMaterial({ color: '#1E7FFF', transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 'basic');
    const N = 34, band = new Tube(N, 10, rubber); band.m.castShadow = true; g.add(band.m);
    const beams = []; for (let i = 0; i < 8; i++) { const a = new Tube(12, 5, glowM), b = new Tube(12, 5, haloM); a.m.renderOrder = b.m.renderOrder = 5; g.add(a.m, b.m); beams.push([a, b]); }
    let tier = -1, zr = 2.4, zv = 0, py = 1, heat = 0, flick = 0;
    const pts = Array.from({ length: N }, () => new T.Vector3()), bp = Array.from({ length: 12 }, () => new T.Vector3());
    function build(t) {
      if (t === tier) return; tier = t; for (const m of rows) m.removeFromParent(); rows.length = 0;
      for (const z of t === 3 ? [0, -11, -22] : [0]) for (const s of [1, -1]) { const h = new T.Group(); h.position.set(s * X0, 0, z); h.scale.x = s; const m = new T.Mesh(LS.model('sling_' + t), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; h.add(m); h.userData.home = h.position.clone(); g.add(h); rows.push(h); }
      band.m.visible = t < 3; rubber.color.set(['#E2392B', '#F47B20', '#FFC62B'][t] || '#fff'); glowM.color.set(t === 4 ? '#F3C6FF' : '#7FF0FF'); haloM.color.set(t === 4 ? '#B53BFF' : '#1E9BFF');
    }
    function update(run, dt, pull) {
      g.visible = run.s < 130; if (!g.visible) return;
      const held = run.phase === 'sling', [hx, hy] = HOOK[Math.max(0, tier)], back = -run.s + 2.42;
      heat += ((held ? pull : 0) - heat) * Math.min(1, dt * (held ? 9 : 5)); flick += dt;
      if (tier < 3) {
        if (held) { zr = back; zv = -run.v; py += (1.0 - py) * Math.min(1, dt * 20); } else { zv += (-(zr - 0.4) * 520 - zv * 7) * dt; zr = clamp(zr + zv * dt, -6, 8); py += (hy - 0.5 - py) * Math.min(1, dt * 9); }
        const w = held ? 0.86 : 0.86 + Math.min(3, Math.max(0, 1 - Math.abs(zr) / 3)) * 2.2, cx = held ? run.x : run.x * Math.max(0, 1 - run.s / 20);
        for (let i = 0; i < N; i++) {
          const u = i / (N - 1), p = pts[i], q = Math.abs(u - 0.5) * 2, side = u < 0.5 ? -1 : 1;           // q: 0 at the pouch, 1 at the hooks
          const e = clamp((q - 0.2) / 0.8, 0, 1), hum = Math.sin(e * 3.14) * Math.sin(flick * 60 + side) * 0.05 * heat;
          p.set(lerp(cx + side * w * Math.min(1, q / 0.2), side * (X0 + hx), e), lerp(py, hy, e) + hum, lerp(zr + (e === 0 ? 0.10 * Math.cos((q / 0.2) * 1.5708) : 0), 0, e));
        }
        band.set(pts, (0.15 + tier * 0.025) * (1 - 0.35 * clamp(-run.s / 12, 0, 1)));
      }
      const live = tier >= 3 && heat > 0.02; let n = 0;
      glowM.opacity = clamp(heat * 1.4, 0, 1) * (0.75 + 0.25 * Math.sin(flick * 70)); haloM.opacity = glowM.opacity * 0.4;
      const beam = (a, b, jag, r) => { const [c, h] = beams[n++]; for (let i = 0; i < 12; i++) { const u = i / 11, k = Math.sin(u * 3.14) * jag; bp[i].set(lerp(a.x, b.x, u) + (Math.random() - 0.5) * k, lerp(a.y, b.y, u) + (Math.random() - 0.5) * k, lerp(a.z, b.z, u) + (Math.random() - 0.5) * k); } c.set(bp, r); h.set(bp, r * 3.4); c.m.visible = h.m.visible = true; };
      if (live) {
        for (const h of rows) { const s = Math.sign(h.position.x); beam({ x: h.position.x + s * hx, y: tier === 4 ? 4.4 : hy, z: h.position.z }, { x: run.x + s * 0.75, y: run.y + 0.75, z: -run.s + (tier === 4 ? 0.6 : 0) }, tier === 4 ? 1.5 : 0.12, 0.05 + heat * 0.05); }
        if (tier === 4) { beam({ x: -X0, y: 4.9, z: 0 }, { x: X0, y: 4.9, z: 0 }, 2.2, 0.05 * heat + 0.02); beam({ x: -X0, y: 4.9, z: 0 }, { x: run.x, y: run.y + 1.6, z: -run.s }, 2, 0.04); }
      }
      for (let i = n; i < 8; i++) beams[i][0].m.visible = beams[i][1].m.visible = false;
      for (const h of rows) { h.rotation.x = held && tier < 3 ? 0.035 * heat : h.rotation.x * (1 - Math.min(1, dt * 8)); h.position.x = h.userData.home.x + (heat > 0.9 && held ? (Math.random() - 0.5) * 0.035 : 0); }
    }
    return { g, build, update, rows, tier: () => tier, spot: () => new T.Vector3(X0, 3, 0) };
  };
})();
