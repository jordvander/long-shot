/* Long Shot 2: the driver, Dad unless somebody else has been picked. One skin over 23 bones; hands and feet reach for things, everything loose is on a spring. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, { clamp, lerp } = window.Sim, V3 = T.Vector3, rnd = (a, b) => a + Math.random() * (b - a), CM = 0.0242, BIG = 1.32;      // CM: one centimetre of his head, in the game. BIG: how much too large his head is
  const bytes = (b) => { const s = atob(b), n = s.length, o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = s.charCodeAt(i); return o; };

  class Spring {
    constructor(k, c) { this.x = this.v = 0; this.k = k; this.c = c; }
    to(t, dt) { const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
    set(x) { this.x = x; this.v = 0; }
  }

  function skin(D) {      // D: somebody's file. Dad's is dad.js, the others' are named after them
    const q = new Int16Array(bytes(D.p).buffer), n = D.v, pos = new Float32Array(n * 3), k = bytes(D.k), aC = new Uint8Array(n * 4), aM = new Uint8Array(n * 4), g = new T.BufferGeometry();
    for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) pos[i * 3 + j] = (q[i * 4 + j] / 32767) * D.h[j] + D.c[j]; const c = Math.round(255 * Math.pow(k[i * 2] / 255, 1 / 2.2)); aC[i * 4] = aC[i * 4 + 1] = aC[i * 4 + 2] = c; aC[i * 4 + 3] = 255; aM[i * 4] = k[i * 2 + 1]; aM[i * 4 + 3] = 26; }
    const nor = new T.BufferAttribute(new Int8Array(bytes(D.n).buffer), 4, true); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', nor); g.setAttribute('aN', nor); g.setAttribute('aC', new T.BufferAttribute(aC, 4, true)); g.setAttribute('aM', new T.BufferAttribute(aM, 4, true)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(bytes(D.u).buffer), 2, true));
    g.setAttribute('skinIndex', new T.BufferAttribute(bytes(D.s), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(bytes(D.w), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(D.i).buffer), 1)); return g;
  }

  LS.Driver = function (scene, body, mat, id, own) {      // own: paints of their own, when it is not the player's car
    const g = new T.Group(), B = {}, whose = (n) => (n ? window.MEN[n] : window.DAD), here = (n) => (LS.manHere(n || '') ? n || '' : ''); body.add(g);      // here: whoever was asked for, or Dad if they have not come down yet
    let who = here(id), D = whose(who), bones, m, arms, legs, hat = null;      // D: the file of whoever is driving. m: the skin. B: the bones by name
    const cloth = LS.toy(true, { map: LS.pics[who || 'dad'], color: new T.Color(1.6, 1.6, 1.6) }, false, own ? { key: '', uniforms: own } : null);      // the same stuff for all of them, with the picture of whoever is driving
    const hold = new T.Group(), wheel = new T.Mesh(LS.model('steer'), mat); hold.position.set(0, 1.315, -0.43); hold.rotation.x = 0.977; wheel.castShadow = true; wheel.frustumCulled = false; hold.add(wheel);
    let near = 0, calm = 1;      // near: how much closer the steering wheel is in this car. calm: how far his feet fly up, where there is a dashboard over them
    const C = new V3(0, 1.315, -0.43), N = new V3(0, Math.cos(0.977), Math.sin(0.977));                          // middle of the steering wheel, and the way it faces

    /* ----- reaching: bend two bones so the end lands where it is wanted ----- */
    const v = Array.from({ length: 12 }, () => new V3()), m1 = new T.Matrix4(), m2 = new T.Matrix4(), q1 = new T.Quaternion(), q2 = new T.Quaternion();
    const frame = (M, d, n) => { v[8].crossVectors(d, n).normalize(); v[9].crossVectors(v[8], d).normalize(); return M.makeBasis(d, v[9], v[8]); };
    function limb(a, b, end, pole) {
      const s = B[a].userData.home, e = B[b].userData.home, w = new V3(...end).sub(new V3(...D.bones[bones.indexOf(B[b])][2])), L1 = e.length(), L2 = w.length(), n0 = new V3().crossVectors(e, w).normalize(), inv = new T.Matrix4(), F1 = frame(new T.Matrix4(), e.clone().normalize(), n0).transpose(), F2 = frame(new T.Matrix4(), w.clone().normalize(), n0).transpose();
      return (target, twist) => {
        const parent = B[a].parent; inv.copy(parent.matrixWorld).invert(); const t = v[0].copy(target).applyMatrix4(g.matrixWorld).applyMatrix4(inv).sub(s), D_ = clamp(t.length(), Math.abs(L1 - L2) + 0.03, (L1 + L2) * 0.985), d = v[1].copy(t).normalize(), x = (L1 * L1 - L2 * L2 + D_ * D_) / (2 * D_), h = Math.sqrt(Math.max(1e-5, L1 * L1 - x * x));
        const p = v[2].set(pole[0], pole[1] + (twist || 0), pole[2]); p.addScaledVector(d, -p.dot(d)).normalize(); const u = v[3].copy(d).multiplyScalar(x).addScaledVector(p, h), l = v[4].copy(d).multiplyScalar(D_).sub(u).normalize(); u.normalize(); const n = v[5].crossVectors(u, l).normalize();
        q1.setFromRotationMatrix(m2.multiplyMatrices(frame(m1, u, n), F1)); B[a].quaternion.copy(q1); q2.setFromRotationMatrix(m2.multiplyMatrices(frame(m1, l, n), F2)); B[b].quaternion.copy(q1.invert().multiply(q2));
      };
    }
    const mir = (p, s) => [p[0] * s, p[1], p[2]];

    /* ----- getting in and out ----- */
    // Puts together whoever D is: his bones, the skin over them, then his arms and legs, measured so they can reach. The seat, the steering wheel and the springs are everybody's.
    function build() {
      for (const k in B) delete B[k]; const still = new T.Group();      // stood by himself while he is put together, so it makes no odds where the car is
      bones = D.bones.map(([name, up, p]) => { const b = new T.Bone(), q = up < 0 ? [0, 0, 0] : D.bones[up][2]; b.name = name; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); b.userData.home = b.position.clone(); B[name] = b; return b; });
      D.bones.forEach(([, up], i) => (up < 0 ? still : bones[up]).add(bones[i]));
      m = new T.SkinnedMesh(skin(D), cloth); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; still.add(m); still.updateMatrixWorld(true); m.bind(new T.Skeleton(bones));
      g.add(...still.children); g.updateMatrixWorld(true);
      arms = [1, -1].map((s) => ({ s, go: limb('arm' + (s > 0 ? 'R' : 'L'), 'fore' + (s > 0 ? 'R' : 'L'), mir(D.hand, s), [s * 1.0, -0.9, 0.35]), grip: new V3(...mir(D.hand, s)), at: new V3(...mir(D.hand, s)), to: new V3() }));
      legs = [1, -1].map((s) => ({ s, go: limb('leg' + (s > 0 ? 'R' : 'L'), 'shin' + (s > 0 ? 'R' : 'L'), mir(D.foot, s), [s * 0.35, 1, -0.5]), rest: new V3(...mir(D.foot, s)), at: new V3(...mir(D.foot, s)), to: new V3() }));
    }
    // Somebody else gets in. His hat goes on their head, and everything that was only his is thrown away: the skin, its outline if he was drawn, and his picture. So there is only ever one of them on the graphics chip.
    function change(n) {
      n = here(n); if (n === who) return; const was = { m, root: bones[0], pic: cloth.map }; who = n; D = whose(n); cloth.map = LS.pics[n || 'dad']; build(); sit(); settle();
      for (const o of [...g.children]) if (o === was.m || o === was.root || o.userData.drawn) g.remove(o); was.m.geometry.dispose(); was.m.skeleton.dispose(); if (!own) was.pic.dispose();
    }
    build(); g.add(hold);

    const S = { bob: new Spring(230, 7), nod: new Spring(120, 6), tip: new Spring(120, 6), turn: new Spring(80, 11), up: new Spring(120, 11), kick: new Spring(90, 9), lean: new Spring(90, 9), squash: new Spring(300, 9), back: new Spring(80, 8), jaw: new Spring(190, 11), lidU: new Spring(260, 17), lidD: new Spring(260, 17), brow: new Spring(170, 10), cross: new Spring(120, 12), tail: new Spring(130, 6), gx: new Spring(190, 15), gy: new Spring(190, 15), roll: new Spring(120, 9), palm: new Spring(60, 11), steer: new Spring(150, 17),
      hairB: new Spring(62, 4.6), hairR: new Spring(70, 5), hairL: new Spring(66, 5), outR: new Spring(70, 5), outL: new Spring(66, 5), sway: new Spring(58, 4.4), hairT: new Spring(46, 4.2), swayT: new Spring(44, 4), lag: new Spring(80, 10), mop: new Spring(210, 7), mopX: new Spring(120, 6), mopZ: new Spring(120, 6) };
    const ONE = [1, 1, 1], stop = (s, to, lo, dt) => { if (s.to(to, dt) < lo) { s.x = lo; s.v = Math.abs(s.v) * 0.3; } return s.x; }, lidRest = () => (D.lid === undefined ? 0.25 : D.lid);      // stop: hair does not swing into his neck. lidRest: how far open his eyes are when nothing is happening
    let t = 0, dizzy = 0, glance = 0, glanceY = 0, glanceT = 0, blink = 2, shock = 0, wave = 4;

    function update(o, dt) {      // o: jx, air (seconds off the ground), v, vy, ax ay az (what he feels), wild (tumbling), pull (0..1), rough, mood, still
      t += dt; const fly = o.air > 0.16, wild = o.wild ? 1 : 0, j = o.rough * clamp(o.v / 24, 0, 1.3), n = (a, b) => Math.sin(t * a + b), glad = o.mood === 'glad' && o.still, sad = o.mood === 'sad' && o.still, idle = o.still && !o.pull && !glad && !sad; if (dizzy > 0) dizzy -= dt; if (shock > 0) shock -= dt; const daft = dizzy > 0 || wild;
      glanceT -= dt; if (glanceT <= 0) { glanceT = rnd(0.9, 2.8); glance = o.still ? rnd(-0.7, 0.7) : 0; glanceY = o.still ? rnd(-0.12, 0.15) : 0; }
      // his body: thrown about by whatever the car does
      const bob = S.bob.to(clamp(-o.ay * 0.0022, -0.10, 0.10) + (fly ? 0.045 : 0) + n(47, 0) * 0.012 * j - o.pull * 0.02, dt), back = S.back.to(clamp(o.az * 0.007, -0.30, 0.34) + o.pull * 0.20 - (sad ? 0.26 : 0) + (glad ? 0.10 : 0) + (fly ? clamp(o.vy * -0.010, -0.14, 0.2) : 0) - (o.v > 6 && !fly ? 0.05 : 0), dt);
      const lean = S.lean.to(clamp(o.ax * -0.007, -0.24, 0.24) - o.jx * 0.13 + wild * n(17, 0) * 0.2, dt), breathe = o.still ? n(2.1, 0) * 0.006 : 0; B.root.position.copy(B.root.userData.home); B.root.position.y += bob * 0.45; B.root.rotation.set(back * 0.3, 0, lean * 0.3); B.spine.rotation.set(back * 0.4 + breathe, S.turn.x * (o.look ? 0.14 : -0.10), lean * 0.4); B.chest.rotation.set(back * 0.45 - breathe, S.turn.x * (o.look ? 0.18 : -0.12), lean * 0.45);
      const wind = clamp(o.v / 40, 0, 1); B.tail.rotation.set(-S.tail.to(wind * (0.35 + 0.22 * n(29, 0) + 0.14 * n(43, 1)) + (fly ? clamp(-o.vy * 0.05, -0.2, 0.9) : 0), dt), 0, 0.10 * n(23, 2) * wind);
      // his head, on a neck like a spring
      const nod = S.nod.to(clamp(o.az * 0.010, -0.5, 0.55) + (fly ? clamp(o.vy * -0.02, -0.28, 0.35) : 0) + n(41, 2) * 0.045 * j + o.pull * -0.06 - (sad ? 0.42 : 0) + (glad ? 0.16 : 0) - back * 0.4 + (idle ? glanceY : 0), dt), tip = S.tip.to(clamp(o.ax * -0.012, -0.45, 0.45) - o.jx * 0.10 + n(37, 1) * 0.05 * j + wild * n(19, 0) * 0.4 + (glad ? 0.12 * n(8, 0) : 0), dt), look = S.turn.to(o.look ? o.look : o.still ? (sad ? 0 : glance * 0.8) : -o.jx * 0.42 + wild * n(13, 0) * 0.7, dt);
      S.squash.to(clamp(-bob * 2.6, -0.16, 0.2), dt); B.head.position.copy(B.head.userData.home); B.head.position.y += bob * 0.9; B.head.rotation.set(nod, look, tip, 'YXZ'); B.head.scale.set(BIG * (1 + S.squash.x * 0.5), BIG * (1 - S.squash.x * 0.7), BIG * (1 + S.squash.x * 0.5));
      // his face
      const yell = S.jaw.to(daft ? 1.05 + 0.15 * n(31, 0) : fly ? 0.86 + 0.16 * n(27, 0) + clamp(-o.vy * 0.02, 0, 0.3) : shock > 0 ? 1.1 : glad ? 0.62 + 0.18 * n(9, 0) : o.pull > 0.3 ? 0.20 * (o.pull - 0.3) + 0.03 * n(50, 0) * o.pull : 0, dt), open = clamp(yell, 0, 1.35) * (D.jaw || 1); B.jaw.position.copy(B.jaw.userData.home); B.jaw.position.y -= 2.75 * CM * open; B.jaw.position.z += 0.5 * CM * open; B.jaw.rotation.x = -0.10 * open; if (open > 0.05) B.mouth.scale.set(0.80 + 0.14 * open, open, 1); else B.mouth.scale.setScalar(0.0001);
      const fear = daft || fly || shock > 0 ? 1 : clamp((o.pull - 0.25) * 1.2, 0, 0.8); blink -= dt; const shut = blink < 0.11 && fear < 0.9; if (blink < 0) blink = rnd(1.6, 4.5);
      const U = S.lidU.to(shut ? -0.30 : lerp((sad ? -0.10 : glad ? 0.06 : 0.25) + (lidRest() - 0.25) * (sad ? 0.4 : 1), 0.95, fear), dt), Dn = S.lidD.to(shut ? -0.05 : lerp(glad ? -0.14 : -0.40, -0.85, fear), dt), brow = S.brow.to(fear * 1.25 + (glad ? 0.7 : 0) - (sad ? 0.25 : 0) + (idle && glanceY > 0.05 ? 0.5 : 0) + (D.brow || 0) * (1 - fear), dt), cross = S.cross.to(fear * 0.26 - (!o.still && !fear && o.v > 5 ? 0.12 : 0) + (sad ? 0.34 : 0), dt);
      const gx = S.gx.to(clamp(o.still ? glance * 0.35 : -o.jx * 0.35, -0.45, 0.45), dt), gy = S.gy.to(o.pull * 0.12 + (fly ? clamp(o.vy * 0.02, -0.4, 0.2) : 0) + (sad ? -0.25 : 0), dt);
      for (const [k, s] of [['R', 1], ['L', -1]]) {
        const w = daft ? t * 16 + (s > 0 ? 0 : 2.4) : 0, jit = 0.05 * j; B['eye' + k].rotation.set(daft ? Math.sin(w) * 0.42 : gy + n(53 + s * 6, s) * jit, daft ? Math.cos(w) * 0.42 * s : gx + n(61 + s * 5, 2) * jit, 0); B['lidU' + k].rotation.x = U + (fear > 0.5 && s < 0 ? 0.12 : 0); B['lidD' + k].rotation.x = Dn;
        const b = B['brow' + k]; b.position.copy(b.userData.home); b.position.y += (brow + (s > 0 && idle && glanceY > 0.05 ? 0.5 : 0)) * CM; b.position.z -= Math.max(0, brow) * 0.10 * CM; b.rotation.z = -s * cross;
      }
      // his hair, if there is any. Long hair hangs from three places: the wind lifts it, a drop throws it up, and it swings when he turns or tips his head. Curls only bounce
      if (B.hairB || B.mop) {
        const up_ = wind * (0.24 + 0.09 * n(27, 0) + 0.07 * n(41, 1)) + (fly ? clamp(-o.vy * 0.045, -0.12, 0.8) : 0) + Math.max(0, bob) * 2, lag = S.lag.to(look, dt) - look;
        if (B.hairB) {
          B.hairB.rotation.set(-stop(S.hairB, clamp(up_ + nod * 0.7, -0.03, 1.1), -0.05, dt), 0, S.sway.to(clamp(lag * 0.9 - tip * 0.6, -0.5, 0.5), dt));
          if (B.hairT) B.hairT.rotation.set(-stop(S.hairT, clamp(up_ * 0.62 + nod * 0.25 + 0.05 * wind * n(23, 2.4), -0.02, 0.8), -0.04, dt), 0, S.swayT.to(clamp(lag * 0.8 - tip * 0.35, -0.42, 0.42), dt));      /* very long hair has an end of its own, which gets there after the rest */
          for (const [k, s] of [['R', 1], ['L', -1]]) B['hair' + k].rotation.set(-S['hair' + k].to(clamp(up_ * 0.8 + nod * 0.7 - s * lag * 0.9, -0.4, 1), dt), 0, s * stop(S['out' + k], clamp(up_ * 0.35 - s * tip * 0.8, -0.04, 0.9), -0.06, dt));
        }
        if (B.mop) { const q = clamp(S.mop.to(clamp(bob * 2.2 + (fly ? clamp(-o.vy * 0.014, -0.08, 0.20) : 0), -0.18, 0.28), dt), -0.24, 0.32), w = hat && D.hat && D.hat.mop || ONE; B.mop.scale.set(w[0] * (1 - q * 0.4), w[1] * (1 + q), w[2] * (1 - q * 0.4)); B.mop.rotation.set(-S.mopX.to(clamp(nod * 0.25 + up_ * 0.2, -0.16, 0.2), dt), 0, S.mopZ.to(clamp(lag * 0.25 - tip * 0.25, -0.14, 0.14), dt)); }
      }
      g.updateMatrixWorld(true);
      // hands: on the wheel, in the air, punching it, or over his face
      const st = S.steer.to(-o.jx * 1.05 + n(39, 0) * 0.06 * j, dt); wheel.rotation.y = st; const up = S.up.to(fly || glad || daft ? 1 : 0, dt), palm = S.palm.to(sad ? 1 : 0, dt); wave -= dt; const hi = idle && wave < 0; if (wave < -1.9) wave = rnd(6, 11);
      for (const a of arms) {
        const p = a.s > 0 ? 0 : 1.9, sp = wild ? 21 : glad ? 9 : 13, am = wild ? 1.5 : 1; a.to.copy(a.grip).sub(C).applyAxisAngle(N, st).add(C); a.to.z += near;
        if (up > 0.01) { const u = clamp(up, 0, 1.15); if (glad) v[10].set(a.s * 0.44, 1.92 + 0.20 * Math.abs(n(sp, p * 0.4)), -0.34); else v[10].set(a.s * (0.52 + 0.14 * n(sp * 0.8, p) * am), 2.02 + 0.15 * n(sp, p) * am - clamp(o.vy * 0.012, -0.1, 0.16), -0.20 + 0.26 * n(sp * 0.9, p + 1.3) * am); a.to.lerp(v[10], u); }
        if (palm > 0.01 && a.s > 0) a.to.lerp(v[10].set(0.13, 1.745, -0.585), palm); if (o.hold && a.s > 0) a.to.set(o.hold[0], o.hold[1], o.hold[2]); if (hi && a.s < 0) a.to.lerp(v[10].set(-0.62 + 0.12 * n(11, 0), 1.98, -0.36), clamp(Math.min(-wave, wave + 1.9) * 4, 0, 1));
        a.at.lerp(a.to, Math.min(1, dt * 26)); a.go(a.at, up * 0.8);
      }
      // feet: on the floor, or anywhere but
      const kick = S.kick.to(fly || daft ? 1 : 0, dt); for (const l of legs) { const p = l.s > 0 ? 0 : 2.4, sp = wild ? 18 : 10; l.to.copy(l.rest); l.to.y += clamp(-o.ay * 0.0012, -0.02, 0.08) + n(35, p) * 0.015 * j - (o.pull > 0.2 ? 0.03 * o.pull : 0); if (kick > 0.01) l.to.lerp(v[10].set(l.s * (0.36 + 0.10 * n(sp * 0.7, p)), 0.98 + 0.26 * n(sp, p), -0.78 - 0.14 * n(sp, p + 1.2)), clamp(kick, 0, 1.1) * calm); if (glad) l.to.y += 0.07 * Math.max(0, n(9, p)); l.at.lerp(l.to, Math.min(1, dt * 24)); l.go(l.at); }
    }
    // A hat sits on the head bone, so it nods, squashes and spins with him. sit is the one place that says how it goes on whoever this is.
    const sit = () => { if (!hat) return; B.head.add(hat); const h = D.hat || {}, a = h.at || [0, 0, 0]; hat.position.set(a[0] * CM, a[1] * CM, a[2] * CM); hat.scale.setScalar(h.big || 1); };
    function wear(id) { const n = id && LS.has('hat_' + id) ? 'hat_' + id : ''; if (hat && hat.userData.n === n) return; if (hat) { B.head.remove(hat); hat = null; } if (!n) return; hat = new T.Mesh(LS.model(n), mat); hat.castShadow = hat.receiveShadow = true; hat.frustumCulled = false; hat.userData.n = n; if (id === 'bowl' && LS.bowl) hat.add(LS.bowl()); sit(); }
    function settle() { for (const k in S) S[k].set(0); S.lidU.set(lidRest()); S.lidD.set(-0.40); dizzy = shock = 0; blink = 1.5; for (const a of arms) { a.at.copy(a.grip); a.at.z += near; } for (const l of legs) l.at.copy(l.rest); }
    return { g, get mesh() { return m; }, bones: B, get neck() { return B.head; }, get who() { return who; }, change, update, wear, settle, seat(back, reach, room) { g.position.z = back; near = reach; calm = room; hold.position.z = -0.43 + reach; }, get hat() { return hat; }, hello(side) { wave = 0.45; glance = side < 0 ? -0.62 : 0.36; glanceY = 0.06; glanceT = 2.7; },      // a wave, at whoever is stood in front of him: 1 on his left, -1 on his right
       throwCap() { shock = 1.2; }, dizzy(s) { dizzy = Math.max(dizzy, s); }, floor() {}, jolt(n) { S.bob.v -= n * 0.8; S.brow.v += n * 6; S.jaw.v += n * 2.2; S.hairB.v += n * 1.6; S.hairT.v += n * 1.3; S.hairR.v += n * 1.2; S.hairL.v += n * 1.4; S.mop.v += n * 1.5; }, shock(s) { shock = s; } };
  };
})();
