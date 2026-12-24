/* Long Shot 2: the rest of the house, what it looks like. The front hall, the living room, the back hallway and Jordan's room, twenty times too big.
   One metre here is five centimetres there. Where the road goes and what lies on it is in rooms_road.js. Nothing in here changes the kitchen. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, IN = Sim.INN, { clamp, lerp, rng, ease } = Sim, V3 = T.Vector3, PI = Math.PI, R90 = PI / 2, walk = IN.walk, { HALL, LOUNGE, BACK, DEN } = Sim.IN;

  /* ---------- fetched when he goes there, like the kitchen. LS.roomsOff, in look.js, says whether the map is there at all ---------- */
  const PACKS = ['home_models.js', 'home2_models.js', 'hall_models.js', 'hall_pics.js', 'lounge_models.js', 'lounge_pics.js', 'den_models.js', 'den_pics.js']; let coming = null;
  LS.loadRooms = () => coming || (coming = Promise.all(PACKS.map(LS.fetchFile)).then(() => LS.loadPics()).then(() => { LS.roomsReady = true; }).catch((e) => { coming = null; throw e; }));

  /* ---------- what each new thing sounds like when he hits it: one of the noises in sfx.js, and how high ---------- */
  LS.NOISE = { h_teds: ['gonk', 0.85], h_polar: ['gonk', 0.75], h_carousel: ['bauble', 0.8], h_guitar: ['china', 1.1], h_starl: ['glass', 0.85], h_drum: ['drum', 1.6], h_mini: ['clonk', 1.35], h_heart: ['clonk', 1.5], h_reader: ['china', 1.3], h_bead: ['bauble', 1.15], h_ginger: ['cracker', 0.9], h_bell: ['ting', 1.1],
    l_mouse: ['cube', 0.9], l_mouse2: ['cube', 0.9], l_crisps: ['rip', 1.2], l_tissue: ['box', 1.15], l_dartr: ['clonk', 1.3], l_dartb: ['clonk', 1.3], l_rem1: ['cube', 0.8], l_rem2: ['cube', 0.75], l_log: ['clonk', 0.65], l_mug3: ['china', 1], l_pen1: ['cube', 1.4], l_pen2: ['cube', 1.45], l_pen3: ['cube', 1.5], l_ball: ['paper', 1.3], l_coast: ['clonk', 1.4], l_crisp: ['rip', 1.6], l_cone: ['clonk', 1.25],
    j_bott1: ['glass', 1.1], j_bott2: ['glass', 1.2], j_bott3: ['glass', 0.95], j_bott4: ['glass', 1], j_spray: ['can', 1.1], j_spray2: ['can', 1.2], j_filter: ['cube', 0.7], j_cream: ['sprout', 0.9], j_mouse: ['cube', 0.9], j_can: ['can', 1], j_plate: ['drum', 1.3], j_dumb2: ['drum', 1.15], j_roll: ['gonk', 0.65], j_pouch: ['sand', 1.1], j_tree: ['clonk', 1.4], j_pick: ['cube', 1.7], j_pen: ['cube', 1.5], j_note2: ['paper', 1.5], j_scoop: ['cube', 1.2], j_cubie: ['cube', 1.1], j_gumc: ['gonk', 1.3] };

  /* ---------- the light in each place, on the end of the list in world.js. Lamps are extra: they are worked into the walls and the furniture below ---------- */
  const INDOORS = { cloud: 0.5, top: '#1A1410', mid: '#2A211A', env: 'home', tint: [1, 1, 1], sat: 1, grass: 0, wet: 0, line: 'garden', dust: '#B7A68B', mud: '#4A3524' };
  [{ fog: '#8E7358', haze: '#E8BE88', sun: '#FFD2A0', sunI: 2.5, sky: '#BDB6BE', gnd: '#7A5E45', amb: 1.05, envI: 0.44, rim: '#FFDDB0', fogK: 0.0016 },
    { fog: '#7E5F45', haze: '#F0B878', sun: '#FFC98E', sunI: 2.4, sky: '#B9AEB4', gnd: '#7A563A', amb: 1.0, envI: 0.42, rim: '#FFD2A0', fogK: 0.0014 },
    { fog: '#9A7F5E', haze: '#F2D09A', sun: '#FFDCAC', sunI: 2.7, sky: '#C8BFB4', gnd: '#86694A', amb: 1.1, envI: 0.45, rim: '#FFE2B8', fogK: 0.0016 },
    { fog: '#5C5148', haze: '#D8A86C', sun: '#FFCF9C', sunI: 2.2, sky: '#A9AAB8', gnd: '#6A5644', amb: 0.95, envI: 0.42, rim: '#FFD8A8', fogK: 0.0016 }].forEach((l, i) => { LS.LOOK[[HALL, LOUNGE, BACK, DEN][i]] = Object.assign({}, INDOORS, l); });      /* by their numbers: the far side of the moon may be on the list before them */

  /* ---------- lamplight ----------
     There is one real light in the game, the sun, and in here it stands in for whatever is on the ceiling. Every other lamp is worked out once, while he waits:
     how much of it lands on each corner of each thing. So a lamp costs nothing to draw. Fire and telly are kept apart, because they flicker. */
  const NEAR = (s) => { s.fragmentShader = s.fragmentShader.replace('smoothstep(fogFar * 0.70, fogFar, fd_)', '0.0'); };      // he can see to the far end of the room
  const FLICK = { uFire: { value: new T.Color('#FF7A2A') }, uTele: { value: new T.Color('#7FA8FF') } }, LAMP_V = 'attribute vec4 aL; attribute vec2 aF; varying vec3 vL; varying float vK; uniform vec3 uFire, uTele;', LAMP_B = 'vL = aL.rgb * aL.rgb * 4.0 + aF.x * aF.x * 4.0 * uFire + aF.y * aF.y * 4.0 * uTele; vK = aL.a;';
  const LIT = (s) => { Object.assign(s.uniforms, FLICK); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LAMP_V).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + LAMP_B); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying float vK;').replace('totalEmissiveRadiance = vC.rgb * vM.z * 3.2', 'totalEmissiveRadiance = base * vL * (0.25 + 0.75 * vC.a) + vC.rgb * vM.z * 3.2'); NEAR(s); };
  const shine = (L, x, y, z, nx, ny, nz, out) => {
    out[0] = out[1] = out[2] = out[3] = out[4] = 0;
    for (const l of L) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= l.r2) continue; const f = ((dx * nx + dy * ny + dz * nz) / (Math.sqrt(d2) + 1e-4)) * 0.78 + 0.22; if (f <= 0) continue; const e = 1 - d2 / l.r2, k = (l.k * f * e * e) / (1 + d2 / 110); if (l.kind) out[2 + l.kind] += k; else { out[0] += k * l.c.r; out[1] += k * l.c.g; out[2] += k * l.c.b; } }
    return out;
  };
  const byte = (v) => Math.round(255 * Math.sqrt(clamp(v / 4, 0, 1)));

  /* ---------- many models made into one, with the lamplight on them ---------- */
  function merge(list, lamps) {
    let V = 0, I = 0; for (const { g } of list) { V += g.attributes.position.count; I += g.index.count; }
    const p = new Float32Array(V * 3), n = new Int8Array(V * 4), c = new Uint8Array(V * 4), m = new Uint8Array(V * 4), l = new Uint8Array(V * 4), f = new Uint8Array(V * 2), ix = new Uint32Array(I), N3 = new T.Matrix3(), box = new T.Box3(), v = new V3(), out = [0, 0, 0, 0, 0]; let v0 = 0, i0 = 0;
    for (const { g, m: M } of list) {
      const a = g.attributes, P = a.position.array, E = M.elements, K = N3.getNormalMatrix(M).elements, N = a.aN.array, C = a.aC.array, Q = a.aM.array, nk = N instanceof Int8Array ? 1 / 127 : 1, ck = C instanceof Uint8Array ? 1 : 255, qk = Q instanceof Uint8Array ? 1 : 255, turn = Math.abs(E[2]) > Math.abs(E[0]), cnt = a.position.count;
      box.setFromBufferAttribute(a.position).applyMatrix4(M); const L = lamps.filter((q) => box.distanceToPoint(v.set(q.x, q.y, q.z)) < q.r);
      for (let i = 0; i < cnt; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], u = N[i * 4] * nk, w = N[i * 4 + 1] * nk, t = N[i * 4 + 2] * nk; let q = N[i * 4 + 3] * nk, nx = K[0] * u + K[3] * w + K[6] * t, ny = K[1] * u + K[4] * w + K[7] * t, nz = K[2] * u + K[5] * w + K[8] * t; const h = 1 / (Math.hypot(nx, ny, nz) || 1), k = v0 + i; nx *= h; ny *= h; nz *= h;
        const X = (p[k * 3] = E[0] * x + E[4] * y + E[8] * z + E[12]), Y = (p[k * 3 + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]), Z = (p[k * 3 + 2] = E[2] * x + E[6] * y + E[10] * z + E[14]);
        if (turn) { const g_ = Math.round(q * 3.175); if (g_ === 1) q = 0.945; else if (g_ === 3) q = 0.315; }      // the wood grain turns with it
        n[k * 4] = nx * 127; n[k * 4 + 1] = ny * 127; n[k * 4 + 2] = nz * 127; n[k * 4 + 3] = q * 127; for (let j = 0; j < 4; j++) { c[k * 4 + j] = C[i * 4 + j] * ck; m[k * 4 + j] = Q[i * 4 + j] * qk; }
        shine(L, X, Y, Z, nx, ny, nz, out); l[k * 4] = byte(out[0]); l[k * 4 + 1] = byte(out[1]); l[k * 4 + 2] = byte(out[2]); l[k * 4 + 3] = 255; f[k * 2] = byte(out[3]); f[k * 2 + 1] = byte(out[4]);
      }
      const X = g.index.array, flip = M.determinant() < 0; for (let i = 0; i < X.length; i += 3) { ix[i0 + i] = v0 + X[i]; ix[i0 + i + 1] = v0 + X[flip ? i + 2 : i + 1]; ix[i0 + i + 2] = v0 + X[flip ? i + 1 : i + 2]; }
      v0 += cnt; i0 += X.length;
    }
    const g = new T.BufferGeometry(), nor = new T.BufferAttribute(n, 4, true); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', nor); g.setAttribute('aN', nor); g.setAttribute('aC', new T.BufferAttribute(c, 4, true)); g.setAttribute('aM', new T.BufferAttribute(m, 4, true)); g.setAttribute('aL', new T.BufferAttribute(l, 4, true)); g.setAttribute('aF', new T.BufferAttribute(f, 2, true)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeBoundingSphere(); return g;
  }

  /* ---------- the big surfaces: boards, walls, table tops, rugs. One set of instructions, told which is which by a number ---------- */
  // way: 0 the picture is laid square with the house, 1 the same but turned a quarter, 2 along his road, 3 the same with its middle in the middle of the road.   k: 0 boards, 1 painted wall, 2 table top, 3 cloth, 4 brick, 5 ceiling, 6 painted wood
  function surf(k, map, tile, way, tint, rough) {
    const m = new T.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    return LS.bend(m, 'inn_surf', (s) => {
      Object.assign(s.uniforms, { uMap: { value: map }, uNoise: LS.U.uNoise, uK: { value: k }, uTile: { value: new T.Vector3(tile[0], tile[1], way) }, uTint: { value: new T.Color(tint || '#ffffff') }, uRough: { value: rough } }, FLICK); NEAR(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aR; varying vec2 vR; varying vec3 vW, vWN; ${LAMP_V}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvW = position; vWN = normal; vR = aR; ${LAMP_B}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec2 vR; varying vec3 vW, vWN, vL; varying float vK; uniform sampler2D uMap, uNoise; uniform float uK, uRough; uniform vec3 uTile, uTint; float gloss_; vec3 lit_ = vec3(0.0);`)
        .replace('#include <map_fragment>', `
          vec3 an_ = abs(vWN); bool up_ = an_.y > 0.5; vec2 q_ = up_ ? vW.xz : an_.x > an_.z ? vW.zy : vW.xy, p_ = uTile.z > 1.5 ? vR + vec2(uTile.z > 2.5 ? uTile.x * 0.5 : 0.0, 0.0) : uTile.z > 0.5 ? q_.yx : q_; float s_ = vR.y, ax_ = abs(vR.x);
          float n0 = texture2D(uNoise, q_ * 0.0131).r, n1 = texture2D(uNoise, q_ * 0.067 + 0.3).r, n2 = texture2D(uNoise, q_ * 0.45).g, n3 = texture2D(uNoise, q_ * 1.7 + 0.13).b;
          vec3 col = texture2D(uMap, p_ / uTile.xy).rgb * uTint; gloss_ = uRough;
          float tw = vR.x - (texture2D(uNoise, vec2(0.31, s_ * 0.0061)).r - 0.5) * 8.0, tr = up_ ? smoothstep(0.62, 0.30, abs(abs(tw) - 1.15)) * smoothstep(0.42, 0.62, n1 * 0.6 + n2 * 0.4) * smoothstep(14.0, 9.0, ax_) : 0.0;      // the way everybody takes, in dirt
          if (uK < 0.5) {                      // boards
            float md = up_ ? smoothstep(0.52, 0.68, n0 * 0.45 + n1 * 0.55) * smoothstep(14.0, 5.0, ax_) : 0.0; col *= 0.70 + 0.50 * n0; col = mix(col, vec3(0.12, 0.085, 0.055), max(md * 0.45, tr * 0.40)); col = mix(col, col * 0.55, smoothstep(0.66, 0.76, n3) * 0.35);
            float sc = smoothstep(0.66, 0.74, texture2D(uNoise, vec2(q_.x * 1.9 + q_.y * 0.07, q_.y * 0.035)).g); col = mix(col, col * 1.3, sc * 0.3); gloss_ = mix(uRough + (n1 - 0.5) * 0.35, 0.95, md);
          } else if (uK < 1.5) {               // painted wall: grubby at the bottom, marks at the height things get carried past it
            col = uTint * (0.82 + 0.30 * n0) * (0.94 + 0.12 * n2); col = mix(col, col * vec3(0.66, 0.60, 0.52), smoothstep(9.0, 0.0, vW.y + (n1 - 0.5) * 9.0) * 0.55); float sc = smoothstep(0.70, 0.77, texture2D(uNoise, vec2(q_.x * 0.045, q_.y * 0.9)).g) * smoothstep(24.0, 10.0, vW.y); col = mix(col, col * vec3(0.55, 0.50, 0.46), sc * 0.55);
            col = mix(col, col * vec3(0.74, 0.66, 0.54), smoothstep(0.64, 0.74, n0 * 0.6 + n1 * 0.4) * 0.5); gloss_ = 0.93;
          } else if (uK < 2.5) {               // table tops: scratches, rings, crumbs
            float fl = up_ ? smoothstep(0.585, 0.70, n0 * 0.62 + n1 * 0.38) : 0.0, sc = smoothstep(0.66, 0.74, texture2D(uNoise, vec2(q_.x * 1.9 + q_.y * 0.07, q_.y * 0.035)).g); col *= 0.74 + 0.42 * n0; col = mix(col, col * 1.25, sc * 0.35); col = mix(col, vec3(0.150, 0.105, 0.070), tr * 0.42); col = mix(col, vec3(0.62, 0.55, 0.46) * (0.75 + 0.4 * n2), fl * (0.05 + 0.24 * smoothstep(0.05, 0.30, dot(col, vec3(0.33))))); col = mix(col, col * 0.5, smoothstep(0.71, 0.77, n3) * smoothstep(0.46, 0.60, n1) * 0.7); gloss_ = mix(uRough + (n1 - 0.5) * 0.30, 0.85, fl * 0.7);
          } else if (uK < 3.5) {               // rugs, the throw, the duvet
            col *= 0.72 + 0.46 * n0; col = mix(col, vec3(0.13, 0.092, 0.062), max(smoothstep(0.58, 0.72, n1) * 0.34, tr * 0.42)); col = mix(col, vec3(0.16, 0.10, 0.05), smoothstep(0.72, 0.78, n3) * smoothstep(0.46, 0.62, n1) * 0.55); gloss_ = uRough;
          } else if (uK < 4.5) {               // brick, black where the smoke goes
            col *= 0.66 + 0.60 * n0; col = mix(col, vec3(0.05, 0.042, 0.036), smoothstep(26.0, 6.0, vW.y + (n1 - 0.5) * 12.0) * smoothstep(17.0, 9.0, abs(vW.z + 287.9)) * 0.72); gloss_ = 0.95;
          } else if (uK < 5.5) {               // ceiling
            col = uTint * (0.78 + 0.26 * n0); col = mix(col, col * vec3(0.82, 0.74, 0.60), smoothstep(0.58, 0.78, n0 * 0.8 + n1 * 0.2) * 0.45); gloss_ = 0.95;
          } else {                             // painted wood: skirting, door frames, window ledges
            col = uTint * (0.84 + 0.24 * n0); float ch = smoothstep(0.69, 0.75, n3) * smoothstep(0.44, 0.60, n1); col = mix(col, vec3(0.30, 0.21, 0.13), ch * 0.7); col = mix(col, col * vec3(0.62, 0.56, 0.48), smoothstep(2.2, 0.0, vW.y + (n1 - 0.5) * 2.0) * 0.6); gloss_ = 0.55;
          }
          diffuseColor.rgb = col * vK; vec3 lamp_ = col * vL * (0.45 + 0.55 * vK);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lamp_ + lit_;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gloss_, 0.08, 1.0);');
    });
  }

  LS.Rooms = function (scene, o) {
    const low = o.low, pics = LS.pics, R = rng(41), root = new T.Group(); root.visible = false; root.matrixAutoUpdate = false; scene.add(root);
    const track = Sim.makeTrack({ seed: 3, st: Sim.stats({}), map: Sim.house(1) }); track.ensure(IN.end + 80); const H = (s) => track.height(s), W4 = [0, 0, 0, 0], spot = (s, x) => { walk(s, W4); const c = Math.cos(W4[2]), n = Math.sin(W4[2]); return [W4[0] + c * x, W4[1] + n * x, c, n]; };
    // Each part of the house is a group of its own, so only what he can see is drawn. from, to: where on the road it can be seen from.
    const PARTS = { hall: [-99, 345], lounge: [110, 1050], tele: [560, 1050], back: [850, 1490], den: [1290, 9999] }, SHELL = { hall: [-99, 420], lounge: [40, 1080], tele: [285, 1100], back: [760, 1560], den: [1180, 9999] }, shells = {}, NEXT = { hall: ['hall', 'lounge'], lounge: ['hall', 'lounge', 'tele'], tele: ['lounge', 'tele', 'back'], back: ['tele', 'back', 'den'], den: ['back', 'den'] }, parts = {}; for (const k in PARTS) { parts[k] = new T.Group(); shells[k] = new T.Group(); root.add(parts[k], shells[k]); }

    /* ----- where the walls are: across is x, up and down the page is z, and he sets off towards minus z ----- */
    const CEIL = 52, DOORH = 41, W = { hall: [-19, 19, -306, 30], lounge: [-462, -21, -317.4, -229.9], tele: [-462, -372, -635, -317.4], back: [-915, -466, -622.6, -584.6], den: [-941.5, -831.5, -1000, -624.6], desk: [-1215, -941.5, -1000, -900] };
    const faces = {}, walls = { hall: [], lounge: [], tele: [], back: [], den: [] }, lights = { hall: [], lounge: [], tele: [], back: [], den: [] }, dim = [], bulbs = [[], [], []];
    // A flat piece, cut into squares small enough to carry the lamplight. A: a corner. U, V: its two sides. n: which way it faces. along: how far across his road and how far down it, if it is part of the road
    const sheet = (part, k, A, U_, V_, n, cell, along) => {
      const key = part + '|' + k, f = (faces[key] = faces[key] || { p: [], n: [], r: [], i: [] }), nu = Math.max(1, Math.round(Math.hypot(...U_) / cell)), nv = Math.max(1, Math.round(Math.hypot(...V_) / cell)), v = f.p.length / 3, d = (U_[1] * V_[2] - U_[2] * V_[1]) * n[0] + (U_[2] * V_[0] - U_[0] * V_[2]) * n[1] + (U_[0] * V_[1] - U_[1] * V_[0]) * n[2];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu, b = j / nv, q = [0, 1, 2].map((e) => A[e] + U_[e] * a + V_[e] * b); f.p.push(...q); f.n.push(...n); f.r.push(...(along ? along(q) : [99, 0])); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, e = a + nu + 1; if (d > 0) f.i.push(a, b, c, a, c, e); else f.i.push(a, c, b, a, e, c); }
    };
    const C1 = 5, floor = (p, k, X0, X1, Z0, Z1, y, c) => sheet(p, k, [X0, y, Z0], [X1 - X0, 0, 0], [0, 0, Z1 - Z0], [0, 1, 0], c || C1), ceil = (p, X0, X1, Z0, Z1, y) => sheet(p, 'ceil', [X0, y === undefined ? CEIL : y, Z0], [X1 - X0, 0, 0], [0, 0, Z1 - Z0], [0, -1, 0], 8);
    const wx = (p, k, X, Z0, Z1, y0, y1, dir) => sheet(p, k, [X, y0, Z0], [0, 0, Z1 - Z0], [0, y1 - y0, 0], [dir, 0, 0], 6), wz = (p, k, Z, X0, X1, y0, y1, dir) => sheet(p, k, [X0, y0, Z], [X1 - X0, 0, 0], [0, y1 - y0, 0], [0, 0, dir], 6);
    // A whole wall: paint, skirting board, and holes in it for doors and windows. holes: [from, to, bottom, top]
    const wall = (p, ax, F, a0, a1, dir, k, holes) => {
      const put = ax === 'x' ? wx : wz, cut = (holes || []).slice().sort((q, w) => q[0] - w[0]); let a = a0; walls[p].push([ax, F, a0, a1, cut]);
      const run = (b, c) => { if (c - b < 0.05) return; put(p, k, F, b, c, 0, CEIL, dir); put(p, 'white', F + dir * 0.6, b, c, 0, 3.6, dir); if (ax === 'x') sheet(p, 'white', [F, 3.6, b], [dir * 0.6, 0, 0], [0, 0, c - b], [0, 1, 0], 9); else sheet(p, 'white', [b, 3.6, F], [c - b, 0, 0], [0, 0, dir * 0.6], [0, 1, 0], 9); };
      for (const [b, c, y0, y1] of cut) { run(a, b); if (y0 > 0) { put(p, k, F, b, c, 0, y0, dir); put(p, 'white', F + dir * 0.6, b, c, 0, 3.6, dir); } if (y1 < CEIL) put(p, k, F, b, c, y1, CEIL, dir); a = c; } run(a, a1);
    };
    // Along his road, at the height of the road or anything else. y: a number, or what works it out from (along, across)
    const strip = (p, k, x0, x1, s0, s1, nx, ns, y) => {
      const key = p + '|' + k, f = (faces[key] = faces[key] || { p: [], n: [], r: [], i: [] }), v = f.p.length / 3, h = (s, x) => (typeof y === 'function' ? y(s, x) : y), e = 0.3;
      for (let j = 0; j <= ns; j++) for (let i = 0; i <= nx; i++) { const s = lerp(s0, s1, j / ns), x = lerp(x0, x1, i / nx), [X, Z, c, n] = spot(s, x), dx = (h(s, Math.min(x + e, Math.max(x0, x1))) - h(s, Math.max(x - e, Math.min(x0, x1)))) / (2 * e), ds = (h(Math.min(s + e, s1), x) - h(Math.max(s - e, s0), x)) / (2 * e), l = 1 / Math.hypot(1, dx, ds), a = -dx * l, b = ds * l; f.p.push(X, h(s, x), Z); f.r.push(x, s); f.n.push(a * c - b * n, l, a * n + b * c); }
      for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) { const a = v + j * (nx + 1) + i, b = a + 1, c = b + nx + 1, q = a + nx + 1; if (x1 > x0) f.i.push(a, b, c, a, c, q); else f.i.push(a, c, b, a, q, c); }
    };
    // An upright face along his road. dir: 1 faces right, -1 left. An upright face across it. dir: 1 faces him, -1 away
    const side = (p, k, x, s0, s1, y0, y1, dir, step) => { const f_ = (v, s) => (typeof v === 'function' ? v(s) : v), n = Math.max(1, Math.round((s1 - s0) / (step || 5))); for (let i = 0; i < n; i++) { const a = lerp(s0, s1, i / n), b = lerp(s0, s1, (i + 1) / n), A = spot(a, x), B = spot(b, x), N = [A[2] * dir, 0, A[3] * dir]; const key = p + '|' + k, f = (faces[key] = faces[key] || { p: [], n: [], r: [], i: [] }), v = f.p.length / 3; for (const [q, s, y] of [[A, a, f_(y0, a)], [B, b, f_(y0, b)], [B, b, f_(y1, b)], [A, a, f_(y1, a)]]) { f.p.push(q[0], y, q[1]); f.n.push(...N); f.r.push(99, s); } if (dir > 0) f.i.push(v, v + 1, v + 2, v, v + 2, v + 3); else f.i.push(v, v + 2, v + 1, v, v + 3, v + 2); } };
    const end = (p, k, s, x0, x1, y0, y1, dir) => { const A = spot(s, x0), B = spot(s, x1); sheet(p, k, [A[0], y0, A[1]], [B[0] - A[0], 0, B[1] - A[1]], [0, y1 - y0, 0], [-A[3] * dir, 0, A[2] * dir], 5); };

    // A curtain with folds in it, flat on a wall. a, b: from and to along the wall. d: which way the wall faces
    const drape = (p, k, ax, F, a, b, y0, y1, d) => {
      const key = p + '|' + k, f = (faces[key] = faces[key] || { p: [], n: [], r: [], i: [] }), v = f.p.length / 3, n = Math.max(6, Math.round((b - a) * 1.5)), m = 6, z = ax === 'z', same = z ? d > 0 : d < 0;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = lerp(a, b, i / n), o_ = d * (1.5 + Math.sin(u * 1.5) * 0.5 + Math.sin(u * 0.55 + 1) * 0.35), sl = Math.cos(u * 1.5) * 0.75 + Math.cos(u * 0.55 + 1) * 0.19, l = 1 / Math.hypot(1, sl), y = lerp(y0, y1, j / m); if (z) { f.p.push(u, y, F + o_); f.n.push(-sl * l, 0, d * l); } else { f.p.push(F + o_, y, u); f.n.push(d * l, 0, -sl * l); } f.r.push(99, 0); }
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = v + j * (n + 1) + i, w = q + 1, c = w + n + 1, e = q + n + 1; if (same) f.i.push(q, w, c, q, c, e); else f.i.push(q, c, w, q, e, c); }
    };

    /* ----- everything standing about ----- */
    const zones = {}, clean = [], spots = { hall: [], lounge: [], tele: [], back: [], den: [] }, solid = [], Q4 = new T.Quaternion(), E3 = new T.Euler(), V1 = new V3();
    const here = (X, y, Z, ry, k, rx, rz) => new T.Matrix4().compose(new V3(X, y, Z), Q4.setFromEuler(E3.set(rx || 0, ry || 0, rz || 0, 'YXZ')), Array.isArray(k) ? new V3(...k) : new V3(k || 1, k || 1, k || 1));
    const at = (s, x, y, ry, k, rx, rz) => { const [X, Z] = spot(s, x); return here(X, y, Z, (ry || 0) - W4[2], k, rx, rz); };      // turned with the road there: 0 faces him as he comes
    const drop = (p, g, M) => { const u = g.userData, S = V1.setFromMatrixScale(M), big = u.lo ? Math.max((u.hi[0] - u.lo[0]) * S.x, (u.hi[1] - u.lo[1]) * S.y, (u.hi[2] - u.lo[2]) * S.z) : 99, e = M.elements, key = `${p}|${big < 9.6 ? 'f' : 'b'}|${Math.floor((e[12] - e[14] + 4000) / 130)}`; (zones[key] = zones[key] || []).push({ g, m: M }); };
    // sh: how much wider than the thing itself the soft shadow under it is. 0 for things on the wall
    const stand = (p, n, M, sh) => { if (!LS.has(n)) return; const g = LS.model(n), u = g.userData; drop(p, g, M); if (sh !== 0) spots[p].push([M, (u.hi[0] - u.lo[0]) * (sh || 1.6), (u.hi[2] - u.lo[2]) * (sh || 1.6), (u.hi[0] + u.lo[0]) / 2, (u.hi[2] + u.lo[2]) / 2]); };
    const put = (p, n, s, x, y, ry, k, sh) => stand(p, n, at(s, x, y, ry, k), sh), putR = (p, n, X, y, Z, ry, k, sh) => stand(p, n, here(X, y, Z, ry, k), sh);
    const boxes = {}, box = (w, h, d, hex, rough, metal, glow, kind) => { const k = [w, h, d, hex, glow].join(); return (boxes[k] = boxes[k] || LS.simple(new T.BoxGeometry(w, h, d), hex, rough, metal, glow, kind)); };
    const block = (X0, X1, y0, y1, Z0, Z1) => solid.push([Math.min(X0, X1), Math.max(X0, X1), y0, y1, Math.min(Z0, Z1), Math.max(Z0, Z1)]), blockS = (s0, s1, x0, x1, y0, y1) => { const a = spot(s0, x0), b = spot(s1, x1); block(a[0], b[0], y0, y1, a[1], b[1]); };      // something the loose camera may not go through
    // A lamp. kind: 0 steady, 1 fire, 2 telly. bulb: how big the glow round it is, if it is to be seen
    const lamp = (p, X, y, Z, hex, k, r, kind, bulb) => { const l = { x: X, y, z: Z, c: new T.Color(hex), k, r, r2: r * r, kind: kind || 0 }; for (const q of Array.isArray(p) ? p : [p]) lights[q].push(l); if (bulb) bulbs[1].push([X, y, Z]); }, lampS = (p, s, x, y, hex, k, r, kind, bulb) => { const [X, Z] = spot(s, x); lamp(p, X, y, Z, hex, k, r, kind, bulb); };
    const WARM = '#FFC98A', AMBER = '#FFB45A', COLD = '#A8C8FF';
    const shade = (p, X, Z) => { drop(p, box(0.5, 2.4, 0.5, '#2A2622', 0.5, 0.4), here(X, CEIL - 1.2, Z)); drop(p, (boxes.drum = boxes.drum || LS.simple(new T.CylinderGeometry(4.6, 5.4, 4.8, 18), '#E6C993', 0.85, 0, 0.62)), here(X, CEIL - 4.6, Z)); drop(p, (boxes.rim = boxes.rim || LS.simple(new T.CylinderGeometry(5.5, 5.5, 0.35, 18), '#3A2C20', 0.6, 0, 0)), here(X, CEIL - 7.0, Z)); bulbs[1].push([X, CEIL - 7.4, Z]); }, shadeS = (p, s, x) => { const [X, Z] = spot(s, x); shade(p, X, Z); };
    const flats = [];      // pictures and screens: [picture, w, h, where, how bright]
    const frame = (p, pic, w, h, M, glow) => flats.push({ p, pic, w, h, M, glow });
    const on = (M, x, y, z, rx, ry) => M.clone().multiply(here(x, y, z, ry || 0, 1, rx || 0));      // a spot on something that is already standing somewhere
    const panes = [];      // daylight at a window: [part, corner, across, up]

    // A window: daylight, a ledge, the curtains either side. ax, F, d: which wall, where it is, which way it faces. on: something standing on the ledge
    const window_ = (p, ax, [a, b], F, d, on_) => {
      const c = (a + b) / 2, z = ax === 'z', ry = z ? (d > 0 ? 0 : PI) : d * R90, P = (u, y, off) => (z ? [u, y, F + d * off] : [F + d * off, y, u]), bar = (w, h, t, u, y, off, hex, r, m) => drop(p, z ? box(w, h, t, hex || '#CFCAC0', r || 0.5, m || 0) : box(t, h, w, hex || '#CFCAC0', r || 0.5, m || 0), here(...P(u, y, off))), k = z ? d : -d, hang = (u, w) => { const [X, y, Z] = P(u, 3.2, 3.4); putR(p, 'l_curt', X, y, Z, ry, w, 0); };
      panes.push([p, P(k > 0 ? a : b, 13, -1.4), z ? [k * (b - a), 0, 0] : [0, 0, k * (b - a)], 29]); for (const u of [a, c, b]) bar(0.9, 29, 1, u, 27.5, -0.6); bar(b - a, 0.9, 1, c, 31, -0.6); bar(b - a + 4, 1, 4.6, c, 12.5, 1.8); hang(c - k * (c - a + 3.5), 1); hang(c + k * (c - a + 3.5), [-1, 1, 1]); bar(b - a + 20, 0.8, 0.8, c, 43.6, 3, '#2A2622', 0.4, 0.6);
      if (on_) { const [X, y, Z] = P(c, 13, 2.2); putR(p, 'l_sill', X, y, Z, ry, 1, 0); } { const [X, y, Z] = P(c, 28, 7); lamp(p, X, y, Z, COLD, 2.4, 60); }
    };

    /* =================================================== the front hall ===================================================
       Grey walls, white woodwork, boards running the way he goes and the long runner down the middle of them, which is the road. */
    {
      const [X0, X1, Z0, Z1] = W.hall, p = 'hall'; floor(p, 'hboards', X0, X1, Z0, Z1, -0.05); ceil(p, X0, X1, Z0, Z1);
      strip(p, 'runner', -7, 7, -23 + (3 * 261) / 52, 238, 4, 49, 0.05); strip(p, 'hboards', -7, 7, -30, -7, 3, 5, 0); strip(p, 'hboards', -13, 13, 238, 312, 6, 24, 0); strip(p, 'hboards', -13, -7, -24, 238, 1, 40, 0.0); strip(p, 'hboards', 7, 13, -24, 238, 1, 40, 0.0);
      wall(p, 'x', X1, Z0, Z1, -1, 'grey'); wall(p, 'x', X0, Z0, Z1, 1, 'grey', [[Z0, -262, 0, DOORH]]); wall(p, 'z', Z0, X0, X1, 1, 'grey'); wall(p, 'z', Z1, X0, X1, -1, 'grey');
      // the front door, the dark window by it, the mat
      putR(p, 'h_door', 8.4, 0, Z1, PI, 1, 0); putR(p, 'h_side', -4.4, 0, Z1, PI, 1, 0); putR(p, 'l_curt', -13, 2.6, Z1 - 2.6, PI, 1, 0); for (const [s, y] of [[-13, 0.02], [-20.02, 0]]) put(p, 'h_mat', s, 3, y, 0, 1, 0); /* two, because pulled right back he sees 23 m behind the line. The tiles repeat every 3.51 m, so the back one, two repeats on and a hair lower, carries straight on from the front one with no edge between them. It must not be turned round: the tiles are lit from one side */ lamp(p, 8.4, 34, Z1 - 12, WARM, 2.2, 46); lamp(p, -4.4, 22, Z1 - 5, COLD, 1.1, 40);
      // left: tinsel pictures over a radiator, the giraffes, the wire deer, the sleigh
      for (const s of [34, 56]) put(p, 'h_tinsel', s, X0 + 0.05, 19, R90, 1, 0); { const g = box(1.5, 13, 34, '#C9C5BC', 0.5, 0.1); drop(p, g, at(45, X0 + 1.6, 8.6)); for (let i = 0; i < 15; i++) drop(p, box(0.5, 12, 0.9, '#B4B0A6', 0.5, 0.1), at(29.5 + i * 2.2, X0 + 2.5, 8.6)); }
      put(p, 'h_giraffe', 14, -15.6, 0, 0.5); put(p, 'h_giraffe', 76, -15.4, 0, 0.3, 0.88); put(p, 'h_deer', 96, -14.4, 0, 0.55); put(p, 'h_sleigh', 122, -14.6, 0, 0.75); put(p, 'h_gonkl', 146, -15, 0, 0.6); lampS(p, 146, -13, 6, '#F0DDB0', 1.5, 30); lampS(p, 96, -13, 8, '#FFBE52', 1.1, 26);
      put(p, 'h_pine', 176, X0, 0, R90, 1, 0); put(p, 'h_snowlit', 200, -15, 0, 0.6, 1.1); lampS(p, 200, -13, 5, '#CBD8F0', 1.2, 26); put(p, 'h_teds', 210, -14.6, 0, 0.5, 2.2);
      // right: the hall table and everything on it
      { const s = 92, x = 14.9, y = 15.5; put(p, 'h_table', s, x, 0, 0, 1); const T_ = [['h_twig2', -9, 2, -0.7, 1], ['h_snowlit', -4, 2.2, -0.6, 1], ['h_ladder', 1.5, 2.4, -0.7, 1], ['h_rudolph', 6.4, 1, -0.6, 1], ['h_rein2', 10, -1, -0.8, 0.95], ['h_dish', -8.4, -2.2, -0.5, 1], ['h_star', -4.4, -2.4, -0.6, 1], ['h_santa1', -1.2, -2, -0.6, 1], ['h_angel', 1.7, -2.4, -0.6, 1], ['h_stag', 4, -3, -0.6, 1]]; for (const [n, ds, dx, ry, k] of T_) put(p, n, s + ds, x + dx, y, ry, k, 1.3); put(p, 'h_bears', s + 1, x - 0.4, 0, -0.5); blockS(s - 12, s + 12, x - 4.5, x + 4.5, 12.6, 15.8); lampS(p, s - 4, x - 1.5, 21, '#CBD8F0', 1.1, 22); lampS(p, s, x - 6, 34, WARM, 1.6, 42); }
      put(p, 'h_pine', 42, X1, 0, -R90, 1, 0); put(p, 'h_pine', 142, X1, 0, -R90, 1, 0); put(p, 'h_carousel', 120, 15, 0, -0.5, 2.4); put(p, 'h_starl', 126, 14.8, 0, 0, 2); lampS(p, 126, 13, 4, '#FFBB3B', 1.2, 24); put(p, 'gift1', 164, 15, 0, 0.3, 3.4); put(p, 'gift2', 171, 14.4, 0, -0.4, 2.8);
      // the twig tree with its lights, at the corner
      { const s = 222, x = 13.6, M = at(s, x, 0, -0.5, 0.86); stand(p, 'h_twig', M, 0.5); lampS(p, s, x - 2, 20, '#FFBE52', 2.2, 46); lampS(p, s, x - 2, 32, '#FFBE52', 1.4, 40); for (let i = 0; i < 46; i++) { const a = R() * 6.283, h = 10 + R() * 22, r = 7.6 * Math.pow(R(), 0.5) * (1 - (h - 10) / 40), [X, Z] = spot(s, x); if (X + Math.cos(a) * r < X1 - 0.5) bulbs[0].push([X + Math.cos(a) * r, h, Z + Math.sin(a) * r]); } }
      // straight ahead at the end, in the order the film has them: the nutcracker by the glass doors, the gonk, the snowmen, the egg, the pale gonk, and the mirror above
      { const Z = Z0, M = here(6.2, 11.5, Z + 0.02, 0); stand(p, 'h_mirror', M, 0); putR(p, 'h_nut', -7.6, 0, Z + 7, 0.14, 1.22, 1.5); putR(p, 'h_gonk', -0.6, 0, Z + 4.6, 0.1, 1.15); putR(p, 'h_snowmen', 4.4, 0, Z + 4, -0.1, 1.2); putR(p, 'h_egg', 9.4, 0, Z + 3.6, -0.2, 1.1); putR(p, 'h_gonkl', 14.6, 0, Z + 5, -0.5, 1.1); block(-11.4, -3.8, 0, 27, Z, Z + 11);
        lamp(p, -5.6, 40, Z + 20, '#FFD9A0', 5.2, 62); lamp(p, -6.6, 9, Z + 18, '#FFC98A', 2.2, 34); lamp(p, 9.4, 4.6, Z + 6.6, '#FFB04A', 1.7, 28); lamp(p, 14, 6, Z + 9, '#F0DDB0', 1.3, 26); }
      for (const s of [24, 84, 144, 204]) { put(p, 'h_spots', s, 0, CEIL, 0, 1.2, 0); lampS(p, s, 0, CEIL - 5, WARM, 3.6, 74); for (const x of [-3.9, 0, 3.9]) { const [X, Z] = spot(s, x); bulbs[1].push([X, CEIL - 2.4, Z]); } }
      // through to the living room: the lining of the doorway, and the glass doors folded back
      wz(p, 'white', -262, -21, -19, 0, DOORH, -1); floor(p, 'hboards', -21, -19, Z0, -262, -0.04); sheet(p, 'white', [-21, DOORH, Z0], [2, 0, 0], [0, 0, -262 - Z0], [0, -1, 0], 9); for (const [y, h, w, d] of [[DOORH + 1.1, 2.2, 0.8, 46]]) drop(p, box(w, h, d, '#CFCAC0', 0.5, 0), here(-18.7, y, (Z0 - 262) / 2)); drop(p, box(0.8, DOORH + 2, 2.2, '#CFCAC0', 0.5, 0), here(-18.7, (DOORH + 2) / 2, -260.8));
      putR('lounge', 'h_gdoor', -21.6, 0, -260.6, R90 + 0.10, 1, 0); putR('lounge', 'h_gdoor', -21.6, 0, Z0 + 0.6, -R90 - 0.62, [1, 1, -1], 0);
    }

    /* =================================================== the living room ===================================================
       Up the floorboards on to dad's table, with the sideboard on the right and the tree on the left, then off the end towards the fire. */
    {
      const p = 'lounge', [X0, X1, Z0, Z1] = W.lounge, TOP = IN.table, TL = -25, TR = 13.2; floor(p, 'lboards', X0, X1, Z0, Z1, -0.05); ceil(p, X0, X1, Z0, Z1);
      strip(p, 'lboards', -13, 13, 312, 345, 5, 8, 0); strip(p, 'lboards', -13, 13, 572, 650, 5, 18, 0); strip(p, 'lboards', -13, 13, 650, 720, 6, 20, 0);
      const WIN = [[-396, -364], [-336, -304], [-196, -164], [-120, -88]], WIN2 = [[-212, -180], [-160, -128]], hole = (w) => w.map(([a, b]) => [a, b, 13, 42]); wall(p, 'x', X1, Z0, Z1, -1, 'grey2', [[-306, -262, 0, DOORH]]); wall(p, 'z', Z1, X0, X1, -1, 'grey2', hole(WIN)); wall(p, 'z', Z0, W.tele[1], X1, 1, 'grey2', hole(WIN2)); wall(p, 'x', X0, Z0, Z1, 1, 'grey2');
      WIN.forEach((w, i) => window_(p, 'z', w, Z1, -1, i % 2)); WIN2.forEach((w, i) => window_(p, 'z', w, Z0, 1, i % 2));
      // the floorboards leaning on the end of the table: five of them, not quite level with each other
      { const n = 5, w = 21.4 / n; for (let i = 0; i < n; i++) { const x0 = -10.7 + i * w + 0.08, x1 = x0 + w - 0.16, a = IN.up - 1.4 - (i * 7 % 3) * 0.8, b = IN.on + 0.9 + (i * 5 % 4) * 0.7; strip(p, 'plank' + (i % 2), x0, x1, a, b, 1, 26, (s) => Math.max(H(s) + 0.05, 0.05)); for (const d of [-1, 1]) side(p, 'plank0', d < 0 ? x0 : x1, a, b, (s) => Math.max(H(s) - 0.95, 0), (s) => Math.max(H(s) + 0.05, 0.05), d, 3); end(p, 'plank0', b, x0, x1, TOP - 0.4, TOP + 0.05, -1); } strip(p, 'dark', -10.4, 10.4, IN.up + 6, IN.on, 1, 10, (s) => H(s) - 1.05); }
      // his table
      strip(p, 'pine', TL, TR, IN.on, IN.tail, 7, 32, TOP); side(p, 'pine', TR, IN.on, IN.tail, TOP - 1.4, TOP, 1); side(p, 'pine', TL, IN.on, IN.tail, TOP - 1.4, TOP, -1); end(p, 'pine', IN.on, TL, TR, TOP - 1.4, TOP, 1); end(p, 'pine', IN.tail, TL, TR, TOP - 1.4, TOP, -1); { const a = spot(IN.on, TL), b = spot(IN.tail, TR); sheet(p, 'dark', [Math.min(a[0], b[0]), TOP - 1.4, Math.min(a[1], b[1])], [157, 0, 0], [0, 0, TR - TL], [0, -1, 0], 12); dim.push([Math.min(a[0], b[0]) - 4, Math.max(a[0], b[0]) + 4, Math.min(a[1], b[1]) - 4, Math.max(a[1], b[1]) + 4, 0.30, 9]); block(a[0], b[0], TOP - 1.5, TOP, a[1], b[1]); }
      for (const s of [402, 450, 498, 535]) { put(p, 'l_trest', s, -12, 0, 0, [1, 0.972, 1], 0); put(p, 'l_trest', s, 4, 0, 0, [1, 0.972, 1], 0); }
      // on the left of it, his things
      { const y = TOP, M = at(414, -17.4, y, 0.62, 1.25); stand(p, 'l_lap', M, 1.2); frame(p, 'lap', 5.6, 3.5, on(M, 0, 2.448, -1.965, -0.227), 1.1); put(p, 'l_mons', 462, -17.6, y, 0.55, 1.12, 1.3); put(p, 'l_globe2', 500, -17.8, y, 0.4, 1.1); put(p, 'j_cube', 438, -14.8, y, 0.5, 0.36); put(p, 'l_tissue', 486, -14.6, y, 0.3, 1.5); put(p, 'l_mug3', 427, -20.4, y, 0.6, 1.2); put(p, 'l_mouse', 424, -13.4, y, 0.3, 1);
        for (const [s, x, r] of [[398, -15.6, 0.3], [400.4, -16.8, -0.2], [444, -20.6, 0.5], [447, -13.6, 0.15], [478, -20, -0.4], [520, -17, 0.35], [523, -18.2, 0.05]]) drop(p, box(5.2, 0.12, 7.3, '#CDC8BC', 0.95, 0, 0, 0.1), at(s, x, y + 0.08 + R() * 0.1, r)); put(p, 'l_crisps', 512, -15.2, y, 0.5, 1.3); put(p, 'l_crisps', 405, -21.4, y, -0.4, 1.3); lampS(p, 414, -14, 21, '#8FB4FF', 0.7, 18); lampS(p, 462, -13, 40, WARM, 1.7, 44); }
      put(p, 'l_chair', 430, -34, 0, R90 + 0.4); put(p, 'l_ruck', 452, -32, 0, 0.6); put(p, 'l_sack', 398, -36, 0, 0.4); put(p, 'l_chair', 482, -33, 0, R90 - 0.3);
      // THE SIDEBOARD. The dogs' picture and the three boxes: their own clean material, their own light, nothing of ours anywhere near them. See NOTES.md before touching any of it
      { const s = 520, x = 21.9, y = 16, P0 = at(s + 5, 20.9, y, -0.28), step = (w, h, d, z) => clean.push({ g: box(w, h, d, '#4A3222', 0.55, 0, 0, 0.3), m: on(P0, 0, h / 2, z) }); stand(p, 'l_side', at(s, x, 0, -R90, [1, 1, 1.6]), 1.2); blockS(s - 16.5, s + 16.5, x - 7.8, x + 7.4, 0, 44);
        step(13.6, 3.4, 4.6, -2.4); step(12.8, 1.3, 4.6, 2.2); { const M = on(P0, 0, 3.4, -2.2).multiply(new T.Matrix4().makeScale(1.55, 1.55, 1.55)); clean.push({ g: LS.model('l_dogs'), m: M }); frame(p, 'l_dogpic', 6.4, 8.4, on(M, 0, 5.512, 0.195, -0.157), 1.0); }
        for (const [n, name, dx, dy, dz, tr] of [['l_box1', 'POPS', 0, 0, 7.2, 0], ['l_box2', 'MIKA', -3.3, 1.3, 2.7, 0.05], ['l_box3', 'MOLLY', 3.3, 1.3, 2.7, -0.05]]) { const M = on(P0, dx, dy + 0.86, dz, 0.5, tr).multiply(new T.Matrix4().makeScale(1.15, 1.15, 1.15)); clean.push({ g: LS.model(n), m: M }, { g: box(4.8, 1.6, 0.6, '#4A3222', 0.55, 0, 0, 0.3), m: on(P0, dx, dy + 0.8, dz - 1.1, 0, tr) }, { g: box(4.4, 0.7, 2.2, '#4A3222', 0.55, 0, 0, 0.3), m: on(P0, dx, dy + 0.35, dz - 0.1, 0, tr) }); frame(p, name, 2.76, 1.12, on(M, 0, n === 'l_box3' ? 2.76 : 2.748, 0, -R90), 1.0); }
        put(p, 'l_cand', s + 11, 15.4, y, 0, 1.15, 1.2); put(p, 'l_cand', s - 14, 26.6, y, 0, 1.15, 1.2); put(p, 'l_angel', s + 14.4, 16.6, y, -0.4, 1.1, 1.2); put(p, 'l_btree', s - 10.6, 27.4, y, -0.3, 1, 1.2); for (const [d, e] of [[11, 15.4], [-14, 26.6]]) { const [X, Z] = spot(s + d, e); bulbs[1].push([X, y + 4.2, Z]); }
        lampS(p, s - 12, 13, y + 22, '#FFDDB0', 6.0, 52); lampS(p, s - 8, 14, y + 8, '#FFD2A0', 2.2, 34); lampS(p, s + 6, 22, 47, '#FFD8A8', 2.0, 40); }
      // the tree, and what is under it
      { const s = 556, x = -38, [X, Z] = spot(s, x); put(p, 'tree', s, x, 0, 0.4, 1, 0.9); block(X - 9, X + 9, 0, 30, Z - 9, Z + 9); lamp(p, X, 26, Z - 14, '#FFC26A', 2.8, 52); lamp(p, X + 14, 14, Z, '#FFB45A', 2.2, 40); for (let i = 0; i < (low ? 60 : 130); i++) { const h = 4 + Math.pow(R(), 1.25) * 36, r = 12.2 * (1 - h / 46) + 0.7, a = R() * 6.283; bulbs[0].push([X + Math.cos(a) * r, h, Z + Math.sin(a) * r]); }
        put(p, 'j_pres', s - 17, x + 5, 0, 0.5, 0.8); put(p, 'gift1', s - 13, x + 14, 0, 0.7, 3.6); put(p, 'gift2', s - 6, x + 16.5, 0, 0.2, 3); put(p, 'gift1', s + 6, x + 15, 0, -0.6, 3); put(p, 'gift2', s - 18, x - 8, 0, 0.4, 3.4); put(p, 'gift1', s + 14, x + 8, 0, 1, 3.6); }
      put(p, 'l_nest', 372, -46, 0, 0.6); put(p, 'l_strees', 372, -46, 20, 0.6, 1, 1.2); put(p, 'l_cab', 352, 24.4, 0, -R90); lampS(p, 352, 16, 24, AMBER, 2.0, 34); blockS(341, 363, 19, 29.5, 0, 42); put(p, 'l_bucket', 384, 22, 0, -0.6); put(p, 'l_shade', 372, -44, 27, 0, 1, 0);
      // off the end of the table: the throw, down to the floor
      strip(p, 'throwb', -11.6, 11.6, IN.tail - 5, IN.floor + 1.5, 14, 30, (s, x) => H(s) + 0.05 + (Math.abs(x) > 9.7 ? Math.sin(s * 0.8) * 0.25 : 0)); for (const d of [-1, 1]) side(p, 'throwb', d * 11.6, IN.tail, IN.floor + 1.5, 0, (s) => H(s) + 0.05, d, 2.5);
      // the fireplace, straight ahead: hearth, brick, burner, logs, and the beam with everybody sat on it
      { const X = X0, ZC = -287.9, HF = 4.45, Za = ZC - 27, Zb = ZC + 27, D = 15; wx(p, 'brick', X + 0.3, Za, Zb, HF, CEIL, 1); sheet(p, 'brick2', [X, HF, Za], [D, 0, 0], [0, 0, Zb - Za], [0, 1, 0], 4); wz(p, 'brick', Zb, X, X + D, 0, HF, 1); wz(p, 'brick', Za, X, X + D, 0, HF, -1); wx(p, 'brick', X + D, Za, Zb, 0, HF, 1); for (let i = 0; i < 5; i++) drop(p, LS.model('l_edge'), here(X + D + 0.2, 0, Za + 7 + i * 10, R90)); block(X, X + D + 1, 0, HF, Za, Zb);
        const A = (n, dz, y, dx, ry, k, sh) => putR(p, n, X + dx, y, ZC - dz, R90 + (ry || 0), k, sh); A('l_burner', 0, HF, 3.9, 0, 1, 0); A('l_logs', 18.6, HF, 6, 0.1, 1); A('l_nut', -16.4, HF, 6.4, -0.12, 1.12); A('l_gir2', -23, HF, 5, -0.4, 1); A('l_staff', -12.6, HF, 9.6, -0.3, 0.9); A('l_fair', 11.6, HF, 10.4, 0.2, 0.9); A('l_robin', -21, HF, 9.6, -0.3, 1.3); A('l_bucket', 25, HF, 7, 0.2, 0.9);
        const BY = 26; for (let i = 0; i < 4; i++) A('l_beam', -19.5 + i * 13, BY, 0.2, 0, 1, 0); const row = ['l_shelf6', 'l_shelf1', 'l_wlant', 'l_shelf5', 'l_clock', 'l_shelf3', 'l_robin', 'l_shelf2', 'l_shelf4', 'l_shelf1']; row.forEach((n, i) => { const q = /shelf/.test(n); A(n, -22.5 + i * 5, BY + 5, q ? 3.9 : 2.7, (i % 3 - 1) * 0.1, n === 'l_robin' ? 1.2 : 1, 0); }); block(X, X + 6, BY, BY + 13, Za, Zb);
        A('l_dart', 38, 24, 0.05, 0, 1.25, 0); A('l_lamps', -38, CEIL, 10, 0, 1.15, 0); lamp(p, X + 9, CEIL - 8, ZC + 38, '#FFB070', 1.4, 30, 0, 1);
        lamp(p, X + 12, HF + 5, ZC, '#FF8A3A', 5.4, 60, 1); lamp(p, X + 26, 3, ZC, '#FF8A3A', 2.6, 54, 1); for (const dz of [-20, 0, 20]) { lamp(p, X + 17, 40, ZC - dz, '#FFCB8C', 2.5, 38); } lamp(p, X + 13, 19, ZC - 18.6, '#FFCF94', 1.8, 24); lamp(p, X + 15, 17, ZC + 16.4, '#FFCF94', 2.0, 26); lamp(p, X + 12, 34, ZC - 38, '#FFCB8C', 1.6, 26); }
      for (const [s, x] of [[345, -14], [430, -20], [520, 0], [612, 0]]) { lampS(p, s, x, CEIL - 9, WARM, 3.0, 78); shadeS(p, s, x); }
    }

    /* =================================================== round the corner: the coffee table and the telly =================================================== */
    {
      const p = 'tele', [X0, X1, Z0, Z1] = W.tele, G = IN.glass; floor(p, 'lboards', X0, X1, Z0, Z1, -0.05); ceil(p, X0, X1, Z0, Z1);
      strip(p, 'lboards', -13, 13, 720, 778, 5, 14, 0); strip(p, 'lboards', -13, 13, 870, 950, 5, 18, 0); strip(p, 'lboards', -13, 13, 950, 1018, 6, 22, 0);
      wall(p, 'x', X1, Z0, Z1, -1, 'grey2'); wall(p, 'x', X0, Z0, Z1, 1, 'grey2', [[-622.6, -584.6, 0, DOORH], [-392, -360, 13, 42], [-528, -496, 13, 42]]); wall(p, 'z', Z0, X0, X1, 1, 'grey2'); window_(p, 'x', [-392, -360], X0, 1, 1); window_(p, 'x', [-528, -496], X0, 1, 0);
      const TW = 13.4; strip(p, 'throwa', -11.4, 11.4, IN.lift - 1.5, IN.over + 5, 12, 26, (s, x) => Math.max(H(s), 0) + 0.06 + (Math.abs(x) > 9.7 ? Math.sin(s * 0.9 + 1) * 0.22 : 0)); for (const d of [-1, 1]) side(p, 'throwa', d * 11.4, IN.lift - 1.5, IN.over, 0, (s) => H(s) + 0.06, d, 2.5);
      strip(p, 'rustic', -TW, TW, IN.over, IN.lip, 6, 14, G); for (const d of [-1, 1]) side(p, 'rustic', d * TW, IN.over, IN.lip, G - 0.9, G, d); end(p, 'rustic', IN.over, -TW, TW, G - 0.9, G, 1); end(p, 'rustic', IN.lip, -TW, TW, G - 0.9, G, -1); { const a = spot(IN.over, -TW), b = spot(IN.lip, TW), q = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]; dim.push([q[0] - 2, q[1] + 2, q[2] - 2, q[3] + 2, 0.34, 6]); block(q[0], q[1], 0, G, q[2], q[3]); sheet(p, 'dark', [q[0], G - 0.9, q[2]], [q[1] - q[0], 0, 0], [0, 0, q[3] - q[2]], [0, -1, 0], 12); }
      for (const s of [806, 838]) for (const x of [-11, 11]) put(p, 'l_leg', s, x, 0, 0, 1, 0); strip(p, 'throwb', -11.4, 11.4, IN.lip - 4, IN.off + 1.5, 12, 24, (s, x) => Math.max(H(s), 0) + 0.06 + (Math.abs(x) > 9.7 ? Math.sin(s * 0.8) * 0.22 : 0)); for (const d of [-1, 1]) side(p, 'throwb', d * 11.4, IN.lip, IN.off + 1.5, 0, (s) => H(s) + 0.06, d, 2.5);
      // the sofa, and the tiger on the far end of it, looking at him
      { const s = 826, x = 25; put(p, 'l_sofa', s, x, 0, -R90, 1, 1.2); blockS(s - 19, s + 19, x - 9, x + 9, 0, 14); put(p, 'l_tiger', s + 12, x - 3.6, 10.2, -0.36, 1.8, 0.9); put(p, 'j_cush', s + 2, x + 2, 10.2, -R90, 1.1, 0); put(p, 'j_cush', s - 9, x + 2, 10.2, -R90 + 0.2, 1.1, 0); lampS(p, s - 6, x - 9, 36, '#FFD8A6', 3.6, 46); lampS(p, s + 2, x - 12, 16, '#FFCF98', 1.4, 24); }
      put(p, 'l_sofa', 800, -31, 0, R90, 1, 1.2); blockS(781, 819, -40, -22, 0, 14); put(p, 'l_nest', 834, -30, 0, 0.7); put(p, 'l_shade', 834, -30, 20, 0, 1, 0); lampS(p, 834, -26, 26, WARM, 2.6, 44); put(p, 'l_bowl', 852, -24, 0, 0, 1.2); put(p, 'gift2', 766, -22, 0, 0.5, 3); put(p, 'gift1', 758, 20, 0, -0.4, 3.4); put(p, 'j_pres', 890, 24, 0, -0.5, 0.9);
      // the telly. It is showing what he is doing
      { const X = -420.7, y = 5.2, M = here(X, y, Z0 + 4.6, 0, [1.56, 1.56, 1]); stand(p, 'l_tv', M, 0); drop(p, box(74, y, 9, '#1D1A18', 0.5, 0.1), here(X, y / 2, Z0 + 5)); drop(p, box(75, 0.7, 9.6, '#3A2C20', 0.6, 0, 0, 0.3), here(X, y + 0.02, Z0 + 5)); for (const x of [-24, 0, 24]) drop(p, box(22.4, y - 1.8, 0.4, '#2A2522', 0.45, 0.1), here(X + x, y / 2, Z0 + 9.6)); block(X - 37, X + 37, 0, 48, Z0, Z0 + 10); frame(p, 'tele', 44, 24.75, on(M, 0, 14.6, 0.66), 1.2); lamp(p, X, 22, Z0 + 26, '#7FA8FF', 4.6, 90, 2); lamp(p, X, 6, Z0 + 40, '#7FA8FF', 2.4, 70, 2); }
      { const [X, Z] = [X1 - 5, Z0 + 26]; putR(p, 'l_cab', X, 0, Z, -R90); lamp(p, X - 6, 24, Z, AMBER, 1.6, 30); } putR(p, 'l_staff', -377, 0, Z0 + 12, -0.4, 1.3); putR(p, 'l_gir2', -457.6, 0, Z0 + 5, 0.4, 0.8);
      for (const s of [740, 900]) { lampS(p, s, 0, CEIL - 9, WARM, 2.6, 74); shadeS(p, s, 0); }
      wz(p, 'white', -584.6, -466, -462, 0, DOORH, -1); wz(p, 'white', -622.6, -466, -462, 0, DOORH, 1); floor(p, 'lboards', -466, -462, -622.6, -584.6, -0.04); sheet(p, 'white', [-466, DOORH, -622.6], [4, 0, 0], [0, 0, 38], [0, -1, 0], 9); drop(p, box(0.8, 2.2, 42, '#CFCAC0', 0.5, 0), here(-461.7, DOORH + 1.1, -603.6)); for (const z of [-583.5, -623.7]) drop(p, box(0.8, DOORH + 2, 2.2, '#CFCAC0', 0.5, 0), here(-461.7, (DOORH + 2) / 2, z));
    }

    /* =================================================== the back hallway ===================================================
       Cream walls, boards running across, doors, and the photograph under its own lights at the far end. */
    {
      const p = 'back', [X0, X1, Z0, Z1] = W.back; floor(p, 'hboards', X0, X1, Z0, Z1, -0.05); ceil(p, X0, X1, Z0, Z1); strip(p, 'hboards', -13, 13, 1018, 1400, 5, 76, 0); strip(p, 'hboards', -13, 13, 1400, 1458, 6, 18, 0);
      const DO = [-906, -862]; wall(p, 'z', Z1, X0, X1, -1, 'cream'); wall(p, 'z', Z0, X0, X1, 1, 'cream', [[DO[0], DO[1], 0, DOORH]]); wall(p, 'x', X0, Z0, Z1, 1, 'cream'); wall(p, 'x', X1, Z0, Z1, -1, 'cream', [[-622.6, -584.6, 0, DOORH]]);
      const L = -18.95, RR = 18.95; for (const s of [1070, 1150, 1240, 1330]) put(p, 'h_pine', s, L, 0, R90, 1, 0); for (const s of [1100, 1290]) put(p, 'h_pine', s, RR, 0, -R90, 1, 0);
      put(p, 'h_circles', 1185, RR, 18.5, -R90, 1, 0); put(p, 'h_round', 1140, RR, 26, -R90, 1, 0); put(p, 'h_hat', 1120, RR, 26, -R90, 1.2, 0); put(p, 'h_santas', 1190, 14.6, 0, -0.5); put(p, 'h_lantree', 1052, 14.8, 0, 0, 1); lampS(p, 1052, 13, 6, '#FFE9B0', 1.4, 26, 0, 1); put(p, 'h_sgirl', 1142, 14.6, 0, -0.5); put(p, 'h_deers', 1156, 15, 0, -0.5, 1.1); put(p, 'h_dock', 1232, 15.4, 0, -0.5, 1.2); put(p, 'robovac', 1226, 14.8, 0, 0.4, 1); lampS(p, 1231, 13, 2, '#1640FF', 1.6, 18); put(p, 'h_egg', 1268, 15.2, 0, -0.5, 1); lampS(p, 1267, 12, 4, '#FFB04A', 1.4, 24); put(p, 'h_snowmen', 1320, 15, 0, -0.5, 1.3); put(p, 'h_gonk', 1110, -15, 0, 0.5, 1.1); put(p, 'h_gonkl', 1200, -15, 0, 0.5, 1); lampS(p, 1199, -12, 6, '#F0DDB0', 1.4, 26); put(p, 'h_bears', 1290, -14.6, 0, 0.5, 1); put(p, 'h_rudolph', 1360, -14.8, 0, 0.5, 1.2);
      for (const [n, s, x, r, k] of [['gift1', 1036, -14.8, 0.5, 3.4], ['gift2', 1043, -15.4, 0, 2.8], ['gift2', 1086, 14.8, 0.4, 3.2], ['j_pres', 1172, -13.8, 0.6, 0.72], ['gift1', 1216, -14.8, -0.3, 3.2], ['gift1', 1306, 14.6, 0.5, 3.6], ['gift2', 1312, 15.4, 0.1, 2.6], ['gift2', 1346, -15, 0.3, 3], ['j_pres', 1372, 13.6, -0.5, 0.72], ['gift1', 1390, 14.4, 0.4, 3.4]]) put(p, n, s, x, 0, r, k);
      // the photograph, at the end where he cannot miss it
      { const X = X0, Z = -603.6, k = 2.5, M = here(X + 0.05, 23, Z, R90, k); stand(p, 'h_frame', M, 0); frame(p, 'h_photo', 7, 5.2, on(M, 0, 0, 0.245), 1.12); put(p, 'h_spots', 1452, 0, CEIL, 0, 1.4, 0); for (const z of [-7, 7]) lamp(p, X + 13, 40, Z + z, '#FFE3B8', 4.0, 44); lamp(p, X + 16, 12, Z, '#FFDCA8', 1.4, 34); putR(p, 'h_nut', X + 6, 0, Z + 13.4, R90 + 0.3, 0.8); putR(p, 'h_snowlit', X + 5.6, 0, Z - 12.6, R90 - 0.3, 1.2); lamp(p, X + 9, 5, Z - 12, '#CBD8F0', 1.2, 22); }
      for (let s = 1050; s < 1400; s += 58) { put(p, 'h_spots', s, 0, CEIL, 0, 1.2, 0); lampS(p, s, 0, CEIL - 5, '#FFD59C', 4.0, 70); for (const x of [-3.9, 0, 3.9]) { const [X, Z] = spot(s, x); bulbs[1].push([X, CEIL - 2.4, Z]); } }
      wx(p, 'white', DO[0], -624.6, -622.6, 0, DOORH, 1); wx(p, 'white', DO[1], -624.6, -622.6, 0, DOORH, -1); floor(p, 'hboards', DO[0], DO[1], -624.6, -622.6, -0.04); drop(p, box(48, 2.2, 0.8, '#CFCAC0', 0.5, 0), here(-884, DOORH + 1.1, -622.3)); for (const x of [DO[0] - 1.1, DO[1] + 1.1]) drop(p, box(2.2, DOORH + 2, 0.8, '#CFCAC0', 0.5, 0), here(x, (DOORH + 2) / 2, -622.3));
    }

    /* =================================================== Jordan's room ===================================================
       Over the rug, up the duvet, across the bed, and on to the desk, which goes round the corner to the lamp. */
    let capy = null;
    {
      const p = 'den', [X0, X1, Z0, Z1] = W.den, D = W.desk, B = IN.bed, K = IN.desk; floor(p, 'jfloor', X0, X1, Z0, Z1, -0.05); floor(p, 'jfloor', D[0], D[1], D[2], D[3], -0.05); ceil(p, X0, X1, Z0, Z1); ceil(p, D[0], D[1], D[2], D[3]);
      strip(p, 'jfloor', -13, 13, 1458, 1626, 5, 36, 0); strip(p, 'jrug', -24, 24, 1486, 1588, 8, 20, 0.05);
      wall(p, 'z', Z1, X0, X1, -1, 'dim', [[-906, -862, 0, DOORH]]); wall(p, 'x', X1, Z0, Z1, -1, 'dim'); wall(p, 'x', X0, D[3], Z1, 1, 'dim', [[-742, -700, 12, 43]]); wall(p, 'z', Z0, D[0], X1, 1, 'dim'); wall(p, 'z', D[3], D[0], D[1], -1, 'dim', [[-1100, -1052, 14, 43]]); wall(p, 'x', D[0], D[2], D[3], 1, 'dim2');
      panes.push([p, [X0 - 1.4, 12, -700], [0, 0, -42], 31]); for (const z of [-742, -721, -700]) drop(p, box(1, 31, 0.9, '#CFCAC0', 0.5, 0), here(X0 - 0.6, 27.5, z)); lamp(p, X0 + 8, 28, -721, COLD, 2.6, 64); for (const [a, b] of [[-758, -738], [-704, -684]]) drape(p, 'jcurt', 'x', X0 + 0.6, a, b, 1, 47, 1); drop(p, box(0.8, 0.8, 78, '#1B1917', 0.4, 0.6), here(X0 + 2, 47.4, -721));
      panes.push([p, [-1052, 14, D[3] + 1.4], [-48, 0, 0], 29]); lamp(p, -1076, 28, D[3] - 8, COLD, 2.2, 56); for (const [a, b] of [[-1064, -1042], [-1110, -1090]]) drape(p, 'jcurt', 'z', D[3] - 0.6, a, b, 1, 47, -1);
      // the other side: a whole wall of the same curtain, pulled across, behind the bench
      drape(p, 'jcurt', 'x', X1 - 0.6, -772, -684, 0.6, 47, -1); drop(p, box(0.8, 0.8, 92, '#1B1917', 0.4, 0.6), here(X1 - 2, 47.4, -728));
      // round the rug: the bench, the weights, the guitar
      put(p, 'j_bench', 1552, 26, 0, -0.5, 1, 1.2); put(p, 'j_shaker', 1530, 17.4, 0, 0, 1.15); put(p, 'j_dumb', 1522, 22, 0, 0.5, 1.2); put(p, 'j_dumb', 1536, 34, 0, -0.3, 1.2); lampS(p, 1540, 18, 40, WARM, 2.0, 46); put(p, 'j_pouch', 1518, 30, 0, 0.3, 2);
      put(p, 'j_guitar', 1512, -27, 0, 0.45, 1.2); put(p, 'j_uke', 1524, -34, 0, 0.5, 1.3); put(p, 'j_deck2', 1536, -30, 0, 0.6, 1.1); put(p, 'j_vanity', 1590, -44, 0, 0.85, 1, 1.2); lampS(p, 1584, -36, 24, '#FFEBC8', 4.6, 56); { const M = at(1590, -44, 0, 0.85); for (let i = 0; i < 16; i++) { const a = i < 5 ? [-7.4 + i * 3.7, 6.4] : i < 10 ? [-7.4 + (i - 5) * 3.7, -6.4] : [i < 13 ? -7.4 : 7.4, -3.2 + ((i - 10) % 3) * 3.2], e = on(M, a[0], 22.84 + a[1], -2.4).elements; bulbs[1].push([e[12], e[13], e[14]]); } } { const [X, Z] = spot(1590, -44); block(X - 10, X + 10, 0, 30, Z - 10, Z + 10); } put(p, 'j_scale', 1560, -26, 0, 0.6, 1); put(p, 'j_fan', 1606, 32, 0, -0.5, 1.1); put(p, 'j_bin', 1604, 22, 0, 0, 1);
      for (const [n, s, x, r, k] of [['j_pres', 1476, 28, -0.5, 1], ['gift1', 1484, 18, 0.3, 3.4], ['gift2', 1490, 22, -0.3, 3], ['j_pres', 1488, -36, 0.5, 1], ['gift2', 1500, -20, 0.2, 3.2], ['gift1', 1546, -20, 0.7, 3.4], ['j_books', 1572, 20, -0.4, 1], ['j_budd', 1578, -18, 0.4, 1.4]]) put(p, n, s, x, 0, r, k); lampS(p, 1484, -24, 12, AMBER, 1.2, 34); lampS(p, 1484, 20, 12, AMBER, 1.2, 34);
      // the bed: up the duvet where it hangs to the floor, over, and off the far side
      { const w = 15.4, bump = (s, x) => (Math.abs(x) > 9.75 ? (0.35 + 0.35 * Math.sin(s * 0.42 + x)) * ease(9.75, 12, Math.abs(x)) - ease(13, w, Math.abs(x)) * 1.6 : 0), y = (s, x) => Math.max(H(Math.min(s, IN.foot)), 0) + 0.06 + bump(s, x) * clamp((s - IN.cover) / 12, 0, 1); strip(p, 'duvet', -w, w, IN.cover - 1.5, IN.foot + 0.8, 26, 60, y); for (const d of [-1, 1]) side(p, 'duvet', d * w, IN.cover, IN.foot + 0.8, (s) => (s > IN.sheet - 3 ? 6.4 : 0), (s) => y(s, d * w), d, 2.4); end(p, 'duvet', IN.foot + 0.8, -w, w, 6.4, B - 1.2, -1);
        for (const s of [1664.5, 1684.5, 1704.5]) { put(p, 'j_bed', s, 12, 0, PI, [1, 0.98, 1], 0); put(p, 'j_bed', s, -12, 0, 0, [1, 0.98, 1], 0); } const a = spot(IN.sheet - 2, -19), b = spot(IN.foot, 19); block(a[0], b[0], 0, B, a[1], b[1]); dim.push([Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), 0.3, 6]);
        for (const s of [1673, 1704]) put(p, 'j_bedhead', s, 20.6, 0, -R90, [1, 1.35, 1], 0); for (const [s, r] of [[1664, 0.1], [1674, -0.15], [1684, 0.1], [1696, 0], [1707, 0.2]]) put(p, 'j_cush', s, 16.2, B + 0.1, -R90 + r, 1.15, 0); lampS(p, 1690, 8, 44, WARM, 2.6, 60); put(p, 'j_heart', 1690, 54.9, 35, -R90, 2.4, 0); }
      // the desk. x is along it here, because it runs the other way
      { const Zf = -949.6, Zb = Z0 + 1, Xa = -866, Xb = -1199.4, Xl = -907; strip(p, 'desk', -10.7, 10.7, IN.foot - 0.4, IN.sill + 0.5, 4, 10, (s) => H(s) + 0.08); for (const d of [-1, 1]) side(p, 'desk', d * 10.7, IN.foot, IN.sill, (s) => H(s) - 1, (s) => H(s) + 0.08, d, 4); sheet(p, 'desk', [Xl, K, -914], [Xa - Xl, 0, 0], [0, 0, Zf + 914], [0, 1, 0], 5, (q) => [q[0] + 886.5, -q[2] + 823.5]); sheet(p, 'desk', [Xb, K, Zb], [Xa - Xb, 0, 0], [0, 0, Zf - Zb], [0, 1, 0], 5, (q) => (q[0] < -929 ? [-(q[2] + 964.4), 885.6 - q[0]] : [99, 0]));
        strip(p, 'desk', -10.4, 10.4, 1746, 1818, 6, 22, K + 0.02); const e = K - 1.5; wz(p, 'desk', -914, Xl, Xa, e, K, 1); wx(p, 'desk', Xl, Zf, -914, e, K, -1); wx(p, 'desk', Xa, Zb, -914, e, K, 1); wz(p, 'desk', Zf, Xb, Xl, e, K, 1); wx(p, 'desk', Xb, Zb, Zf, e, K, -1); dim.push([Xb, Xa, Zb, Zf, 0.28, 8], [Xl, Xa, Zf, -914, 0.28, 8]); block(Xb, Xa, 0, K, Zb, Zf); block(Xl, Xa, 0, K, Zf, -914); for (const [X, Z] of [[-905, -916], [-868, -916], [-1010, -951.4], [-1104, -951.4], [-1197, -951.4]]) putR(p, 'j_dleg', X, 0, Z, 0, [1, 0.995, 1], 0);
        // the wall straight ahead of him all the way over the bed: the woven hanging, and the shelf with his bottles on it
        putR(p, 'j_hang', -911, 47.5, Z0 + 0.05, 0, 1.25, 0); lamp(p, -908, 44, Z0 + 22, '#FFD9A6', 2.6, 40); { const X = -853, y = 37, z = Z0 + 3; drop(p, box(30, 1, 6, '#17181C', 0.45, 0.1, 0, 0.3), here(X, y - 0.5, z)); for (const [n, x, k, r] of [['j_spray', -12.6, 1.7, 0.2], ['j_spray2', -9.6, 1.7, 0], ['j_bott1', -5.8, 1.7, 0.4], ['j_bott3', -1.6, 1.8, -0.3], ['j_bott2', 2.2, 1.7, 0], ['j_bott4', 6, 1.8, 0.3], ['j_budd', 10.8, 1.5, -0.3]]) putR(p, n, X + x, y, z, r, k, 1.2); lamp(p, X, 46, z + 16, '#FFD9A6', 2.4, 36); }
        // straight ahead as he comes over the bed: the cube
        putR(p, 'j_cube', -884, K, Z0 + 9.4, 0.42, 1.28, 1.3); lamp(p, -884, 40, Z0 + 30, '#FFE6C0', 3.4, 48); lamp(p, -878, 22, Z0 + 30, '#FFDDB0', 1.4, 30); putR(p, 'j_chest', -850, 0, Z0 + 5.4, 0, 1); { const M = here(-850, 17, Z0 + 5, -0.1); stand(p, 'j_tv2', M, 0); frame(p, 'dull', 21.36, 11.61, on(M, 0, 7.35, 0.41), 0.6); } putR(p, 'j_lant', -868.6, K, Z0 + 7, 0, 1.2); lamp(p, -868, 20, Z0 + 10, AMBER, 1.2, 22, 0, 1); putR(p, 'j_books', -900, K, Z0 + 5, 0.1, 1.2); putR(p, 'j_scis', -908, K, Z0 + 8, 0.3, 1.3);
        // on the right of it, back against the wall
        const S = (n, s, x, y, ry, k, sh) => put(p, n, s, x, K + (y || 0), ry, k, sh), Mw = at(1876, 21.6, K, -0.72, 1.12), Mt = at(1902, 24.6, K, -0.62, 1.1), Ml = at(1846, 17.4, K, -0.62, 1.2); stand(p, 'j_wide', Mw, 1.2); frame(p, 'j_wide_p', 15.24, 6.46, on(Mw, 0, 6.53, 1.76), 1.25); stand(p, 'j_tall', Mt, 1.2); frame(p, 'j_redw', 7, 14, on(Mt, 0.1, 8.45, 0.92), 1.2); stand(p, 'j_lap', Ml, 1.2); frame(p, 'lap', 6.64, 4.25, on(Ml, 0, 2.73, -1.91, -0.252), 1.1); lampS(p, 1868, 14, 24, '#B08CFF', 1.5, 30); lampS(p, 1896, 16, 24, '#FF8A9A', 1.3, 28);
        for (const s of [1922, 1942]) S('j_shelf', s, 31, 0, R90, 1, 0); S('j_smart', 1918, 30.6, 5.02, 0, 1.2); S('j_lant', 1934, 30.8, 5.02, 0, 1); S('j_budd', 1944, 30.6, 5.02, -0.6, 1.3); S('j_shaker', 1926, 18, 0, 0, 0.9); S('j_wire', 1858, 19, 0, 0.3, 1.2, 0); S('j_scis', 1916, 17.6, 0, 0, 1.1); S('j_phones', 1892, 32, 13, -0.6, 1.2, 0); S('j_books', 1956, 27, 0, -0.7, 1.2);
        // the notebook, propped up so he can read it on the way past
        { const M = at(1972, 17.6, K + 2.9, -0.42, 1.5, 0.72); stand(p, 'j_note', M, 0); frame(p, 'j_list', 5.2, 7, on(M, 2.76, 0.32, 0, -R90), 1.1); drop(p, box(12, 4.4, 1, '#5A3E28', 0.6, 0, 0, 0.3), at(1974.6, 18.8, K + 2.2, -0.42)); lampS(p, 1962, 12, 26, '#FFE0B0', 2.2, 30); }
        put(p, 'j_ochair', 1874, -30, 0, PI - 0.4); put(p, 'j_ochair', 1960, -34, 0, PI + 0.5);
        // THE LAMP, on. The finish is right in front of it
        const k = 2.45; capy = at(IN.lamp + 9, 0, K, -0.62, k); stand(p, 'j_capy', capy, 1.35); const [CX, CZ] = spot(IN.lamp - 7, 0); lamp(p, CX, K + 3.4, CZ, '#FFB820', 5.6, 70); lamp(p, CX + 14, K + 1.6, CZ, '#FFB820', 2.8, 56); lamp(p, CX - 16, K + 26, CZ, '#FFB820', 2.6, 46); bulbs[2].push([CX - 8, K + 9, CZ]);
        S('j_scis', IN.lamp - 9, -10.4, 0, 0.5, 2.1); S('j_wire', IN.lamp + 1, -13, 0, 0.2, 2.2, 0); S('j_smart', IN.lamp + 8, 14.4, 0, -0.2, 2.2); }
      for (const [s, x] of [[1500, 0], [1600, 0]]) { lampS(p, s, x, CEIL - 9, WARM, 2.6, 72); shadeS(p, s, x); } for (const X of [-960, -1050, -1130]) { lamp(p, X, CEIL - 9, -960, '#FFC68C', 1.9, 64); shade(p, X, -960); }
    }

    /* ----- all of it made into as few pieces as will do ----- */
    const F = { hboards: [0, pics.h_boards, [24, 24], 0, '#ffffff', 0.5], runner: [3, pics.h_runner, [14, 28], 3, '#ffffff', 0.98], lboards: [0, pics.l_boards, [24, 24], 1, '#ffffff', 0.46], plank0: [0, pics.h_boards, [24, 24], 2, '#E2CDB0', 0.8], plank1: [0, pics.h_boards, [24, 24], 2, '#C4A988', 0.8], pine: [2, pics.l_pine, [18, 18], 1, '#ffffff', 0.42], rustic: [2, pics.l_rustic, [16, 16], 0, '#ffffff', 0.10], brick: [4, pics.l_brick, [18, 18], 0, '#ffffff', 0.95], brick2: [4, pics.l_brick, [18, 18], 0, '#8A8078', 0.9], throwa: [3, pics.l_herring, [12, 12], 2, '#ffffff', 1], throwb: [3, pics.l_hex, [12, 12], 2, '#ffffff', 1], jfloor: [0, pics.j_floor, [20, 20], 0, '#ffffff', 0.36], jrug: [3, pics.j_rug, [16, 16], 2, '#ffffff', 1], desk: [2, pics.j_desk, [18, 18], 1, '#ffffff', 0.46], duvet: [3, pics.j_duvet, [16, 16], 2, '#ffffff', 1], jcurt: [3, pics.j_curt, [10, 10], 0, '#ffffff', 1],
      grey: [1, pics.noise, [40, 40], 0, '#A3ABB6', 0.93], grey2: [1, pics.noise, [40, 40], 0, '#9C958C', 0.93], cream: [1, pics.noise, [40, 40], 0, '#C9B694', 0.93], dim: [1, pics.noise, [40, 40], 0, '#8F99A8', 0.93], dim2: [1, pics.noise, [40, 40], 0, '#5A5F69', 0.93], dark: [6, pics.noise, [40, 40], 0, '#2A2119', 0.95], ceil: [5, pics.noise, [40, 40], 0, '#B9B0A2', 0.95], white: [6, pics.noise, [40, 40], 0, '#CFCAC0', 0.55] };
    const mats = {}, gone = [0, 0, 0, 0, 0], matOf = (k) => (mats[k] = mats[k] || surf(...F[k])), offWall = (p, X, y, Z, n) => {      // how dark it is there: into the corners, under the furniture
      let v = 1; for (const [ax, W0, a0, a1, cut] of walls[p]) { const d = Math.abs((ax === 'x' ? X : Z) - W0), a = ax === 'x' ? Z : X; if (d < 0.9 && Math.abs(ax === 'x' ? n[0] : n[2]) > 0.5) continue; if (d > 16 || a < a0 - 2 || a > a1 + 2 || cut.some(([b, c, , t]) => a > b + 3 && a < c - 3 && y < t)) continue; v *= 1 - 0.42 * Math.exp(-d / 5); }
      if (Math.abs(n[1]) < 0.5) v *= 1 - 0.30 * Math.exp(-y / 5) - 0.34 * Math.exp(-(CEIL - y) / 7); if (n[1] > 0.5 && y < 1) for (const [x0, x1, z0, z1, k, soft] of dim) { const d = Math.min(X - x0, x1 - X, Z - z0, z1 - Z); if (d > 0) v *= lerp(1, k, clamp(d / soft, 0, 1)); } return v; };
    for (const key in faces) {
      const [p, k] = key.split('|'), f = faces[key], n = f.p.length / 3, l = new Uint8Array(n * 4), fl = new Uint8Array(n * 2), g = new T.BufferGeometry(), nor = [0, 0, 0];
      for (let i = 0; i < n; i++) { nor[0] = f.n[i * 3]; nor[1] = f.n[i * 3 + 1]; nor[2] = f.n[i * 3 + 2]; const X = f.p[i * 3], y = f.p[i * 3 + 1], Z = f.p[i * 3 + 2]; shine(lights[p], X, y, Z, nor[0], nor[1], nor[2], gone); const d = offWall(p, X, y, Z, nor); l[i * 4] = byte(gone[0]); l[i * 4 + 1] = byte(gone[1]); l[i * 4 + 2] = byte(gone[2]); l[i * 4 + 3] = 255 * d; fl[i * 2] = byte(gone[3]); fl[i * 2 + 1] = byte(gone[4]); }
      g.setAttribute('position', new T.Float32BufferAttribute(f.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(f.n, 3)); g.setAttribute('aR', new T.Float32BufferAttribute(f.r, 2)); g.setAttribute('aL', new T.BufferAttribute(l, 4, true)); g.setAttribute('aF', new T.BufferAttribute(fl, 2, true)); g.setIndex(f.i); const m = new T.Mesh(g, matOf(k)); m.receiveShadow = true; m.castShadow = /pine|rustic|desk|plank|throw|duvet/.test(k); shells[p].add(m);
    }
    const stuff = LS.toy(false, null, false, { key: 'inn', edit: LIT }), small = [];
    for (const key in zones) { const [p, size] = key.split('|'), m = new T.Mesh(merge(zones[key], lights[p]), stuff); m.castShadow = m.receiveShadow = true; parts[p].add(m); if (size === 'f') small.push(m); }
    { const m = new T.Mesh(merge(clean, lights.lounge), LS.toy(false, null, false, { key: 'innclean', edit: (s) => { LIT(s); s.uniforms.uMuddy = { value: 0 }; s.fragmentShader = s.fragmentShader.replace('float muck = ', 'float muck = 0.0 * '); } })); m.castShadow = m.receiveShadow = true; parts.lounge.add(m); }

    /* ----- soft shadows under it all ----- */
    const CORN = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]], shadowMat = LS.bend(new T.MeshBasicMaterial({ map: LS.dot(), color: '#0B0704', transparent: true, opacity: 0.58, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 'home_blob', NEAR);
    for (const q in spots) { if (!spots[q].length) continue; const g = new T.BufferGeometry(), p = [], u = [], ix = [], v = new V3(); spots[q].forEach(([M, w, l, cx, cz], i) => { CORN.forEach(([a, b], k) => { v.set(cx + a * w, 0.05 + (i % 5) * 0.004, cz + b * l).applyMatrix4(M); p.push(v.x, v.y, v.z); u.push(k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0); }); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); const m = new T.Mesh(g, shadowMat); m.renderOrder = 1; parts[q].add(m); }
    const under = new T.PlaneGeometry(1, 1).rotateX(-R90), carSpot = new T.Mesh(under, shadowMat); carSpot.renderOrder = 2; carSpot.visible = false; scene.add(carSpot);

    /* ----- pictures and screens ----- */
    const names = ['POPS', 'MIKA', 'MOLLY'], plate = (name) => LS.tex(LS.canvas(384, 156, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#C9A04A'); g.addColorStop(0.45, '#F1D58A'); g.addColorStop(1, '#B98B36'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(80,52,14,.55)'; x.lineWidth = 5; x.strokeRect(9, 9, w - 18, h - 18); x.font = '700 92px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#3A2408'; x.fillText(name, w / 2, h / 2 + 5, w - 50); }), { clamp: true });
    const lapP = () => LS.tex(LS.canvas(256, 160, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#1E3C64'); g.addColorStop(1, '#5E86A8'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.86)'; x.fillRect(40, 26, 120, 96); x.fillStyle = '#9AA6B4'; for (let i = 0; i < 7; i++) x.fillRect(50, 38 + i * 11, 60 + ((i * 37) % 40), 4); x.fillStyle = 'rgba(20,26,34,.9)'; x.fillRect(0, h - 12, w, 12); }), { clamp: true });
    const dull = () => LS.tex(LS.canvas(128, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0B0C10'); g.addColorStop(0.5, '#1C1E26'); g.addColorStop(1, '#0A0B0E'); x.fillStyle = g; x.fillRect(0, 0, w, h); }), { clamp: true });
    // The telly shows what he has just seen, small, a few times a second. If the phone will not hand the picture over, it stays a dark telly with a light on.
    const TV = LS.canvas(256, 144, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 150); g.addColorStop(0, '#2C4668'); g.addColorStop(1, '#0C1420'); x.fillStyle = g; x.fillRect(0, 0, w, h); }), tvT = LS.tex(TV, { clamp: true, aniso: 2 }), tvX = TV.getContext('2d', { alpha: false }); tvT.generateMipmaps = false; tvT.minFilter = T.LinearFilter; let told = 0, sulk = 0, posed = 0, tvDist = 1e9;
    const film = (view) => { try { const w = view.width, h = view.height, a = 16 / 9, cw = Math.min(w, h * a), ch = cw / a; tvX.drawImage(view, (w - cw) / 2, clamp(h * 0.52 - ch / 2, 0, h - ch), cw, ch, 0, 0, 256, 144); tvT.needsUpdate = true; } catch (e) { sulk++; } };
    LS.tele = (view, now) => {
      if (!root.visible || sulk > 3) return;
      // Walking about without the car, he would only see the telly on the telly. So then it has one picture on it: him, sat at the front door, as he left himself
      if (LS.game.mode === 'roam') { if (!posed) posed = now; if (posed > 0 && now - posed > 0.7) { film(view); posed = -1; } return; } posed = 0;
      if (!parts.tele.visible || tvDist > 360 || (now >= told && now - told < 0.1)) return; told = now; film(view);
    };
    const picOf = { lap: lapP, dull, tele: () => tvT }, seen = {}; for (const n of names) picOf[n] = () => plate(n);
    for (const { p, pic, w, h, M, glow } of flats) { const key = p + pic + glow, map = picOf[pic] ? (seen[pic] = seen[pic] || picOf[pic]()) : pics[pic]; if (!map) continue; const m = new T.Mesh(new T.PlaneGeometry(w, h), (seen[key] = seen[key] || LS.bend(new T.MeshBasicMaterial({ map, color: new T.Color(glow, glow * 0.97, glow * 0.90) }), 'inn_pic', NEAR))); m.matrixAutoUpdate = false; m.matrix.copy(M); parts[p].add(m); }

    /* ----- daylight at the windows, cold, with frost in the corners ----- */
    { const day = LS.bend(new T.MeshBasicMaterial({ map: LS.tex(LS.canvas(256, 256, (x) => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#9FB6D2'); g.addColorStop(0.6, '#C9D6E6'); g.addColorStop(1, '#8E9CAE'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); for (const [a, b] of [[0, 0], [256, 0], [0, 256], [256, 256]]) { const q = x.createRadialGradient(a, b, 0, a, b, 120); q.addColorStop(0, 'rgba(240,248,255,.9)'); q.addColorStop(1, 'rgba(240,248,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); } }), { clamp: true }), color: new T.Color(1.15, 1.2, 1.3), side: T.DoubleSide }), 'inn_pic', NEAR), by = {};
      for (const [p, A, U_, h] of panes) (by[p] = by[p] || []).push([A, U_, h]); for (const p in by) { const g = new T.BufferGeometry(), v = [], u = [], ix = []; by[p].forEach(([A, U_, h], i) => { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { v.push(A[0] + U_[0] * a, A[1] + h * b, A[2] + U_[2] * a); u.push(a, b); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); shells[p].add(new T.Mesh(g, day)); } }

    /* ----- the glow round bulbs and candles ----- */
    const glow = bulbs.map((a, i) => { if (!a.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a.flat(), 3)); const m = new T.Points(g, new T.PointsMaterial({ map: LS.dot(), size: [1.9, 5.5, 34][i], color: ['#FFB85A', '#FFDDA6', '#FFB820'][i], transparent: true, opacity: [0.95, 0.5, 0.34][i], blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.renderOrder = 5; root.add(m); return m; });

    /* ----- how high whatever is off the road is standing ----- */
    const TOPS = [[IN.on, IN.tail, -25, 13.2, IN.table], [IN.over, IN.lip, -13.4, 13.4, IN.glass], [IN.sheet, IN.foot, -15, 19, IN.bed]].map(([a, b, x0, x1, y]) => { const p = spot(a, x0), q = spot(b, x1); return [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1]), y]; }).concat([[-1199.4, -866, -999, -949.6, IN.desk], [-907, -866, -949.6, -914, IN.desk]]);
    const land = (s, x) => { if (Math.abs(x) <= 11.2) return H(Math.max(0, s)); const [X, Z] = spot(s, x); for (const [a0, a1, b0, b1, y] of TOPS) if (X >= a0 && X <= a1 && Z >= b0 && Z <= b1) return y; return 0; };
    const SUN = new V3(0.36, 0.76, 0.54).normalize(), eye2 = [0, 0], G = new T.Matrix4(), SZ = {}; let fire = 1, telly = 1;
    LS.inn = guide(W, solid, CEIL, DOORH);
    return {
      root, land, spot, parts, show(v) { root.visible = v; if (!v) carSpot.visible = false; }, get tris() { let n = 0; root.traverse((m) => { if (m.isMesh && m.visible) n += m.geometry.index.count / 3; }); return n; },
      update(run, dt, cam, eye) {
        root.matrix.copy(LS.room); root.matrixWorldNeedsUpdate = true; if (!root.visible) { carSpot.visible = false; return; }
        LS.toRoom(cam.position.x, cam.position.z, eye2); const s = eye ? eye.s : run.s, hereIn = eye && NEXT[LS.inn.partAt(eye.x, eye.z)]; for (const k in parts) { parts[k].visible = hereIn ? hereIn.includes(k) : s > PARTS[k][0] && s < PARTS[k][1]; shells[k].visible = hereIn ? hereIn.includes(k) : s > SHELL[k][0] && s < SHELL[k][1]; }
        for (const m of small) { const b = m.geometry.boundingSphere; m.visible = Math.hypot(b.center.x - eye2[0], b.center.z - eye2[1]) < b.radius + (low ? 95 : 150); } tvDist = Math.hypot(eye2[0] + 420.7, eye2[1] + 632);
        // the light on the ceiling: always from behind him and a bit above, whichever room it is. LS.dir is put back by the game when he goes somewhere else
        { const u = LS.U.uRoom.value, c = u.x, n = u.y; LS.dir.set(c * SUN.x + n * SUN.z, SUN.y, c * SUN.z - n * SUN.x); }
        const t = LS.U.uTime.value; fire = 0.82 + 0.16 * Math.sin(t * 9.1) + 0.10 * Math.sin(t * 17.3 + 1) + 0.06 * Math.sin(t * 31.7); telly = 0.86 + 0.12 * Math.sin(t * 3.7) + 0.10 * Math.sin(t * 11.9 + 2); FLICK.uFire.value.setRGB(1.0 * fire, 0.27 * fire, 0.045 * fire); FLICK.uTele.value.setRGB(0.30 * telly, 0.45 * telly, 0.95 * telly);
        const g = land(run.s, run.x), h = Math.max(0, run.y - Sim.REST - g), k = 1 / (1 + h * 0.25); carSpot.visible = h < 14; carSpot.position.set(run.x, g + 0.075, -run.s); carSpot.rotation.set(Math.atan((H(Math.max(0, run.s) + 1) - H(Math.max(0, run.s - 1))) / 2), run.yaw || 0, 0, 'XYZ'); carSpot.scale.set(5.4 * (0.55 + 0.45 * k), 1, 8.4 * (0.55 + 0.45 * k));
        if (glow[0]) glow[0].material.opacity = 0.80 + 0.2 * Math.sin(t * 2.1); if (glow[1]) glow[1].material.opacity = 0.44 + 0.05 * Math.sin(t * 9);
      },
      label(n, M, item) { if (!SZ[n]) { const u = LS.model(n).userData; SZ[n] = new T.Matrix4().makeScale((u.hi[0] - u.lo[0]) * 1.75, 1, (u.hi[2] - u.lo[2]) * 1.75).setPosition((u.hi[0] + u.lo[0]) / 2, 0.075, (u.hi[2] + u.lo[2]) / 2); } item('blob2_', under, shadowMat).add(G.multiplyMatrices(M, SZ[n])); },
      // What each thing does when he hits it. a: which side of him it was on. bit() throws one piece. By the sideboard everything goes the other way, and not far.
      smash(it, run, bit, a, v, y, g) {
        const r = Math.random, m = it.look || it.model, holy = it.s > IN.keep[0] - 40 && it.s < IN.keep[1] + 30, side_ = holy ? -1 : a, k = holy ? 0.35 : 1, toss = (model, q) => bit(Object.assign({ model, x: it.x + (r() - 0.5) * 0.8, y: y + 0.3 + r() * 0.8, s: it.s + (r() - 0.5), vx: (holy ? -(1 + r() * 7) : (r() - 0.35) * side_ * 10), vy: 4 + r() * 8 * (holy ? 0.6 : 1), vs: v * (0.4 + r() * 0.6) * (holy ? 0.6 : 1), w: (r() - 0.5) * 24, ry: r() * 6, ax: r(), az: r() - 0.5, r: 0.12, up: 0.45, drag: 0.6, k: 1, g }, q));
        const main_ = (q) => toss(m, Object.assign({ x: it.x, s: it.s + 0.4, ry: (it.turn - 0.5) * 1.8, vx: side_ * (4 + r() * 5) * (holy ? 0.8 : 1), vy: 5 + r() * 4, vs: v * 0.62 * (0.55 + 0.45 * k) + 2, w: 3 + r() * 5, ax: 1, ay: 0.4, az: side_, up: 0.42, drag: 0.68, life: 3.4 }, q)), scrap = (n, model, size, q) => { for (let i = 0; i < n; i++) toss(model, Object.assign({ k: size * (0.7 + r() * 0.6) }, q)); };
        if (/^gift/.test(m)) { main_(); scrap(9, 'cubelet', 0.7); return; } if (/^j_(cubie)/.test(m)) { scrap(12, 'cubelet', 0.7); return; } if (/^h_(teds|polar)$/.test(m)) { main_({ vy: 9 + r() * 4, up: 0.72 }); scrap(4, 'cubelet', 0.4); return; }
        if (/crisp/.test(m)) { main_({ up: 0.3 }); if (m === 'l_crisps') for (let i = 0; i < 7; i++) toss('l_crisp', { k: 0.5 + r() * 0.5, g: 0.5 }); return; } if (/^l_(log|cone)$/.test(m)) { main_({ w: 8 + r() * 6, r: 0.4 }); scrap(7, 'splint', 0.6); return; } if (/^(l_pen|j_pen|l_dart)/.test(m)) { main_({ w: 14 + r() * 8 }); return; }
        if (/^j_(bott|spray|cream|can|roll)|^h_bell|^l_ball/.test(m)) { main_({ w: 8 + r() * 6, r: 0.4, up: /ball|bell/.test(m) ? 0.72 : 0.45 }); scrap(3, 'cubelet', 0.3); return; }
        main_(); scrap(6, 'splint', 0.45); scrap(3, 'cubelet', 0.35);
      },
      // everything he can meet, so it can be unpacked a piece at a time while he looks at the start line
      stock: () => [HALL, LOUNGE, BACK, DEN].flatMap((i) => [...Sim.ROOMS[i].heavy, ...Sim.ROOMS[i].light].map(([m]) => m)).concat('cubelet', 'splint', 'h_ramp', 'l_mega', 'j_skate', 'j_mega', 'l_crisp').filter((n, i, all) => LS.has(n) && all.indexOf(n) === i),
    };
  };

  /* ---------- looking round without the car: roam.js moves the camera, this keeps it inside the walls ---------- */
  function guide(W, solid, CEIL, DOORH) {
    const NEAR_ = 1.7, G = NEAR_, way = [];      // rooms and the doorways between them, as boxes he may be in: [x, x, low, high, z, z]
    const free = [[W.hall, CEIL], [W.lounge, CEIL], [W.tele, CEIL], [W.back, CEIL], [W.den, CEIL], [W.desk, CEIL]].map(([[a, b, c, d], h]) => [a + G, b - G, G, h - G, c + G, d - G]).concat([[-25, -15, G, DOORH - G, -306 + G, -262 - G], [-462 + G, -372 - G, G, CEIL - G, -320, -309], [-470, -458, G, DOORH - G, -622.6 + G, -584.6 - G], [-906 + G, -862 - G, G, DOORH - G, -630, -618], [-947, -936, G, CEIL - G, -1000 + G, -900 - G]]);
    for (let s = -10; s <= IN.wall; s += 8) { const q = walk(Math.max(0, s), [0, 0, 0, 0]); way.push([q[0], q[1] - Math.min(0, s), s]); }
    const inside = (b, p, e) => p.x >= b[0] - e && p.x <= b[1] + e && p.y >= b[2] - e && p.y <= b[3] + e && p.z >= b[4] - e && p.z <= b[5] + e;
    // The flight he is given the first time: close up to the nutcracker, away from it backwards up the hall, round past the hall table, and down to where he is sitting. [where it is, what it is looking at]
    const WAY = [[[-3, 16.4, -273], [-7.6, 16.8, -299]], [[-2.4, 16.8, -265], [-7.4, 16.8, -299]], [[-3, 19, -232], [-3.4, 16, -299]], [[-6, 21.5, -186], [3, 15, -270]], [[-7.5, 22, -148], [5, 14, -240]], [[-8, 22, -142], [15, 9, -132]], [[-6, 22.5, -122], [10, 13, -74]], [[4, 23, -86], [-4, 13, -34]], [[11, 24, -50], [0, 15, -6]], [[16, 24.5, -34], [0, 18.6, -8]]];
    const curve = (k, u, i) => { const n = WAY.length - 1, t = clamp(u, 0, 1) * n, j = Math.min(n - 1, Math.floor(t)), w = t - j, g = (q) => WAY[clamp(q, 0, n)][k][i], A = g(j - 1), B = g(j), C = g(j + 1), D = g(j + 2); return 0.5 * (2 * B + (C - A) * w + (2 * A - 5 * B + 4 * C - D) * w * w + (3 * B - A - 3 * C + D) * w * w * w); }, dir = new V3();
    const Q = [0, 0, 0, 0], unbend = (v) => { let s = 0, x = 0, b = 1e18; for (const [X, Z, t] of way) { const d = (X - v.x) * (X - v.x) + (Z - v.z) * (Z - v.z); if (d < b) { b = d; s = t; } } if (s <= 0) return; for (let i = 0; i < 6; i++) { walk(s, Q); const dx = v.x - Q[0], dz = v.z - Q[1], c = Math.cos(Q[2]), n = Math.sin(Q[2]); s = Math.max(0, s + dx * n - dz * c); x = dx * c + dz * n; } v.x = x; v.z = -s; };
    // Where the button takes him when he is looking round. at: the middle of it. from: which side to stand. w, h: half its width and height, so it fits whichever way he holds the phone
    const STOPS = [['The nutcracker', [-6.4, 16, -299], [0.12, 0.10, 1], 8, 17], ['The sideboard', [-251.5, 25.4, -308], [0.95, 0.16, 0.30], 9, 12], ['The fire', [-456, 23, -287.9], [1, 0.02, 0], 27, 20], ['The telly', [-420.7, 27, -630], [0.02, 0.02, 1], 36, 22], ['The tiger', [-399.3, 17.6, -448.6], [-0.36, 0.08, 0.93], 7.6, 8.8], ['The photo', [-914.8, 23, -603.6], [1, 0.0, 0.02], 11, 9], ['The cube', [-884, 21.6, -990.6], [0.10, 0.22, 1], 9.8, 11.4], ['The lamp', [-1181.4, 26.6, -964.4], [1, 0.06, 0.04], 10.4, 13.4]]; let next = 0, ride = null, last = 0;
    const clear = (a, b) => { const n = Math.ceil(a.distanceTo(b) / 1.6), q = dir; for (let i = 1; i < n; i++) { q.lerpVectors(a, b, i / n); if (!free.some((f) => inside(f, q, 0.02)) || solid.some(([x0, x1, y0, y1, z0, z1]) => q.x > x0 - 1 && q.x < x1 + 1 && q.y > y0 - 1 && q.y < y1 + 1 && q.z > z0 - 1 && q.z < z1 + 1)) return false; } return true; };
    const button = document.createElement('button'); button.id = 'stop'; button.innerHTML = '<span></span><svg viewBox="0 0 24 24"><path d="M8 4l8 8-8 8" fill="none" stroke="#F5BC3A" stroke-width="4" stroke-linecap="square"/></svg>'; const label = () => { button.firstChild.textContent = STOPS[next][0]; }; label(); LS.game.ui.app.append(button);
    button.addEventListener('click', () => {
      const G = LS.game, [, at, from, w, h] = STOPS[next], c = G.cam; if (G.mode !== 'roam') return; next = (next + 1) % STOPS.length; label(); G.sound.play('whoosh'); const t = Math.tan((c.fov * PI) / 360), far = Math.max((h * 1.18) / t, (w * 1.10) / (t * c.aspect)), l = Math.hypot(...from), to = new V3(at[0] + (from[0] / l) * far, at[1] + (from[1] / l) * far, at[2] + (from[2] / l) * far), was = to.clone(); LS.inn.keepOut(to, was);
      dir.set(at[0] - to.x, at[1] - to.y, at[2] - to.z).normalize(); const a = Math.atan2(dir.x, -dir.z), e = Math.asin(clamp(dir.y, -1, 1)), p = G.roam.p, d = p.distanceTo(to); if (d < 420 && clear(p.clone(), to)) { ride = { to, a, e, from: null, t: 0, T: clamp(d / 62, 1.0, 3.4) }; last = performance.now(); } else { ride = null; G.ui.wipe(() => { if (G.mode === 'roam') G.roam.put(to.x, to.y, to.z, a, e); }); }
    });
    return {
      stops: STOPS, get riding() { return !!ride; },      // for the tests
      partAt(X, Z) { return Z > -310 && X > -20 ? 'hall' : Z > W.lounge[2] ? 'lounge' : X > -464 && Z > -640 ? 'tele' : Z > -623.6 ? 'back' : 'den'; },
      // main.js bends whatever it is given round the road, so past the first corner a spot has to be handed over as so far along and so far across
      fly(u, pos, look, eye) { pos.set(curve(0, u, 0), curve(0, u, 1), curve(0, u, 2)); look.set(curve(1, u, 0), curve(1, u, 1), curve(1, u, 2)); dir.copy(look).sub(pos).normalize(); this.know(pos, dir, eye); look.copy(pos).addScaledVector(dir, 5); unbend(pos); unbend(look); return eye; },
      // On the way to one of the stops. Gives the way to face, or nothing if he is not going anywhere. A thumb on the glass lets go of it.
      ride(dt, p, a, e, his) { const now = performance.now(); if (!ride) return null; if (his || now - last > 600) { ride = null; return null; } last = now; const r = ride; if (!r.from) { r.from = p.clone(); r.a0 = a; r.e0 = e; r.da = Sim.wrap(r.a - a); } r.t += dt; const u = ease(0, 1, clamp(r.t / r.T, 0, 1)); p.lerpVectors(r.from, r.to, u); if (r.t >= r.T) ride = null; return [r.a0 + r.da * u, lerp(r.e0, r.e, u)]; },
      // How far along the drive this spot counts as being, which decides the light
      know(q, f, eye) { eye.x = q.x; eye.y = q.y; eye.z = q.z; eye.fx = f.x; eye.fy = f.y; eye.fz = f.z; let b = 1e18; for (const [X, Z, s] of way) { const d = (X - q.x) * (X - q.x) + (Z - q.z) * (Z - q.z); if (d < b) { b = d; eye.s = Math.max(0, s); } } return eye; },
      keepOut(p, was) {
        if (!free.some((b) => inside(b, p, 0))) { let d = 1e18, to = null; for (const b of free) { if (!inside(b, was, 0.05)) continue; const x = clamp(p.x, b[0], b[1]), y = clamp(p.y, b[2], b[3]), z = clamp(p.z, b[4], b[5]), q = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y) + (z - p.z) * (z - p.z); if (q < d) { d = q; to = [x, y, z]; } } if (!to) for (const b of free) { const x = clamp(p.x, b[0], b[1]), y = clamp(p.y, b[2], b[3]), z = clamp(p.z, b[4], b[5]), q = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y) + (z - p.z) * (z - p.z); if (q < d) { d = q; to = [x, y, z]; } } p.set(to[0], to[1], to[2]); }
        for (let n = 0; n < 2; n++) for (const [x0, x1, y0, y1, z0, z1] of solid) {
          const b = [p.x - x0 + G, x1 + G - p.x, p.y - y0 + G, y1 + G - p.y, p.z - z0 + G, z1 + G - p.z]; let i = 0; for (let k = 1; k < 6; k++) if (b[k] < b[i]) i = k; if (b[i] <= 0) continue;
          if (i === 0) p.x = x0 - G; else if (i === 1) p.x = x1 + G; else if (i === 2) p.y = y0 - G; else if (i === 3) p.y = y1 + G; else if (i === 4) p.z = z0 - G; else p.z = z1 + G;
        }
      },
    };
  }

  /* ---------- its box on the map panel, under the kitchen's, once he has been in there ---------- */
  const ICON = '<svg viewBox="0 0 48 48"><path d="M4 25 24 7l20 18-3.4 3.6L24 13.8 7.4 28.6z" fill="#A5291C" stroke="#0C0A08" stroke-width="2.4" stroke-linejoin="round"/><path d="M9.5 26.5 24 13.8l14.5 12.7V42h-29z" fill="#CFC3A6" stroke="#0C0A08" stroke-width="2.4" stroke-linejoin="round"/><path d="M20 42V30h8v12z" fill="#5A3A22" stroke="#0C0A08" stroke-width="2"/><path d="M12.6 29h5v5h-5zM30.4 29h5v5h-5z" fill="#FFC23A" stroke="#0C0A08" stroke-width="1.8"/><path d="M33 9.5h4.6v8L33 13.4z" fill="#6E5038" stroke="#0C0A08" stroke-width="2"/></svg>';
  LS.roomsBox = (ends, save, act, el, num) => {
    if (LS.roomsOff() || !(save.seen.home || save.rnd || save.seen.house)) return; const box = el('button', 'way gift' + (save.map.k === 'house' ? ' on' : '')), n = save.hrnd | 0, far = save.hkit | 0; box.style.gridColumn = '1 / -1';
    box.innerHTML = `<span class="ico">${ICON}</span><span><b>The house</b>${n ? (far > 5 ? `${num(far)} m of ${num(IN.end)}` : 'Got through it ' + (n > 1 ? num(n) + ' times' : 'once')) : far > 5 ? `Furthest ${num(far)} m of ${num(IN.end)}` : 'The kitchen door is open'}</span>`; box.onclick = () => act.travel({ k: 'house', n: Math.max(1, n + 1) }); ends.append(box);
  };
  { const q = document.createElement('style'); q.textContent = '[data-map=house][data-mode=home] #look { visibility: visible; } #stop { visibility: hidden; position: absolute; z-index: 6; right: calc(12px + var(--r)); top: calc(54px + var(--t)); height: 42px; padding: 0 9px 0 14px; border-radius: 5px; background: var(--dark) center / 300px; box-shadow: var(--lip), 0 0 0 2px #0C0A08, var(--drop); display: flex; align-items: center; gap: 6px; font: 800 16px/1 var(--txt); color: inherit; } #stop svg { width: 20px; height: 20px; } #stop:active { transform: translateY(2px); } [data-map=house][data-mode=roam] #stop { visibility: visible; }'; document.head.append(q); }
})();
