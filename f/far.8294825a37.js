/* Long Shot 2: the far side of his moon. Grey dust for 250 metres, and after that it is cheese. The ground, the lakes, the holes, what stands
   beside the road and who lives there. The rules for it are in sim.js with all the others. Its models are only fetched when he goes there,
   and nothing in the game says a word about any of it until the moon is his. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, { RIM, REST, CHEESE, CRUST, TASTES, tasteOf, clamp, lerp, ease, rng } = Sim, f1 = (n) => n.toFixed(1);

  /* ---------- fetching ---------- */
  // Each file comes down once, whoever asks first: the shop in the yard wants the helmet and the mouse as well. probe: something that is in it
  const asked = {}, once = (src, probe) => (LS.has(probe) ? Promise.resolve() : asked[src] || (asked[src] = new Promise((ok, no) => {
    const url = (window.FILES && window.FILES[src]) || src, here = () => (LS.has(probe) ? ok() : no(new Error('no ' + src))), add = () => { const q = document.createElement('script'); q.src = url; q.onload = here; q.onerror = here; document.head.append(q); };
    const was = [...document.scripts].find((q) => q.getAttribute('src') === url); if (!was) { add(); return; } was.addEventListener('load', here); setTimeout(() => { if (!LS.has(probe)) add(); }, 6000);      // on its way already, or it never came
  }).catch((e) => { asked[src] = null; throw e; })));
  LS.fetchOnce = once; let far_ = null; LS.loadFar = () => far_ || (far_ = Promise.all([once('moon_models.js', 'm_board'), once('classic_models.js', 'hat_bowl')]).then(() => { LS.farReady = true; }).catch((e) => { far_ = null; throw e; }));

  /* ---------- the light, and what each stretch throws up ---------- */
  LS.LOOK[CHEESE] = { fog: '#1B150D', haze: '#4A3A22', top: '#020308', mid: '#0B0906', cloud: 0, star: 1, sun: '#FFF8EA', sunI: 5.2, sky: '#50525E', gnd: '#7A5522', amb: 0.95, env: 'moon', envI: 0.5, rim: '#FFE2A8', dust: '#D8A03A', mud: '#6E4310', tint: [1, 1, 1], sat: 1, grass: 0, wet: 0, fogK: 0.0030, line: 'cheese' };
  // dust: what comes off the wheels and lies on everything. mud: what sticks to him. gnd: what colour the ground throws back up. Then the shape of the hills: how lumpy, how high
  const OWN = [['#8B8D97', '#585A64', '#3A3C46', 1.5, 13], ['#DBA136', '#7A480E', '#8A5C1C', 1.7, 17], ['#D8CDAE', '#4E6A66', '#6E6C5E', 1.2, 20], ['#D9741A', '#A84206', '#8E3C0A', 0.9, 9], ['#D9B27C', '#6A1E14', '#7C3A22', 0.8, 10]].map(([d, m, g, lump, hill]) => ({ dust: new T.Color(d), mud: new T.Color(m), gnd: new T.Color(g), lump, hill }));

  /* ---------- the skyline: what was left on the table ---------- */
  LS.farLine = (x, W, H, bas, wavy, R) => {
    const G = '#0f0', F = '#a00', path = (col, f) => { x.fillStyle = col; x.beginPath(); f(); x.fill('evenodd'); }, at = (a, pts) => { x.moveTo(a + pts[0][0], bas - pts[0][1]); for (const [u, v] of pts.slice(1)) x.lineTo(a + u, bas - v); x.closePath(); };
    const wedge = (col, a, w, h) => path(col, () => { at(a, [[0, -30], [0, h * 0.94], [w, h * 0.30], [w, -30]]); for (let i = 0; i < 5; i++) { const u = 0.10 + R() * 0.62, r = h * (0.05 + R() * 0.08); x.moveTo(a + w * u + r, bas - h * (1 - 0.72 * u) * (0.25 + R() * 0.4)); x.arc(a + w * u, bas - h * (1 - 0.72 * u) * (0.25 + R() * 0.4), r, 0, 7); } });
    const bottle = (col, a, h) => { const w = h * 0.15; path(col, () => at(a, [[-w, -30], [-w, h * 0.52], [-w * 0.8, h * 0.60], [-w * 0.34, h * 0.70], [-w * 0.34, h * 0.93], [-w * 0.42, h * 0.94], [-w * 0.42, h], [w * 0.42, h], [w * 0.42, h * 0.94], [w * 0.34, h * 0.93], [w * 0.34, h * 0.70], [w * 0.8, h * 0.60], [w, h * 0.52], [w, -30]])); };
    const glass = (col, a, h) => { const w = h * 0.24; path(col, () => at(a, [[-w, -30], [-w, 2], [-w * 0.2, 5], [-w * 0.13, h * 0.42], [-w * 0.8, h * 0.56], [-w, h * 0.74], [-w * 0.86, h], [w * 0.86, h], [w, h * 0.74], [w * 0.8, h * 0.56], [w * 0.13, h * 0.42], [w * 0.2, 5], [w, 2], [w, -30]])); };
    const wheel = (col, a, w, h) => path(col, () => { at(a, [[-w, -30], [-w, h * 0.86], [-w * 0.93, h], [w * 0.2, h], [w * 0.24, h * 0.30], [w * 0.62, h * 0.16], [w * 0.66, h], [w * 0.93, h], [w, h * 0.86], [w, -30]]); });
    const stick = (col, a, h) => { x.strokeStyle = col; x.lineWidth = 1.6; x.beginPath(); x.moveTo(a - 2, bas + 10); x.lineTo(a + 5, bas - h); x.stroke(); x.save(); x.translate(a, bas); x.rotate(0.08); x.fillStyle = col; x.fillRect(-9, -h * 0.55, 18, 17); x.beginPath(); x.arc(1, -h * 0.72, 8, 0, 7); x.fill(); x.fillRect(-7, -h * 0.94, 13, 12); x.restore(); };
    const grapes = (col, a, h) => { x.fillStyle = col; for (let i = 0; i < 26; i++) { const u = R(), r = h * 0.12; x.beginPath(); x.arc(a + (R() - 0.5) * h * 1.5 * (1 - u * 0.7), bas + 6 - u * h, r, 0, 7); x.fill(); } };
    wavy(F, bas - 4, 26, 3, 5); wavy(G, bas + 14, 22, 6, 6);
    for (const [k, a, s] of [[bottle, 236, 150], [glass, 330, 104], [bottle, 905, 128], [glass, 1015, 92], [bottle, 1400, 158], [glass, 1760, 110]]) k(F, a, s);
    for (const [a, w, h] of [[60, 120, 62], [520, 150, 76], [1130, 130, 70], [1560, 150, 66]]) wedge(F, a, w, h); for (const [a, w, h] of [[430, 74, 40], [790, 90, 48], [1290, 70, 44], [1900, 92, 50]]) wheel(G, a, w, h);
    for (const [a, h] of [[150, 74], [612, 96], [700, 66], [1214, 84], [1480, 70], [1840, 92], [1990, 62]]) stick(G, a, h); for (const [a, h] of [[380, 40], [960, 46], [1660, 42]]) grapes(G, a, h);
  };

  /* ---------- pictures made here rather than fetched ---------- */
  // pits: which way the ground leans round every hole (r, g), how deep it is (b), and the blue in blue cheese (a). One sheet is 22 m of it.
  // crisp: one cracker, the same way: the lean, how toasted (b), and where there is any cracker at all (a).
  let made = null;
  function sheets() {
    if (made) return made; const R = rng(8);
    const build = (N, H, B, A, k) => { const D = new Uint8Array(N * N * 4), m = N - 1; for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) { const q = o * 4; D[q] = clamp(128 + (H[j * N + ((i - 1) & m)] - H[j * N + ((i + 1) & m)]) * k, 0, 255); D[q + 1] = clamp(128 + (H[((j - 1) & m) * N + i] - H[((j + 1) & m) * N + i]) * k, 0, 255); D[q + 2] = B[o] * 255; D[q + 3] = A[o] * 255; }
      const t = new T.DataTexture(D, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LS.aniso || 4; t.needsUpdate = true; return t; };
    const N = 512, H = new Float32Array(N * N), B = new Float32Array(N * N), A = new Float32Array(N * N), all = [];
    const pit = (cx, cy, r) => { const e = Math.ceil(r * 1.3), w = R() * 6, z = 0.05 + R() * 0.09; for (let j = -e; j <= e; j++) for (let i = -e; i <= e; i++) { const d = (Math.hypot(i, j) / r) * (1 + z * Math.sin(Math.atan2(j, i) * 3 + w)); if (d > 1.28) continue; const o = ((cy + j) & (N - 1)) * N + ((cx + i) & (N - 1)); if (d < 1) { H[o] = Math.min(H[o], -r * 0.62 * Math.sqrt(1 - d * d)); B[o] = Math.max(B[o], ease(1, 0.62, d)); } else if (H[o] >= 0) H[o] = Math.max(H[o], r * 0.10 * (1 - ease(1, 1.28, d))); } };
    for (const [n, lo, hi] of [[9, 24, 42], [24, 10, 20], [96, 2.5, 7]]) for (let i = 0; i < n; i++) for (let go = 0; go < 30; go++) { const r = lo + R() * (hi - lo), x = (R() * N) | 0, y = (R() * N) | 0; if (all.some(([a, b, q]) => { const u = Math.abs(a - x), v = Math.abs(b - y); return Math.hypot(Math.min(u, N - u), Math.min(v, N - v)) < q + r + 3; })) continue; all.push([x, y, r]); pit(x, y, r); break; }
    const veins = []; for (let i = 0; i < 40; i++) { let x = R() * N, y = R() * N, a = R() * 6.28; const p = [[x, y]]; for (let j = 4 + R() * 9; j > 0; j--) { a += (R() - 0.5) * 1.7; const l = 8 + R() * 26; x += Math.cos(a) * l; y += Math.sin(a) * l; p.push([x, y, 1 + R() * R() * 9]); } veins.push([p, 1.4 + R() * R() * 6]); }
    const ink = LS.canvas(N, N, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = '#fff'; for (const [w, al] of [[5, 0.10], [2.6, 0.22], [1, 0.95]]) for (const [p, q] of veins) for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { x.globalAlpha = al; x.lineWidth = q * w; x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a + ox, b + oy) : x.moveTo(a + ox, b + oy))); x.stroke(); for (const [a, b, r] of p) if (r > 3.4) { x.beginPath(); x.arc(a + ox, b + oy, r * (0.6 + w * 0.4), 0, 7); x.fill(); } } }).getContext('2d').getImageData(0, 0, N, N).data;
    for (let i = 0; i < N * N; i++) A[i] = ink[i * 4] / 255; const pits = build(N, H, B, A, 24);
    const C = 256, h = new Float32Array(C * C), b = new Float32Array(C * C), a = new Float32Array(C * C), bl = []; for (let i = 0; i < 46; i++) bl.push([R() * C, R() * C, 5 + R() * 17, 0.35 + R() * 0.65]);
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const o = j * C + i, u = Math.min(i, C - 1 - i), v = Math.min(j, C - 1 - j), wob = 1.6 * Math.sin(i * 0.33) * Math.sin(j * 0.29 + 1), e = Math.min(u, v) - 5 - wob - Math.max(0, 16 - u) * Math.max(0, 16 - v) * 0.10; let y = 5 * ease(0, 11, e), t = 0.18 + 0.75 * ease(22, 0, e); for (const [cx, cy, r, k] of bl) { const d = Math.hypot(i - cx, j - cy) / r; if (d < 1) { const q = (1 - d * d) * k; y += q * 2.4; t += q * 0.42; } } const dx = ((i + 25.6) % 51.2) - 25.6, dy = ((j + 25.6) % 51.2) - 25.6, dk = i > 20 && j > 20 && i < 236 && j < 236 ? ease(5.4, 3, Math.hypot(dx, dy)) : 0; y -= dk * 5; t += dk * 0.55; h[o] = y; b[o] = clamp(t, 0, 1); a[o] = ease(-1, 2, e); }
    const crisp = build(C, h, b, a, 26); return (made = { pits, crisp });
  }
  // The hole a gust comes up out of: black at the bottom, and the far wall catching the sun.
  const pitPic = () => LS.tex(LS.canvas(256, 256, (x) => {
    const g = x.createRadialGradient(128, 128, 30, 128, 128, 118); g.addColorStop(0, '#080402'); g.addColorStop(0.62, '#241004'); g.addColorStop(0.88, '#6A3608'); g.addColorStop(1, '#A8650F'); x.fillStyle = g; x.beginPath(); x.arc(128, 128, 118, 0, 7); x.fill(); x.save(); x.clip();
    const l = x.createRadialGradient(92, 150, 78, 92, 150, 178); l.addColorStop(0, 'rgba(255,176,60,0)'); l.addColorStop(0.45, 'rgba(255,176,60,.55)'); l.addColorStop(1, 'rgba(255,214,130,.95)'); x.fillStyle = l; x.fillRect(0, 0, 256, 256); const d = x.createRadialGradient(150, 116, 40, 150, 116, 120); d.addColorStop(0, 'rgba(6,3,1,.95)'); d.addColorStop(0.7, 'rgba(10,5,2,.7)'); d.addColorStop(1, 'rgba(10,5,2,0)'); x.fillStyle = d; x.fillRect(0, 0, 256, 256); x.restore();
  }), { clamp: true, aniso: 4 });

  // Several shapes made into one, each its own colour. list: [shape, colour, how rough, how lit, what it is made of]
  function fuse(list) {
    const P = [], N = [], C = [], M = [], A = [], ix = []; for (const [g, hex, r, lit, kind] of list) { LS.simple(g, hex, r, 0, lit || 0, kind || 0); const a = g.attributes, n = P.length / 3; for (const [to, k] of [[P, 'position'], [N, 'normal'], [C, 'aC'], [M, 'aM'], [A, 'aN']]) for (const v of a[k].array) to.push(v); if (g.index) for (const i of g.index.array) ix.push(i + n); else for (let i = 0; i < a.position.count; i++) ix.push(i + n); }
    const o = new T.BufferGeometry(); for (const [k, v, n] of [['position', P, 3], ['normal', N, 3], ['aC', C, 4], ['aM', M, 4], ['aN', A, 4]]) o.setAttribute(k, new T.Float32BufferAttribute(v, n)); o.setIndex(ix); return o;
  }

  /* ---------- where the crust has broken: the same ragged line for the shape of the ground and for the colour of it ---------- */
  const jag = (x) => 5.5 * Math.sin(x * 0.11 + 2) + 3.2 * Math.sin(x * 0.31 + 0.7) + 1.4 * Math.sin(x * 0.83), edgeAt = (x) => { const k = ease(RIM, RIM + 9, Math.abs(x)); return CRUST + jag(x) * k; }, wideAt = (x) => lerp(6, 1.6, ease(RIM, RIM + 9, Math.abs(x)));

  /* ---------- the place itself. o: what world.js lends it ---------- */
  LS.Far = function (o) {
    const { scene, plot, props, low, n2, put, prop, lay, place, item, shade, land, Pool, itemMat, hot, bouncer, hemi, UP, CH } = o, U = LS.U, { pics } = LS, S = sheets(), { pits, crisp } = S; let track = null, on = false, lakes = [], waxes = [], arches = [], fresh = 0;

    /* ----- the ground ----- */
    const uWax = { value: new T.Vector2(-1e5, -1e5) }, AT = TASTES.map((q) => f1(q.at));
    const earth = LS.bend(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), 'farearth', (s) => {
      Object.assign(s.uniforms, { uDirt: { value: pics.dirt }, uDirtN: { value: pics.dirt_n }, uRoad: { value: pics.road }, uRoadN: { value: pics.road_n }, uNoise: U.uNoise, uPits: { value: pits }, uCrisp: { value: crisp }, uWax });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vN_;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN_ = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vW, vN_; uniform sampler2D uDirt, uDirtN, uRoad, uRoadN, uNoise, uPits, uCrisp; uniform vec2 uWax; vec3 nrm_, glow_; float gloss_;
          float jag_(float x){ return 5.5 * sin(x * 0.11 + 2.0) + 3.2 * sin(x * 0.31 + 0.7) + 1.4 * sin(x * 0.83); }`)
        .replace('#include <map_fragment>', `
          // Anything steep is read from the side, or what is drawn on it would be pulled out into streaks. Which size to read is worked out before choosing.
          float s_ = -vW.z, x_ = vW.x, ax_ = abs(x_); vec2 p0 = vW.xz, p1 = vec2(vW.x + vW.z * 0.4, vW.y * 1.2), a0 = dFdx(p0), b0 = dFdy(p0), a1 = dFdx(p1), b1 = dFdy(p1); bool up_ = vN_.y > 0.66; vec2 p_ = up_ ? p0 : p1, dx_ = up_ ? a0 : a1, dy_ = up_ ? b0 : b1;
          float n0 = texture2D(uNoise, p0 * 0.0131).r, n1 = texture2D(uNoise, p0 * 0.067 + 0.3).r, n2 = textureGrad(uNoise, p_ * 0.41, dx_ * 0.41, dy_ * 0.41).g;
          vec3 dA = textureGrad(uDirt, p_ / 6.5, dx_ / 6.5, dy_ / 6.5).rgb; vec4 mA = textureGrad(uDirtN, p_ / 6.5, dx_ / 6.5, dy_ / 6.5);
          float rx_ = x_ / 13.0 + 0.5, kr = smoothstep(0.36, 0.62, texture2D(uNoise, vec2(0.21 + x_ * 0.004, vW.z * 0.0093)).r); vec2 rp = vec2(rx_, vW.z / 13.0), rq = vec2(1.0 - rx_, vW.z / 21.7 + 0.21);
          vec3 road = mix(texture2D(uRoad, rp).rgb, texture2D(uRoad, rq).rgb, kr); vec4 r1 = texture2D(uRoadN, rp), r2 = texture2D(uRoadN, rq); r2.x = 1.0 - r2.x; vec3 rn = mix(r1.xyz, r2.xyz, kr);
          float worn = smoothstep(7.2, 4.4, ax_ + (n1 - 0.5) * 4.2), dl = dot(dA, vec3(0.30, 0.55, 0.15)), rl = dot(road, vec3(0.30, 0.55, 0.15)), lum = mix(dl / 0.165, rl / 0.205, worn), off_ = smoothstep(7.5, 11.0, ax_ + (n1 - 0.5) * 3.0);
          vec2 grit = mix(mA.xy * 2.0 - 1.0, (rn.xy * 2.0 - 1.0) * 1.2, worn), nn = grit; vec3 col = vec3(0.0); gloss_ = 0.62; glow_ = vec3(0.0); float cream = 0.0;
          float j_ = (n1 - 0.5) * 20.0 + (n2 - 0.5) * 2.0, q1 = smoothstep(-1.2, 1.2, s_ - ${AT[2]} + j_), q2 = smoothstep(-1.2, 1.2, s_ - ${AT[3]} + j_), q3 = smoothstep(-1.2, 1.2, s_ - ${AT[4]} + j_);
          vec4 h1 = textureGrad(uPits, p_ / 22.0, dx_ / 22.0, dy_ / 22.0), h2 = textureGrad(uPits, p_.yx / 6.3 + 0.31, dx_.yx / 6.3, dy_.yx / 6.3); vec2 l1 = h1.xy * 2.0 - 1.0, l2 = h2.yx * 2.0 - 1.0;
          if (q1 < 1.0) {      // cheddar: holes everywhere, small ones where he drives and enormous ones up the hills
            vec4 h3 = textureGrad(uPits, p_ / 74.0 + 0.13, dx_ / 74.0, dy_ / 74.0); float hill = smoothstep(15.0, 25.0, ax_), cav = max(max(h1.b * off_ * (1.0 - hill * 0.4), h2.b * 0.62), h3.b * hill);
            vec3 c = mix(vec3(0.58, 0.200, 0.012), vec3(0.88, 0.46, 0.052), n0 * 0.6 + n1 * 0.4) * mix(1.0, lum, 0.62); c = mix(c, c * vec3(0.26, 0.15, 0.08), cav); col = c; nn = grit * 0.7 + l1 * 2.0 * off_ * (1.0 - hill * 0.4) + l2 * 0.9 + (h3.xy * 2.0 - 1.0) * 2.2 * hill; gloss_ = 0.60 + 0.25 * cav; cream = 1.0;
          }
          if (q1 > 0.0 && q2 < 1.0) {      // blue: pale, and gone off in long veins with a green edge to them
            float v2 = textureGrad(uPits, p_.yx / 9.7 + 0.5, dx_.yx / 9.7, dy_.yx / 9.7).a, vein = max(h1.a, v2 * smoothstep(0.42, 0.62, n1) * 0.85), fur = smoothstep(0.58, 0.72, n0 * 0.55 + n1 * 0.45);
            vec3 c = mix(vec3(0.60, 0.50, 0.29), vec3(0.80, 0.74, 0.55), n1 * 0.5 + n0 * 0.5) * mix(1.0, lum, 0.55); c = mix(c, vec3(0.20, 0.27, 0.19) * (0.7 + 0.6 * n2), clamp(vein * 1.7 + fur * 0.55, 0.0, 0.9)); c = mix(c, vec3(0.018, 0.070, 0.085), smoothstep(0.35, 0.80, vein)); c = mix(c, c * vec3(0.40, 0.38, 0.32), h2.b * 0.8);
            col = mix(col, c, q1); nn = mix(nn, grit * 0.7 + l2 * 1.1 + vec2(dFdx(vein), dFdy(vein)) * 0.0, q1); gloss_ = mix(gloss_, 0.74 + 0.2 * fur, q1);
          }
          if (q2 > 0.0 && q3 < 1.0) {      // fondue: hot, wet, running downhill, and caught under the grill in places
            float side_ = smoothstep(0.10, 0.24, abs(vN_.x)), run_ = mix(texture2D(uNoise, vec2(s_ * 0.011, x_ * 0.075)).b, texture2D(uNoise, vec2(vW.y * 0.045 + 0.5 * n1, s_ * 0.085)).b, side_), skin = smoothstep(0.50, 0.70, n0 * 0.45 + n1 * 0.35 + run_ * 0.24) + h1.b * 0.55 * off_;
            float str_ = smoothstep(0.56, 0.74, run_); vec3 c = mix(vec3(0.60, 0.115, 0.003), vec3(0.90, 0.300, 0.012), run_ * 0.6 + n1 * 0.4) * mix(1.0, lum, 0.40); c = mix(c, vec3(1.0, 0.52, 0.07), str_ * 0.55); c = mix(c, vec3(0.120, 0.027, 0.006) * (0.6 + 0.8 * n2), clamp(skin, 0.0, 1.0) * 0.88);
            col = mix(col, c, q2); nn = mix(nn, grit * 0.45 - l1 * 1.2 * off_ + vec2(0.0, (run_ - 0.5) * 0.8), q2); gloss_ = mix(gloss_, mix(0.24, 0.70, clamp(skin, 0.0, 1.0)), q2); glow_ += (vec3(0.13, 0.022, 0.0) + vec3(0.30, 0.13, 0.03) * str_ * smoothstep(0.45, 0.75, n1)) * q2 * (1.0 - q3) * (1.0 - clamp(skin, 0.0, 1.0));
          }
          if (q3 > 0.0) {      // the party: a road laid in crackers over red wax, with the wax picked off here and there
            vec2 t_ = vec2(x_ / 4.9 + 0.5, s_ / 4.9); float r_ = floor(t_.y); t_.x += mod(r_, 2.0) * 0.5; vec4 k_ = textureGrad(uCrisp, t_, vec2(a0.x, -a0.y) / 4.9, vec2(b0.x, -b0.y) / 4.9); float id_ = fract(sin(dot(floor(t_), vec2(41.3, 289.1))) * 43758.5);
            float laid = k_.a * smoothstep(0.3, -0.3, ax_ - 9.3 + (id_ - 0.5) * 2.6 + (n2 - 0.5) * 0.5), peel = smoothstep(0.575, 0.60, n1 * 0.55 + n0 * 0.45), scuff = smoothstep(0.62, 0.75, n2 * 0.4 + n1 * 0.6);
            vec3 w_ = mix(vec3(0.36, 0.014, 0.012), vec3(0.17, 0.006, 0.008), n0) * mix(1.0, lum, 0.35); w_ = mix(w_, vec3(0.50, 0.12, 0.08), scuff * 0.35); vec3 y_ = vec3(0.84, 0.46, 0.075) * mix(1.0, lum, 0.5); y_ = mix(y_, y_ * vec3(0.3, 0.18, 0.1), h2.b * 0.7); w_ = mix(w_, y_, peel);
            vec3 c_ = mix(vec3(0.70, 0.44, 0.165), vec3(0.20, 0.070, 0.018), smoothstep(0.1, 1.0, k_.b)) * (0.78 + 0.44 * id_) * mix(1.0, lum, 0.45); c_ *= mix(1.0, 0.72, smoothstep(0.55, 0.70, n1));
            col = mix(col, mix(w_ * (1.0 - 0.6 * smoothstep(1.2, 0.0, ax_ - 9.6)), c_, laid), q3); nn = mix(nn, mix(grit * 0.35 + l2 * 0.8 * peel, (k_.xy * 2.0 - 1.0) * vec2(1.5, -1.5) + grit * 0.25, laid), q3); gloss_ = mix(gloss_, mix(mix(0.26, 0.62, max(peel, scuff)), 0.86, laid), q3);
          }
          // the long red slide
          float wx = smoothstep(uWax.x - 5.0, uWax.x - 1.0, s_ + (n1 - 0.5) * 8.0) * smoothstep(uWax.y + 5.0, uWax.y + 1.0, s_ + (n1 - 0.5) * 8.0) * smoothstep(1.0, -1.0, ax_ - 14.0 + (n1 - 0.5) * 9.0);
          if (wx > 0.0) { float sc = texture2D(uNoise, vec2(s_ * 0.006, x_ * 0.16)).b; col = mix(col, mix(vec3(0.42, 0.012, 0.010), vec3(0.24, 0.006, 0.008), n0) * (0.75 + 0.5 * sc), wx); col = mix(col, vec3(0.62, 0.22, 0.16), wx * smoothstep(0.66, 0.80, sc) * 0.5); nn = mix(nn, grit * 0.12 + vec2((sc - 0.5) * 0.5, 0.0), wx); gloss_ = mix(gloss_, 0.13 + 0.25 * sc, wx); }
          // what is left of the moon: grey dust, as far as the broken edge
          if (s_ < 300.0) {
            float k_ = smoothstep(${f1(RIM)}, ${f1(RIM + 9)}, ax_), w_ = mix(6.0, 1.6, k_), c_ = s_ - 250.0 - jag_(x_) * k_ + (n1 - 0.5) * 0.9 + (n2 - 0.5) * 0.5, grey = 1.0 - smoothstep(w_ * 0.20, w_ * 0.24, c_), under = smoothstep(w_ * 0.18, w_ * 0.24, c_) * smoothstep(w_ * 0.75, w_ * 0.25, c_);
            vec3 m_ = mix(dA, road, worn) * (0.80 + 0.42 * n0); m_ = mix(vec3(dot(m_, vec3(0.30, 0.55, 0.15))), m_, 0.05) * vec3(0.94, 0.97, 1.06); m_ = mix(m_, m_ * 0.55, smoothstep(-0.2, 0.9, c_) * grey); col = mix(col * (1.0 - 0.55 * under), m_, grey); nn = mix(nn, grit, grey); gloss_ = mix(gloss_, 0.96, grey); cream *= 1.0 - grey;
          }
          glow_ += col * 0.035 * cream; nrm_ = normalize(vN_ + (up_ ? vec3(nn.x, 0.0, nn.y) : vec3(nn.x, nn.y, 0.0)) * 0.8); diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gloss_, 0.08, 1.0);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow_;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(nrm_, 0.0)).xyz);');
    });

    /* ----- the lie of the land. Between the banks it is the road's own shape, so what he sees is what he drives on ----- */
    const shapeOf = (s) => { const i = tasteOf(Math.max(0, s)), A = OWN[i], B = OWN[Math.min(OWN.length - 1, i + 1)], n = TASTES[i + 1], k = n ? ease(n.at - 60, n.at + 20, s) : 0; return [lerp(A.lump, B.lump, k), lerp(A.hill, B.hill, k)]; };
    const lakeShare = (s) => { let k = 0; for (const q of lakes) if (s > q.a - 40 && s < q.b + 60) k = Math.max(k, ease(q.a - 17, q.a - 1, s) * (1 - ease(q.b + 6, q.b + 38, s))); return k; };
    function landAt(q, x) {
      const s = q.s, out = Math.abs(x), g = track.across(s, out > RIM ? Math.sign(x) * RIM : x); if (out <= RIM) return q.h + g; if (q.f === undefined) { q.f = shapeOf(s); q.l = lakeShare(s); if (s < 350) { q.hi = track.height(Math.min(s, CRUST)); q.lo = track.height(Math.max(s, CRUST + 6)); q.up = lerp(q.c, q.hi, ease(188, 214, s)); q.dn = lerp(q.lo, q.c, ease(300, 345, s)); } }
      const sd = x > 0 ? 40 : 0, near = ease(RIM, RIM + 3.5, out), k = ease(RIM, 34, out), [lump, hill] = q.f, bumps = (n2(s * 0.055, x * 0.07 + sd) - 0.5) * 3.4 * lump * ease(RIM, 20, out) + (n2(s * 0.23, x * 0.25) - 0.5) * 0.9 * near + (n2(s * 0.021 + 7, x * 0.026) - 0.42) * hill * ease(18, 60, out);
      let y; if (s < 350) { const u = ease(0, 1, (s - edgeAt(x)) / wideAt(x)); y = lerp(lerp(q.hi + g, q.up + UP, k), lerp(q.lo + g, q.dn + UP, k), u) + bumps; } else y = lerp(q.h + g, q.c + UP, k) + bumps;
      if (q.l > 0) y = lerp(y, q.h + g - 0.6 - 1.4 * ease(RIM, 26, out) + bumps * 0.12, q.l * (1 - ease(40, 68, out))); return y;
    }

    /* ----- hot cheese: the lakes, and every puddle of it on the road, in one piece that never changes ----- */
    const melt = new T.Mesh(new T.BufferGeometry(), LS.bend(new T.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'farmelt', (s) => {
      Object.assign(s.uniforms, { uNoise: U.uNoise, uPits: { value: pits } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aK; varying vec2 vK, vQ; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vQ = uv; vW = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vK, vQ; varying vec3 vW; uniform sampler2D uNoise, uPits; float skin_; vec3 hot_; vec2 tip_;')
        .replace('#include <map_fragment>', `vec2 w_ = vW.xz; float lake = 1.0 - vK.x, n_ = texture2D(uNoise, w_ * 0.11 + vK.y).r, m_ = texture2D(uNoise, w_ * 0.45 + vK.y * 3.0).r, thick_ = mix(1.0 - length(vQ) + (n_ - 0.5) * 0.75 + (m_ - 0.5) * 0.18, 1.0, lake), z_ = mix(2.6, 1.0, lake);
          // The noise is read blurred, and folded over itself: hot cheese has no small detail in it, only long strings where somebody has stirred it
          vec2 wa = vec2(texture2D(uNoise, w_ * z_ * 0.011 + uTime * vec2(0.0022, 0.0040), 3.0).r, texture2D(uNoise, w_ * z_ * 0.011 + vec2(0.37, 0.71) - uTime * vec2(0.0030, 0.0018), 3.0).r) - 0.5, q_ = w_ + wa * 40.0 / z_;
          float f_ = texture2D(uNoise, q_ * z_ * 0.012, 3.2).r, g_ = texture2D(uNoise, vec2(q_.y * 0.006 + q_.x * 0.003, q_.x * 0.015) * z_, 2.4).b, e_ = texture2D(uNoise, q_ * z_ * 0.040 + uTime * 0.004, 2.8).r; vec4 H_ = texture2D(uPits, w_ / 10.0 + wa * 0.7); float pop_ = smoothstep(0.52, 0.60, texture2D(uNoise, w_ * 0.021 + uTime * 0.013, 2.5).r) * lake, bub = H_.b * pop_;
          vec3 c_ = mix(vec3(0.62, 0.105, 0.002), vec3(0.98, 0.38, 0.014), smoothstep(0.34, 0.64, f_)); c_ = mix(c_, vec3(1.0, 0.66, 0.15), smoothstep(0.50, 0.70, g_) * 0.7); c_ *= mix(0.70, 1.0, smoothstep(0.30, 0.48, g_)); skin_ = smoothstep(0.60, 0.72, f_ * 0.7 + e_ * 0.3) * 0.55 * lake; c_ = mix(c_, vec3(0.46, 0.115, 0.010), skin_); c_ = mix(c_, vec3(1.0, 0.60, 0.10), bub * 0.8); c_ *= mix(0.62, 1.0, smoothstep(0.10, 0.42, thick_));
          tip_ = (H_.xy * 2.0 - 1.0) * pop_ * -1.5 + (vec2(texture2D(uNoise, q_ * z_ * 0.040 + vec2(0.02, 0.0) + uTime * 0.004, 2.8).r, texture2D(uNoise, q_ * z_ * 0.040 + vec2(0.0, 0.02) + uTime * 0.004, 2.8).r) - e_) * -3.4; hot_ = c_ * 0.24 * (1.0 - skin_) + vec3(0.55, 0.36, 0.14) * smoothstep(0.10, 0.34, tip_.y + tip_.x * 0.5) * 0.55; diffuseColor = vec4(c_, smoothstep(0.08, 0.20, thick_));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.12, 0.46, skin_);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += hot_;').replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(tip_.x, 0.0, tip_.y, 0.0)).xyz * 0.55);');
    })); melt.receiveShadow = true; melt.frustumCulled = false; melt.renderOrder = 1; melt.visible = false; scene.add(melt); let pools = [];
    function pourAll() {
      const P = [], N = [], Q = [], K = [], ix = [], grid = (nr, nc, f) => { const b = P.length / 3; for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) f(i / (nr - 1), j / (nc - 1)); for (let i = 0; i < nr - 1; i++) for (let j = 0; j < nc - 1; j++) { const a = b + i * nc + j; ix.push(a, a + 1, a + nc + 1, a, a + nc + 1, a + nc); } }, SPAN = [-74, -44, -26, -12, 0, 12, 26, 44, 74]; pools = [];
      for (const q of lakes) { const a0 = ix.length, a = q.a - 9, b = q.b + 34; grid(Math.round((b - a) / 4) + 1, 9, (u, v) => { const s = lerp(a, b, u), t = q.top(s), d = (q.top(s + 0.5) - q.top(s - 0.5)); P.push(SPAN[Math.round(v * 8)], t, -s); const l = 1 / Math.hypot(1, d); N.push(0, l, d * l); Q.push(0, 0); K.push(0, 0.3); }); pools.push([a, b, a0, ix.length - a0]); }
      for (const it of track.items) if (it.t === 'mud' && !it.pool) { const a0 = ix.length; grid(8, 8, (i, j) => { const u = j * 2 - 1, v = i * 2 - 1, x = it.x + u * it.hw * 1.35, s = it.s + v * it.hl * 1.35, dx = (track.ground(s, x + 0.3) - track.ground(s, x - 0.3)) / 0.6, ds = (track.ground(s + 0.3, x) - track.ground(s - 0.3, x)) / 0.6, l = 1 / Math.hypot(1, dx, ds); P.push(x, track.ground(s, x) + 0.04, -s); N.push(-dx * l, l, ds * l); Q.push(u * 1.2, v * 1.2); K.push(1, it.turn); }); pools.push([it.s - it.hl * 1.4, it.s + it.hl * 1.4, a0, ix.length - a0]); }
      pools.sort((a, b) => a[2] - b[2]); const g = melt.geometry; g.dispose(); const n = (melt.geometry = new T.BufferGeometry()); for (const [k, v, z] of [['position', P, 3], ['normal', N, 3], ['uv', Q, 2], ['aK', K, 2]]) n.setAttribute(k, new T.Float32BufferAttribute(v, z)); n.setIndex(ix);
      n.clearGroups(); pools.byS = pools.slice().sort((a, b) => a[0] - b[0]);
    }

    /* ----- holes that blow, crumbs, strings of lights ----- */
    const rim = fuse([[new T.TorusGeometry(2.86, 0.50, 7, 26).rotateX(Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.02, 0), '#E0A032', 0.6]]), pitMat = LS.bend(new T.MeshBasicMaterial({ map: pitPic(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'farpit'), pitGeo = new T.PlaneGeometry(5.9, 5.9).rotateX(-Math.PI / 2).translate(0, 0.07, 0);
    const breath = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uTime: U.uTime, uNoise: U.uNoise, ...LS.bendU() },
      vertexShader: `varying vec2 vUv; varying float vD; ${LS.WIND} void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); ${LS.BEND} vD = length(mvPosition.xyz); }`,
      fragmentShader: `varying vec2 vUv; varying float vD; uniform float uTime; uniform sampler2D uNoise; void main(){ float a = texture2D(uNoise, vec2(vUv.x * 2.0, vUv.y * 0.42 - uTime * 0.85)).r, b = texture2D(uNoise, vec2(vUv.x * 3.0 + 0.4, vUv.y * 0.9 - uTime * 1.5)).r, g = smoothstep(0.42, 0.80, a * 0.6 + b * 0.5) * smoothstep(1.0, 0.35, vUv.y) * smoothstep(0.0, 0.10, vUv.y); gl_FragColor = vec4(vec3(1.0, 0.72, 0.30) * g * 0.62 * exp(-vD * 0.004), 1.0); }` }), cone = new T.CylinderGeometry(3.3, 1.9, 6.2, 18, 1, true).translate(0, 3.1, 0);
    const lump = (r, sx, sy, sz) => new T.IcosahedronGeometry(r, 0).scale(sx, sy, sz), CRUMB = { x_ched: [lump(0.30, 1, 0.7, 0.9), '#E0A030'], x_blue: [lump(0.30, 0.9, 0.8, 1), '#DCD2B4'], x_toast: [lump(0.32, 1.1, 0.34, 1), '#B47A38'], x_wax: [lump(0.30, 1.2, 0.30, 0.9), '#A81C16'], x_green: [lump(0.26, 0.6, 1.4, 0.6), '#8FAE3C'], x_shard: [lump(0.24, 0.35, 1.5, 0.8), '#C8D4D0'] }, crumbs = {};
    const FROM = { m_wedge: 'x_ched', m_crack: 'x_toast', m_blue: 'x_blue', m_bread: 'x_toast', m_walnut: 'x_toast', m_wax: 'x_wax', m_waxie: 'x_wax', m_celery: 'x_green', m_jar: 'x_shard', m_trap: 'x_toast', m_grater: 'x_ched', m_onion: 'x_blue', m_radish: 'x_wax', m_grape: 'x_green', m_olive: 'x_green', m_stick: 'x_ched' }, GONE = { m_wedge: 1, m_crack: 1, m_blue: 1, m_bread: 1, m_jar: 1, m_walnut: 1 };
    const crumb = (n) => { if (!crumbs[n]) crumbs[n] = LS.simple(CRUMB[n][0], CRUMB[n][1], 0.75, 0, 0, 0.1); return item(n, crumbs[n]); };
    const BULB = ['#FFB23A', '#FF4A2A', '#7FE05A', '#5AC8FF'], sag = (u) => -4 * 1.15 * u * (1 - u), cable = [], bulbs = []; { const p = []; for (let i = 0; i <= 10; i++) p.push(new T.Vector3(0, sag(i / 10), -(i / 10) * CH)); cable.push([new T.TubeGeometry(new T.CatmullRomCurve3(p), 14, 0.035, 3), '#17130E', 0.9]); for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, y = sag(u) - 0.26, z = -u * CH; cable.push([new T.OctahedronGeometry(0.17, 0).scale(1, 1.3, 1).translate(0, y, z), BULB[i % 4], 0.4, 1.0]); bulbs.push([0, y, z, i % 4, 1.7]); } }
    // Soft light round every bulb. They all face the way he comes from, which is as good as facing him.
    const glowGeo = (list) => { const P = [], Q = [], C = [], ix = [], c = new T.Color(); list.forEach(([x, y, z, k, r], i) => { c.set(BULB[k]); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + u * r / 2, y + v * r / 2, z + 0.1); Q.push(u, v); C.push(c.r, c.g, c.b); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Q, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(ix); return g; };
    const glowMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true, uniforms: { uTime: U.uTime, ...LS.bendU() }, vertexShader: `varying vec2 vUv; varying vec3 vC; varying float vD; uniform float uTime; ${LS.WIND} void main(){ vUv = uv; vec4 w = instanceMatrix * vec4(position, 1.0); vC = color * (0.72 + 0.28 * sin(uTime * 3.0 + floor(w.z * 0.7) * 2.4)); vec4 mvPosition = modelViewMatrix * w; ${LS.BEND} vD = length(mvPosition.xyz); }`, fragmentShader: 'varying vec2 vUv; varying vec3 vC; varying float vD; void main(){ float r = max(0.0, 1.0 - length(vUv)); gl_FragColor = vec4(vC * r * r * r * 1.15 * exp(-vD * 0.0030), 1.0); }' });
    const own = (n, geo, mat, cap, cast) => { if (!props[n]) { props[n] = new Pool(geo(), mat, cap, cast); plot.add(props[n].mesh); } return props[n]; };      // kept with the rest of what stands about, so world.js starts and finishes them with its own
    const string = (x, s0, side) => { const a = land(s0, x), b = land(s0 + CH, x), m = lay(x, a + 6.7, -s0, 0, 0, 0, 1); m.elements[9] = -(b - a) / CH; own('x_string', () => fuse(cable), itemMat, 40, false).add(m); own('x_glow', () => glowGeo(bulbs), glowMat, 40, false).add(m); };
    const lampGlow = (x, s, y) => own('x_lamp', () => glowGeo([[0, 6.72, 0.4, 2, 5]]), glowMat, 40, false).add(lay(x, y, -s, 0, 0, 0, 1));

    /* ----- what stands beside the road ----- */
    const face = (side, k) => Math.atan2(-side, k === undefined ? 0.8 : k);
    function wall(k, s0, side, R) {      // slabs of crust along the edge, tipped over it
      for (let i = 0; i < 7; i++) { const x = side * (12.5 + i * 8.5 + R() * 3), s = edgeAt(x) - 1.6 - R() * 1.5; put(i % 2 ? 'm_crust1' : 'm_crust2', x, s, Math.PI + (R() - 0.5) * 0.9, 1 + R() * 0.7 + i * 0.12, 0.7); } for (let i = 0; i < 4; i++) { const x = side * (13 + R() * 26); put('moonrock', x, edgeAt(x) + 6 + R() * 14, R() * 6.28, 0.8 + R() * 1.7, 0.3); }
    }
    const DRESS = [null,
      function cheddar(k, s0, side, R, pick, at, out) {
        put(pick(['m_lump1', 'm_lump2', 'm_lump1']), out(at(14.5, 18)), s0 + at(1, 10), R() * 6.28, at(0.9, 1.35), 0.35); if (R() < 0.75) put(pick(['m_lump2', 'm_lump1']), out(at(19, 27)), s0 + at(12, 24), R() * 6.28, at(1.3, 2.2), 0.5); if (R() < 0.8) put(pick(['m_lump2', 'm_lump1']), out(at(38, 62)), s0 + at(0, 24), R() * 6.28, at(3, 5.5), 2);
        if (R() < 0.34) put('m_spike', out(at(17, 24)), s0 + at(3, 22), R() * 6.28, at(0.9, 1.5), 0.4); if (R() < 0.26) put('m_wheel', out(at(22, 27)), s0 + at(4, 20), face(side) + at(-0.4, 0.4), at(1, 1.35), 0.3); if (R() < 0.22) put('m_wheel', out(at(56, 74)), s0 + at(0, 24), R() * 6.28, at(2.6, 3.8), 1.5);
        if (R() < 0.30) put('m_house', out(at(16.5, 20)), s0 + at(6, 19), face(side), at(0.95, 1.15), 0.2); if (R() < 0.2) put('m_fence', out(13.1), s0 + 12, side < 0 ? Math.PI / 2 : -Math.PI / 2, 1, 0.1); for (let i = 0; i < 3; i++) put(R() < 0.5 ? 'm_curl1' : 'm_curl2', out(at(11.6, 19)), s0 + at(0, 25), R() * 6.28, at(0.8, 1.8), 0.05);
      },
      function blue(k, s0, side, R, pick, at, out) {
        put('m_lump3', out(at(14.5, 18.5)), s0 + at(1, 11), R() * 6.28, at(0.9, 1.4), 0.35); if (R() < 0.7) put('m_lump3', out(at(20, 30)), s0 + at(12, 24), R() * 6.28, at(1.4, 2.6), 0.5); if (R() < 0.8) put('m_lump3', out(at(40, 66)), s0 + at(0, 24), R() * 6.28, at(3.4, 6), 2);
        if (R() < 0.6) put('m_tree', out(at(14, 25)), s0 + at(2, 23), R() * 6.28, at(0.8, 1.35), 0.2); if (R() < 0.4) put('m_tree', out(at(26, 44)), s0 + at(2, 23), R() * 6.28, at(1.3, 2.2), 0.3); if (((k % 6) + 6) % 6 === (side > 0 ? 1 : 4)) put('m_dish', out(at(17, 21)), s0 + 12, face(side, 0.4), at(1, 1.3), 0.1);
        if (R() < 0.22) put('m_house', out(at(16.5, 20)), s0 + at(6, 19), face(side), 1.05, 0.2); if (R() < 0.18) put('m_glass', out(at(17, 22)), s0 + at(6, 18), side < 0 ? 1.3 : -1.3, at(1, 1.5), 0.15); if (R() < 0.25) put('m_fence', out(13.1), s0 + 12, side < 0 ? Math.PI / 2 : -Math.PI / 2, 1, 0.1);
      },
      function fondue(k, s0, side, R, pick, at, out) {
        const l = lakeShare(s0 + 12); if (l > 0.3) return; if (R() < 0.62) put('m_fork', out(at(15, 23)), s0 + at(2, 22), R() * 6.28, at(1.7, 2.9), 0.7); if (R() < 0.55) put('m_bread', out(at(14, 22)), s0 + at(2, 22), R() * 6.28, at(1.5, 3), 0.5); put(pick(['m_lump2', 'm_lump1']), out(at(17, 30)), s0 + at(2, 22), R() * 6.28, at(1, 2), 0.7);
        if (R() < 0.7) put(pick(['m_lump2', 'm_bread']), out(at(40, 62)), s0 + at(0, 24), R() * 6.28, at(3, 5), 1.6); if (R() < 0.24) put('m_house', out(at(16.5, 20)), s0 + at(6, 19), face(side), 1.05, 0.2); if (R() < 0.3) put('m_spike', out(at(18, 30)), s0 + at(3, 22), R() * 6.28, at(1, 1.8), 0.5); if (((k % 7) + 7) % 7 === (side > 0 ? 2 : 5)) put('m_glass', out(19), s0 + 12, side < 0 ? 1.3 : -1.3, 1.6, 0.15);
      },
      function party(k, s0, side, R, pick, at, out) {
        const wet = lakeShare(s0 + 12) > 0.3 || lakeShare(s0) > 0.3 || lakeShare(s0 + CH) > 0.3, x = out(13.2); if (!wet) { put('m_lamp', x, s0, 0, 1, 0.1); lampGlow(x, s0, land(s0, x) - 0.1); string(x, s0, side); } else if (lakeShare(s0) < 0.3) { put('m_lamp', x, s0, 0, 1, 0.1); lampGlow(x, s0, land(s0, x) - 0.1); } if (wet) return;
        const n = R(), z = s0 + at(5, 20); if (n < 0.24) put('m_house', out(at(17.5, 20)), z, face(side), at(1, 1.2), 0.2); else if (n < 0.46) put('m_hedge', out(at(19, 22)), z, face(side), at(0.95, 1.2), 0.2); else if (n < 0.66) put('m_wheel', out(at(20, 24)), z, face(side) + at(-0.4, 0.4), at(1, 1.3), 0.3); else if (n < 0.84) put('m_glass', out(at(18, 21)), z, side < 0 ? 1.3 : -1.3, at(1.1, 1.7), 0.15); else put('m_dish', out(at(18, 21)), z, face(side, 0.4), 1.2, 0.1);
        if (R() < 0.5) put('m_tree', out(at(24, 34)), s0 + at(0, 24), R() * 6.28, at(1, 1.7), 0.2); if (R() < 0.7) put(pick(['m_lump1', 'm_lump3', 'm_wheel', 'm_lump2']), out(at(40, 64)), s0 + at(0, 24), R() * 6.28, at(2.4, 4.4), 1.4); if (R() < 0.4) put('m_spike', out(at(27, 40)), s0 + at(0, 24), R() * 6.28, at(1.2, 2.2), 0.4);
      }];
    // Whoever had the party left everything where it was, and it was all this size. One big thing at a time, stood up in the hills.
    const GIANT = [[], [['m_knife', 6.5], ['m_grater', 6], ['m_wheel', 4.4], ['m_knife', 7.5]], [['m_celery', 6], ['m_glass', 5], ['m_celery', 7], ['m_knife', 6.5]], [['m_fork', 7], ['m_fork', 8.5], ['m_bread', 8], ['m_glass', 5.5]], [['m_jar', 6.5], ['m_glass', 6], ['m_knife', 7.5], ['m_wheel', 4.4], ['m_grater', 6.5]]];
    function giant(k, s0, side, R) { if (((k % 4) + 4) % 4 !== (side > 0 ? 1 : 3) || s0 > track.goal + 60) return; const l = GIANT[tasteOf(s0)], [n, z] = l[(((k >> 2) % l.length) + l.length) % l.length], x = side * (47 + R() * 16); put(n, x, s0 + 12, n === 'm_glass' ? (side < 0 ? 1.3 : -1.3) : R() * 6.28, z, z * 0.5); }
    function dress(k, s0, side, R, pick) {
      const at = (a, b) => a + R() * (b - a), out = (x) => side * x, end = track.goal; if (s0 < CRUST + CH && s0 >= CRUST - 1) { wall(k, s0, side, R); return; }
      if (s0 > end + 140) { if (R() < 0.6) put('m_lump1', out(at(18, 50)), s0 + at(0, 24), R() * 6.28, at(1, 4), 0.6); return; } DRESS[tasteOf(s0 + 1)](k, s0, side, R, pick, at, out); giant(k, s0, side, R);
      if (side > 0) for (const q of arches) if (q.s >= s0 && q.s < s0 + CH) prop('m_arch').add(lay(0, track.height(q.s) - 0.3, -q.s, 0, 0, 0, 1)); if (side > 0 && end + BOARD >= s0 && end + BOARD < s0 + CH) prop('m_board').add(lay(0, track.height(end + BOARD) - 0.15, -(end + BOARD), 0, 0, 0, 1.25));
    }

    /* ----- the cheese board past the line, with something written on it ----- */
    const BOARD = 96, chalk = new T.Mesh(new T.PlaneGeometry(11.6, 4.2), LS.bend(new T.MeshStandardMaterial({ map: LS.tex(LS.canvas(1024, 372, (x, W, H) => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2A1408'; x.font = '150px Stencil, sans-serif'; x.fillText('YOU FOUND US', W / 2, H * 0.36, W * 0.94); x.font = '62px Stencil, sans-serif'; x.fillText('PLEASE DO NOT EAT THE ROAD', W / 2, H * 0.76, W * 0.88); const R = rng(4); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 300; i++) { x.globalAlpha = 0.3 + R() * 0.6; x.beginPath(); x.ellipse(R() * W, R() * H, 1 + R() * R() * 9, 0.6 + R() * 2.4, R() * 3, 0, 7); x.fill(); } }), { clamp: true }), transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'plain')); chalk.scale.setScalar(1.25); chalk.frustumCulled = false; chalk.visible = false; chalk.renderOrder = 2; scene.add(chalk);

    /* ----- the mice. Stood about in twos and threes, and beside themselves when somebody comes past ----- */
    const KIND = ['m_mouse1', 'm_mouse2', 'm_mouse3'], herd = KIND.map(() => null), folk = new Map(), MANY = [0, 1.6, 1.4, 1.9, 4.2];
    const herdOf = (i) => { if (!herd[i]) { herd[i] = new Pool(LS.model(KIND[i]), itemMat, 70, true); scene.add(herd[i].mesh); } return herd[i]; };
    function gather(k) {      // who lives along this bit of the road: the same ones every time
      const list = [], R = rng(5021 + k * 37), s0 = k * CH, end = track.goal, add = (x, s, size) => list.push({ x, s, y: land(s, x) - 0.03, i: (R() * 3) | 0, ph: R() * 6.28, w: 7.5 + R() * 4, k: size || 0.92 + R() * 0.3 }); if (k === 0) { add(HOST[0], HOST[1], 1.1); list[0].i = 1; list[0].w = 6; } if (s0 < CRUST + 60) return list;
      if (s0 > end - 45 && s0 < end + BOARD - 4) { const past = s0 > end; for (const side of [-1, 1]) for (let i = 0; i < (low ? 6 : 11); i++) add(side * (11.8 + R() * R() * 9), s0 + R() * CH, 0.95 + R() * 0.5); if (past && s0 + CH > end + BOARD - 14) for (let i = 0; i < (low ? 9 : 16); i++) add((R() - 0.5) * 25, end + BOARD - 4 - R() * 8, 1 + R() * 0.5); return list; } if (s0 > end + 20) return list;
      const wet = lakeShare(s0 + 12) > 0.2; for (const side of [-1, 1]) { let n = MANY[tasteOf(s0)] * (low ? 0.6 : 1) * 0.5; n = Math.floor(n + R()); if (R() < 0.45) n += (R() * 3) | 0; if (wet) n = 0; const x = 11.4 + R() * 1.6, s = s0 + 3 + R() * 18; for (let i = 0; i < n; i++) add(side * (x + (i % 2) * 1.1 + R() * 0.5), s + i * 1.15 + R() * 0.5); } return list;
    }
    function mice(run, t, going) {
      const s = run.s; for (let i = 0; i < 3; i++) if (herd[i]) herd[i].begin(); for (const [r, y] of riders) { const p = t * 8 + r.ph, h = Math.max(0, Math.sin(p)) * 0.5; herdOf(r.who).add(place(r.x, y + 1.56 * r.k + h, -r.s, 0, Math.atan2(run.x - r.x, Math.max(4, r.s - s)), Math.sin(p * 0.5) * 0.2, 1.3)); } let marked = false; const a = Math.floor((s - 30) / CH), b = Math.floor((s + (low ? 130 : 185)) / CH);
      for (let k = a; k <= b; k++) { let l = folk.get(k); if (!l) folk.set(k, (l = gather(k))); if (!marked && k * CH > s + 50) { marked = true; for (const p of herd) if (p) p.mark(); }
        for (const m of l) { const d = m.s - s, near = 1 - clamp(Math.abs(d - 12) / 85, 0, 1), up = going ? 0.18 + 0.75 * near : m.i === 1 ? 0.22 : 0.05, p = t * m.w * (going ? 1 : 0.55) + m.ph, h = Math.max(0, Math.sin(p)) * up; herdOf(m.i).add(place(m.x, m.y + h, -m.s, -0.10 * near, Math.atan2(run.x - m.x, Math.max(3, d)), Math.sin(p * 0.5) * (0.06 + 0.16 * near), m.k, m.k * (1 + 0.10 * Math.cos(p) * up), m.k)); } }
      if (!marked) for (const p of herd) if (p) p.mark(); for (const p of herd) if (p) p.end(); if (folk.size > 60) for (const k of folk.keys()) if (k < a - 2) folk.delete(k);
    }
    // What floats: bread on forks, mostly, with somebody aboard.
    let rafts = []; const setRafts = () => { rafts = []; for (const q of lakes) { const R = rng(31 + Math.round(q.a)); for (let i = 0; i < 5; i++) { const side = i % 2 ? 1 : -1; rafts.push({ x: side * (13 + R() * 21), s: lerp(q.a + 4, q.b - 2, (i + R() * 0.8) / 5), q, k: 2 + R() * 1.5, ph: R() * 6, ry: R() * 6.28, who: i % 5 === 3 ? -1 : (R() * 3) | 0 }); } } };
    let barge = null; const riders = [];
    function afloat(run, t) {
      riders.length = 0; if (!rafts.length) return; if (!barge) { barge = new Pool(LS.model('m_bread'), itemMat, 24, true); scene.add(barge.mesh); } barge.begin();
      for (const r of rafts) { const d = r.s - run.s; if (d < -34 || d > 250) continue; const y = r.q.top(r.s) - 0.62 * r.k + Math.sin(t * 1.1 + r.ph) * 0.16, tx = Math.sin(t * 0.9 + r.ph) * 0.09, tz = Math.cos(t * 0.8 + r.ph) * 0.09; barge.add(place(r.x, y, -r.s, tx, r.ry + t * 0.06, tz, r.k)); if (r.who >= 0 && d < 190) riders.push([r, y]); }
      barge.mark(); barge.end();
    }

    /* ----- things in the road. world.js asks for each one as it comes to it ----- */
    const mouse = (it) => it.model.startsWith('m_mouse'), facing = (it) => (it.turn - 0.5) * (it.model === 'm_trap' || it.model === 'm_buggy' ? 0.5 : mouse(it) ? 0.7 : it.hl > 2 ? 0.5 : 1.8);
    function stand(it, y, z, q, t) { if (it.room !== CHEESE) return false; const hop = mouse(it) ? Math.max(0, Math.sin(t * 9 + it.s)) * 0.30 : 0; item(it.model).add(place(it.x, y - 0.04 + hop, z, it.rx, facing(it), it.rz + (hop ? Math.sin(t * 4.5 + it.s) * 0.12 : 0), q)); return true; }
    function hole(it, y, z) { item('x_rim', rim).add(place(it.x, y, z, it.rx, it.turn * 6, it.rz, 1)); item('x_pit', pitGeo, pitMat).add(place(it.x, y, z, it.rx, 0, it.rz, 1)); item('x_breath', cone, breath).add(place(it.x, y, z, 0, 0, 0, 1)); item('tramp_', bouncer(2), hot.pad).add(place(it.x, y, z, it.rx, 0, it.rz, 1)); }
    // Hit: what it is made of goes everywhere. The ones that break are not seen again, the rest are sent flying like anything else.
    function smash(it, run, bit, hard) {
      if (it.room !== CHEESE) return false; const a = it.x >= run.x ? 1 : -1, v = run.v, r = Math.random, y = it.gy || 0, n = FROM[it.model], broke = GONE[it.model], big = it.hl > 0.6; if (n) { crumb(n); for (let i = 0; i < (big ? (low ? 9 : 16) : 6); i++) bit({ model: n, x: it.x + (r() - 0.5) * it.hw * 1.6, y: y + 0.3 + r() * it.h * 0.7, s: it.s + r() - 0.5, vx: (r() - 0.35) * a * 12, vy: 3 + r() * 8, vs: v * (0.35 + r() * 0.65), w: (r() - 0.5) * 22, ry: r() * 6, ax: r(), az: r() - 0.5, r: 0.1, up: 0.35, drag: 0.6, k: (big ? 0.8 : 0.5) + r() * 1.1, g: 0.55, life: 2.4 + r() }); }
      if (broke) return true; const lump_ = it.hl > 2 || hard, m = mouse(it); bit({ model: it.model, x: it.x, y, s: it.s + 0.4, ry: facing(it), vx: a * (lump_ ? 6 + r() * 3 : 4 + r() * 7), vy: lump_ ? 3.4 + r() * 1.6 : m ? 10 + r() * 6 : 7 + r() * 6, vs: v * (lump_ ? 0.35 : 0.8) + 2, w: lump_ ? 1.2 + r() * 1.6 : 5 + r() * 9, ax: lump_ ? 0.25 : 1, ay: lump_ ? a * 1.3 : 0.4, az: lump_ ? -a * 0.25 : a, r: 0, up: lump_ ? 0.18 : 0.42, drag: lump_ ? 0.5 : 0.7, life: 3.4, g: 0.55 }); return true;
    }

    /* ----- colours that change with the stretch ----- */
    let shade_ = -1; const tint = (s) => { const i = tasteOf(Math.max(0, s)), n = TASTES[i + 1], k = i === 0 ? 0 : n ? ease(n.at - 25, n.at + 25, s) : 0, m = i + k; if (Math.abs(m - shade_) < 1e-3) return; shade_ = m; const A = OWN[i], B = OWN[Math.min(OWN.length - 1, i + 1)]; U.uDust.value.copy(A.dust).lerp(B.dust, k); U.uMud.value.copy(A.mud).lerp(B.mud, k); hemi.groundColor.copy(A.gnd).lerp(B.gnd, k); };

    // Everything out here, unpacked a few at a time while he is stood on the start line, so nothing stutters on the way.
    const LIST = 'm_mouse1 m_mouse2 m_mouse3 m_sat m_buggy m_crust1 m_crust2 m_lump1 m_lump2 m_wedge m_crack m_grater m_trap m_stick m_onion m_radish m_ramp m_mega m_spike m_wheel m_curl1 m_curl2 m_house m_fence m_arch m_blue m_celery m_walnut m_jar m_grape m_olive m_lump3 m_tree m_dish m_glass m_wax m_fork m_bread m_knife m_waxie m_tin m_lamp m_hedge m_board'.split(' '); let packing = false;
    async function unpack() { if (packing) return; packing = true; const l = LIST.filter((n) => LS.has(n)).reverse(); while (l.length) { const t = performance.now(); while (l.length && performance.now() - t < 4) LS.model(l.pop()); await new Promise((r) => setTimeout(r, 24)); } }

    return {
      earth, land: landAt, dress, stand, hole, smash, get on() { return on; }, posts: [], lakes: () => lakes,
      set(tr) {
        on = !!tr; melt.visible = chalk.visible = false; for (const p of [...herd, barge]) if (p) { p.begin(); p.end(); } if (!on) return;
        track = tr; track.ensure(track.goal + 420); lakes = track.sights.filter((q) => q.t === 'lake'); waxes = track.sights.filter((q) => q.t === 'wax'); arches = track.sights.filter((q) => q.t === 'arch'); folk.clear(); shade_ = -1; fresh = 3; pourAll(); setRafts(); unpack();
        this.posts = [{ start: 0 }, ...TASTES.slice(1).map((q, i) => ({ start: i ? q.at : 418, name: q.name }))]; chalk.position.set(1.55 * 1.25, track.height(track.goal + BOARD) - 0.15 + 4.25 * 1.25, -(track.goal + BOARD) - 0.06 * 1.25);
      },
      update(run, dt) {
        const s = run.s, t = U.uTime.value, going = run.v > 3 || run.won; if (s < 322) shade_ = -1; else tint(s);      /* up to there world.js is still going from one light to the other */ const w = waxes.find((q) => q.b > s - 60); if (w) uWax.value.set(w.a, w.b);
        { let lo = 1e9, hi = -1; for (const [a, b, i, n] of pools) if (b > s - 40 && a < s + 285) { lo = Math.min(lo, i); hi = Math.max(hi, i + n); } melt.visible = hi > 0 || fresh > 0; if (hi > 0) melt.geometry.setDrawRange(lo, hi - lo); } if (fresh > 0) fresh--;
        chalk.visible = s > track.goal + BOARD - 285; afloat(run, t); mice(run, t, going);
      },
    };
  };

  const HOST = [8.3, 17];      // where the one who waved is stood: how far across, how far along

  /* ---------- the first look at it: up at the earth, down over the dust, and there is somebody there ---------- */
  // [where the camera is, what it looks at], as x, height above the start line, z
  const WAY = [[[-7, 5.5, 26], [40, 40, -90]], [[-4, 5, 18], [26, 20, -60]], [[1.5, 3.6, 4], [9, 4, -30]], [[4.6, 2.5, -7.6], [8.3, 1.75, -17]], [[5.0, 2.3, -9.6], [8.3, 1.7, -17]], [[2.5, 2.8, -13], [2, 1.4, -6]], [[-4.5, 3.2, -10], [0, 1.2, 0]]];
  const curve = (k, u, i) => { const n = WAY.length - 1, t = clamp(u, 0, 1) * n, j = Math.min(n - 1, Math.floor(t)), w = t - j, g = (q) => WAY[clamp(q, 0, n)][k][i], A = g(j - 1), B = g(j), C = g(j + 1), D = g(j + 2); return 0.5 * (2 * B + (C - A) * w + (2 * A - 5 * B + 4 * C - D) * w * w + (3 * B - A - 3 * C + D) * w * w * w); };
  LS.FAR_TOUR = 7.5; LS.farFly = (u, h, pos, look) => { pos.set(curve(0, u, 0), h + curve(0, u, 1), curve(0, u, 2)); look.set(curve(1, u, 0), h + curve(1, u, 1), curve(1, u, 2)); };

  /* ---------- his own moon on the map, and in the save ---------- */
  // seen.cheese: not there, and nobody has said a word. 0: he has bought it. 1: he has been told. 2: he has had the look round.
  // orb: how many times he has got over the line. far2: the furthest he has been up to now
  const K = LS.Looks, MOON = K.YARD.findIndex((q) => q.id === 'moon'), INK = 'stroke="#15120E" stroke-width="1.8" stroke-linejoin="round"', WAVER = `<path d="M19.500 11l6.500-6" stroke="#15120E" stroke-width="5" stroke-linecap="round"/><path d="M19.500 11l6.500-6" stroke="#EFE4CB" stroke-width="2.400" stroke-linecap="round"/><path d="M10.500 14c0-4 1.800-6 4.500-6s4.500 2 4.500 6z" fill="#EFE4CB" ${INK}/><circle cx="11.200" cy="3.700" r="2.500" fill="#EFE4CB" ${INK}/><circle cx="18.800" cy="3.700" r="2.500" fill="#EFE4CB" ${INK}/><circle cx="15" cy="6.300" r="3.600" fill="#EFE4CB" ${INK}/><circle cx="13.700" cy="5.900" r=".8" fill="#15120E"/><circle cx="16.300" cy="5.900" r=".8" fill="#15120E"/>`;
  LS.farIcons = {
    moon: `<svg viewBox="0 0 32 32">${WAVER}<circle cx="15" cy="21.500" r="9.500" fill="#A9ABB4" ${INK}/><path d="M15 12a9.500 9.500 0 010 19 12.500 12.500 0 000-19z" fill="#7C7F8A"/><circle cx="11" cy="19" r="2.500" fill="#7C7F8A"/><circle cx="16" cy="25.500" r="1.900" fill="#7C7F8A"/><circle cx="10" cy="25.500" r="1.200" fill="#7C7F8A"/></svg>`,
    cheese: `<svg viewBox="0 0 32 32">${WAVER}<circle cx="15" cy="21.500" r="9.500" fill="#E3A32C" ${INK}/><path d="M15 12a9.500 9.500 0 00-6.700 16.200l2.700-2.700.9-3.300 3.500-1.500.6-3.300 3.200-1.600.4-3A9.500 9.500 0 0015 12z" fill="#A9ABB4" stroke="#15120E" stroke-width="1.300" stroke-linejoin="round"/><circle cx="18.500" cy="22.500" r="2.500" fill="#9A5E10"/><circle cx="13.500" cy="26.500" r="1.500" fill="#9A5E10"/><circle cx="22.500" cy="17.500" r="1.300" fill="#9A5E10"/></svg>`,
  };
  LS.farOpen = (save) => save.seen.cheese !== undefined || K.owns(MOON, save);
  LS.farIcon = (save) => (save.orb || (save.far2 | 0) > CRUST ? LS.icons.cheese : LS.icons.moon);
  // Its place on the map, beside the road and the kitchen. Only there once the moon is his.
  LS.farWay = (save, act) => {
    const b = document.createElement('button'), num = (n) => Math.round(n).toLocaleString('en-GB'), d = save.far2 | 0, end = Sim.pickMap({ k: 'cheese' }).end; b.className = 'way moon' + (save.map.k === 'cheese' ? ' on' : ''); b.style.gridColumn = '1 / -1';
    b.innerHTML = `<span class="ico">${LS.farIcon(save)}</span><span><b>The far side</b>${save.orb ? 'Got over it ' + (save.orb > 1 ? num(save.orb) + ' times' : 'once') : d > 5 ? `Furthest ${num(d)} m of ${num(end)}` : 'Somebody up there is waving'}</span>`; b.onclick = () => act.travel({ k: 'cheese', n: 1 }); return b;
  };

  /* ---------- what is said, heard and handed over on the way. g: what main.js lends it ---------- */
  const SAID = ['', '', 'This bit has gone off', 'Somebody left the heat on', 'So that is where the party went'];
  LS.FarPlay = function (g) {
    const { ui, sound, fx, buzz } = g, num = (n) => Math.round(n).toLocaleString('en-GB'), here = () => g.track().map.id === 'cheese', rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0]; let at = 0, said = {}, later = null, cheer = 3, polite = 0;
    const once = (k, text, cls) => { if (said[k]) return; said[k] = 1; ui.say(text, cls); };
    const slop = (x, y, z, back, k) => { for (let i = 0; i < 30 * k; i++) { const a = rnd(0, 6.283), v = rnd(2, 8); fx.spark(x + rnd(-1, 1), y + 0.2, z + rnd(-1.5, 1), Math.cos(a) * v, rnd(4, 13), Math.sin(a) * v + back * 0.4, rnd(0.4, 0.95), i % 3 ? '#F0951C' : '#FFD98A', y); } for (let i = 0; i < 9 * k; i++) fx.puff(x + rnd(-1.2, 1.2), y + 0.3, z + rnd(-1, 1), rnd(-3, 3), rnd(3, 8), back * 0.35 + rnd(-2, 2), rnd(0.5, 0.9), 0.6, 2.2, '#E58A1E', 0.75, 0, 9, 1.0); };
    const spray = (x, y, z, n, up, back) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(1, 5); fx.puff(x + Math.cos(a) * 1.4, y + 0.3, z + Math.sin(a) * 1.4, Math.cos(a) * v, rnd(0.4, 1) * up, Math.sin(a) * v + back, rnd(0.6, 1.3), 0.35, rnd(0.8, 1.8), pick(['#E7B048', '#C98A22', '#F2D27C']), 0.7, 0, 7, 0.8); } };
    return {
      // Gives back true when nothing more needs doing about it.
      event(v, y, z, back) {
        if (!here()) return false; const run = g.run(), it = v.it; switch (v.e) {
          case 'away': at = 0; said = {}; later = null; cheer = 3; return false;
          case 'room': if (v.room !== CHEESE) return false; at = 1; sound.play('farcrust'); ui.say('Hang on. This is cheese', 'gold'); buzz([20, 40, 20, 40, 60]); g.shake(0.4); spray(run.x, y, z - 4, 26, 12, back * 0.6); fx.dust(run.x, y, z + 2, 18, 9, back * 0.3, 1.5); return true;
          case 'splash': sound.play('fonduesplat', 1); slop(run.x, y, z - 1, back, 1); once('lake', 'In the fondue', 'small'); buzz(35); g.shake(0.3); return true;
          case 'mud': sound.play('fonduesplat', 0.5); slop(run.x, y, z - 1, back, 0.6); buzz(25); return true;
          case 'tramp': if (!it.hole) return false; sound.play('cheesehole'); spray(it.x, y, -it.s, 30, 17, back * 0.35); buzz([20, 30, 40]); g.car().kick(2.4); g.shake(0.3); ui.say(said.hole ? pick(['Pardon', 'Excuse me', 'And again']) : 'Pardon', 'small'); said.hole = 1; return true;
          case 'smash': case 'flatten': { if (!it.model.startsWith('m_mouse')) return false; g.world().knock(it, run, false); sound.play('mousehit'); fx.dust(it.x, y, -it.s, 6, 6, back * 0.5); buzz(18); g.shake(0.2); if (v.e === 'flatten') { it.flat = false; g.car().kick(0.8); } const t = performance.now(); if (t - polite > 1500) { polite = t; ui.say(`${pick(['Sorry', 'He is fine', 'Mind your backs', 'She enjoyed that'])}  +${num(v.pay)}`, 'small'); } return true; }
          case 'land': if (at === 4) { sound.play('crackercrunch', clamp((v.hard || 0) / 26, 0, 1)); spray(run.x, y, z, 14, 7, back * 0.5); } return false;
          case 'won': sound.play('mousecheer', 1); sound.play('farwin'); return false;
        } return false;
      },
      step(dt) {
        if (!here()) return; const run = g.run(), s = run.s, i = tasteOf(s); if (later && (later.t -= dt) <= 0) { ui.say(later.text, 'small'); later = null; }
        if (i > at) { at = i; sound.play('room'); ui.say(TASTES[i].name); later = { t: 1.5, text: SAID[i] }; buzz([20, 40, 20]); }
        for (const q of g.track().sights) if (q.t === 'wax' && !said.wax && s > q.a && s < q.b && !run.air) { once('wax', 'Mind the wax', 'small'); sound.play('waxslide'); } else if (q.t === 'arch' && !said['a' + q.s] && s > q.s) { said['a' + q.s] = 1; sound.play('fararch'); }
        if (i > 0 && (cheer -= dt) <= 0) { cheer = i === 4 ? rnd(1.8, 3.4) : rnd(4, 9); if (run.y - g.track().ground(s, run.x) < 9) sound.play('mousecheer', i === 4 ? 0.8 : 0.45); }
      },
      // The line on the card at the end of a go that fell short.
      short(d, old, end, again) {
        const next = TASTES.find((q) => q.at > d), left = next ? next.at - d : 0, say = ['', 'the cheese', 'the blue', 'the fondue', 'the party']; if (d < CRUST) return `${num(CRUST - d)} m short of something odd`;
        if (end - d <= end * 0.04) return `So close: ${num(end - d)} m short of the line`; if (next && left < 160) return `Only ${num(left)} m from ${say[TASTES.indexOf(next)]}`; if (!again && d > old && old > 0) return `Further than ever, ${num(end - d)} m to go`; return next ? `${num(left)} m short of ${say[TASTES.indexOf(next)]}` : `${num(end - d)} m short of the line`;
      },
      // Over the line: what it says at the top, and underneath.
      over(save) { save.orb = (save.orb | 0) + 1; save.far2 = 0; delete save.arc; return ['Cheese course done', save.orb === 1 ? 'Nobody is going to believe you' : save.orb === 2 ? 'They know your name now' : 'Still got it']; },
      bought(save) { if (save.seen.cheese === undefined) save.seen.cheese = 0; LS.loadFar().catch(() => {}); },
      // Something to stop him for on the start line. True if there was.
      card(save) {
        const pic = (k, i) => (g.canPic(k, i) ? `${k}:${i}:0` : ''), tell = (o, yes) => { g.keep(); sound.play('fanfare'); ui.moment(Object.assign({ no: 'Later' }, o), yes); return true; };
        if (LS.farOpen(save) && !(save.seen.cheese > 0)) { save.seen.cheese = 1; return tell({ art: 'moon', title: 'Somebody is waving from the moon', text: 'You have only had it five minutes.', yes: 'Go and see' }, () => g.travel({ k: 'cheese', n: 1 })); }
        if (save.orb > 0 && !K.has('hat', K.BOWL, save)) { K.give('hat', K.BOWL, save); return tell({ pic: pic('hat', K.BOWL), art: 'moon', title: 'A space helmet', text: 'The mice had one going spare. It used to be a fish bowl.', yes: 'Put it on' }, () => g.tryOn('hat', K.BOWL)); }
        if (save.orb > 1 && !K.has('top', K.MOUSE, save)) { K.give('top', K.MOUSE, save); return tell({ pic: pic('top', K.MOUSE), art: 'moon', title: 'Somebody wants a lift', text: 'He has packed a bag and climbed on the aerial.', yes: 'Go on then' }, () => g.tryOn('top', K.MOUSE)); } return false;
      },
      // The helmet and the mouse are in a file of their own. If he set off in one of them last time, it is fetched, and then it is put on.
      dress(save, again) { const w = save.wear || {}; if (LS.has('hat_bowl') || !((w.hat | 0) === K.BOWL || (w.top | 0) === K.MOUSE)) return; LS.fetchOnce('classic_models.js', 'hat_bowl').then(again, () => {}); },
    };
  };
})();
