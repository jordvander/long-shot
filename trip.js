/* Long Shot 2: between two levels. His own car drives over the map to the next one, so he can see how far he has got and how many there are before the next place. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, U = LS.U, { clamp, lerp, ease, ROOMS, TRIO } = Sim;
  // The sheet is W wide and the levels GAP apart, in the units the map screen is painted in. PX: how big one of those is out here, where the car is four metres long.
  const W = 340, GAP = 176, PX = 0.13, FINE = 3, HOLD = 2.6, SET = 0.85;
  // What stands about in each place: model, how big, and how much room it wants.
  const BITS = [[['stack1', 0.42, 3], ['stack2', 0.42, 3], ['tyrepile', 0.6, 2.4], ['hulk1', 0.6, 2.6], ['box1', 0.42, 3.2], ['shed', 0.42, 3.4], ['crane', 0.30, 3.4], ['heap1', 0.42, 3], ['tree2', 0.6, 1.8]], [['cliff1', 0.26, 4.4], ['cliff2', 0.26, 4.4], ['rock1', 1.0, 2.2], ['rock2', 1.1, 2.0], ['rock3', 1.0, 2.2], ['tree1', 0.55, 1.8]], [['groyne', 0.42, 3.4], ['ribs', 0.42, 3.4], ['palm', 1.1, 1.8], ['castle', 1.2, 2], ['rock1', 0.8, 2.0]], [['spire', 0.45, 2.6], ['moonrock', 1.0, 2.2], ['crystal', 1.2, 2.0], ['lander', 0.9, 3.0], ['toyrocket', 1.1, 1.8]]];

  LS.Trip = function (scene, world) {
    const roomOf = Sim.placeOf, geo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat = new T.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
    // Paint on paper: a little grain, so it stays crisp when the camera is close.
    mat.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nfloat h2_(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n2_(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2_(i), h2_(i + vec2(1.0, 0.0)), f.x), mix(h2_(i + vec2(0.0, 1.0)), h2_(i + vec2(1.0)), f.x), f.y); }')
        .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 q_ = vMapUv * vec2(1.0, uTall); float g_ = n2_(q_ * 420.0) * 0.5 + n2_(q_ * 170.0) * 0.3 + n2_(q_ * 38.0) * 0.2; diffuseColor.rgb *= 0.74 + 0.52 * g_; float f_ = min(abs(fract(q_.x * 2.0 + 0.5) - 0.5), abs(fract(q_.y * 2.0 + 0.2) - 0.5)); diffuseColor.rgb *= 1.0 - 0.30 * smoothstep(0.006, 0.0, f_); }').replace('void main() {', 'uniform float uTall;\nvoid main() {');
      s.uniforms.uTall = tall;
    };
    const tall = { value: 1 }, sheet = new T.Mesh(geo, mat), under = new T.Mesh(new T.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#2A1D12', roughness: 1 })); sheet.receiveShadow = under.receiveShadow = true; under.position.y = -0.4; sheet.visible = under.visible = false; scene.add(under, sheet);
    let S = null; const p0 = new T.Vector3(), look = new T.Vector3(), g0 = new T.Vector3(), g1 = new T.Vector3();

    const disc = (x, [px, py], n, state, bits) => {                 // a level on the map: a painted tin lid with its number, and the stars he has for it
      x.save(); x.translate(px, py); const r = 25; x.fillStyle = 'rgba(8,5,3,.55)'; x.beginPath(); x.ellipse(1, 4, r + 5, r + 4, 0, 0, 7); x.fill(); x.fillStyle = '#0C0A08'; x.beginPath(); x.arc(0, 0, r + 3, 0, 7); x.fill();
      const g = x.createRadialGradient(-7, -8, 2, 0, 0, r); if (state === 'done') { g.addColorStop(0, '#8E8371'); g.addColorStop(1, '#4F483E'); } else if (state === 'next') { g.addColorStop(0, '#FFD15A'); g.addColorStop(0.6, '#F2B01E'); g.addColorStop(1, '#B9780C'); } else { g.addColorStop(0, '#4A443C'); g.addColorStop(1, '#26221D'); } x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.lineWidth = 3; x.strokeStyle = state === 'next' ? '#FFEBB5' : '#7A6E5E'; x.beginPath(); x.arc(0, 0, r - 3, 0, 7); x.stroke();
      x.font = `${n > 99 ? 20 : 26}px Stencil, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = state === 'next' ? '#17130D' : state === 'done' ? '#EFE4CB' : '#8B8172'; x.fillText(n, 0, state === 'done' ? -4 : 2);
      if (state === 'done') for (let i = 0; i < 3; i++) { x.fillStyle = bits & (1 << i) ? '#F2B01E' : 'rgba(12,10,8,.6)'; x.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.2832 - 1.5708, q = k % 2 ? 2 : 4.6; x.lineTo((i - 1) * 10 + Math.cos(a) * q, 13 + Math.sin(a) * q); } x.fill(); }
      x.restore();
    };

    // n: the level he has just done. The next is n + 1.
    function start(n, save) {
      const first = Math.max(1, n - 1), top = n + 3, count = top - first + 1, H = count * GAP + 90, at = []; for (let i = first; i <= top; i++) at.push([W * (0.5 + 0.20 * Math.sin(i * 2.05 + 0.5)), H - 110 - (i - first) * GAP]);
      const c = LS.land(W, H, at, top, n + 1, first, FINE), x = c.getContext('2d'); for (let i = first; i <= top; i++) disc(x, at[i - first], i, i <= n ? 'done' : i === n + 1 ? 'next' : 'shut', save.star[i - 1] | 0);
      const v = x.createLinearGradient(0, 0, W, 0); v.addColorStop(0, 'rgba(10,6,3,.55)'); v.addColorStop(0.09, 'rgba(10,6,3,0)'); v.addColorStop(0.91, 'rgba(10,6,3,0)'); v.addColorStop(1, 'rgba(10,6,3,.55)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
      if (mat.map) mat.map.dispose(); mat.map = new T.CanvasTexture(c); mat.map.colorSpace = T.SRGBColorSpace; mat.map.anisotropy = LS.aniso; mat.needsUpdate = true; tall.value = H / W; const A = at[n - first], B = at[n + 1 - first], X = (px) => (px - W / 2) * PX, Z = (py) => (py - A[1]) * PX;
      sheet.scale.set(W * PX, 1, H * PX); sheet.position.set(0, 0, Z(H / 2)); under.position.z = Z(H / 2); sheet.visible = under.visible = true;
      // the same bend in the road as the paint has
      const m = (A[1] + B[1]) / 2, P = [A, [A[0], m], [B[0], m], B].map(([a, b]) => [X(a), Z(b)]), bez = (t, k) => { const u = 1 - t; return u * u * u * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t * t * t * P[3][k]; }, N = 60, len = [0]; for (let i = 1; i <= N; i++) len.push(len[i - 1] + Math.hypot(bez(i / N, 0) - bez((i - 1) / N, 0), bez(i / N, 1) - bez((i - 1) / N, 1)));
      const on = (d) => { let i = 1; while (i < N && len[i] < d) i++; const t = (i - 1 + (d - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1])) / N, e = 0.01, a = Math.max(0, t - e), b = Math.min(1, t + e); return [bez(t, 0), bez(t, 1), Math.atan2(bez(b, 0) - bez(a, 0), -(bez(b, 1) - bez(a, 1)))]; };
      // bits and pieces, kept off the road, the lids and the names
      const list = [], R = Sim.rng(300 + n), busy = []; for (let i = 0; i < at.length; i++) { const [a, b] = at[i], q = at[i + 1]; busy.push([X(a), Z(b), 5.2]); if (q) for (let k = 1; k < 8; k++) { const t = k / 8, u = 1 - t, mm = (b + q[1]) / 2; busy.push([X(u * u * u * a + 3 * u * u * t * a + 3 * u * t * t * q[0] + t * t * t * q[0]), Z(u * u * u * b + 3 * u * u * t * mm + 3 * u * t * t * mm + t * t * t * q[1]), 3.6]); } }
      for (let i = 0; i < 260 && list.length < 46; i++) { const px = (R() - 0.5) * (W * PX - 3), pz = Z(R() * H), lv = clamp(Math.round(first + (H - 110 - (pz / PX + A[1])) / GAP), first, top), r = roomOf(lv), kinds = BITS[r], [name, k, w] = kinds[(R() * kinds.length) | 0]; if (!LS.has(name) || busy.some(([a, b, q]) => Math.hypot(a - px, b - pz) < q + w)) continue; busy.push([px, pz, w * 0.8]); const u = LS.model(name).userData, fit = Math.min(1, 7.5 / Math.max(0.1, (u.hi[1] - u.lo[1]) * k)); list.push([name, px, pz, R() * 6.28, k * fit * (0.85 + R() * 0.3)]); }
      world.table(list, 'LEVEL ' + (n + 1)); const L = len[N], go = 0.9 + L * 0.052;
      S = { n, t: 0, L, go, on, end: SET + go, a: roomOf(n), b: roomOf(n + 1), B: P[3], shown: false, over: false, x: P[0][0], z: P[0][1], yaw: on(0)[2], v: 0, d: 0, side: P[3][0] > 0 ? -1 : 1 }; return S;
    }
    function step(dt) {
      S.t += dt; const u = clamp((S.t - SET) / S.go, 0, 1), q = u < 0.5 ? 2 * u * u * (1.5 - u) * 1.0 + 0 : 0, e = u * u * (3 - 2 * u), d = e * S.L; void q; S.v = dt > 0 ? Math.max(0, (d - S.d) / dt) : S.v; S.d = d; const [x, z, a] = S.on(d); S.turn = clamp((a - S.yaw) / Math.max(dt, 1e-3) / 2.6, -1, 1); S.x = x; S.z = z; S.yaw = a; S.u = u; return S;
    }
    // Low and near while he stands on a level, up and back in between, so both ends of the drive are seen.
    function camera(cam, slim, wide, cut) {
      const u = S.u || 0, k = ease(0, 0.35, u) * (1 - ease(0.72, 1, u)), there = ease(0.80, 1, u), far = (slim ? 27 : wide ? 21 : 23) + k * (slim ? 9 : 7) - there * 3, up = 0.74 + k * 0.14 - there * 0.06; look.set(lerp(lerp(S.x, 0, 0.35), S.x + S.side * (slim ? 1.9 : 1), there), 0.9, S.z - lerp(slim ? 5.5 : 3.0, slim ? -2.2 : 0.4, there) - k * 3);
      const an = lerp(-0.42, 0.42, ease(0.1, 0.9, u)) * S.side + Math.sin(S.t * 0.22) * 0.06; g0.set(look.x * 0.72 + Math.sin(an) * far * Math.cos(up), Math.sin(up) * far, look.z + Math.cos(an) * far * Math.cos(up)); const e = cut ? 1 : 0.10; p0.lerp(g0, e); g1.lerp(look, cut ? 1 : 0.14); cam.position.copy(p0); cam.lookAt(g1);
    }
    function stop() { S = null; sheet.visible = under.visible = false; if (mat.map) { mat.map.dispose(); mat.map = null; } }
    return { start, step, camera, stop, get now() { return S; }, HOLD };
  };
})();
