/* Long Shot 2: the kitchen. His own one, twenty times too big: along the worktop, over the Christmas table,
   down the beanbag and out of the back door. One metre here is five centimetres there. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, { HOME, clamp, lerp, rng } = Sim, V3 = T.Vector3;
  const TOP = HOME.top, TAB = HOME.table, WALL = 46, CEIL = 52, BACK = -46, END = HOME.end, PI = Math.PI;

  /* ---------- many models made into one, so a whole stretch of the room is drawn in one go ---------- */
  function merge(list) {
    let V = 0, I = 0; for (const { g } of list) { V += g.attributes.position.count; I += g.index.count; }
    const p = new Float32Array(V * 3), n = new Int8Array(V * 4), c = new Uint8Array(V * 4), m = new Uint8Array(V * 4), ix = new Uint32Array(I), N3 = new T.Matrix3(); let v0 = 0, i0 = 0;
    for (const { g, m: M } of list) {
      const a = g.attributes, P = a.position.array, E = M.elements, K = N3.getNormalMatrix(M).elements, N = a.aN.array, C = a.aC.array, Q = a.aM.array, nk = N instanceof Int8Array ? 1 / 127 : 1, ck = C instanceof Uint8Array ? 1 : 255, qk = Q instanceof Uint8Array ? 1 : 255, turn = Math.abs(E[2]) > Math.abs(E[0]), cnt = a.position.count;
      for (let i = 0; i < cnt; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], u = N[i * 4] * nk, v = N[i * 4 + 1] * nk, w = N[i * 4 + 2] * nk; let q = N[i * 4 + 3] * nk, nx = K[0] * u + K[3] * v + K[6] * w, ny = K[1] * u + K[4] * v + K[7] * w, nz = K[2] * u + K[5] * v + K[8] * w; const l = 127 / (Math.hypot(nx, ny, nz) || 1), o = v0 + i;
        p[o * 3] = E[0] * x + E[4] * y + E[8] * z + E[12]; p[o * 3 + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; p[o * 3 + 2] = E[2] * x + E[6] * y + E[10] * z + E[14];
        if (turn) { const k = Math.round(q * 3.175); if (k === 1) q = 0.945; else if (k === 3) q = 0.315; }      // the wood grain turns with it
        n[o * 4] = nx * l; n[o * 4 + 1] = ny * l; n[o * 4 + 2] = nz * l; n[o * 4 + 3] = q * 127; for (let k = 0; k < 4; k++) { c[o * 4 + k] = C[i * 4 + k] * ck; m[o * 4 + k] = Q[i * 4 + k] * qk; }
      }
      const X = g.index.array, flip = M.determinant() < 0; for (let i = 0; i < X.length; i += 3) { ix[i0 + i] = v0 + X[i]; ix[i0 + i + 1] = v0 + X[flip ? i + 2 : i + 1]; ix[i0 + i + 2] = v0 + X[flip ? i + 1 : i + 2]; }
      v0 += cnt; i0 += X.length;
    }
    const g = new T.BufferGeometry(), nor = new T.BufferAttribute(n, 4, true); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', nor); g.setAttribute('aN', nor); g.setAttribute('aC', new T.BufferAttribute(c, 4, true)); g.setAttribute('aM', new T.BufferAttribute(m, 4, true)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeBoundingSphere(); return g;
  }
  const NEAR = (s) => { s.fragmentShader = s.fragmentShader.replace('smoothstep(fogFar * 0.70, fogFar, fd_)', '0.0'); };      // indoors he can see all the way to the back door

  /* ---------- the big surfaces: worktop, cloth, boards, walls. One set of instructions, told which is which by a number ---------- */
  function surf(k, map, tile, tint, rough, more) {
    const m = new T.MeshStandardMaterial(Object.assign({ roughness: 1, metalness: 0 }, more));
    return LS.bend(m, 'home_surf', (s) => {
      Object.assign(s.uniforms, { uMap: { value: map }, uNoise: LS.U.uNoise, uK: { value: k }, uTile: { value: new T.Vector4(...tile, 0, 0).set(tile[0], tile[1], tile[2] || 0, tile[3] || 0) }, uTint: { value: new T.Color(tint || '#ffffff') }, uRough: { value: rough } }); NEAR(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vWN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vW, vWN; uniform sampler2D uMap, uNoise; uniform float uK, uRough; uniform vec4 uTile; uniform vec3 uTint; float gloss_;
          float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }`)
        .replace('#include <map_fragment>', `
          vec3 an_ = abs(vWN); bool up_ = an_.y > 0.5; vec2 q_ = up_ ? vW.xz : an_.x > 0.5 ? vW.zy : vW.xy; float s_ = -vW.z, ax_ = abs(vW.x);
          float n0 = texture2D(uNoise, q_ * 0.0131).r, n1 = texture2D(uNoise, q_ * 0.067 + 0.3).r, n2 = texture2D(uNoise, q_ * 0.45).g, n3 = texture2D(uNoise, q_ * 1.7 + 0.13).b;
          vec3 col = texture2D(uMap, (q_ - uTile.zw) / uTile.xy).rgb * uTint; gloss_ = uRough;
          if (uK < 0.5) {                      // worktop
            float tw = vW.x - (texture2D(uNoise, vec2(0.31, s_ * 0.0061)).r - 0.5) * 8.0, tr = smoothstep(0.62, 0.30, abs(abs(tw) - 1.15)) * smoothstep(0.38, 0.60, n1 * 0.6 + n2 * 0.4);
            float fl = up_ ? smoothstep(0.585, 0.70, n0 * 0.62 + n1 * 0.38) : 0.0, cr = smoothstep(0.71, 0.77, n3) * smoothstep(0.46, 0.60, n1), sc = smoothstep(0.66, 0.74, texture2D(uNoise, vec2(q_.x * 1.9 + q_.y * 0.07, q_.y * 0.035)).g);
            col *= 0.72 + 0.40 * n0; col = mix(col, col * 1.22, sc * 0.35); col = mix(col, vec3(0.150, 0.105, 0.070), tr * 0.50); col = mix(col, vec3(0.80, 0.76, 0.69) * (0.75 + 0.4 * n2), fl * 0.62); col = mix(col, vec3(0.20, 0.105, 0.040), cr * 0.85);
            vec2 id = floor(q_ / 13.0); float r_ = h2(id); if (up_ && r_ > 0.52) { vec2 c_ = (id + 0.25 + 0.5 * vec2(h2(id + 3.1), h2(id + 7.7))) * 13.0; float d_ = length(q_ - c_), ring = smoothstep(0.13, 0.05, abs(d_ - 0.92 - (n2 - 0.5) * 0.06)) * smoothstep(0.25, 0.5, n1 + 0.15) + 0.35 * smoothstep(0.9, 0.7, d_) * step(0.80, r_); col = mix(col, col * vec3(0.42, 0.26, 0.15), ring * 0.8); }
            float seam = up_ ? smoothstep(0.10, 0.05, abs(mod(s_ + 11.0, 36.0) - 18.0)) : 0.0; col *= 1.0 - 0.6 * seam; gloss_ = mix(uRough + (n1 - 0.5) * 0.30, 0.85, max(fl * 0.8, tr * 0.5));
          } else if (uK < 1.5) {               // tablecloth
            float gv = smoothstep(0.60, 0.70, n0 * 0.5 + n1 * 0.5), cr = smoothstep(0.71, 0.78, n3) * smoothstep(0.42, 0.62, n1), fold = up_ ? 1.0 : 0.62 + 0.38 * sin(q_.x * 1.15 + sin(q_.x * 0.37) * 2.0); col *= (0.70 + 0.50 * n0) * fold;
            float tw = vW.x - (texture2D(uNoise, vec2(0.31, s_ * 0.0061)).r - 0.5) * 8.0, tr = up_ ? smoothstep(0.62, 0.30, abs(abs(tw) - 1.15)) * smoothstep(0.40, 0.62, n1) : 0.0; col = mix(col, vec3(0.055, 0.028, 0.012), max(gv * 0.62, tr * 0.45)); col = mix(col, vec3(0.42, 0.27, 0.12), cr * 0.8); gloss_ = mix(0.95, 0.35, gv * smoothstep(0.72, 0.80, n0 * 0.5 + n1 * 0.5));
          } else if (uK < 2.5) {               // boards
            float l_ = dot(col, vec3(0.33)), under = smoothstep(21.0, 12.0, ax_) * smoothstep(262.0, 246.0, s_) * smoothstep(-26.0, -18.0, s_), wall = smoothstep(34.0, 46.0, ax_), md = smoothstep(0.54, 0.66, n0 * 0.45 + n1 * 0.55) * smoothstep(14.0, 5.0, ax_) * smoothstep(262.0, 280.0, s_);
            col = mix(col, l_ * vec3(1.05, 1.0, 0.93), 0.25); col *= (0.66 + 0.55 * n0) * (1.0 - 0.70 * under) * (1.0 - 0.45 * wall); col = mix(col, vec3(0.12, 0.080, 0.048), md * 0.6); col = mix(col, col * 0.55, smoothstep(0.66, 0.76, n3) * 0.35); gloss_ = mix(uRough + (n1 - 0.5) * 0.35, 0.95, md);
          } else if (uK < 3.5) {               // painted plaster
            col = uTint * (0.80 + 0.34 * n0) * (0.93 + 0.14 * n2); col = mix(col, col * vec3(0.66, 0.60, 0.52), smoothstep(8.0, 0.0, vW.y + (n1 - 0.5) * 9.0) * 0.55); col *= 1.0 - 0.34 * smoothstep(43.0, 52.0, vW.y); col = mix(col, col * vec3(0.72, 0.64, 0.52), smoothstep(0.64, 0.74, n0 * 0.6 + n1 * 0.4) * 0.6); gloss_ = 0.93;
          } else if (uK < 4.5) {               // brick
            col *= 0.66 + 0.60 * n0; col = mix(col, vec3(0.10, 0.09, 0.05), smoothstep(7.0, 0.0, vW.y + (n1 - 0.5) * 8.0) * 0.6); gloss_ = 0.95;
          } else if (uK < 5.5) {               // the beanbag
            col *= 0.72 + 0.45 * n0; col = mix(col, vec3(0.17, 0.115, 0.075), smoothstep(0.52, 0.68, n1) * smoothstep(9.0, 2.0, ax_) * 0.55); gloss_ = 1.0;
          } else if (uK < 6.5) {               // rug
            col *= 0.62 + 0.60 * n0; col = mix(col, vec3(0.13, 0.090, 0.058), smoothstep(0.55, 0.68, n1) * 0.55); gloss_ = 1.0;
          } else if (uK < 7.5) {               // outside
            vec3 b_ = texture2D(uMap, q_.yx / 23.7 + 0.37).rgb; col = mix(col, b_, 0.45) * (0.78 + 0.46 * n0); float tr = smoothstep(0.75, 0.35, abs(ax_ - 1.25)) * smoothstep(0.35, 0.6, n1); col *= 1.0 - 0.35 * tr; col = mix(col, vec3(0.21, 0.19, 0.17) * (0.7 + 0.6 * n2), smoothstep(13.0, 11.0, ax_ + (n1 - 0.5) * 3.0) * 0.75); gloss_ = 0.96;
          } else if (uK > 8.5) {               // the hob: black glass, fingermarks, something that boiled over
            col = uTint * (0.7 + 0.6 * n0) + vec3(0.030, 0.026, 0.020) * smoothstep(0.52, 0.70, n1) + vec3(0.10, 0.052, 0.018) * smoothstep(0.64, 0.70, n0 * 0.4 + n1 * 0.6); gloss_ = 0.10 + 0.40 * smoothstep(0.48, 0.70, n1);
          } else {                             // ceiling
            vec2 g_ = vec2(abs(abs(vW.x) - 12.0), abs(mod(s_ + 3.0, 26.0) - 13.0)); col = uTint * (0.80 + 0.24 * n0) * (0.80 + 0.55 * exp(-dot(g_, g_) * 0.05)); col = mix(col, col * vec3(0.82, 0.74, 0.60), smoothstep(0.58, 0.78, n0 * 0.8 + n1 * 0.2) * 0.45); gloss_ = 0.95;
          }
          if (up_ && uK < 6.5) { vec2 g_ = vec2(ax_ - 12.0, mod(s_ + 3.0, 26.0) - 13.0); col *= 0.80 + 0.46 * exp(-dot(g_, g_) * 0.012); }      // under each lamp
          diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gloss_, 0.08, 1.0);');
    });
  }

  LS.Kitchen = function (scene, o) {
    const low = o.low, root = new T.Group(), pics = LS.pics, R = rng(24), LAB = window.LABELS; root.visible = false; scene.add(root);
    const track = Sim.makeTrack({ seed: 3, st: Sim.stats({}), map: Sim.kitchen(1) }); track.ensure(END + 60); const H = (s) => track.height(s);
    const bag = (s, x) => H(s) * Math.sqrt(Math.max(0, 1 - Math.pow(clamp((Math.abs(x) - 10.2) / 5.3, 0, 1), 2.4)));
    const land = (s, x) => { const a = Math.abs(x); if (s < HOME.edge) return a <= HOME.half && s > -20 ? TOP : 0; if (s < HOME.tail) return a <= HOME.wide ? H(s) : 0; if (s < HOME.floor) return bag(s, x); return 0; };

    /* ----- the big surfaces ----- */
    const faces = {}, quad = (k, a, b, c, d, n) => { const f = (faces[k] = faces[k] || { p: [], n: [], i: [] }), v = f.p.length / 3; f.p.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) f.n.push(...n); f.i.push(v, v + 1, v + 2, v, v + 2, v + 3); };
    const flat = (k, x0, x1, s0, s1, y, y1) => { const q = y1 === undefined ? y : y1, L = Math.hypot(s1 - s0, q - y); quad(k, [x0, y, -s0], [x1, y, -s0], [x1, q, -s1], [x0, q, -s1], [0, (s1 - s0) / L, (q - y) / L]); };
    const side = (k, x, s0, s1, y0, y1, dir) => (dir > 0 ? quad(k, [x, y0, -s0], [x, y0, -s1], [x, y1, -s1], [x, y1, -s0], [1, 0, 0]) : quad(k, [x, y0, -s1], [x, y0, -s0], [x, y1, -s0], [x, y1, -s1], [-1, 0, 0]));
    const front = (k, s, x0, x1, y0, y1, dir) => (dir > 0 ? quad(k, [x0, y0, -s], [x1, y0, -s], [x1, y1, -s], [x0, y1, -s], [0, 0, 1]) : quad(k, [x1, y0, -s], [x0, y0, -s], [x0, y1, -s], [x1, y1, -s], [0, 0, -1]));
    // worktops
    flat('quartz', -HOME.half, HOME.half, -20, HOME.edge, TOP); for (const d of [-1, 1]) side('quartz', d * HOME.half, -20, HOME.edge, TOP - 1.1, TOP, d); front('quartz', HOME.edge, -HOME.half, HOME.half, TOP - 1.1, TOP, -1); front('quartz', -20, -HOME.half, HOME.half, TOP - 1.1, TOP, 1);
    flat('quartz', 33.4, WALL, -34, 72, TOP); side('quartz', 33.4, -34, 72, TOP - 1.1, TOP, -1); front('quartz', 72, 33.4, WALL, TOP - 1.1, TOP, -1);
    // the cloth, pulled up over the end of the worktop to make a way across
    flat('cloth', -HOME.wide, HOME.wide, HOME.cloth, HOME.tail, TAB); { const n = 10; for (let i = 0; i < n; i++) { const a = lerp(HOME.edge - 1.5, HOME.cloth, i / n), b = lerp(HOME.edge - 1.5, HOME.cloth, (i + 1) / n); flat('cloth', -11.4, 11.4, a, b, Math.max(H(a), a < HOME.edge ? TOP : 0) + 0.05, Math.max(H(b), b < HOME.edge ? TOP : 0) + 0.05); } }
    for (const d of [-1, 1]) side('cloth', d * HOME.wide, HOME.cloth, HOME.tail, 8.6, TAB, d); front('cloth', HOME.cloth, -HOME.wide, HOME.wide, 8.6, TAB, 1); front('cloth', HOME.tail, -HOME.wide, HOME.wide, 8.6, TAB, -1);
    // floor, rug, walls, ceiling
    flat('oak', -WALL, WALL, BACK, END + 1.4, 0); flat('rug', -17, 17, 290, 330, 0.04); quad('ceil', [-WALL, CEIL, -END], [WALL, CEIL, -END], [WALL, CEIL, -BACK], [-WALL, CEIL, -BACK], [0, -1, 0]);
    front('wall', BACK, -WALL, WALL, 0, CEIL, -1); side('wall', WALL, BACK, END, 0, CEIL, -1); side('wall', -WALL, BACK, END, 0, 17, 1); side('wall', -WALL, BACK, END, 47, CEIL, 1);
    const WIN = []; for (let k = 0; k * 30 + 6 < END - 4; k++) WIN.push(k * 30 - 2); { let a = BACK; for (const c of WIN) { side('wall', -WALL, a, c - 8, 17, 47, 1); a = c + 8; } side('wall', -WALL, a, END, 17, 47, 1); }
    const GAP = 15, HI = 44; front('wall', END, -WALL, -GAP, 0, CEIL, 1); front('wall', END, GAP, WALL, 0, CEIL, 1); front('wall', END, -GAP, GAP, HI, CEIL, 1);
    // the front of the house, seen from outside, and the yard it lets out into
    const OUT = END + 1.6; front('brickw', OUT, -90, -GAP - 0.6, 0, 74, -1); front('brickw', OUT, GAP + 0.6, 90, 0, 74, -1); front('brickw', OUT, -GAP - 0.6, GAP + 0.6, HI + 0.6, 74, -1); flat('dirt', -260, 260, OUT, 760, 0);
    // the beanbag
    { const f = (faces.knit = { p: [], n: [], i: [] }), NX = 24, NS = low ? 20 : 32, a = HOME.tail - 3, b = HOME.floor + 1.5, yy = (s, x) => (s < HOME.tail ? bag(HOME.tail, x) - 0.5 - (HOME.tail - s) * 0.4 : bag(s, x)); for (let r = 0; r <= NS; r++) for (let i = 0; i <= NX; i++) { const s = lerp(a, b, r / NS), x = lerp(-15.6, 15.6, i / NX), e = 0.25, dx = (yy(s, x + e) - yy(s, x - e)) / (2 * e), ds = (yy(s + e, x) - yy(s - e, x)) / (2 * e), l = 1 / Math.hypot(1, dx, ds); f.p.push(x, yy(s, x), -s); f.n.push(-dx * l, l, ds * l); } for (let r = 0; r < NS; r++) for (let i = 0; i < NX; i++) { const v = r * (NX + 1) + i; f.i.push(v, v + 1, v + NX + 2, v, v + NX + 2, v + NX + 1); } }
    const SURF = { quartz: [0, pics.quartz, [6, 6], '#ffffff', 0.34], cloth: [1, pics.cloth, [24, 24], '#ffffff', 0.95], oak: [2, pics.oak, [32, 48], '#ffffff', 0.48], wall: [3, pics.noise, [40, 40], '#6E6C6A', 0.93], brickw: [4, pics.brickw, [18, 12], '#ffffff', 0.95], knit: [5, pics.knit, [6, 6], '#ffffff', 1], rug: [6, pics.rug, [34, 40, -17, -330], '#ffffff', 1], dirt: [7, pics.dirt, [9, 9], '#ffffff', 0.96], ceil: [8, pics.noise, [40, 40], '#CFC8BC', 0.95] };
    for (const k in faces) { const f = faces[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(f.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(f.n, 3)); g.setIndex(f.i); const m = new T.Mesh(g, surf(...SURF[k])); m.receiveShadow = true; m.castShadow = k === 'knit' || k === 'quartz' || k === 'cloth'; root.add(m); }

    /* ----- everything standing about ----- */
    const EDGE = [22, 78, 150, 204, 256, 322], zones = EDGE.concat(0).map(() => []), zoneOf = (s) => { let i = 0; while (i < EDGE.length && s >= EDGE[i]) i++; return i; }, spots = [], lamps = [], Q = new T.Quaternion(), E = new T.Euler();
    const mx = (x, y, s, ry, k, rx, rz) => new T.Matrix4().compose(new V3(x, y, -s), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0, 'YXZ')), Array.isArray(k) ? new V3(...k) : new V3(k || 1, k || 1, k || 1));
    const add = (g, x, y, s, ry, k, rx, rz) => zones[zoneOf(s)].push({ g, m: mx(x, y, s, ry, k, rx, rz) });
    const blob = (x, y, s, w, l, ry) => spots.push([x, y, s, w, l, ry || 0]);
    // sh: how much wider than the thing itself the soft shadow under it is. 0 for things on the wall.
    const put = (n, x, y, s, ry, k, sh) => { if (!LS.has(n)) return; const g = LS.model(n), u = g.userData, q = Array.isArray(k) ? k[0] : k || 1; add(g, x, y, s, ry, k); if (sh !== 0) blob(x, y, s, (u.hi[0] - u.lo[0]) * Math.abs(q) * (sh || 1.7), (u.hi[2] - u.lo[2]) * Math.abs(q) * (sh || 1.7), ry); };
    const boxes = {}, box = (w, h, d, hex, rough, metal, glow, kind) => { const k = [w, h, d, hex, glow].join(); return (boxes[k] = boxes[k] || LS.simple(new T.BoxGeometry(w, h, d), hex, rough, metal, glow, kind)); };
    const R90 = PI / 2, DARK = '#1F2226', WHITE = '#CFCAC0', white = (w, h, d) => box(w, h, d, WHITE, 0.5, 0);
    // behind him: the tall units, the ovens, the fridge
    add(box(92, 36, 12, DARK, 0.30, 0.1), 0, 18, -40, 0); for (let x = -46; x <= 46; x += 11.5) add(box(0.22, 34.5, 0.3, '#08090A', 0.9, 0), x + 1.6, 18, -33.95, 0); add(box(92, 1.4, 11, '#0C0D0F', 0.9, 0), 0, 0.7, -40, 0);
    put('ovens', -1.5, 13.5, -34, PI, 1, 0); put('fridge', 20, 0, -32.6, PI, 1, 1.3); put('hood', 0, 34, -9, 0, 1, 0);
    { const m = new T.Mesh(new T.BoxGeometry(15.4, 0.14, 15.6), surf(9, pics.noise, [40, 40], '#08090A', 0.12)); m.position.set(0, TOP + 0.05, 8.8); m.updateMatrixWorld(); m.geometry.applyMatrix4(m.matrixWorld); m.position.set(0, 0, 0); m.receiveShadow = true; root.add(m); }
    // under the worktops
    for (const [x, w, s0, s1] of [[0, 27, -19, HOME.edge - 1], [40.4, 12, -34, 71]]) for (let s = s0; s < s1; s += 12) { const l = Math.min(12, s1 - s); add(box(w, TOP - 1.1, l - 0.18, DARK, 0.32, 0.1), x, (TOP - 1.1) / 2, s + l / 2, 0); }
    add(box(8, 17, 54, DARK, 0.32, 0.1), 42, 40.5, -7, 0); add(box(8, 17, 30, DARK, 0.32, 0.1), 42, 40.5, 57, 0);
    { const n = ['airfry', 'toaster', 'turkey', 'canister', 'canister2', 'kettle', 'roundboard', 'knives', 'roll', 'iron', 'cups', 'vase', 'poinsettia'], at = [-26, -14, 0, 12, 15.4, 23, 34, 43, 48, 56, 62, 66, 69]; n.forEach((m, i) => put(m, m === 'turkey' ? 39 : 40.4, TOP, at[i], m === 'turkey' ? 0 : -R90)); }
    // kerbs of wooden spoons and rolling pins, so he can feel where the edge is
    for (let s = 9, i = 0; s < HOME.edge - 5; s += 10.3, i++) for (const d of [-1, 1]) { const spoon = (i + (d > 0 ? 1 : 0)) % 3 !== 2; put(spoon ? 'woodspoon' : 'rollpin', d * (10.95 + R() * 0.25), TOP, s, (R() - 0.5) * 0.07 + (R() < 0.5 ? PI : 0), 1, 1.4); }
    // the right-hand edge of the worktop, then the left
    for (const [n, x, s, ry, k] of [['mill2', 13.3, 5, 0], ['poinsettia', 13.9, 16, 0.4, 0.92], ['selection', 13.4, 28, R90 + 0.08], ['roll', 13.6, 36, 0], ['canister', 13.3, 42, 0], ['canister2', 13.5, 45.6, 0], ['toaster', 13.5, 56, -R90, 0.92], ['cups', 13.2, 65, 0], ['keys', 13.2, 73, 0.6], ['vase', 13.6, 82, 0], ['wineb', 12.9, 90, 0], ['wineb', 14.4, 91.6, 1], ['wineb', 13.3, 93.6, 2], ['lantern', 13.4, 101, 0, 1.3], ['knives', 13.4, 110, -0.6], ['gonk2', 13.6, 119, -0.9], ['mug', 13.2, 126, 2.2], ['mug2', 14.3, 128.6, 4], ['kettle', 13.4, 137, -0.7], ['coneg', 13.2, 146, 0, 1.2],
      ['kettle', -13.6, 6, 0.9], ['cups', -13.2, 14, 0], ['mug', -13.7, 19, 5.5], ['pump', -13.4, 25, 0.8], ['wul', -13.2, 28.4, 0.6], ['tap', -14.6, 38, 0], ['towel', -13.6, 52, R90, 0.9], ['robin', -13.2, 60, 0.8, 1.2], ['reindeer', -13.2, 66, 0.9, 1.3], ['mill', -13.2, 73, 0], ['iron', -13.4, 82, 0.3], ['selection', -13.4, 93, R90 - 0.1], ['mintg', -13.5, 103, 0.7, 1.1], ['giftbk', -13.4, 110, 0.4, 1.3], ['vase', -13.6, 118, 0], ['wineb', -13.2, 126, 0], ['roundboard', -14.2, 135, 0, 0.78], ['gonk1', -13.5, 146, 0.8]]) put(n, x, TOP, s, ry, k);
    { const g = '#8E9296'; add(box(4.4, 0.10, 17, g, 0.35, 0.9), -12.9, TOP + 0.05, 38, 0); add(box(3.7, 0.12, 15.6, '#14161A', 0.55, 0.4), -12.9, TOP + 0.07, 38, 0); }      // the sink
    for (const s of [62, 80, 98, 116]) { put('stool', 21, 0, s, -R90 + (R() - 0.5) * 0.5, 1, 1.5); if (s < 110) put('stool', -21, 0, s + 6, R90 + (R() - 0.5) * 0.5, 1, 1.5); }
    // the wall on his right
    put('chimney', WALL, 0, 98, -R90, 1, 0); put('cdoor', WALL, 0, 128, -R90, 1, 0); put('ddoors', WALL, 0, 158, -R90, 1, 0); put('sideboard', WALL, 0, 203, -R90, 1, 1.2); put('mirror', WALL, 36, 203, -R90, 1, 0); put('radiator', WALL, 4, 232, -R90, 1, 0); put('radiator', WALL, 4, 262, -R90, 1, 0); put('chairb', 38, 0, 180, -R90, 1, 1.3);
    // the windows on his left, and what is on the sills
    const SILL = [['kettle', 'cups'], ['zebra', 'gonk3'], ['plytree', 'coneg'], ['gonk1', 'gonk2'], ['robin', 'lantern'], ['plytree', 'gonk3'], ['zebra', 'coneg'], ['mintg', 'vase'], ['gonk2', 'reindeer'], ['plytree', 'gonk1'], ['lantern', 'coneg'], ['zebra', 'robin']];
    WIN.forEach((c, i) => {
      add(white(3.6, 0.8, 18.4), -45.0, 16.6, c, 0); for (const d of [-1, 1]) add(white(2.6, 30, 0.7), -46.9, 32, c + d * 8, 0); add(white(2.6, 0.7, 16.6), -46.9, 47, c, 0); add(white(0.7, 30, 0.7), -47.4, 32, c, 0); add(white(0.6, 0.7, 16), -47.4, 32.5, c, 0); add(white(0.6, 0.6, 16), -47.4, 19.4, c, 0);
      add(box(0.8, 4.4 + (i % 3) * 1.6, 16.4, '#4A4A4C', 0.9, 0), -45.5, 47 - (4.4 + (i % 3) * 1.6) / 2, c, 0); const [a, b] = SILL[i % SILL.length]; put(a, -44.6, 17, c - 4, R90 - 0.2, a === 'zebra' ? 1.15 : 1.35, 0); put(b, -44.6, 17, c + 4.4, R90 + 0.3, 1.35, 0);
      if (i % 2 === 0) put('radiator', -WALL, 4, c + 15, R90, 1, 0); else add(box(0.5, 9.6, 12, '#17181A', 0.5, 0), -45.8, 31, c + 15, 0);
    });
    put('lily', -37, 0, 44, 0.5, 1, 1.3); put('lily', -37, 0, 164, 2.2, 1, 1.3); put('wbin', 38, 0, 84, -R90, 0.6, 1.4);
    for (const d of [-1, 1]) add(white(0.7, 3, END - BACK), d * (WALL - 0.3), 1.5, (END + BACK) / 2, 0);
    // the Christmas table
    for (const x of [-14.5, 14.5]) for (const s of [HOME.cloth + 3, (HOME.cloth + HOME.tail) / 2, HOME.tail - 3]) add(box(2, 14, 2, '#17130F', 0.6, 0), x, 7, s, 0);
    for (let i = 0; i < 5; i++) for (const d of [-1, 1]) { const s = 166 + i * 18.6; put('setting', d * 14.5, TAB, s, -d * R90, 1, 1.15); put('chair', d * 25.2, 0, s + (R() - 0.5) * 2, -d * R90 + (R() - 0.5) * 0.24, 1, 1.4); if (i < 4) { put('candle', d * 13.6, TAB, s + 9.3, R() * 6, 0.92); lamps.push([d * 13.6, TAB + 11.3, s + 9.3, 3.2, 0]); } }
    for (let s = 160, i = 0; s < HOME.tail - 3; s += 8.7, i++) for (const d of [-1, 1]) put('garland', d * 10.75, TAB, s, (d > 0 ? 0 : PI) + (R() - 0.5) * 0.06, [0.82, 0.9, 1], 1.3);
    for (const s of [180, 204, 228]) { add(box(0.16, 14, 0.16, '#0C0C0C', 0.6, 0), 0, 45, s, 0); add(LS.simple(new T.CylinderGeometry(0.8, 4.2, 3.4, 20, 1, true), '#141414', 0.45, 0.3), 0, 37.4, s, 0); add(LS.simple(new T.SphereGeometry(1.2, 14, 10), '#FFE2B0', 0.5, 0, 1), 0, 36, s, 0); lamps.push([0, 35.8, s, 11, 1]); }
    // the far end: the tree, the presents, the telly, the way out
    put('tree', 30.5, 0, 326, 0.3, 1, 1.3); for (const [n, x, s, ry, k] of [['bigbox', 17.8, 308, 0.25], ['gift1', 14.6, 298, 0.5, 1.5], ['gift2', 19.5, 296.5, 1.1, 1.7], ['giftbk', 14.4, 317, 0.2, 2], ['gift2', 15.2, 332, 0.4, 2], ['gift1', 19.2, 337, 1.2, 1.8], ['giftbk', 21, 319, 0.9, 1.7], ['gonk1', 17.8, 351, -0.35, 2.7], ['gonk2', -18, 351, 0.35, 2.7], ['gonk3', -22.5, 347, 0.6, 2.2], ['wineb', -14.8, 300, 0, 1], ['reindeer', -15, 316, 0.8, 2.6], ['chairb', -30, 296, 0.9, 1]]) put(n, x, 0, s, ry, k, 1.5);
    add(box(40, 8, 9, DARK, 0.25, 0.1), -30.5, 4, 352, 0.18); blob(-30.5, 0, 352, 56, 20, 0.18); put('tv', -30.5, 8, 353, 0.18, 0.8, 0); put('radiator', WALL, 4, 292, -R90, 1, 0); put('rail', 0, 0, END - 0.1, 0, 1, 0); put('curtain', -21.6, 0, END - 0.4, 0, 1, 1.1); put('curtain', 21.6, 0, END - 0.4, 0, [-1, 1, 1], 1.1);
    for (const d of [-1, 1]) {
      add(white(0.9, HI, 1.9), d * (GAP + 0.1), HI / 2, END + 0.8, 0); add(LS.model('woodspoon'), d * 8.3, 5.7, END, 0, [1.2, 1.2, 1.32], -R90); blob(d * 8.3, 0, END, 3, 3);
      const L = new T.Matrix4().makeTranslation(d * (GAP + 0.4), 0, -(END + 1.7)).multiply(new T.Matrix4().makeRotationY(d * 1.9)), leaf = (g, x, y) => zones[zoneOf(END)].push({ g, m: L.clone().multiply(new T.Matrix4().makeTranslation(-d * x, y, 0)) }); leaf(white(1.3, 43, 0.8), 0.7, 21.7); leaf(white(1.3, 43, 0.8), 13.7, 21.7); for (const y of [1.2, 14.6, 28.4, 42.4]) leaf(white(12, y < 2 ? 2.4 : 1.2, 0.7), 7.2, y); leaf(box(0.4, 2.6, 0.9, '#B08A3C', 0.35, 0.9), 13.2, 20);
    }
    add(white(31, 1, 1.9), 0, HI + 0.2, END + 0.8, 0); add(box(30, 0.5, 4, '#8E8A82', 0.9, 0), 0, 0.02, END + 2, 0);
    // round the back: bins, a drainpipe, upstairs windows with the lights on
    put('wbin', 27, 0, 372, PI + 0.2, 1, 1.4); put('wbin2', 41, 0, 371, PI - 0.15, 1, 1.4); put('bigbox', -30, 0, 372, 0.3, 0.9, 1.5); add(LS.simple(new T.CylinderGeometry(0.7, 0.7, 74, 10), '#1C1D1F', 0.5, 0), 54, 37, OUT + 0.9, 0); add(box(184, 3, 3, '#26272A', 0.6, 0), 0, 74, OUT + 1, 0);
    for (const x of [-44, 0, 44]) { add(white(17, 15, 0.8), x, 61, OUT + 0.2, 0); add(box(15, 13, 0.5, '#FFD9A0', 0.5, 0, 0.62), x, 61, OUT + 0.6, 0); add(white(0.8, 13, 0.8), x, 61, OUT + 0.8, 0); add(white(15, 0.8, 0.8), x, 61, OUT + 0.8, 0); }
    for (const x of [-46, 46]) { add(white(17, 20, 0.8), x * 1.0, 26, OUT + 0.2, 0); add(box(15, 18, 0.5, '#E8B878', 0.4, 0, 0.35), x, 26, OUT + 0.6, 0); add(white(0.8, 18, 0.8), x, 26, OUT + 0.8, 0); add(white(20, 1, 2), x, 15.6, OUT + 0.9, 0); }
    for (let k = 0; k < 26; k++) for (const d of [-1, 1]) { const h = 15 + R() * 1.6; add(box(5.6, 16, 0.7, k % 3 ? '#5B4632' : '#4A3A2A', 0.95, 0, 0, 0.3), d * 74, h / 2, OUT + 4 + k * 6, R90 + (R() - 0.5) * 0.04, [1, h / 16, 1], 0, (R() - 0.5) * 0.03); }      // the fence
    // lamps in the ceiling
    for (let s = -30; s < END - 6; s += 26) for (const x of [-12, 12]) { add(LS.simple(new T.CylinderGeometry(1.25, 1.25, 0.3, 16), '#FFF0D2', 0.5, 0, 1), x, CEIL - 0.1, s + 13 - 3 + 0, 0); }

    const stuff = LS.toy(false, null, false, { key: 'home', edit: NEAR });
    for (const z of zones) { if (!z.length) continue; const m = new T.Mesh(merge(z), stuff); m.castShadow = m.receiveShadow = true; root.add(m); }

    /* ----- soft shadows under it all ----- */
    const B = [new V3(-0.5, 0, 0.5), new V3(0.5, 0, 0.5), new V3(0.5, 0, -0.5), new V3(-0.5, 0, -0.5)], shadowMat = LS.bend(new T.MeshBasicMaterial({ map: LS.dot(), color: '#0E0905', transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 'home_blob', NEAR);
    { const g = new T.BufferGeometry(), p = [], u = [], ix = [], v = new V3(); spots.forEach(([x, y, s, w, l, ry], i) => { const M = mx(x, y + 0.035 + (i % 5) * 0.004, s, ry, [w, 1, l]); B.forEach((b, k) => { v.copy(b).applyMatrix4(M); p.push(v.x, v.y, v.z); u.push(k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0); }); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); const m = new T.Mesh(g, shadowMat); m.renderOrder = 1; root.add(m); }
    const under = new T.PlaneGeometry(1, 1).rotateX(-R90), carSpot = new T.Mesh(under, shadowMat); carSpot.renderOrder = 2; root.add(carSpot);

    /* ----- paper, print and glass ----- */
    const labels = LS.bend(new T.MeshStandardMaterial({ map: pics.labels, roughness: 0.55 }), 'home_print', NEAR), rect = (n) => { const [x, y, w, h] = LAB[n]; return [x / 1024, 1 - (y + h) / 1024, w / 1024, h / 1024]; };
    const sheets = { p: [], n: [], u: [], i: [] }, sheet = (n, w, h, M, fit) => { const [u, v, du, dv] = rect(n), k = sheets.p.length / 3, q = new V3(), N = new V3(0, 0, 1).transformDirection(M); [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(([a, b]) => { q.set(a * w, b * h, 0).applyMatrix4(M); sheets.p.push(q.x, q.y, q.z); sheets.n.push(N.x, N.y, N.z); sheets.u.push(u + du * (a + 0.5) * (fit || 1), v + dv * (b + 0.5)); }); sheets.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const onFridge = (x, y) => mx(20 - x, y, -32.6 + 0.42, PI, 1, 0, (R() - 0.5) * 0.08); sheet('nanny', 4.9, 7, onFridge(-4.62, 29.5)); sheet('drawing', 6, 7, onFridge(-4.62, 20.5));
    for (const [x, s, ry] of [[13.4, 28, R90 + 0.08], [-13.4, 93, R90 - 0.1]]) sheet('selection', 6.4, 4.2, mx(x, TOP + 0.635, s, ry, 1, -R90), 0.99);
    sheet('mat', 15, 5.8, mx(0, 0.06, END - 5, 0, 1, -R90)); WIN.forEach((c, i) => { if (i % 2) sheet('frame', 10.6, 8.4, mx(-45.5, 31, c + 15, R90)); }); sheet('frame', 9, 7.2, mx(45.9, 34, 180, -R90)); sheet('frame', 9, 7.2, mx(45.9, 33, 247, -R90));
    { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(sheets.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(sheets.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(sheets.u, 2)); g.setIndex(sheets.i); const m = new T.Mesh(g, labels); m.receiveShadow = true; root.add(m); }
    // the oven clocks tell the right time
    const clock = LS.canvas(256, 78, () => {}), clockT = LS.tex(clock, { clamp: true }), clockM = LS.bend(new T.MeshBasicMaterial({ map: clockT, fog: false }), 'basic'); let told = ''; for (const x of [-6.05, 6.05]) { const m = new T.Mesh(new T.PlaneGeometry(5.6, 1.7), clockM); m.position.set(-1.5 - x, 13.5 + 18.1, 34 - 1.42); m.rotation.y = PI; root.add(m); }
    const tell = () => { const d = new Date(), t = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); if (t === told) return; told = t; const x = clock.getContext('2d'); x.fillStyle = '#050607'; x.fillRect(0, 0, 256, 78); x.font = '66px Stencil, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#7FF0C8'; x.fillText(t, 128, 43); clockT.needsUpdate = true; };
    // the hob glows when he pulls back
    const hob = new T.MeshBasicMaterial({ color: '#000000', fog: false, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, map: LS.tex(LS.canvas(256, 256, (x) => { x.translate(128, 128); x.lineCap = 'round'; for (let r = 24; r < 122; r += 17) { x.strokeStyle = 'rgba(255,255,255,.30)'; x.lineWidth = 13; x.beginPath(); x.arc(0, 0, r, 0.1, 6.1); x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(0, 0, r, 0.1, 6.1); x.stroke(); } }), { clamp: true }) });
    for (const [x, s, r] of [[-3.9, -12.6, 2.9], [3.9, -12.6, 2.2], [-3.9, -5, 2.2], [3.9, -5, 2.9]]) { const m = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2).rotateX(-R90), hob); m.position.set(x, TOP + 0.15, -s); m.renderOrder = 3; root.add(m); }

    /* ----- the sun coming in: long slants of dusty light ----- */
    { const p = [], u = [], ix = [], L = [1, -0.676, 0.405], far = 74; let v = 0; for (const c of WIN) for (const t of low ? [0] : [-4, 4]) { const s = c + t, hi = 46.5, lo = 17.5; for (const [d, y] of [[0, lo], [0, hi], [far, hi], [far, lo]]) { p.push(-WALL + d * L[0], y + d * L[1], -(s + d * L[2])); u.push(d / far, y === hi ? 1 : 0); } ix.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); const c = LS.canvas(256, 128, (x) => { const k = x.createLinearGradient(0, 0, 256, 0); k.addColorStop(0, '#fff'); k.addColorStop(0.5, '#777'); k.addColorStop(1, '#000'); x.fillStyle = k; x.fillRect(0, 0, 256, 128); x.globalCompositeOperation = 'multiply'; const q = x.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#000'); q.addColorStop(0.12, '#fff'); q.addColorStop(0.46, '#fff'); q.addColorStop(0.5, '#444'); q.addColorStop(0.54, '#fff'); q.addColorStop(0.88, '#fff'); q.addColorStop(1, '#000'); x.fillStyle = q; x.fillRect(0, 0, 256, 128); });
      const m = new T.Mesh(g, LS.bend(new T.MeshBasicMaterial({ map: LS.tex(c, { clamp: true }), color: '#FFD9A0', transparent: true, opacity: low ? 0.070 : 0.046, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), 'basic')); m.renderOrder = 4; root.add(m); }
    // candles, bulbs, the lights on the tree
    const treeAt = [30.5, 326]; for (let i = 0; i < (low ? 60 : 130); i++) { const h = 4 + Math.pow(R(), 1.25) * 36, r = 12.2 * (1 - h / 46) + 0.7, a = R() * 6.283; lamps.push([treeAt[0] + Math.cos(a) * r, h, treeAt[1] + Math.sin(a) * r, 1.5 + R() * 0.9, 2]); }
    const lg = new T.BufferGeometry(), sized = [[], [], []]; for (const l of lamps) sized[l[4]].push(l); const glow = sized.map((a, i) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a.flatMap(([x, y, s]) => [x, y, -s]), 3)); const m = new T.Points(g, new T.PointsMaterial({ map: LS.dot(), size: a[0][3], color: ['#FFB85A', '#FFDDA6', '#FFD98E'][i], transparent: true, opacity: [0.9, 0.55, 0.95][i], blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.renderOrder = 5; root.add(m); return m; }); lg.dispose();

    /* ----- wrappers for things in the road ----- */
    const shell = (parts) => { const p = [], n = [], u = [], ix = []; for (const f of parts) f(p, n, u, ix); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; };
    const round = (name, r, y0, y1, times, turn) => (p, n, u, ix) => { const [U0, V0, DU, DV] = rect(name), N = Math.round(24 / times); for (let t = 0; t < times; t++) { const v = p.length / 3; for (let i = 0; i <= N; i++) { const a = ((t + i / N) / times) * 2 * PI + (turn || 0), sn = Math.sin(a), cs = Math.cos(a); for (const [y, k] of [[y0, 0], [y1, 1]]) { p.push(sn * r, y, cs * r); n.push(sn, 0, cs); u.push(U0 + (DU * i) / N, V0 + DV * k); } if (i < N) { const q = v + i * 2; ix.push(q, q + 2, q + 3, q, q + 3, q + 1); } } } };
    const boxy = (name, w, d, y0, y1) => (p, n, u, ix) => { const [U0, V0, DU, DV] = rect(name); for (const [nx, nz, l] of [[0, 1, w], [1, 0, d], [0, -1, w], [-1, 0, d]]) { const v = p.length / 3, off = (nx ? w : d) / 2; for (const [a, b] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { p.push(nx * off + nz * a * l, lerp(y0, y1, b), nz * off - nx * a * l); n.push(nx, 0, nz); u.push(U0 + DU * (a + 0.5), V0 + DV * b); } ix.push(v, v + 1, v + 2, v, v + 2, v + 3); } };
    const WRAP = { can: shell([round('can', 0.672, 0.30, 2.52, 1)]), bottle: shell([round('bottle', 0.604, 0.35, 1.95, 2)]), mug: shell([round('mug', 0.806, 0.14, 1.76, 1)]), gift1: shell([boxy('stripe', 2.33, 1.83, 0.01, 1.47)]) }, glass = new T.MeshStandardMaterial({ color: '#DCEBF2', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.30, depthWrite: false }); LS.bend(glass, 'plain');
    const G = new T.Matrix4(), SZ = {}, SC = new T.Matrix4(); let hit = 0;

    return {
      root, land, show(on) { root.visible = on; if (on) tell(); },
      update(run, dt, cam) {
        const t = LS.U.uTime.value, pull = clamp(-run.s / Sim.PULL, 0, 1); hit += (pull - hit) * Math.min(1, dt * (pull > hit ? 7 : 1.6)); hob.color.setRGB(hit * 1.15, hit * hit * 0.17, hit * 0.015); tell();
        const g = land(run.s, run.x), h = Math.max(0, run.y - Sim.REST - g), k = 1 / (1 + h * 0.25); carSpot.visible = h < 14; carSpot.position.set(run.x, g + 0.055, -run.s); carSpot.rotation.set(Math.atan((H(run.s + 1) - H(run.s - 1)) / 2), run.yaw || 0, 0, 'XYZ'); carSpot.scale.set(5.4 * (0.55 + 0.45 * k), 1, 8.4 * (0.55 + 0.45 * k));
        glow[0].material.opacity = 0.72 + 0.16 * Math.sin(t * 9) + 0.12 * Math.sin(t * 23.7); glow[2].material.opacity = 0.78 + 0.2 * Math.sin(t * 2.1); void cam;
      },
      label(n, M, item) {
        if (!SZ[n]) { const u = LS.model(n).userData; SZ[n] = new T.Matrix4().makeScale((u.hi[0] - u.lo[0]) * 1.75, 1, (u.hi[2] - u.lo[2]) * 1.75).setPosition((u.hi[0] + u.lo[0]) / 2, 0.045, (u.hi[2] + u.lo[2]) / 2); } item('blob_', under, shadowMat).add(G.multiplyMatrices(M, SZ[n]));
        const w = n === 'mug2' ? null : WRAP[n]; if (w) item(n + '_wrap', w, labels).add(M); if (n === 'globe' && LS.has('globeg')) item('globeg', LS.model('globeg'), glass).add(M); void SC;
      },
      // What each thing does when he hits it. a: which side of him it was on. bit() throws one piece.
      smash(it, run, bit, a, v, y, g) {
        const r = Math.random, n = it.look || it.model, m = it.model, toss = (model, k, q) => bit(Object.assign({ model, x: it.x + (r() - 0.5) * 0.8, y: y + 0.3 + r() * 0.8, s: it.s + (r() - 0.5), vx: (r() - 0.35) * a * 10, vy: 4 + r() * 8, vs: v * (0.4 + r() * 0.6), w: (r() - 0.5) * 24, ry: r() * 6, ax: r(), az: r() - 0.5, r: 0.12, up: 0.45, drag: 0.6, k: k || 1, g }, q));
        if (m === 'cube') { for (let i = 0; i < 13; i++) toss('cubelet', 0.9 + r() * 0.3); return; }
        if (m === 'cracker') { const e = n === 'cracker2' ? 'crackerh2' : 'crackerh'; for (const d of [-1, 1]) toss(e, 1, { x: it.x + d * 1.3, vx: d * (5 + r() * 5), vy: 7 + r() * 4, w: d * (6 + r() * 6) }); toss('hat', 1, { vy: 12 + r() * 3, vx: a * 2, w: 5, life: 3.6 }); for (let i = 0; i < 9; i++) toss('cubelet', 0.45 + r() * 0.2, { vy: 7 + r() * 8 }); return; }
        if (m === 'bauble') { for (let i = 0; i < 9; i++) toss('cubelet', 0.5 + r() * 0.3); toss(n, 0.55, { vy: 8 }); return; }
        if (m === 'globe' || m === 'mug') { toss(n, 1, { vy: 6 + r() * 3, w: 6 + r() * 5 }); for (let i = 0; i < 5; i++) toss('splint', 0.4, {}); return; }
        if (m === 'sprout') { toss('sprout', 1, { vx: a * (3 + r() * 6), up: 0.6, r: 0.4, ax: 1 }); return; }
        const roll = m === 'can' || m === 'bottle' || m === 'pillar' || m === 'applex', soft = m === 'gonk' || m === 'pud';
        toss(n, 1, { x: it.x, s: it.s + 0.4, ry: (it.turn - 0.5) * 1.8, vx: a * (4 + r() * 5), vy: soft ? 9 + r() * 4 : 5 + r() * 4, vs: v * (soft ? 0.75 : 0.6) + 2, w: roll ? 8 + r() * 6 : 3 + r() * 5, ax: 1, ay: 0.4, az: a, r: roll ? 0.4 : 0.1, up: soft ? 0.72 : 0.4, drag: 0.68, life: 3.4 }); if (m === 'gift1' || m === 'gift2') for (let i = 0; i < 6; i++) toss('cubelet', 0.5);
      },
    };
  };
})();
