/* Long Shot 2: the drawn styles. A comic, an ink drawing, a pencil sketch or a painted cel instead of a car that looks like metal. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, K = LS.Looks, U = LS.U;

  /* ---------- what each shape needs to be drawn: its outline and its edges, worked out once ---------- */
  const shapes = new WeakMap(), LEAN = Math.cos(0.32), BEVEL = 0.03, UP = [0.36, 0.80, 0.48];
  // Every point that shares a place gets the same outward direction, so an outline pushed out along it never splits at a hard corner.
  function weld(g) {
    const P = g.attributes.position, n = P.count, p = new Float32Array(n * 3), id = new Int32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = P.getX(i) + 0; p[i * 3 + 1] = P.getY(i) + 0; p[i * 3 + 2] = P.getZ(i) + 0; }
    const b = new Int32Array(p.buffer); let size = 16; while (size < n * 2) size *= 2; const tab = new Int32Array(size).fill(-1); let m = 0;
    for (let i = 0; i < n; i++) { const x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2]; let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)); h = (h ^ (h >>> 15)) & (size - 1); for (;;) { const j = tab[h]; if (j < 0) { tab[h] = i; id[i] = m++; break; } if (b[j * 3] === x && b[j * 3 + 1] === y && b[j * 3 + 2] === z) { id[i] = id[j]; break; } h = (h + 1) & (size - 1); } }
    return { p, id, m };
  }
  const lined = (g) => { const S = shapes.get(g); return !!(S && S.lines); };      // its lines are already worked out
  function shapeOf(g, wantLines) {
    let S = shapes.get(g); if (!S) shapes.set(g, (S = {})); if (S.hull && (S.lines || !wantLines)) return S;
    const { p, id, m } = weld(g), ix = g.index.array, F = ix.length / 3, fn = new Float32Array(F * 3), fa = new Float32Array(F), sum = new Float32Array(m * 3), v = [0, 0, 0];
    for (let f = 0; f < F; f++) {
      const a = ix[f * 3] * 3, b = ix[f * 3 + 1] * 3, c = ix[f * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], wx = p[c] - p[b], wy = p[c + 1] - p[b + 1], wz = p[c + 2] - p[b + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const L = Math.sqrt(x * x + y * y + z * z); if (L < 1e-12) continue; x /= L; y /= L; z /= L; fn[f * 3] = x; fn[f * 3 + 1] = y; fn[f * 3 + 2] = z; fa[f] = L;
      v[0] = Math.atan2(L, ux * vx + uy * vy + uz * vz); v[1] = Math.atan2(L, -(ux * wx + uy * wy + uz * wz)); v[2] = Math.PI - v[0] - v[1];
      for (let k = 0; k < 3; k++) { const q = id[ix[f * 3 + k]] * 3; sum[q] += x * v[k]; sum[q + 1] += y * v[k]; sum[q + 2] += z * v[k]; }
    }
    if (!S.hull) {
      const n = id.length, o = new Int8Array(n * 4); for (let i = 0; i < n; i++) { const q = id[i] * 3, L = Math.hypot(sum[q], sum[q + 1], sum[q + 2]) || 1; o[i * 4] = Math.round((sum[q] / L) * 127); o[i * 4 + 1] = Math.round((sum[q + 1] / L) * 127); o[i * 4 + 2] = Math.round((sum[q + 2] / L) * 127); }
      const h = new T.InstancedBufferGeometry(); h.setAttribute('position', g.attributes.position); h.setAttribute('normal', g.attributes.normal); h.setAttribute('aO', new T.BufferAttribute(o, 4, true)); for (const k of ['skinIndex', 'skinWeight']) if (g.attributes[k]) h.setAttribute(k, g.attributes[k]); h.setIndex(g.index); h.instanceCount = 1; S.hull = h; g.addEventListener('dispose', () => h.dispose());
    }
    if (wantLines && !S.lines) S.lines = edges(g, p, id, ix, F, fn, fa);
    return S;
  }
  // The edges worth a line: sharp ones, joined end to end into strokes. A rounded-off corner is two edges a finger apart, and only one of them counts.
  function edges(g, p, id, ix, F, fn, fa) {
    const N = g.attributes.normal, nx = (i, j) => (N.getX(i) * N.getX(j) + N.getY(i) * N.getY(j) + N.getZ(i) * N.getZ(j)) / (Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) * Math.hypot(N.getX(j), N.getY(j), N.getZ(j)) || 1);
    let size = 16; while (size < F * 6) size *= 2; const tab = new Int32Array(size).fill(-1), E = []; const lo = [], hi = [], fA = [], fB = [], aL = [], aH = [], bL = [], bH = [];
    for (let f = 0; f < F; f++) { if (!fa[f]) continue; for (let k = 0; k < 3; k++) {
      const i = ix[f * 3 + k], j = ix[f * 3 + ((k + 1) % 3)], a = id[i], b = id[j]; if (a === b) continue; const l = Math.min(a, b), h_ = Math.max(a, b); let h = Math.imul(l, 73856093) ^ Math.imul(h_, 19349663); h = (h ^ (h >>> 13)) & (size - 1);
      for (;;) { const e = tab[h]; if (e < 0) { tab[h] = lo.length; lo.push(l); hi.push(h_); fA.push(f); fB.push(-1); aL.push(a < b ? i : j); aH.push(a < b ? j : i); bL.push(0); bH.push(0); break; } if (lo[e] === l && hi[e] === h_) { if (fB[e] < 0) { fB[e] = f; bL[e] = a < b ? i : j; bH[e] = a < b ? j : i; } break; } h = (h + 1) & (size - 1); }
    } }
    const at = (f, k) => fn[f * 3] * k[0] + fn[f * 3 + 1] * k[1] + fn[f * 3 + 2] * k[2], keep = [];
    for (let e = 0; e < lo.length; e++) {
      const i = aL[e] * 3, j = aH[e] * 3, L = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]); if (L < 1e-5) continue; const A = fA[e], B = fB[e]; if (B < 0) { keep.push(e); continue; }
      if (nx(aL[e], bL[e]) > LEAN && nx(aH[e], bH[e]) > LEAN) continue; const d = fn[A * 3] * fn[B * 3] + fn[A * 3 + 1] * fn[B * 3 + 1] + fn[A * 3 + 2] * fn[B * 3 + 2]; if (d > 0.88) continue;
      const ta = fa[A] / L < BEVEL, tb = fa[B] / L < BEVEL; if (ta && tb) continue; if (ta !== tb && (at(ta ? B : A, UP) < at(ta ? A : B, UP))) continue; keep.push(e);
    }
    // walk them into strokes, always carrying straight on where more than two meet
    const next = new Map(), add = (v, e) => { const a = next.get(v); if (a) a.push(e); else next.set(v, [e]); }, pt = (v, e) => (lo[e] === v ? aL[e] : aH[e]) * 3, used = new Uint8Array(lo.length); for (const e of keep) { add(lo[e], e); add(hi[e], e); }
    const dir = (e, from) => { const a = pt(from, e), b = pt(lo[e] === from ? hi[e] : lo[e], e), x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], L = Math.hypot(x, y, z) || 1; return [x / L, y / L, z / L]; }, A = [], B = [], C = [];
    const run = (e, v, out) => { let d = dir(e, v); v = lo[e] === v ? hi[e] : lo[e]; out.push(pt(v, e)); for (;;) { let best = -1, bd = 0.82, q = null; for (const c of next.get(v)) { if (used[c]) continue; const w = dir(c, v), k = w[0] * d[0] + w[1] * d[1] + w[2] * d[2]; if (k > bd) { bd = k; best = c; q = w; } } if (best < 0) return; used[best] = 1; d = q; v = lo[best] === v ? hi[best] : lo[best]; out.push(pt(v, best)); } };
    let seed = 1; const longest = keep.map((e) => [e, Math.hypot(p[aL[e] * 3] - p[aH[e] * 3], p[aL[e] * 3 + 1] - p[aH[e] * 3 + 1], p[aL[e] * 3 + 2] - p[aH[e] * 3 + 2])]).sort((a, b) => b[1] - a[1]);
    for (const [e] of longest) {
      if (used[e]) continue; used[e] = 1; const back = [], on = []; run(e, hi[e], back); run(e, lo[e], on); const line = back.reverse().concat(on); const pts = [line[0]];      // back ends at one end of the edge, on at the other
      for (let i = 1; i < line.length - 1; i++) { const a = pts[pts.length - 1], b = line[i], c = line[i + 1], ax = p[c] - p[a], ay = p[c + 1] - p[a + 1], az = p[c + 2] - p[a + 2], L = Math.hypot(ax, ay, az) || 1, bx = p[b] - p[a], by = p[b + 1] - p[a + 1], bz = p[b + 2] - p[a + 2], off = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / L; if (off > 0.004 || L > 0.9) pts.push(b); } pts.push(line[line.length - 1]);
      let len = 0; const u = [0]; for (let i = 1; i < pts.length; i++) { len += Math.hypot(p[pts[i]] - p[pts[i - 1]], p[pts[i] + 1] - p[pts[i - 1] + 1], p[pts[i] + 2] - p[pts[i - 1] + 2]); u.push(len); } if (len < 0.16) continue; seed = (seed * 16807) % 2147483647;
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; A.push(p[a], p[a + 1], p[a + 2]); B.push(p[b], p[b + 1], p[b + 2]); C.push(u[i - 1], u[i], len, (seed % 997) / 997); }
    }
    const q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0, -1, 0, 1, 1, 0, 1, 1, 1, 1, -1, 1, 1], 3)); q.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    q.setAttribute('aA', new T.InstancedBufferAttribute(new Float32Array(A), 3)); q.setAttribute('aB', new T.InstancedBufferAttribute(new Float32Array(B), 3)); q.setAttribute('aL', new T.InstancedBufferAttribute(new Float32Array(C), 4)); q.instanceCount = C.length / 4; q.userData.n = C.length / 4; return q;
  }

  /* ---------- decals that move and give off light ---------- */
  // Each is a sheet laid out like the still ones (left side, right side, from above), but it holds numbers, not colours:
  // red is the bright line, green is a random number for each piece, blue is the soft glow round it. LIVE makes them move.
  const KINDS = ['circuit', 'wave', 'hex', 'bars', 'lava', 'tiger', 'scales', 'storm', 'aurora'];
  const OWN = { circuit: '#12CFFF', wave: '#6A4DFF', hex: '#2C8CFF', bars: '#2BFF6E', lava: '#FF4A0A', tiger: '#FF8410', scales: '#0FE39A', storm: '#5C9CFF', aurora: '#1FF08C' };      // what each one shines until he picks a colour for it
  LS.LIVE = `uniform vec3 uGlow; uniform vec4 uLive;      // uLive: which one, how far it has run, the rocket, how fast he is going
    vec3 turn_(vec3 c, float a){ float q = cos(a); return clamp(c * q + cross(vec3(0.57735), c) * sin(a) + vec3(0.57735) * dot(vec3(0.57735), c) * (1.0 - q), 0.0, 1.0); }
    float roll_(float x){ return fract(sin(x * 127.1 + 3.7) * 43758.5453); }
    vec3 fold_(vec3 P, vec3 n){ P.z += smoothstep(0.55, 0.75, abs(n.z)) * sign(n.z) * (1.15 - P.y); return P; }      // over the back edge and down, so the tail carries on where the boot left off
    vec4 live_(vec3 s, vec3 P){      // gives the light, and how dark the paint behind it goes
      float k = uLive.x, run = uLive.y, burn = uLive.z, quick = uLive.w, at = 0.5 + P.z * 0.2, line = s.r, id = s.g, soft = s.b, b = 0.0, h = 0.0, hot = 0.0, dark = smoothstep(0.05, 0.45, soft) * 0.86; vec3 g = uGlow;
      if (k < 1.5) { float q = fract(run * 0.9 - at * 1.7 + id * 3.0), p = exp(-q * 6.5); hot = p; b = line * (0.74 + 1.4 * p); h = soft * (0.42 + 1.1 * p); }
      else if (k < 2.5) { float p = pow(0.5 + 0.5 * cos(6.2832 * (run * 0.75 - at * 1.25 + id * 0.16)), 4.0); g = turn_(uGlow, (at - 0.5) * 1.5); hot = p; b = line * (0.72 + 1.2 * p); h = soft * (0.38 + 0.95 * p); }
      else if (k < 3.5) { float q = fract(run * 0.55 - at * 0.95 + abs(P.x) * 0.12), p = exp(-q * 5.0), t = step(0.88, roll_(floor(run * 1.7 + id * 5.0) + id * 91.0)); hot = p; b = line * (0.58 + 1.3 * p); h = soft * (0.26 + (0.35 + 1.4 * id) * p + t * 0.8); dark = 0.92; }
      else if (k < 4.5) { float n = run * (1.6 + 2.2 * quick), i = floor(n + id * 9.0), u = fract(n + id * 9.0), up = mix(roll_(i + id * 57.0), roll_(i + 1.0 + id * 57.0), u * u * (3.0 - 2.0 * u)), top = (0.38 + 0.62 * max(quick, burn)) * (0.25 + 0.75 * up), on = step(soft, top); g = turn_(uGlow, -soft * 1.3); hot = smoothstep(top - 0.14, top, soft) * on * 0.7; b = line * on * (0.95 + 0.7 * hot); h = line * 0.10; dark = 0.93; }
      else if (k < 5.5) { float p = 0.5 + 0.5 * sin(run * 2.1 + id * 6.283 - at * 5.0), t = 0.5 + 0.5 * sin(run * 0.9 + at * 9.0 + id * 2.0); hot = 0.35 * line + 0.5 * p * t; b = line * (0.85 + 1.1 * p * (0.4 + t)); h = soft * (0.58 + 0.9 * p); dark = 0.92; }
      else if (k < 6.5) { float q = fract(run * 0.8 - at * 1.3 + id * 0.3), p = exp(-q * 4.5); hot = p * line; b = line * (0.82 + 1.3 * p); h = soft * (0.46 + 0.62 * p); dark = smoothstep(0.10, 0.40, soft) * 0.96; }
      else if (k < 7.5) { float q = fract(run * 0.65 - at * 1.2 + id * 0.28), p = exp(-q * 5.0); g = turn_(uGlow, (id - 0.5) * 0.9); hot = p; b = line * (0.62 + 1.2 * p); h = soft * (0.30 + 1.4 * p * (0.3 + id)); dark = 0.93; }
      else if (k < 8.5) { float n = run * 5.0, i = floor(n), u = fract(n), c = floor(id * 9.0 + 0.5) * 17.0, lim = 0.62 - 0.26 * burn - 0.10 * quick, on = max(step(lim, roll_(i * 1.31 + c)) * (1.0 - 0.75 * u), step(lim, roll_((i - 1.0) * 1.31 + c)) * 0.25 * (1.0 - u)), sky = pow(0.5 + 0.5 * sin(at * 7.0 - run * 0.8) * cos(at * 13.0 + P.x * 2.0 + run * 0.5), 2.0); hot = on; b = line * (0.26 + 2.2 * on); h = soft * (0.10 + 1.7 * on) + 0.24 * sky + 0.10 * step(lim, roll_(i * 1.31 + 17.0)) * (1.0 - u); dark = 0.95; }
      else { float y = clamp((P.y - 0.35) * 0.8, 0.0, 1.0), c = sin(at * 13.0 - run * 1.1 + sin(y * 4.0 + run * 0.7) * 0.9) * 0.5 + sin(at * 29.0 + run * 0.6 + y * 3.0) * 0.28 + sin(at * 5.0 - run * 0.4) * 0.35, v_ = smoothstep(-0.35, 0.95, c); g = turn_(uGlow, (y - 0.35) * 1.9 + sin(at * 6.0 + run * 0.3) * 0.7); hot = line; h = (0.16 + v_) * (0.40 + 1.10 * soft) * (1.12 - 0.10 * y); b = line * (0.45 + 1.0 * step(0.62, roll_(floor(run * 2.0 + id * 7.0) + id * 33.0))); dark = 0.95; }
      return vec4((mix(g, vec3(1.0), clamp(0.12 + 0.62 * hot + 0.25 * burn, 0.0, 0.9)) * b + g * h) * (1.0 + 0.8 * burn), dark);
    }`;
  const rng = window.Sim.rng, sheet = { c: null, t: null, id: '' }, red = (a) => `rgba(255,0,0,${a})`, blue = (a) => `rgba(0,0,255,${a})`, num = (v) => `rgb(0,${Math.round(v * 255)},0)`;
  // A line, with the glow round it and its own number underneath.
  const trace = (x, path, id, w, wide) => { x.lineJoin = x.lineCap = 'round'; x.globalCompositeOperation = 'source-over'; x.strokeStyle = num(id); x.lineWidth = wide * 1.5; path(x); x.stroke(); x.globalCompositeOperation = 'lighter'; for (const [k, a] of [[1.3, 0.12], [0.85, 0.18], [0.5, 0.30]]) { x.strokeStyle = blue(a); x.lineWidth = wide * k; path(x); x.stroke(); } x.strokeStyle = red(0.95); x.lineWidth = w; path(x); x.stroke(); };
  const cells = (x, t, h, S, jig, R, each) => {      // honeycomb; jig: how far each corner is knocked out of place
    const W = Math.sqrt(3) * S, at = (a, b) => { const q = Math.sin(Math.round(a) * 12.9898 + Math.round(b) * 78.233) * 43758.5453, u = Math.sin(Math.round(a) * 39.346 + Math.round(b) * 11.135) * 24634.6345; return [a + (q - Math.floor(q) - 0.5) * jig, b + (u - Math.floor(u) - 0.5) * jig]; };
    for (let j = -1; j * S * 1.5 < h + S * 2; j++) for (let i = -1; i * W < 1024 + W; i++) { const cx = i * W + (j & 1 ? W / 2 : 0), cy = t + j * S * 1.5, pts = []; for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.2832 + 0.5236; pts.push(at(cx + Math.cos(a) * S, cy + Math.sin(a) * S)); } each(pts, cx, cy, R()); }
  };
  const poly = (x, p, k, cx, cy) => { x.beginPath(); for (const [a, b] of p) x.lineTo(cx + (a - cx) * k, cy + (b - cy) * k); x.closePath(); };
  const SHEET = {
    circuit(k) {
      const go = (x, t, h, n, seed) => { const R = rng(seed); for (let i = 0; i < n; i++) { const pts = []; let a = R() * 360 - 60, y = t + 14 + ((i + 0.5) / n) * (h - 28); pts.push([a, y]); const end = 560 + R() * 520; while (a < end) { a += 50 + R() * 130; pts.push([a, y]); if (R() < 0.75) { const d = (R() < 0.5 ? -1 : 1) * (18 + R() * 30), q = Math.min(t + h - 8, Math.max(t + 8, y + d)); a += Math.abs(q - y); y = q; pts.push([a, y]); } } const id = R(); trace(x, () => { x.beginPath(); for (const p of pts) x.lineTo(p[0], p[1]); }, id, 4.5, 22); for (const p of [pts[0], pts[pts.length - 1]]) { x.fillStyle = red(1); x.beginPath(); x.arc(p[0], p[1], 8, 0, 7); x.fill(); } } };
      k.sides((x) => go(x, 0, 256, 9, 4)); k.top((x) => go(x, -256, 512, 17, 9));
    },
    wave(k) {
      const go = (x, t, h, n, seed) => { const R = rng(seed); for (let i = 0; i < n; i++) { const y = t + ((i + 0.5) / n) * h, a = (R() - 0.5) * h * 0.30, b = (R() - 0.5) * h * 0.30, x0 = -40 + R() * 200, x1 = 760 + R() * 300, w = 10 + R() * 22, id = R(), top = (x) => { x.moveTo(x0, y); x.bezierCurveTo(x0 + 260, y + a - w, x1 - 340, y + b - w, x1, y + b * 0.4); }; x.globalCompositeOperation = 'source-over'; x.fillStyle = num(id); x.beginPath(); top(x); x.bezierCurveTo(x1 - 340, y + b + w, x0 + 260, y + a + w, x0, y); x.fill(); x.globalCompositeOperation = 'lighter'; x.fillStyle = blue(0.75); x.fill(); trace(x, () => { x.beginPath(); top(x); }, id, 4.5, 20); if (R() < 0.7) { const q = y + w + 10; trace(x, () => { x.beginPath(); x.moveTo(x0 + 120, q); x.bezierCurveTo(x0 + 330, q + a, x1 - 380, q + b, x1 - 120, q + b * 0.5); }, R(), 2.5, 9); } } };
      k.sides((x) => go(x, 0, 256, 5, 12)); k.top((x) => go(x, -256, 512, 8, 5));
    },
    hex(k) { const go = (x, t, h, seed) => cells(x, t, h, 30, 0, rng(seed), (p, cx, cy, id) => { x.globalCompositeOperation = 'source-over'; poly(x, p, 1, cx, cy); x.fillStyle = num(id); x.fill(); x.globalCompositeOperation = 'lighter'; for (const [q, a] of [[0.9, 0.30], [0.72, 0.18]]) { poly(x, p, q, cx, cy); x.fillStyle = blue(a); x.fill(); } poly(x, p, 0.93, cx, cy); x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = red(0.9); x.stroke(); }); k.sides((x) => go(x, 0, 256, 3)); k.top((x) => go(x, -256, 512, 7)); },
    bars(k) {
      const R = rng(6), ids = Array.from({ length: 40 }, () => R()), N = 9, go = (x, y0, h, up) => { for (let i = 0; i < 40; i++) { x.globalCompositeOperation = 'source-over'; const g = x.createLinearGradient(0, y0, 0, y0 + up * h); g.addColorStop(0, `rgb(0,${Math.round(ids[i] * 255)},0)`); g.addColorStop(1, `rgb(0,${Math.round(ids[i] * 255)},255)`); x.fillStyle = g; x.fillRect(i * 25.6 - 0.5, up > 0 ? y0 : y0 - h, 26.6, h); x.globalCompositeOperation = 'lighter'; x.fillStyle = red(1); for (let j = 0; j < N; j++) x.fillRect(i * 25.6 + 4, y0 + up * ((j / N) * h + 4) - (up < 0 ? h / N - 8 : 0), 17.6, h / N - 8); } };
      k.sides((x) => go(x, 250, 230, -1)); k.top((x) => { go(x, 0, 250, 1); go(x, 0, 250, -1); });
    },
    lava(k) { const go = (x, t, h, seed) => { const R = rng(seed), all = []; cells(x, t, h, 44, 40, R, (p, cx, cy, id) => all.push([p, cx, cy, id])); x.globalCompositeOperation = 'source-over'; for (const [p, cx, cy, id] of all) { poly(x, p, 1.02, cx, cy); x.fillStyle = num(id); x.fill(); } x.globalCompositeOperation = 'lighter'; x.lineJoin = 'round'; for (const [p, cx, cy, id] of all) { for (const [w, a] of [[26, 0.10], [16, 0.16], [9, 0.22]]) { poly(x, p, 1, cx, cy); x.lineWidth = w; x.strokeStyle = blue(a); x.stroke(); } poly(x, p, 1, cx, cy); x.lineWidth = 2 + id * 7; x.strokeStyle = red(0.6); x.stroke(); } }; k.sides((x) => go(x, 0, 256, 11)); k.top((x) => go(x, -256, 512, 2)); },
    tiger(k) {
      const stripe = (x, a, y, L, w, id, bend) => {
        const path = () => { x.beginPath(); x.moveTo(a - w, y); x.bezierCurveTo(a - w * 0.9 + bend * 0.6, y + L * 0.34, a - w * 0.7 - bend * 0.5, y + L * 0.62, a + bend, y + L); x.bezierCurveTo(a + w * 0.15 - bend * 0.3, y + L * 0.66, a + w * 0.9 + bend * 0.6, y + L * 0.36, a + w, y); };
        x.globalCompositeOperation = 'source-over'; x.lineJoin = 'round'; x.lineWidth = 26; x.strokeStyle = num(id); path(); x.stroke(); x.fillStyle = num(id); x.fill(); x.globalCompositeOperation = 'lighter'; x.fillStyle = blue(0.7); x.fill(); for (const [q, c] of [[26, 0.10], [17, 0.14], [10, 0.16]]) { x.lineWidth = q; x.strokeStyle = blue(c); x.stroke(); } x.lineWidth = 5.5; x.strokeStyle = red(0.95); x.stroke();
      };
      k.sides((x) => { const R = rng(14); for (let i = 0; i < 9; i++) { const a = 40 + i * 118 + R() * 20; stripe(x, a, -14, 170 + R() * 50, 27 + R() * 8, R(), 34 + R() * 30); stripe(x, a + 62, 270, -(130 + R() * 60), 23 + R() * 9, R(), 30 + R() * 30); } });
      k.top((x) => { const R = rng(15); for (let i = 0; i < 9; i++) for (const s of [1, -1]) stripe(x, 36 + i * 118 + R() * 22 + (s < 0 ? 26 : 0), s * 272, -s * (200 + R() * 60), 29 + R() * 9, R(), 36 + R() * 36); });
    },
    scales(k) { const go = (x, t, h, seed) => { const R = rng(seed), S = 34; for (let i = Math.ceil(1100 / (S * 0.95)); i >= -1; i--) for (let j = -1; j * S * 2 < h + S * 2; j++) { const cx = i * S * 0.95, cy = t + j * S * 2 + (i & 1 ? S : 0), id = R(), path = () => { x.beginPath(); x.moveTo(cx - S * 0.4, cy - S); x.quadraticCurveTo(cx + S * 1.05, cy - S * 0.85, cx + S * 1.3, cy); x.quadraticCurveTo(cx + S * 1.05, cy + S * 0.85, cx - S * 0.4, cy + S); }; x.globalCompositeOperation = 'source-over'; path(); x.fillStyle = `rgb(0,${Math.round(id * 255)},50)`; x.fill(); x.globalCompositeOperation = 'lighter'; const g = x.createLinearGradient(cx - S * 0.4, 0, cx + S * 1.3, 0); g.addColorStop(0, blue(0)); g.addColorStop(1, blue(0.7)); x.fillStyle = g; x.fill(); x.lineWidth = 4.5; x.strokeStyle = red(0.95); x.stroke(); } }; k.sides((x) => go(x, 0, 256, 8)); k.top((x) => go(x, -256, 512, 9)); },
    storm(k) {
      const bolt = (x, a, y, dx, dy, id, R, w) => { const n = 7, pts = [[a, y]]; for (let i = 1; i <= n; i++) { const u = i / n; pts.push([a + dx * u + (R() - 0.5) * Math.abs(dy) * 0.22 + (i < n ? (i % 2 ? 1 : -1) * 16 : 0), y + dy * u + (R() - 0.5) * Math.abs(dx) * 0.22]); } trace(x, () => { x.beginPath(); for (const p of pts) x.lineTo(p[0], p[1]); }, id, w, w * 6.5); return pts; };
      const go = (x, t, h, n, seed) => { const R = rng(seed); for (let i = 0; i < n; i++) { const id = ((i % 9) + 0.0) / 9, a = ((i + 0.3) / n) * 960, dx = 160 + R() * 240, up = R() < 0.5, y = up ? t + h * 0.1 : t + h * 0.9, dy = (up ? 1 : -1) * h * (0.45 + R() * 0.4), p = bolt(x, a, y, dx, dy, id, R, 6); for (const q of [p[2], p[4]]) bolt(x, q[0], q[1], 60 + R() * 90, (R() - 0.5) * h * 0.55, id, R, 3); } };
      k.sides((x) => go(x, 0, 256, 6, 3)); k.top((x) => go(x, -256, 512, 9, 8));
    },
    aurora(k) { const go = (x, t, h, seed) => { const R = rng(seed); x.globalCompositeOperation = 'source-over'; { let was = 0.5; for (let a = 0; a < 1024; a += 14) { const now = Math.min(1, Math.max(0, was + (R() - 0.5) * 0.9)), g = x.createLinearGradient(a, 0, a + 14, 0); g.addColorStop(0, `rgb(0,${Math.round(R() * 255)},${Math.round(30 + was * 215)})`); g.addColorStop(1, `rgb(0,${Math.round(R() * 255)},${Math.round(30 + now * 215)})`); x.fillStyle = g; x.fillRect(a, t, 14.6, h); was = now; } } x.globalCompositeOperation = 'lighter'; for (let i = 0; i < h * 0.42; i++) { x.fillStyle = red(0.5 + R() * 0.5); x.beginPath(); x.arc(R() * 1024, t + R() * h, 1.6 + R() * R() * 4.5, 0, 7); x.fill(); } }; k.sides((x) => go(x, 0, 256, 5)); k.top((x) => go(x, -256, 512, 6)); },
  };
  // Called with every sticker: true if it is one of these, and then the sheet is ready.
  let lit_ = '';
  function live(id) {
    const n = KINDS.indexOf(id) + 1; lit_ = n ? id : ''; if (!n) return false; G.uLive.value.set(n, 3.31, 0.10, 0.85); shine();      // the last three only last until the next frame of the game: it is lit up for the pictures on the cards
    if (!sheet.c) { sheet.c = LS.canvas(1024, 1024, () => {}); sheet.t = LS.tex(sheet.c, { clamp: true, aniso: 4, data: true }); } U.uDeco.value = sheet.t; U.uDecoOn.value = 2; if (sheet.id === id) return true; sheet.id = id;
    const x = sheet.c.getContext('2d'), boxed = (y, h, f) => { x.save(); x.beginPath(); x.rect(0, y, 1024, h); x.clip(); f(); x.restore(); }; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024);
    SHEET[id]({ sides(f) { boxed(0, 256, () => f(x)); boxed(256, 256, () => { x.translate(1024, 256); x.scale(-1, 1); f(x); }); }, top(f) { boxed(512, 512, () => { x.translate(0, 768); f(x); }); } }); sheet.t.needsUpdate = true; return true;
  }

  /* ---------- dials shared by every style ---------- */
  const G = {
    uTick: { value: 0 }, uPx: { value: 1.75 }, uRes: { value: new T.Vector2(1, 1) }, uAnchor: { value: new T.Vector2() }, uSize: { value: 60 },      // which drawing we are on, device pixels to a point, the canvas, where he is on it, and how many points wide he is
    uInv: { value: new T.Matrix4() }, uLit: { value: new T.Vector3(0, 1, 0) }, uUp: { value: new T.Vector3(0, 1, 0) }, uEyeC: { value: new T.Vector3(0, 2, 6) },      // into the car's own space; the sun and straight up as the camera sees them; where the camera is, from the car
    uGlow: { value: new T.Vector3(0.28, 0.89, 1) }, uLive: { value: new T.Vector4() },
  };
  const FOG = '\n' + LS.FOG + '\n';
  const NOISE = `uniform sampler2D uNoise; uniform float uTick, uPx, uSize; uniform vec2 uRes, uAnchor;
    float sat(float x){ return clamp(x, 0.0, 1.0); }
    float wob(vec3 p, float k){ return sin(dot(p, vec3(2.1, 3.7, 1.6)) + k * 2.39) * 0.55 + sin(dot(p, vec3(-3.3, 2.2, 4.9)) + k * 4.17) * 0.45; }`;

  /* ---------- the outline: the same shape again, a little fatter, seen from the inside ---------- */
  // Up to four of them in one go. Down by the ground there is no room to push them away, so there the colours stay in line. x: how thick, in points. y: how far it is pushed away from the camera, so it only shows round the outside. z, w: slid sideways, for colours printed out of line.
  const hullMat = (id, o, skin) => new T.ShaderMaterial({
    side: T.BackSide, lights: false, fog: true, defines: Object.assign({ LAYERS: o.lay.length }, o.gap ? { GAP: 1 } : {}, skin ? { MAN: 1 } : {}), name: 'outline ' + id,
    uniforms: Object.assign({ fogColor: { value: new T.Color() }, fogNear: { value: 1 }, fogFar: { value: 2000 }, fogDensity: { value: 0 }, uLay: { value: o.lay.map((q) => new T.Vector4(...q.slice(0, 4))) }, uInk: { value: o.lay.map((q) => (q[4] === 'glow' ? G.uGlow.value : LS.raw(q[4]))) }, uVary: { value: o.vary }, uThin: { value: o.thin || [0.42, 0.74] }, uFloor: U.uFloor, uNoise: U.uNoise, uHaze: U.uHaze, uFog: U.uFog, uSunV: U.uSunV }, G, LS.bendU()),
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      attribute vec4 aO; uniform vec4 uLive, uLay[LAYERS]; uniform vec3 uInk[LAYERS], uLit; uniform vec2 uVary, uThin; uniform float uFloor; uniform mat4 uInv; varying vec3 vInk, vMv, vQ; varying float vFogDepth, vLay; ${NOISE} ${LS.WIND}
      void main(){
        vec3 objectNormal = aO.xyz, transformed = position;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 L = uLay[gl_InstanceID], w_ = modelMatrix * vec4(transformed, 1.0), mvPosition = viewMatrix * w_; vInk = uInk[gl_InstanceID]; ${o.hot ? 'if (gl_InstanceID < 2) vInk = mix(vInk, vec3(1.0), 0.30 + 0.4 * uLive.z);' : ''} vLay = float(gl_InstanceID); vQ = (uInv * w_).xyz;
        vec3 n = normalize(normalMatrix * objectNormal), ray = normalize(mvPosition.xyz); float down = dot(ray, viewMatrix[1].xyz), room_ = max(0.0, w_.y - uFloor - 0.03);
        float near_ = smoothstep(45.0, 210.0, uSize); L.xzw *= mix(gl_InstanceID == 0 ? uThin.x : uThin.y, 1.0, near_); float wide = L.x * (1.0 - uVary.y * dot(n, uLit)) * (1.0 + uVary.x * wob(vQ, uTick));
        float push_ = down < -0.01 ? min(L.y, room_ / -down) : L.y;
        #ifdef MAN
          push_ = max(push_, 0.16 * step(1.62, position.y) * smoothstep(0.16, 0.24, position.z));
        #endif
         if (gl_InstanceID > 1) { float ok_ = smoothstep(0.35, 0.95, push_ / max(L.y, 1e-3)); L.zw *= ok_; wide *= ok_; } mvPosition.xyz += ray * push_; ${LS.BEND} vMv = mvPosition.xyz; vFogDepth = -mvPosition.z;
        vec2 d = (projectionMatrix * vec4(n, 0.0)).xy * uRes; d /= max(1e-5, length(d)); gl_Position.xy += (d * max(0.0, wide) + L.zw) * 2.0 * uPx / uRes * gl_Position.w;
      }`,
    fragmentShader: `varying vec3 vInk, vMv, vQ; varying float vFogDepth, vLay; uniform vec3 fogColor, uHaze, uSunV; uniform float fogFar, uFog; ${NOISE}
      void main(){ ${o.frag || ''} gl_FragColor = vec4(vInk, 1.0); ${FOG} }`,
  });

  /* ---------- the car itself, filled in ---------- */
  const LIGHT = `#include <common>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    float sunny(){ // one steady look at the shadow map: the game's own way of softening it is grainy, and grain turns to speckle on a hard edge
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        if (!receiveShadow) return 1.0; vec3 q = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w; q.z += directionalLightShadows[0].shadowBias; if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0; vec2 t = 0.8 / directionalLightShadows[0].shadowMapSize;
        return (texture(directionalShadowMap[0], vec3(q.xy + t * vec2(-1.0, -0.4), q.z)) + texture(directionalShadowMap[0], vec3(q.xy + t * vec2(0.4, -1.0), q.z)) + texture(directionalShadowMap[0], vec3(q.xy + t * vec2(1.0, 0.4), q.z)) + texture(directionalShadowMap[0], vec3(q.xy + t * vec2(-0.4, 1.0), q.z))) * 0.25;
      #else
        return 1.0;
      #endif
    }`;
  const PRINT = `float luma(vec3 c){ return dot(c, vec3(0.30, 0.59, 0.11)); }
    vec3 rich(vec3 c, float s, float v){ float l = luma(c); return clamp((l + (c - l) * s) * v, 0.0, 1.0); }
    vec3 pale(vec3 c, float s){ c = rich(c, s, 1.0); return c * min(1.7, 0.96 / max(0.02, max(c.r, max(c.g, c.b)))); }      // the same colour as thin paint or light pencil
    vec2 spun(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
    float soft_(float edge, float x, float w){ return smoothstep(edge - w, edge + w, x); }
    // both are in points; k is how much of the paper gets inked
    float dots(vec2 p, float pitch, float a, float k){ pitch *= max(1.0, 1.45 / uPx); vec2 q = fract(spun(p, a) / pitch) - 0.5; float w = 0.8 / (pitch * uPx), r = k * 0.72; return k <= 0.01 ? 0.0 : smoothstep(r + w, r - w, length(q)); }
    float lines(vec2 p, float pitch, float a, float k){ pitch *= max(1.0, 1.45 / uPx); float q = abs(fract(spun(p, a).x / pitch) - 0.5), w = 0.8 / (pitch * uPx); return k <= 0.01 ? 0.0 : smoothstep(k * 0.5 + w, k * 0.5 - w, q); }
    vec3 nz(vec2 uv, float k){ return textureLod(uNoise, uv, max(0.0, log2(k * 256.0 * uPix * length(vMv)) + 0.35)).rgb; }`;
  const fillMat = (id, o, what) => new T.ShaderMaterial({      // what: part, panel (carries stickers), man, plate
    side: what === 'plate' ? T.DoubleSide : T.FrontSide, lights: true, fog: true, name: id + ' ' + what, defines: Object.assign({}, what === 'man' ? { MAN: 1 } : what === 'plate' ? { PLATE: 1 } : {}, LS.lite ? { LITE: 1 } : {}, what === 'man' ? { FLESH: (o.flesh === undefined ? 0.6 : o.flesh).toFixed(2), LOWER: (o.lower === undefined ? 0.6 : o.lower).toFixed(2) } : {}),
    uniforms: Object.assign(T.UniformsUtils.merge([T.UniformsLib.lights, T.UniformsLib.fog]), { uMap: { value: null }, uHead: { value: new T.Vector3() }, uDad: { value: 1 }, uFair: { value: 0 }, uCrop: { value: 0 }, uStick: { value: what === 'panel' ? 1 : 0 }, uPaint: U.uPaint, uPaint2: U.uPaint2, uFinish: U.uFinish, uShine: U.uShine, uDeco: U.uDeco, uDecoOn: U.uDecoOn, uBolt: U.uBolt, uVolt: U.uVolt, uArc: U.uArc, uNoise: U.uNoise, uPix: U.uPix, uTime: U.uTime, uFloor: U.uFloor, uHaze: U.uHaze, uFog: U.uFog, uSunV: U.uSunV }, G, LS.bendU()),
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      #include <shadowmap_pars_vertex>
      attribute vec4 aC, aM; uniform float uTime; uniform mat4 uInv; uniform vec3 uHead; varying vec4 vC, vM; varying vec3 vP, vQ, vN, vNo, vMv; varying vec2 vUv; varying float vFogDepth; ${LS.WIND}
      void main(){
        #include <beginnormal_vertex>
        #ifdef MAN
          if (uv.x < 0.5) objectNormal = normalize(mix(objectNormal, normalize(position - uHead), 0.72));      // his head is lit as if it were a ball, or every fold of his face would throw a shadow of its own
        #endif
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        ${LS.BEND} vMv = mvPosition.xyz; vFogDepth = -mvPosition.z; vN = normalize(transformedNormal); vNo = normal; vP = position; vC = aC; vM = aM;
        #if defined(MAN) || defined(PLATE)
          vUv = uv;
        #endif
        #ifdef PLATE
          vC = vec4(1.0); vM = vec4(0.5, 0.0, 0.0, 0.0);
        #endif
        #include <worldpos_vertex>
        #include <shadowmap_vertex>
        vQ = (uInv * modelMatrix * vec4(transformed, 1.0)).xyz;      // not three's own worldPosition: that is only there while shadows are on, and a slow phone turns them off
      }`,
    fragmentShader: `${LIGHT}
      varying vec4 vC, vM; varying vec3 vP, vQ, vN, vNo, vMv; varying vec2 vUv; varying float vFogDepth; uniform vec3 fogColor, uHaze, uSunV, uPaint, uPaint2, uLit, uUp, uEyeC; uniform vec4 uFinish, uShine; uniform float fogFar, uFog, uPix, uTime, uStick, uDecoOn; uniform sampler2D uDeco, uMap; uniform mat4 uInv;
      ${NOISE} ${PRINT} ${LS.LIVE} ${LS.Volt.HEAD} ${LS.Volt.GLSL} ${o.pars || ''}
      #ifdef MAN
        uniform vec3 uHead; uniform float uDad, uFair, uCrop;      // uDad: 1 when it is dad, 0 when it is anybody else. His hair is white and he has a smudge on his cheek; nobody else's is, and nobody else has
      #endif
      vec3 seen(vec3 c){ return pow(max(c, 0.0), vec3(0.4545)); }
      void main(){
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 v = normalize(vMv), base = vC.rgb; float kind = vM.w, isP = step(0.75, kind), isQ = step(0.40, kind) * (1.0 - isP), metal = step(0.35, vM.y) * (1.0 - isP) * (1.0 - isQ), glow_ = vM.z, open_ = min(1.0, vC.a * 1.02), skin_ = 0.0, hot_ = step(0.006, kind) * step(kind, 0.010) > 0.5 ? smoothstep(0.45, 0.85, vC.r / max(vC.b, 0.001)) : 1.0;      // hot_: 0 on the soft light round the letters on the M3, so they can still be read where every light is one colour
       
        base = mix(base, seen(uPaint2), isQ); base = mix(base, seen(uPaint), isP); base = mix(base, vec3(0.95, 0.72, 0.22), uFinish.z * step(0.5, vM.y) * (1.0 - isP)); metal = max(metal, step(0.5, uFinish.y) * max(isP, isQ * step(0.95, uFinish.y)));
        #ifdef PLATE
          base = seen(texture2D(uMap, vUv).rgb);
        #endif
        vec4 lamp = vec4(0.0); float line_ = 0.0, patch_ = 0.0, inky_ = 0.0, bit_ = 0.0;      // his face: the fine lines in it, its lighter and darker patches, and which of it is eyes, lids, brows and mouth
        #ifdef MAN
          vec3 tint_ = base; float face = step(vUv.x, 0.5); bit_ = face * step(0.86, vUv.y); skin_ = face - bit_;
          vec2 tx_ = vUv * vec2(textureSize(uMap, 0)), dx_ = dFdx(tx_), dy_ = dFdy(tx_); float lod_ = 0.5 * log2(max(1.0, min(dot(dx_, dx_), dot(dy_, dy_)) * 0.5 + max(dot(dx_, dx_), dot(dy_, dy_)) * 0.5));
          vec3 soft = seen(textureLod(uMap, vUv, bit_ > 0.5 ? max(1.0, lod_ - 0.4) : max(2.2, lod_)).rgb * 1.6);
          if (skin_ > 0.5) { vec3 even = seen(textureLod(uMap, vUv, max(5.0, lod_ + 1.6)).rgb * 1.6); patch_ = luma(soft) - luma(even); line_ = luma(seen(textureLod(uMap, vUv, max(0.6, lod_)).rgb * 1.6)) - luma(seen(textureLod(uMap, vUv, max(3.2, lod_ + 2.2)).rgb * 1.6)); float seam_ = (1.0 - uDad) * smoothstep(0.035, 0.015, min(vUv.x, 0.5 - vUv.x)); base = mix(even, soft, max(FLESH, seam_)); line_ *= 1.0 - seam_; patch_ *= 1.0 - seam_; }      // seam_: down the back of the head, where the edge of the picture is
          else base = mix(soft, seen(texture2D(uMap, vUv).rgb * 1.6), 0.5);
          base *= tint_; float mane_ = 0.0, fade_ = 0.0, dusk_ = 0.0, shine_ = 0.0, bare_ = 0.0, hair_ = uDad * skin_ * smoothstep(0.16, 0.09, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)));
          if (skin_ > 0.5) {
            // Ink out of his picture only where there is something to draw: the crease over each eye as far as its corners, the lower half of the nose, the mouth and his smile. Across the bridge, round the sockets and on towards the ears it made spectacles, and he does not wear any.
            vec2 mid_ = vec2(abs(vUv.x - 0.2505), vUv.y), nose_ = (vUv - vec2(0.2505, 0.302)) / vec2(0.047, 0.056), lips_ = (vUv - vec2(0.2505, 0.225)) / vec2(0.102, 0.074), smut_ = (vUv - vec2(0.3265, 0.279)) / vec2(0.027, 0.042);
            float eye_ = smoothstep(0.027, 0.038, mid_.x) * smoothstep(0.077, 0.066, mid_.x), smear_ = uDad * smoothstep(1.10, 0.75, length(smut_)), keep_ = max(max(eye_ * smoothstep(0.425, 0.440, mid_.y) * smoothstep(0.505, 0.490, mid_.y), LOWER * eye_ * smoothstep(0.355, 0.365, mid_.y) * smoothstep(0.415, 0.405, mid_.y)), smoothstep(1.06, 0.86, min(length(nose_), length(lips_)))) * (1.0 - smear_);
            base = mix(base, seen(textureLod(uMap, vUv + vec2(0.055, 0.0), max(3.5, lod_)).rgb * 1.6) * tint_, smear_); hair_ *= 1.0 - smear_;      // and the smudge on his cheek is wiped off
            // Hair: long thin strokes combed down from the crown, each with its own length and weight, laid out by the angle round his head (his picture is stretched at the back). Plain multiples pick them, no sin: every phone's chip rounds those the same way.
            float a_ = atan(vP.x, vP.z - 0.12) * 4.456 + 14.0 + 0.45 * sin(vUv.y * 9.0 + 0.6), i_ = floor(a_), q_ = fract(a_) - 0.5, r1_ = fract(i_ * 0.618034 + 0.163), r2_ = fract(i_ * 0.754878 + 0.521), r3_ = fract(i_ * 0.569840 + 0.257), top_ = 0.57 - 0.12 * r1_, end_ = 0.16 + 0.11 * r2_, foot_ = min(0.6, fwidth(a_));
            float on_ = smoothstep(end_, end_ + 0.11, vUv.y) * smoothstep(top_, top_ - 0.11, vUv.y) * step(0.36, r3_), full_ = min(1.0, on_ * 3.0), w_ = max(on_ * mix(0.055, 0.125, r2_), full_ * 0.55 * foot_ * step(0.45, r2_)), comb_ = full_ * smoothstep(0.40, 0.85, 2.0 * w_ / foot_) * smoothstep(0.52, 0.34, foot_) * smoothstep(w_ + 0.5 * foot_, w_ - 0.5 * foot_, abs(q_ + 0.40 * (r1_ - 0.5)));      // from a way off the light ones go and the heavy ones stay a dot wide
            line_ = mix(line_ * keep_, -mix(0.03, 0.13, comb_), hair_); patch_ *= (1.0 - hair_) * (1.0 - smear_); inky_ = patch_ * keep_;
          }
          // Everybody else. mane_: hair and beard, which is whatever is dark on his head. crop_: round the back of somebody whose hair is so short it is nearly the colour of him, not as dark as that either; fade_ is where that is, and it is put back to the colour of hair. dusk_: how dark. shine_: the light along the top of each lock. bare_: arms and hands
          if (uDad < 0.5) { float q_ = luma(base), c_ = base.r - base.b, g_ = (base.g - base.b) / max(c_, 0.001); float crop_ = uCrop * smoothstep(0.135, 0.165, abs(vUv.x - 0.25)); mane_ = skin_ * smoothstep(0.66 + crop_, 0.54 + crop_, q_); fade_ = mane_ * smoothstep(0.0, 0.10, crop_); base = mix(base, vec3(0.47, 0.40, 0.32), 0.62 * fade_); dusk_ = smoothstep(0.60, 0.20, q_); shine_ = smoothstep(0.90, 0.965, dot(normalize(vNo), normalize(normalize(vP - uHead) + vec3(0.25, 0.55, -0.15)))); bare_ = (1.0 - face) * smoothstep(0.10, 0.16, c_) * smoothstep(0.62, 0.52, c_) * smoothstep(0.15, 0.25, g_) * smoothstep(0.85, 0.70, g_) * smoothstep(0.36, 0.46, q_); }
        #else
          if (uStick > 0.5 && uBolt.w > 0.5) {      // the M3's lightning (volt.js)
            float slab_ = step(0.006, kind) * step(kind, 0.010) * step(vM.x, 0.09); vec2 b_ = belt_(vP); if (max(isP, slab_) > 0.5) { lamp = volt_(vP, uEyeC - vQ, uPix * length(vMv), nz(vec2(b_.x * 0.045 - uVolt.x * 0.011, b_.y * 0.06 + uVolt.x * 0.017), 0.045), nz(vec2(b_.x * 0.16 + uVolt.x * 0.021, b_.y * 0.20 - uVolt.x * 0.013), 0.16)); base *= 1.0 - lamp.a; }
          }
          if (uStick > 0.5 && uDecoOn > 0.5) { vec3 pf_ = uDecoOn > 1.5 ? fold_(vP, vNo) : vP; float sd_ = vNo.x > 0.0 ? 1.0 : 0.0; vec2 ds = vec2(sd_ > 0.5 ? 0.5 - vP.z * 0.2 : 0.5 + vP.z * 0.2, 0.75 - sd_ * 0.25 + clamp((vP.y - 0.35) * 0.2, 0.004, 0.246)), dt_ = vec2(0.5 + pf_.z * 0.2, clamp(0.25 - vP.x * 0.2, 0.004, 0.496));
            vec4 dk = mix(texture2D(uDeco, dt_), texture2D(uDeco, ds), smoothstep(0.52, 0.70, abs(vNo.x))); float on_ = max(isP, isQ); if (uDecoOn > 1.5) { lamp = live_(dk.rgb, pf_) * on_; base *= 1.0 - lamp.a; } else base = mix(base, seen(dk.rgb), smoothstep(0.35, 0.65, dk.a * on_)); }
        #endif
        // Where the sun really falls on him it throws its real shadows. Everywhere else the light is the artist's own, from over the camera's left shoulder.
        float lam = dot(n, uLit); if (skin_ > 0.5) lam = 0.12 + dot(n, normalize(uLit * vec3(1.0, 0.40, 1.0) + vec3(0.0, 0.0, 0.55))); float up_ = dot(n, uUp), sun_ = mix(1.0, sunny(), smoothstep(0.02, 0.22, dot(n, uSunV))), ao = 0.55 + 0.45 * open_, tone = ao * (0.24 + 0.10 * up_ + 0.78 * sat(lam * 1.15) * smoothstep(0.25, 0.75, sun_)); if (skin_ > 0.5) tone = max(0.28, tone + patch_ * 0.9); if (bit_ > 0.5) tone = max(tone, 0.75);
        #ifdef PLATE
          tone = max(tone, 0.72);
        #endif
        vec2 fp = (gl_FragCoord.xy - uAnchor) / uPx; float pitch = clamp(uSize * 0.028, 3.4, 6.2);
        vec3 col = base;
        ${o.fill}
        col = 1.0 - (1.0 - col * (1.0 - 0.6 * lamp.a)) * (1.0 - clamp(lamp.rgb, 0.0, 1.0)); gl_FragColor = vec4(col, 1.0); ${FOG}
      }`,
  });

  /* ---------- the lines inside: every sharp edge gone over with a pen ---------- */
  const lineMat = (id, o) => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, fog: true, name: 'lines ' + id, blending: o.glow ? T.AdditiveBlending : T.NormalBlending,
    uniforms: Object.assign({ fogColor: { value: new T.Color() }, fogNear: { value: 1 }, fogFar: { value: 2000 }, fogDensity: { value: 0 }, uPen: { value: new T.Vector4(...o.pen) }, uPenC: o.glow ? G.uGlow : { value: LS.raw(o.ink) }, uNoise: U.uNoise, uHaze: U.uHaze, uFog: U.uFog, uSunV: U.uSunV }, G, LS.bendU()),
    // pen: how thick in points, how far it wanders in points, how far it runs past its ends in points, how solid
    vertexShader: `attribute vec3 aA, aB; attribute vec4 aL; uniform vec4 uPen; uniform mat4 uInv; varying vec3 vMv; varying vec4 vL; varying float vFogDepth, vSeed, vRun; ${NOISE} ${LS.WIND}
      void main(){
        vec4 ma = modelViewMatrix * vec4(aA, 1.0), mb = modelViewMatrix * vec4(aB, 1.0); ma.xyz = roadBend(ma.xyz); mb.xyz = roadBend(mb.xyz); vec4 ca = projectionMatrix * ma, cb = projectionMatrix * mb; vec2 k = uRes / (2.0 * uPx), a = ca.xy / ca.w * k, b = cb.xy / cb.w * k, d = b - a; float len = length(d); d = len > 1e-4 ? d / len : vec2(1.0, 0.0); vec2 s = vec2(-d.y, d.x);
        float at = position.x * 0.5 + 0.5, whole = len / max(1e-4, aL.y - aL.x) * aL.z, u = mix(aL.x, aL.y, at), copy = position.z, seed = aL.w * 31.0 + copy * 7.7 + uTick * 1.7, small = smoothstep(${(o.least || 5).toFixed(1)}, ${((o.least || 5) * 2).toFixed(1)}, whole);
        float first = step(aL.x, 1e-4) * (1.0 - at), last = step(aL.z - aL.y, 1e-4) * at, over = uPen.z * (0.4 + 0.6 * fract(seed * 3.7)) * min(1.0, whole / 40.0); vec4 c = mix(ca, cb, at);
        float wander = uPen.y * (sin(u * 3.1 + seed * 5.0) * 0.6 + sin(u * 7.3 + seed * 9.0) * 0.4) + (copy - 0.5) * uPen.y * 1.4 * sin(seed * 11.0 + u * 1.3), w = uPen.x * mix(${(o.thin || 0.5).toFixed(2)}, 1.0, smoothstep(45.0, 210.0, uSize)) * small * (0.75 + 0.45 * sin(u * 2.3 + seed * 3.0));
        vec2 off = d * over * (last - first) + s * (wander + (position.y - 0.5) * (w + 1.0 / uPx)); c.xy += off / k * c.w; vec3 at_ = mix(ma.xyz, mb.xyz, at); vec4 e_ = projectionMatrix * vec4(at_ * (1.0 - ${(o.lift || 0.03).toFixed(3)} / length(at_)), 1.0); c.z = e_.z / e_.w * c.w; vL = vec4((position.y - 0.5) * (w + 1.0 / uPx), w * 0.5, u / aL.z, whole); vSeed = seed; vRun = 0.5 + (uInv * modelMatrix * vec4(mix(aA, aB, at), 1.0)).z * 0.2; vMv = mix(ma.xyz, mb.xyz, at); vFogDepth = -vMv.z;
        gl_Position = (small <= 0.0 || copy > ${o.twice ? '1.5' : '0.5'} || ca.w < 0.1 || cb.w < 0.1) ? vec4(2.0, 2.0, 2.0, 1.0) : c;
      }`,
    fragmentShader: `varying vec3 vMv; varying vec4 vL; varying float vFogDepth, vSeed, vRun; uniform vec3 uPenC, fogColor, uHaze, uSunV; uniform vec4 uPen, uLive; uniform float fogFar, uFog; ${NOISE}
      void main(){ float taper = ${o.taper ? 'smoothstep(0.0, 0.10, vL.z) * smoothstep(1.0, 0.86, vL.z)' : '1.0'}, a = clamp((vL.y * taper - abs(vL.x)) * uPx + 0.5, 0.0, 1.0) * uPen.w; ${o.glow ? `
        float d_ = abs(vL.x), core_ = clamp((0.42 - d_) * uPx + 0.5, 0.0, 1.0), halo_ = pow(max(0.0, 1.0 - d_ / max(0.01, vL.y)), 2.4), q_ = fract(uLive.y * 0.7 - vRun * 1.1), p_ = 0.62 + 1.1 * exp(-q_ * 6.0) + 0.9 * uLive.z; gl_FragColor = vec4((mix(uPenC, vec3(1.0), 0.45) * core_ + uPenC * halo_ * 0.42) * p_ * smoothstep(fogFar * 1.2, 0.0, vFogDepth), 1.0);` : `${o.frag || ''} if (a < 0.02) discard; gl_FragColor = vec4(uPenC, a); ${FOG}`} }`,
  });

  /* ---------- the styles ---------- */
  const CHROME = `vec3 sky_(vec3 n, vec3 v, vec3 up, vec3 a, vec3 b, vec3 c, vec3 d){ float r = dot(reflect(v, n), up); return r > 0.34 ? a : r > 0.05 ? b : r > -0.16 ? c : d; }`;      // shiny metal, the way it is painted: sky, a white glint, a black horizon, the ground
  const STY = {
    comic: {
      tick: 12, hold: true, pars: CHROME, flesh: 0.75,
      hull: { lay: [[1.15, 0.0, 0, 0, '#0B0712'], [2.5, 0.42, 0, 0, '#0B0712'], [2.2, 0.62, -2.2, 0.7, '#12C8F0'], [2.2, 0.62, 2.2, -0.7, '#FF2F7E']], vary: [0.42, 0.34], thin: [0.36, 0.72] },
      line: { pen: [1.25, 0.15, 0.5, 1], ink: '#0B0712', taper: true, least: 9 },
      fill: `
        #ifdef MAN
          #define FACEDOTS mix(dots(fp, pitch, 0.38, k), 0.34 * soft_(0.16, k, 0.02) + 0.22 * soft_(0.42, k, 0.02), uFair)      // printer's dots along Tyla's jaw, or Callum's, look like stubble: two flat tints there instead
        #else
          #define FACEDOTS dots(fp, pitch, 0.38, k)
        #endif
        vec3 flat_ = rich(base, 1.45, 1.12), dark = pow(flat_, vec3(1.8)) * vec3(0.80, 0.56, 0.95) + vec3(0.03, 0.0, 0.08); pitch = clamp(uSize * 0.028, 3.9, 6.2);
        float shade = 1.0 - soft_(0.37, tone, 0.012), mid = sat((0.70 - tone) / 0.30) * (1.0 - shade), k = mid * 0.78; vec2 o_ = vec2(0.75, -0.5);
        if (skin_ > 0.5) { dark = flat_ * vec3(0.86, 0.60, 0.62);
          #ifdef MAN
            dark = mix(dark, flat_ * vec3(0.62, 0.58, 0.66), fade_);
          #endif
          col = mix(flat_, dark, shade); col *= mix(vec3(1.0), vec3(1.0, 0.66, 0.62), FACEDOTS); col = mix(col, vec3(0.10, 0.04, 0.09), max(smoothstep(0.05, 0.11, -line_), smoothstep(0.24, 0.32, -inky_)) * 0.9); }
        else {
          col = mix(flat_, dark, shade); col *= mix(vec3(1.0), vec3(0.30, 0.80, 1.0), dots(fp + o_, pitch, 0.38, k)); col *= mix(vec3(1.0), vec3(1.0, 0.34, 0.66), dots(fp - o_, pitch, 0.38, k));
          float deep = sat((0.235 - tone) / 0.12); col = mix(col, vec3(0.05, 0.02, 0.09), lines(fp, pitch * 1.05, 0.78, deep * 0.8)); float glint_ = step(0.955, dot(reflect(v, n), uLit)) * step(vM.x, 0.62) * (1.0 - shade);
          #ifdef MAN
            glint_ *= 1.0 - (1.0 - uDad) * bit_ * step(vUv.x, 0.0625);      // not on an eyelid
          #endif
          col = mix(col, vec3(1.0), glint_);
        }
        col = mix(col, rich(base, 1.3, 1.5) + 0.12, smoothstep(0.02, 0.10, glow_));
      `,
    },
    ink: {
      tick: 8, lower: 0,
      hull: { lay: [[1.0, 0.0, 0, 0, '#0E0D12'], [2.7, 0.42, 0, 0, '#0E0D12'], [5.0, 0.75, 0, 0, '#F4EFE2']], vary: [0.72, 0.42], thin: [0.45, 0.74] },
      line: { pen: [1.35, 0.5, 1.5, 1], ink: '#0E0D12', taper: true, least: 9 },
      fill: `
        vec3 paper = vec3(0.965, 0.948, 0.900), ink_ = vec3(0.055, 0.050, 0.070); float value = luma(base), t = tone * mix(0.42, 1.0, smoothstep(0.05, 0.30, value)); vec2 p_ = fp + vec2(sin(fp.y * 0.11 + uTick * 2.1), sin(fp.x * 0.09 + uTick * 1.3)) * 1.1; pitch = clamp(uSize * 0.021, 3.3, 5.0);
        float lean = 0.55 + 0.9 * step(0.55, abs(dot(n, uUp))) + 0.5 * step(0.0, n.x), press = 0.70 + 0.75 * texture2D(uNoise, p_ * 0.0031 + 0.3).r;
        float pool = texture2D(uNoise, vQ.zx * 0.11 + vQ.y * 0.05 + 0.21).r, hue_ = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)), own_ = max(max(isP, isQ), step(0.32, hue_)) * (1.0 - skin_) * (1.0 - bit_), wash = smoothstep(0.455, 0.475, pool) * own_, rim_ = wash * smoothstep(0.525, 0.470, pool);
        col = mix(paper, paper * mix(vec3(1.0), pale(base, 1.45), 0.82 - 0.22 * pool), wash); col *= 1.0 - 0.20 * rim_;
        float h = lines(p_, pitch, lean, sat((0.50 - t) / 0.34) * 0.58 * press); h = max(h, lines(p_, pitch, lean + 1.15, sat((0.31 - t) / 0.18) * 0.58 * press)); h = max(h, 1.0 - soft_(0.150, t, 0.02)); h = max(h, smoothstep(0.050, 0.035, value));
        #ifdef MAN
          if (skin_ > 0.5) col = paper * mix(vec3(1.0), pale(base, 1.35), (1.0 - hair_) * mix(0.34, 0.72, smoothstep(0.63, 0.60, tone))); if (bit_ > 0.5) col = paper * mix(vec3(1.0), pale(base, 1.35), 0.34 * smoothstep(0.12, 0.24, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b))));
          if (skin_ > 0.5) h = max(lines(p_, pitch * 0.8, 0.7, sat((0.46 - tone) / 0.4) * 0.5) * (1.0 - hair_), max(smoothstep(0.045, 0.10, -line_), smoothstep(0.20, 0.26, -inky_))); if (bit_ > 0.5) h = smoothstep(0.52, 0.34, value); if (face < 0.5) h = max(h, smoothstep(0.38, 0.30, value) * 0.92);
          h = mix(h, max(lines(p_, pitch * 0.72, 0.12, 0.20 + 0.50 * dusk_), smoothstep(0.66, 0.88, dusk_)) * (1.0 - 0.95 * shine_), mane_);
        #endif
        #ifdef PLATE
          h = smoothstep(0.42, 0.30, value);
        #endif
        col = mix(col, ink_, h); col = mix(col, paper * pale(base, 1.5), smoothstep(0.02, 0.10, glow_) * 0.85);
      `,
    },
    sketch: {
      tick: 8, lower: 0,
      hull: { lay: [[0.85, 0.0, 0.3, 0.2, '#4A474C'], [1.25, 0.42, -0.7, 0.5, '#3E3B41'], [1.25, 0.44, 0.9, -0.6, '#55525A'], [4.8, 0.78, 0, 0, '#F1E8D2']], vary: [0.55, 0.30], thin: [0.55, 0.85], frag: 'if (vLay < 2.5) { float g_ = texture2D(uNoise, vQ.zx * 0.31 + vQ.y * 0.23 + vLay * 0.37 + uTick * 0.13).r; if (g_ < 0.34) discard; }' },
      line: { pen: [0.95, 0.9, 7.0, 0.72], ink: '#3E3B41', twice: true, least: 10, thin: 0.7, lift: 0.22 },
      pars: `float rnd_(float x){ return fract(sin(x * 91.17) * 4375.85); }
        // single strokes, side by side, each with its own weight and its own ends, catching on the tooth of the paper
        float pencil(vec2 p, float a, float k){ if (k <= 0.02) return 0.0; vec2 q = spun(p, a); q.x += sin(q.y * 0.045) * 1.6; float i = floor(q.x / 2.5), f = fract(q.x / 2.5) - 0.5, r = rnd_(i + 3.0), n = 34.0 + 46.0 * r, u = fract((q.y + r * 190.0) / n), ends = smoothstep(0.0, 0.10, u) * smoothstep(1.0, 0.62, u);
          float w = 0.16 + 0.34 * k, s = smoothstep(w + 0.22, w - 0.16, abs(f + (rnd_(i * 1.7) - 0.5) * 0.35)), tooth = texture2D(uNoise, gl_FragCoord.xy / (uPx * 120.0)).g; return sat(s * mix(ends, 1.0, k * 0.55) * (0.45 + 0.75 * k)) * smoothstep(0.18, 0.52, tooth + k * 0.30); }`,
      fill: `
        vec3 paper = vec3(0.945, 0.910, 0.825), lead = vec3(0.200, 0.190, 0.215); float tan_ = 0.0;
        #ifdef MAN
          tan_ = bare_;
        #endif
        float value = luma(base), t = tone * mix(0.42, 1.0, smoothstep(0.03, 0.36, value)), lean = 0.65 + 0.8 * step(0.55, abs(dot(n, uUp))) + 0.35 * step(0.0, n.x); vec2 p_ = fp + vec2(uTick * 17.0, uTick * 31.0);
        float grain = texture2D(uNoise, gl_FragCoord.xy / (uPx * 190.0)).g; paper *= 0.965 + 0.07 * grain; col = paper;
        float hue_ = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)); col = mix(col, paper * mix(pale(base, 1.5), rich(base, 0.95, 1.32), max(skin_, tan_)), (0.20 + 0.66 * pencil(p_ + 40.0, lean + 0.25, 0.62)) * smoothstep(0.08, 0.26, hue_) * 0.80);
        float g = pencil(p_, lean, sat((0.80 - t) / 0.66)) * 0.62; g = max(g, pencil(p_ + 90.0, lean + 0.9, sat((0.42 - t) / 0.32)) * 0.80); g = max(g, sat((0.20 - t) / 0.2) * 0.40); g = max(g, 0.10 * smoothstep(0.52, 0.70, texture2D(uNoise, vQ.zx * 0.17 + 0.6).r));
        #ifdef MAN
          if (skin_ > 0.5) g = max(pencil(p_, 0.7, sat((0.62 - tone) / 0.5) * 0.7) * 0.42, max(smoothstep(0.03, 0.10, -line_), smoothstep(0.16, 0.26, -inky_)) * 0.85); if (bit_ > 0.5) g = smoothstep(0.55, 0.30, value) * 0.92; if (face < 0.5) g = max(g, smoothstep(0.46, 0.30, value) * 0.5);
          g = mix(g, pencil(p_, 0.7, sat((0.62 - tone) / 0.5) * 0.7) * 0.42, bare_); g = mix(g, max(pencil(p_, 0.15, 0.42 + 0.55 * dusk_) * (0.60 + 0.36 * dusk_), 0.62 * dusk_) * (1.0 - 0.75 * shine_), mane_);
        #endif
        col = mix(col, mix(lead, rich(base, 1.3, 0.42), 0.55 * smoothstep(0.10, 0.40, hue_)), g); col = mix(col, paper * pale(base, 1.5), smoothstep(0.02, 0.10, glow_) * 0.75);
      `,
    },
    anime: {
      tick: 12, flesh: 0.35, pars: CHROME + 'float speck(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
      hull: { lay: [[0.85, 0.0, 0, 0, '#2A1420'], [1.5, 0.42, 0, 0, '#2A1420']], vary: [0.10, 0.25], thin: [0.5, 0.85] },
      line: { pen: [0.85, 0, 0, 0.9], ink: '#2A1420', taper: true, least: 9 },
      fill: `
        vec3 lit_ = rich(base, 1.25, 1.10) * vec3(1.0, 0.985, 0.945), dark = pow(lit_, vec3(1.45)) * mix(vec3(0.62, 0.625, 0.78), vec3(0.70, 0.56, 0.86), smoothstep(0.08, 0.32, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)))) + vec3(0.045, 0.02, 0.11); float shade = 1.0 - soft_(0.385, tone, 0.010);
        if (metal > 0.5) { float own = smoothstep(0.10, 0.34, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b))); lit_ = sky_(n, v, uUp, mix(vec3(0.70, 0.82, 0.97), rich(base, 1.2, 1.22), own), vec3(1.0, 1.0, 0.97), mix(vec3(0.17, 0.15, 0.30), rich(base, 1.3, 0.34), own), mix(vec3(0.62, 0.52, 0.52), rich(base, 1.25, 0.72), own)) * mix(0.62, 1.0, smoothstep(0.12, 0.45, luma(base))); dark = lit_ * vec3(0.60, 0.54, 0.82); }
        col = mix(lit_, dark, shade); float shiny = max(max(isP, isQ), step(vM.x, 0.34)) * (1.0 - skin_) * (1.0 - bit_) * (1.0 - metal);
        vec3 e_ = normalize(uEyeC - vQ); float s_ = vQ.z * 0.62 + vQ.y * 0.95 + vQ.x * 0.42 - dot(e_, vec3(0.55, 0.3, 0.75)) * 1.5; s_ = abs(fract(s_ * 0.42) - 0.5) / 0.42; float st = max(1.0 - soft_(0.105, s_, 0.008), (1.0 - soft_(0.205, s_, 0.008)) * soft_(0.160, s_, 0.008)); col = mix(col, vec3(1.0, 0.995, 0.97), st * shiny * (1.0 - shade) * 0.92);
        #ifdef MAN
          if (skin_ > 0.5) { shade = 1.0 - soft_(0.44, tone, 0.02); dark = lit_ * mix(mix(vec3(0.88, 0.69, 0.72), vec3(0.68, 0.66, 0.82), hair_), vec3(0.68, 0.64, 0.74), fade_); col = mix(lit_, dark, shade); col = mix(col, vec3(0.24, 0.10, 0.12), smoothstep(0.072, 0.12, -line_) * 0.85); } if (bit_ > 0.5) col = rich(base, 1.15, 1.05);
        #endif
        col = mix(col, rich(base, 1.2, 1.5) + 0.15, smoothstep(0.02, 0.10, glow_)); col += (speck(floor(gl_FragCoord.xy / uPx) + uTick * 3.1) - 0.5) * 0.045;
      `,
    },
    blueprint: {
      tick: 12, flesh: 0.30,
      hull: { lay: [[0.85, 0.0, 0, 0, '#DCEBFF'], [1.7, 0.42, 0, 0, '#FFFFFF'], [5.0, 0.75, 0, 0, '#113C86']], vary: [0.0, 0.0], thin: [0.5, 0.80] },
      line: { pen: [0.95, 0, 5.0, 0.95], ink: '#EAF4FF', least: 9, thin: 0.6 },
      fill: `
        vec3 blue = vec3(0.075, 0.270, 0.600), deep = vec3(0.040, 0.150, 0.395), chalk = vec3(0.86, 0.93, 1.0); float value = luma(base), t = tone * mix(0.62, 1.0, smoothstep(0.04, 0.40, value)); col = mix(deep, blue, smoothstep(0.16, 0.60, t));
        col = mix(col, chalk, smoothstep(0.30, 0.95, value) * 0.20 * (0.4 + tone)); vec2 g_ = abs(fract(fp / 7.0) - 0.5), G_ = abs(fract(fp / 35.0) - 0.5); float w_ = 0.5 / (7.0 * uPx), W_ = 0.6 / (35.0 * uPx); col = mix(col, chalk, max(0.10 * step(0.5 - w_, max(g_.x, g_.y)), 0.20 * step(0.5 - W_, max(G_.x, G_.y))));
        col = mix(col, chalk, lines(fp, 4.6, 0.785, 0.17) * isQ * 0.50); col = mix(col, chalk, lines(fp, 4.6, -0.785, sat((0.24 - t) / 0.2) * 0.22) * 0.45);
        #ifdef MAN
          if (skin_ > 0.5) { float q_ = mix(value, 0.62, 0.35) * (0.62 + 0.52 * tone); col = mix(vec3(0.20, 0.42, 0.74), vec3(0.80, 0.89, 1.0), smoothstep(0.18, 0.70, q_)); col = mix(col, blue, smoothstep(0.040, 0.13, -line_) * 0.62); } if (bit_ > 0.5) col = mix(blue * 0.8, vec3(0.90, 0.95, 1.0), smoothstep(0.10, 0.78, value)); if (face < 0.5) col = mix(col, chalk, smoothstep(0.25, 0.75, value) * 0.40);
        #endif
        #ifdef PLATE
          col = mix(chalk, deep, smoothstep(0.42, 0.30, value));
        #endif
        col = mix(col, vec3(1.0), smoothstep(0.02, 0.10, glow_ * hot_) * 0.85);
      `,
    },
    neon: {
      tick: 12, flesh: 0.45,
      hull: { lay: [[0.95, 0.0, 0, 0, 'glow'], [2.0, 0.42, 0, 0, 'glow'], [4.6, 0.75, 0, 0, '#07060D']], vary: [0.0, 0.0], thin: [0.5, 0.80], hot: true },
      line: { pen: [9.0, 0, 0, 1], ink: '#FFFFFF', least: 7, thin: 0.55, glow: true },
      fill: `
        float value = luma(base), f_ = 1.0 - abs(dot(n, v)), r_ = dot(reflect(v, n), uUp); col = vec3(0.022, 0.020, 0.040) + base * 0.07 * sat(tone * 1.5) + uGlow * (0.02 + 0.40 * f_ * f_ * f_ * (1.0 + uLive.z) + 0.11 * smoothstep(0.18, 0.42, r_) * smoothstep(0.72, 0.46, r_));
        #ifdef MAN
          if (skin_ > 0.5) { col = base * mix(vec3(0.40, 0.42, 0.66), vec3(0.86, 0.82, 0.90), smoothstep(0.25, 0.85, tone)); col *= 1.0 - 0.45 * smoothstep(0.045, 0.12, -line_); col = mix(col, uGlow, 0.62 * smoothstep(0.62, 1.0, f_)); } if (bit_ > 0.5) col = base * 0.84; if (face < 0.5) col += uGlow * 0.16 * smoothstep(0.25, 0.75, value);
        #endif
        #ifdef PLATE
          col = mix(mix(uGlow, vec3(1.0), 0.35), vec3(0.03), smoothstep(0.42, 0.30, value));
        #endif
        col = mix(col, mix(uGlow, vec3(1.0), 0.55), smoothstep(0.02, 0.10, glow_ * hot_));
      `,
    },
  };

  /* ---------- putting a style on, and taking it off ---------- */
  const kit = {}, skip = () => {}, turned = new T.Quaternion(); let on = null, worn_ = '', ever = false, root = null, man = null, held = null, clock = 0, queue = [];
  const kitOf = (id) => kit[id] || (kit[id] = { fill: { part: fillMat(id, STY[id], 'part'), panel: fillMat(id, STY[id], 'panel'), man: fillMat(id, STY[id], 'man'), plate: fillMat(id, STY[id], 'plate') }, hull: hullMat(id, STY[id].hull), hullMan: hullMat(id, STY[id].hull, true), line: STY[id].line ? lineMat(id, STY[id].line) : null });
  const headOf = (m) => { const g = m.geometry; if (g.userData.head) return g.userData.head; const P = g.attributes.position, A = g.attributes.skinIndex, W = g.attributes.skinWeight, n = m.skeleton.bones.findIndex((b) => b.name === 'head'), b = new T.Box3(), v = new T.Vector3(); for (let i = 0; i < P.count; i++) if (A.getX(i) === n && W.getX(i) > 0.9) b.expandByPoint(v.fromBufferAttribute(P, i)); return (g.userData.head = b.getCenter(new T.Vector3())); };
  const strip = (m) => { for (const c of [...m.children]) if (c.userData.drawn) m.remove(c); };
  // what: { mat, skin, man, plate }, the four materials the car normally wears
  function dress(car, id) {
    const S = STY[id] ? id : '', Q = S ? kitOf(S) : null; root = car.root; man = car.man; on = S ? STY[S] : null; worn_ = S; queue = []; if (!S && !ever) return; ever = true;
    const all = []; root.traverse((m) => { if (m.isMesh && !m.userData.drawn) all.push(m); });
    for (const m of all) {
      const std = m.userData.std || (m.userData.std = m.material), what = std === car.mat ? 'part' : std === car.skin ? 'panel' : m === man.mesh ? 'man' : m === car.plate ? 'plate' : ''; if (!what) continue; strip(m); if (what === 'man') for (const c of [...m.parent.children]) if (c.userData.drawn) m.parent.remove(c);
      if (!S) { m.material = std; continue; } m.material = Q.fill[what]; if (what === 'man' || what === 'plate') Q.fill[what].uniforms.uMap.value = std.map; if (what === 'man') { Q.fill.man.uniforms.uHead.value.copy(headOf(m)); Q.fill.man.uniforms.uDad.value = man.who ? 0 : 1; Q.fill.man.uniforms.uFair.value = man.who === 'tyla' || man.who === 'callum' ? 1 : 0; Q.fill.man.uniforms.uCrop.value = man.who === 'callum' ? 0.15 : 0; } if (what === 'plate') continue;
      const H = shapeOf(m.geometry), n = LS.lite ? 2 : STY[S].hull.lay.length; H.hull.instanceCount = n; let h;
      if (what === 'man') { h = new T.SkinnedMesh(H.hull, Q.hullMan); h.bind(m.skeleton, m.bindMatrix); m.parent.add(h); } else { h = new T.Mesh(H.hull, Q.hull); m.add(h); }
      h.userData.drawn = true; h.frustumCulled = false; h.renderOrder = 1; h.raycast = skip; if (what !== 'man' && Q.line && !LS.lite) { if (lined(m.geometry)) ink(m); else queue.push(m); }
    }
  }
  // The lines inside take longest to find, so the first time they are done one shape at a time over the next few pictures.
  function ink(m) {
    if (!m.parent || !on) return; const S = shapeOf(m.geometry, true); if (!S.lines.userData.n) return; const h = new T.Mesh(S.lines, kitOf(worn_).line); h.userData.drawn = true; h.frustumCulled = false; h.renderOrder = 2; h.raycast = skip; m.add(h);
  }

  // Before each picture: where he is on the screen, so dots and hatching stay on him, and the sun held still between one drawing and the next.
  const v_ = new T.Vector3(), q_ = new T.Quaternion(), sun = new T.Vector3(), size_ = new T.Vector2(), CARD = 192; let sitting = null;
  function frame(renderer, cam) {
    if (!on || !root) return; if (queue.length) ink(queue.shift()); if (sitting) size_.set(CARD, CARD); else renderer.getDrawingBufferSize(size_); G.uRes.value.copy(size_); const dpr = (G.uPx.value = renderer.getPixelRatio()); root.getWorldQuaternion(q_); G.uInv.value.copy(root.matrixWorld).invert();
    if (held !== G.uTick.value) { held = G.uTick.value; const E = cam.matrixWorld.elements; for (const [i, k] of [[0, 'x'], [1, 'y'], [2, 'z']]) sun[k] = LS.dir[k] * 0.5 + (E[i] * -0.50 + E[4 + i] * 0.75 + E[8 + i] * 0.55) * 0.8; sun.normalize().applyQuaternion(turned.copy(q_).invert()); } G.uLit.value.copy(sun).applyQuaternion(q_).transformDirection(cam.matrixWorldInverse); G.uUp.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse);
    v_.set(0, 0.9, 0).applyMatrix4(root.matrixWorld); const far = v_.distanceTo(cam.position); G.uEyeC.value.copy(cam.position).applyMatrix4(G.uInv.value); v_.project(cam); G.uAnchor.value.set((v_.x * 0.5 + 0.5) * size_.x, (v_.y * 0.5 + 0.5) * size_.y); G.uSize.value = (2.1 / Math.max(1, far)) * cam.projectionMatrix.elements[5] * size_.y * 0.5 / dpr;
  }
  // Drawn on twelves: between one drawing and the next the wheels, the driver and the wheel in his hands all wait.
  const pose = [];
  function step(dt, wheels, man) {
    if (!on) return; clock += dt; const t = Math.floor(clock * on.tick) % 997, fresh = t !== G.uTick.value; G.uTick.value = t; if (!on.hold) return; let n = 0;
    const go = (o) => { const p = pose[n] || (pose[n] = { o: null, p: new T.Vector3(), q: new T.Quaternion(), s: new T.Vector3() }); n++; if (fresh || p.o !== o) { p.o = o; p.p.copy(o.position); p.q.copy(o.quaternion); p.s.copy(o.scale); } else { o.position.copy(p.p); o.quaternion.copy(p.q); o.scale.copy(p.s); } };
    for (const w of wheels) go(w.children[0]); for (const b of man.mesh.skeleton.bones) go(b);
  }

  // Which style he is in: the one he has picked, or the one this body comes in.
  const idFor = (save) => { const w = save.wear || {}, q = K.STYLE[w.style | 0], b = K.CAR[w.car | 0], s = b && b.stock && b.stock.style; if (q && q.id) return q.id; return s ? (typeof s === 'string' ? s : (K.STYLE[s] || {}).id || '') : ''; };
  const watch = (scene) => { const was = scene.onBeforeRender; scene.onBeforeRender = function (r, sc, cam) { was.apply(this, arguments); frame(r, cam); }; };

  /* ---------- the colour of the rocket's fire, and what comes out with it ---------- */
  const rnd = (a, b) => a + Math.random() * (b - a), tint = new T.Color(), mixed = {}, wheel = Array.from({ length: 24 }, (_, i) => '#' + new T.Color().setHSL(i / 24, 0.95, 0.55).getHexString()), GREY = [0.74, 0.71, 0.67];
  let fire = null, glow = null, fuel = 0, demo = 0, dt_ = 0.016, travel = 0, flare = 0, quick = 0, spin = 0, wore = -1;
  const shade = (hex, k) => mixed[hex + k] || (mixed[hex + k] = (() => { tint.set(hex).convertLinearToSRGB(); return [tint.r + (GREY[0] - tint.r) * k, tint.g + (GREY[1] - tint.g) * k, tint.b + (GREY[2] - tint.b) * k]; })());      // the same colour, greyer: for smoke
  const fireHex = (i) => (fire.id === 'rainbow' ? wheel[Math.floor(spin * 24 + (i || 0) * 8) % 24] : fire.many ? fire.many[((i || 0) + Math.floor(clock2 * 9)) % fire.many.length] : fire.hex); let clock2 = 0;
  function flame(F, body, x, y, z, r, len, i) {
    if (!fire || !fire.id) { F.add(body, x, y, z, r, len, '#FF7A1F'); return; }
    if (fire.id === 'rainbow') { for (let k = 0; k < 3; k++) F.add(body, x, y, z, r * (1 - k * 0.22), len * (1.08 - k * 0.32), wheel[Math.floor(spin * 24 + i * 5 + k * 7) % 24]); return; }
    F.add(body, x, y, z, r * 1.08, len * 1.06, fireHex(i)); F.add(body, x, y, z, r * 0.66, len * 0.70, fire.core || fireHex(i + 1));
  }
  const THING = {      // which picture on the sheet, how many a second, how big, how it flies: up, gravity, drag, how fast it turns over; and its colours
    bubble: { f: 8, n: 60, s: [0.24, 0.72], up: [0.4, 3.2], g: -1.2, drag: 0.9, turn: 0.5, life: [1.0, 1.9], c: ['#FFFFFF', '#DDF6FF', '#FFE3F6', '#E6FFE9'] },
    confetti: { f: 9, n: 130, s: [0.24, 0.42], up: [1.5, 6.5], g: 7, drag: 0.9, turn: 9, life: [0.9, 1.6], c: ['#FF3B5C', '#FFC928', '#35D0FF', '#4BE36A', '#B45CFF', '#FF7BC8', '#FFFFFF'] },
    snow: { f: 10, n: 100, s: [0.22, 0.52], up: [0.5, 4], g: 1.4, drag: 0.9, turn: 1.6, life: [1.0, 1.9], c: ['#FFFFFF', '#E3F4FF', '#CBE8FF'] },
    star: { f: 11, n: 66, s: [0.26, 0.60], up: [0.5, 4.6], g: 1.5, drag: 0.9, turn: 3.2, life: [0.7, 1.4], c: ['#FFE36B', '#FFFFFF', '#FFC23A', '#CFA8FF'], lit: 1 },
    leaf: { f: 12, n: 84, s: [0.42, 0.74], up: [1.2, 5.2], g: 4, drag: 0.9, turn: 6, life: [1.0, 1.8], c: ['#FF5A1E', '#E02A14', '#FFB31E', '#FF8420', '#F6D23A', '#B8341A'] },
    note: { f: 13, n: 60, s: [0.62, 0.88], up: [1.2, 5], g: 4, drag: 0.9, turn: 5, life: [1.0, 1.8], c: ['#FFFFFF', '#F2FFF0', '#FFF6E0'] },
  };
  function burn(fx, p, v, still) {      // smoke, sparks, a glow, and whatever else is in the tank. False: he has the plain fire, so nothing is changed
    if (!fire || !fire.id) return false; const low = LS.lite, n = low || still ? 1 : 2, back = still ? 9 : 0, k = still ? 0.42 : 1;      // still: he is trying it on in the garage. Nothing is left behind there, so it is a tighter, quicker jet
    for (let i = 0; i < n; i++) fx.puff(p.x + rnd(-0.6, 0.6) * k, p.y + 0.3 * k, p.z + 1.6, rnd(-1.6, 1.6) * k, rnd(0.4, 2.6) * k, -v * 0.30 + (still ? rnd(6, 9) : 0), rnd(0.8, 1.4) * (still ? 0.62 : 1), still ? 0.5 : 1.0, still ? 2.3 : 4.6, shade(fire.smoke || fireHex(i), fire.smoke ? 0 : fire.id === 'rainbow' ? 0.06 : 0.30), (fire.id === 'rainbow' ? 0.46 : 0.36) * (still ? 0.62 : 1), 0, -0.4, 1);
    fx.puff(p.x + rnd(-0.4, 0.4) * k, p.y + rnd(0, 0.4) * k, p.z + 2.0, rnd(-1, 1) * k, rnd(-0.4, 1) * k, -v * 0.62 + (still ? rnd(9, 14) : 0), rnd(0.22, 0.42) * (still ? 0.8 : 1), still ? 0.85 : 1.7, still ? 0.2 : 0.5, shade(fireHex(0), 0), still ? 0.26 : 0.42, 1);
    fx.spark(p.x, p.y + 0.3 * k, p.z + 1.4, rnd(-5, 5) * k, rnd(-5, 5) * k, -v * 0.2 + rnd(4, 12), rnd(0.2, 0.5), fireHex(1));
    const q = THING[fire.thing]; if (!q) return true; fuel += Math.min(dt_, 0.05) * q.n * (low ? 0.5 : 1);
    for (; fuel >= 1; fuel--) { const s = rnd(q.s[0], q.s[1]), c = q.c[(Math.random() * q.c.length) | 0], o = fx.puff(p.x + rnd(-0.7, 0.7), p.y + rnd(-0.1, 0.6), p.z + rnd(1.0, 2.4), rnd(-3.4, 3.4), rnd(q.up[0], q.up[1]), -v * rnd(0.70, 0.96) + back, rnd(q.life[0], q.life[1]), s, s * (q.f === 8 ? 1.35 : 1), c, q.f === 8 ? 0.95 : 1, q.lit ? 1 : 2, q.g, q.drag); o.f = q.f; o.spin = rnd(-1, 1) * q.turn; }
    return true;
  }
  // The new pictures on the sheet of puffs: third row and fourth. White, so each can be any colour; the notes and bubbles bring some of their own.
  function sprites(x) {
    const at = (n, f) => { x.save(); x.translate((n % 4) * 128 + 64, Math.floor(n / 4) * 128 + 64); f(); x.restore(); }; x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    at(8, () => { const g = x.createRadialGradient(0, 0, 30, 0, 0, 56); g.addColorStop(0, 'rgba(200,235,255,.10)'); g.addColorStop(0.70, 'rgba(190,225,255,.22)'); g.addColorStop(0.86, 'rgba(255,190,240,.80)'); g.addColorStop(0.94, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(160,230,255,.55)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 56, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(-22, -26, 13, 8, -0.7, 0, 7); x.fill(); x.beginPath(); x.arc(24, 26, 5, 0, 7); x.fill(); });
    at(9, () => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-34, -50); x.quadraticCurveTo(4, -40, 30, -52); x.quadraticCurveTo(40, 0, 32, 50); x.quadraticCurveTo(0, 38, -32, 50); x.quadraticCurveTo(-22, 0, -34, -50); x.fill(); });
    at(10, () => { x.strokeStyle = '#fff'; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { x.save(); x.rotate((i / 6) * 6.2832); x.lineWidth = 10; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -52); x.stroke(); x.lineWidth = 7; for (const [a, b] of [[22, 13], [38, 11]]) { x.beginPath(); x.moveTo(-b, -a - b); x.lineTo(0, -a); x.lineTo(b, -a - b); x.stroke(); } x.restore(); } });
    at(11, () => { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832 - 1.5708, r = i % 2 ? 23 : 56; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = 8; x.strokeStyle = '#fff'; x.fill(); x.stroke(); });
    at(12, () => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -56); x.bezierCurveTo(16, -40, 14, -30, 36, -34); x.bezierCurveTo(30, -18, 52, -10, 50, 4); x.bezierCurveTo(34, 4, 36, 24, 14, 26); x.lineTo(5, 28); x.lineTo(7, 56); x.lineTo(-3, 56); x.lineTo(-4, 28); x.bezierCurveTo(-36, 24, -34, 4, -50, 4); x.bezierCurveTo(-52, -10, -30, -18, -36, -34); x.bezierCurveTo(-14, -30, -16, -40, 0, -56); x.fill(); x.strokeStyle = '#8C8C8C'; x.lineWidth = 4; x.lineCap = 'round'; for (const [a, b] of [[0, -40], [30, -14], [-30, -14]]) { x.beginPath(); x.moveTo(0, 26); x.lineTo(a, b); x.stroke(); } });
    at(13, () => { x.fillStyle = '#5FA873'; x.fillRect(-58, -31, 116, 62); x.fillStyle = '#DDF2D8'; x.fillRect(-52, -25, 104, 50); x.fillStyle = '#5FA873'; x.beginPath(); x.ellipse(0, 0, 19, 22, 0, 0, 7); x.fill(); x.fillStyle = '#F6FFF2'; x.beginPath(); x.arc(-6, -5, 2.6, 0, 7); x.arc(6, -5, 2.6, 0, 7); x.fill(); x.strokeStyle = '#F6FFF2'; x.lineWidth = 3; x.beginPath(); x.arc(0, 2, 9, 0.35, 2.8); x.stroke(); x.fillStyle = '#4A8C5E'; for (const [a, b] of [[-42, -16], [34, -16], [-42, 8], [34, 8]]) x.fillRect(a, b, 9, 9); });
  }
  // The light under him. Nothing picked: it stays as it always was. Gives the least it should shine.
  const amber = new T.Color('#FF8A2B'), ice = new T.Color('#48E4FF'), lampC = new T.Color(), fireC = new T.Color(), own_ = new T.Color(); let bare = true, plain = ice;
  function under(m, k) {
    const mine = !bare, lit = k > 0.01 && fire && fire.id; if (!mine && !lit) { m.material.color.copy(plain); return 0; }
    lampC.copy(mine ? glowC() : plain); if (lit) lampC.lerp(fireC.set(fireHex(0)), Math.min(1, k * 1.5)); m.material.color.copy(lampC); return mine ? 0.42 + 0.10 * Math.sin(clock2 * 3.1) : 0;
  }
  const gc_ = new T.Color(), glowC = () => (glow && glow.id === 'rainbow' ? gc_.setHSL((clock2 * 0.16) % 1, 0.95, 0.58) : gc_.set(glow && glow.id ? glow.hex : OWN[lit_] || '#48E4FF')), shine = () => { glowC().convertLinearToSRGB(); G.uGlow.value.set(gc_.r, gc_.g, gc_.b); };
  // What he has picked. t: which parts are on the car.
  function wear(save, t) {
    const w = save.wear || {}, B = K.BOOST || [], g = (w.glow | 0), d = K.DECO[w.deco | 0]; fire = B[w.boost | 0] || null; glow = (K.GLOW || [])[g] || null; bare = !g && !(d && d.live) && worn_ !== 'neon'; const st = (K.CAR[w.car | 0] || K.CAR[0]).stock; plain = st && st.glow ? own_.set(st.glow) : t.wheels === 6 || t.fuel >= 3 ? ice : amber;      /* own_: a car with a light of its own under it */
    if (wore >= 0 && wore !== (w.boost | 0) && LS.game && LS.game.mode === 'home' && LS.game.ui && LS.game.ui.open) demo = w.boost | 0 ? 1.7 : 0; wore = w.boost | 0;
  }
  const trying = () => Math.min(1, demo * 4);      // trying one on in the garage: the rocket fires for a moment so he can see it
  function run_(dt, run, spot) {
    dt_ = dt; clock2 += dt; spin = (spin + dt * 2.6) % 1; const v = run ? run.v : 0, hot = Math.max(run && run.burn > 0 ? Math.min(1, run.burn * 5) : 0, trying()); flare += (hot - flare) * Math.min(1, dt * 9); travel = (travel + dt * (0.45 + Math.min(70, v) * 0.030 + flare * 1.5)) % 997;
    const L = G.uLive.value; L.y = travel; L.z = flare; quick += (Math.min(1, v / 55) - quick) * Math.min(1, dt * 4); L.w = quick; shine(); if (demo > 0) { demo -= dt; if (LS.game && LS.game.fx && spot) burn(LS.game.fx, spot(), 0, true); }
  }

  /* ---------- pictures for the cards in the garage ---------- */
  // The saloon in each style. It is taken in the real scene with everything but the light put out of sight, so the style is also ready to go on the car the moment he taps it.
  function portrait(id, paint, shell) {      // paint: a number off the list, or colours. shell: which car, or the saloon
    const { renderer: R, scene } = LS.game, k = R.getPixelRatio(), P = paint && paint.a ? paint : LS.PAINTS[paint | 0] || LS.PAINTS[0], N = CARD, HOLD = ['uPaint', 'uPaint2', 'uFinish', 'uBend', 'uFloor', 'uMuddy', 'uCv', 'uS0', 'uPix', 'uFog', 'uShine', 'uDecoOn', 'uPane', 'uAmp', 'uBolt', 'uCoat'], was = HOLD.map((q) => (U[q].value.clone ? U[q].value.clone() : U[q].value)), full = R.getSize(new T.Vector2());
    const g = new T.Group(), geo = LS.model(shell || 'shell_saloon'), m = new T.Mesh(geo, null), cam = new T.PerspectiveCamera(24, 1, 0.1, 60), wasOn = on, wasWorn = worn_, wasRoot = root; on = STY[id]; worn_ = id; const Q = kitOf(id), H = shapeOf(geo, true); m.material = Q.fill.panel; m.frustumCulled = false; g.add(m); H.hull.instanceCount = LS.lite ? 2 : on.hull.lay.length;
    for (const [q, mat] of [[H.hull, Q.hull], [H.lines, LS.lite || !H.lines.userData.n ? null : Q.line]]) if (mat) { const h = new T.Mesh(q, mat); h.frustumCulled = false; h.renderOrder = mat === Q.line ? 2 : 1; m.add(h); }
    U.uPaint.value.set(P.a); U.uPaint2.value.set(P.b); U.uFinish.value.set(0.4, P.m || 0, 0, 0); U.uShine.value.set(0, 0, 0, 0); U.uDecoOn.value = 0; U.uBolt.value.w = 0; U.uCoat.value = 0; U.uPane.value = 0; U.uAmp.value.set(0, 0); U.uBend.value = 0; U.uCv.value.set(0, 0); U.uS0.value = -1e6; U.uFloor.value = -50; U.uMuddy.value = 0; U.uFog.value = 0; U.uPix.value = 0.0024;
    const { lo, hi } = geo.userData, mid = new T.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2 + 0.05, (lo[2] + hi[2]) / 2), d = new T.Vector3(0.92, 0.46, -0.80).normalize(), c_ = new T.Vector3(), rt = new T.Vector3(), up = new T.Vector3(); let far = 9.6;
    for (let k = 0; k < 3; k++) {      // stand where it just fills the picture
      cam.position.copy(mid).addScaledVector(d, far); cam.lookAt(mid); cam.updateMatrixWorld(); if (k === 2) break; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < 8; i++) { c_.set((i & 1 ? hi : lo)[0], (i & 2 ? hi : lo)[1], (i & 4 ? hi : lo)[2]).project(cam); x0 = Math.min(x0, c_.x); x1 = Math.max(x1, c_.x); y0 = Math.min(y0, c_.y); y1 = Math.max(y1, c_.y); }
      const h = Math.tan(0.20944) * far; rt.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1); mid.addScaledVector(rt, (x0 + x1) / 2 * h).addScaledVector(up, (y0 + y1) / 2 * h); far *= Math.max(x1 - x0, y1 - y0) / 2 / 0.98;
    }
    const hid = scene.children.filter((c) => c.visible && !c.isLight), back = scene.background; for (const c of hid) c.visible = false; scene.background = null; scene.add(g); g.updateMatrixWorld(true); root = g; sitting = g; held = null;
    const shots = ['#000000', '#ffffff'].map((c) => { R.setClearColor(c, 1); R.setViewport(0, 0, N / k, N / k); R.setScissor(0, 0, N / k, N / k); R.setScissorTest(true); R.render(scene, cam); const x = LS.canvas(N, N, () => {}).getContext('2d', { willReadFrequently: true }); x.drawImage(R.domElement, 0, R.domElement.height - N, N, N, 0, 0, N, N); return x.getImageData(0, 0, N, N); });
    scene.remove(g); for (const c of hid) c.visible = true; scene.background = back; root = wasRoot; on = wasOn; worn_ = wasWorn; sitting = null; held = null; R.setScissorTest(false); R.setViewport(0, 0, full.x, full.y); R.setClearColor('#000', 1); HOLD.forEach((q, i) => { if (U[q].value && U[q].value.copy) U[q].value.copy(was[i]); else U[q].value = was[i]; });
    const A = shots[0].data, B = shots[1].data; for (let i = 0; i < A.length; i += 4) { const a = 255 - Math.max(0, Math.max(B[i] - A[i], B[i + 1] - A[i + 1], B[i + 2] - A[i + 2])), q = a > 0 ? 255 / a : 0; for (let e = 0; e < 3; e++) A[i + e] = Math.min(255, A[i + e] * q); A[i + 3] = a; } return LS.canvas(N, N, (x) => x.putImageData(shots[0], 0, 0));
  }
  function card(key) {
    const [kind, n, p] = key.split(':'), q = K.KIND[kind][+n]; if (kind === 'style') return portrait(q.id, +p);
    return LS.canvas(260, 176, (x, W, H) => {
      const dark = x.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.52); dark.addColorStop(0, 'rgba(12,9,14,.96)'); dark.addColorStop(0.72, 'rgba(12,9,14,.86)'); dark.addColorStop(1, 'rgba(12,9,14,0)'); x.fillStyle = dark; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
      if (kind === 'glow') {      // a tube of light, and what it throws on the ground
        const g = x.createLinearGradient(44, 0, W - 44, 0); if (q.id === 'rainbow') for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, wheel[(i * 2) % 24]); else { g.addColorStop(0, q.hex); g.addColorStop(1, q.hex); }
        x.strokeStyle = x.fillStyle = g; for (const [w, a] of [[62, 0.10], [44, 0.14], [28, 0.24], [16, 0.55]]) { x.globalAlpha = a; x.lineWidth = w; x.beginPath(); x.moveTo(62, 74); x.lineTo(W - 62, 74); x.stroke(); } x.globalAlpha = 0.95; x.lineWidth = 6; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(62, 74); x.lineTo(W - 62, 74); x.stroke();
        x.strokeStyle = g; for (const [w, a] of [[34, 0.10], [18, 0.16], [8, 0.20]]) { x.globalAlpha = a; x.lineWidth = w; x.beginPath(); x.moveTo(74, 134); x.lineTo(W - 74, 134); x.stroke(); } return;
      }
      const R = rng(5), many = q.id === 'rainbow' ? [0, 5, 10, 14, 18].map((i) => wheel[i]) : q.many || [q.hex || '#FF7A1F'], T_ = THING[q.thing], soft = (a, b, r, c, k) => { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = k; x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
      for (let i = 0; i < 7; i++) soft(150 + i * 12, 88 + (R() - 0.5) * 34, 26 + i * 3, many[i % many.length], 0.30); const lick = (L, h, c, a, dy) => { const g = x.createLinearGradient(40, 0, 40 + L, 0); g.addColorStop(0, c); g.addColorStop(0.45, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a; x.fillStyle = g; x.beginPath(); x.moveTo(40, 88 + dy - h * 0.7); x.bezierCurveTo(40 + L * 0.25, 88 + dy - h * 1.25, 40 + L * 0.6, 88 + dy - h * 0.4, 40 + L, 88 + dy); x.bezierCurveTo(40 + L * 0.6, 88 + dy + h * 0.4, 40 + L * 0.25, 88 + dy + h * 1.25, 40, 88 + dy + h * 0.7); x.closePath(); x.fill(); };
      many.forEach((c, i) => lick(190 - (many.length > 1 ? 8 : 0), many.length > 1 ? 15 : 34, c, 0.95, many.length > 1 ? (i - (many.length - 1) / 2) * 13 : 0)); lick(118, 19, q.core || (many.length > 1 ? '#FFFFFF' : '#FFD9A0'), many.length > 1 ? 0.35 : 0.9, 0); lick(64, 10, '#FFFFFF', 0.95, 0);
      if (T_) { x.globalCompositeOperation = 'source-over'; const im = LS.puffs().image; for (let i = 0; i < 11; i++) { const s = 34 + R() * 26, a = 74 + ((i + R() * 0.7) / 11) * 158, b = 30 + R() * 116, t = LS.canvas(128, 128, (y) => { y.drawImage(im, (T_.f % 4) * 128, Math.floor(T_.f / 4) * 128, 128, 128, 0, 0, 128, 128); y.globalCompositeOperation = 'multiply'; y.fillStyle = T_.c[i % T_.c.length]; y.fillRect(0, 0, 128, 128); y.globalCompositeOperation = 'destination-in'; y.drawImage(im, (T_.f % 4) * 128, Math.floor(T_.f / 4) * 128, 128, 128, 0, 0, 128, 128); }); x.save(); x.globalAlpha = 1; x.translate(a, b); x.rotate(q.thing === 'bubble' ? 0 : R() * 6.28); x.drawImage(t, -s / 2, -s / 2, s, s); x.restore(); } }
    });
  }

  LS.Styles = { shapeOf, dress, frame, step, live, flame, burn, sprites, under, wear, trying, card, portrait, run: run_, LIVE: KINDS, idFor, watch, G, STY, get on() { return on; } };
})();
