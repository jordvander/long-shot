/* Long Shot 2: doing up the scrapyard. Thirteen things round the start line, each bought with coins and there for good. What they cost is in looks.js (YARD); this stands them up.
   It only ever changes what he sees: nothing here is in his way, and the rules never hear of it. The panel he buys them from is in yardpanel.js. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, K = LS.Looks, U = LS.U, { clamp, lerp, ease } = Sim, Y = K.YARD, V3 = T.Vector3, TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  const NO = {}; Y.forEach((q, i) => { NO[q.id] = i; });

  /* ---------- where everything stands ---------- */
  // x: across the road. s: ahead of the start line, so what is behind him is a minus. to: the spot it faces. r: how much room it takes up. k: how big. sink: how far it is let into the ground.
  // A place that needs something else has a line of its own under its number: 1 the quarry, 2 the beach, 3 the moon.
  const CAMS = [-6.5, 12];      // near enough where the camera stands on the start screen
  // clear: how many metres in front of it have to be empty of wrecks and rocks, so that it can be seen from the start line.
  const SPOT = {
    lights: { x: 0, s: 0 }, palms: { x: 0, s: 0 }, tub: { x: 12.7, s: -13.0, to: CAMS, r: 2.3 }, van: { x: 6.5, s: -47, to: CAMS, r: 2.6 }, ball: { x: 6, s: -33, to: CAMS, r: 2.9 }, band: { x: 20, s: -14, to: CAMS, r: 3.9, clear: 9 }, bangs: { x: -13.2, s: 37, to: [0, 90], r: 1.6 },
    gates: { x: 0, s: 60, r: 0 }, fountain: { x: 0, s: -33, to: CAMS, r: 2.6 }, statue: { x: 43.6, s: -119.4, to: CAMS, r: 4.2, clear: 60, 1: { x: 19.5, s: -58, k: 0.5, clear: 12 } }, yacht: { x: 22.9, s: -40.5, ry: 0.42, r: 3.4, clear: 26 }, dream: { x: 2.4, s: -30, ry: 0.5, r: 2.4 }, moon: { x: 0, s: 0 },
  };
  const POLES = [-30, -18, -6, 6, 18, 30], PX = 11.6, PALMS = [['y_palm1', 14.0, -14.4, 0.6, 1], ['y_palm2', -12, 22, 2.2, 1.1], ['y_palm1', 12, 34, 3.6, 1.1], ['y_palm2', -12.4, 46, 5, 1.2], ['y_flamingo', 11.0, -10.9, 2.4, 1]];
  // The ground is a net pulled over the land, so a thing stands on the net and not on what the net was cut from. Same columns as world.js.
  const COLS = [0, 1.7, 3.4, 5, 6.2, 7.4, 8.6, 9.7, Sim.RIM, 11.9, 13.6, 16, 19.5, 24, 30, 38, 50, 70, 110, 240];

  /* ---------- several models stood together as one, so they are drawn in one go ---------- */
  // list: [model, x, y, z, turn, -1 for its mirror image]
  function weld(list) {
    const G = list.map((q) => LS.model(q[0])); let n = 0, m = 0; for (const g of G) { n += g.attributes.position.count; m += g.index.count; }
    const p = new Float32Array(n * 3), q = new Int8Array(n * 4), c = new Uint8Array(n * 4), k = new Uint8Array(n * 4), ix = new (n > 65535 ? Uint32Array : Uint16Array)(m), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let v = 0, e = 0;
    list.forEach(([, x, y, z, ry, sx], j) => {
      const g = G[j], P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, cs = Math.cos(ry || 0), sn = Math.sin(ry || 0), f = sx || 1, cnt = g.attributes.position.count;
      c.set(g.attributes.aC.array, v * 4); k.set(g.attributes.aM.array, v * 4);
      for (let i = 0; i < cnt; i++) {
        const a = P[i * 3] * f, b = P[i * 3 + 2], w = v + i, X = x + a * cs + b * sn, Yy = y + P[i * 3 + 1], Z = z - a * sn + b * cs; p[w * 3] = X; p[w * 3 + 1] = Yy; p[w * 3 + 2] = Z; lo[0] = Math.min(lo[0], X); lo[1] = Math.min(lo[1], Yy); lo[2] = Math.min(lo[2], Z); hi[0] = Math.max(hi[0], X); hi[1] = Math.max(hi[1], Yy); hi[2] = Math.max(hi[2], Z);
        const na = N[i * 4] * f, nb = N[i * 4 + 2]; q[w * 4] = Math.round(na * cs + nb * sn); q[w * 4 + 1] = N[i * 4 + 1]; q[w * 4 + 2] = Math.round(-na * sn + nb * cs); q[w * 4 + 3] = N[i * 4 + 3];
      }
      for (let i = 0; i < I.length; i += 3) { ix[e + i] = I[i] + v; ix[e + i + 1] = I[i + (f < 0 ? 2 : 1)] + v; ix[e + i + 2] = I[i + (f < 0 ? 1 : 2)] + v; } v += cnt; e += I.length;
    });
    const o = new T.BufferGeometry(), nn = new T.BufferAttribute(q, 4, true); o.setAttribute('position', new T.BufferAttribute(p, 3)); o.setAttribute('normal', nn); o.setAttribute('aN', nn); o.setAttribute('aC', new T.BufferAttribute(c, 4, true)); o.setAttribute('aM', new T.BufferAttribute(k, 4, true)); o.setIndex(new T.BufferAttribute(ix, 1)); o.userData = { lo, hi, r: Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2 }; return o;
  }

  /* ---------- how they are drawn ---------- */
  // Stood there for good, a thing has the same paint as the rest of the scrapyard. Coming, going, or not his yet, it is drawn through a sieve: it can be half there, and nothing has to be sorted.
  // uVeil: how much of it there is, how far it is from being his, and how near the camera may come before it gives way.
  const DRY = { value: 0 }, still = [LS.toy(false), LS.toy(false, null, false, { key: '', uniforms: { uMuddy: DRY } })];
  const sieve = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uVeil;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nif (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uVeil.x * mix(1.0, 0.72, uVeil.y) * smoothstep(uVeil.z * 0.35, uVeil.z, length(vMv))) discard;')
      .replace('#include <opaque_fragment>', '{ float e_ = 1.0 - abs(dot(normal, normalize(vMv))), l_ = dot(outgoingLight, vec3(0.3, 0.6, 0.1)); float b_ = fract(vP.y * 0.09 - uTime * 0.28); outgoingLight = mix(outgoingLight, outgoingLight * 0.50 + vec3(1.0, 0.66, 0.22) * (0.10 + l_ * 0.5 + e_ * e_ * 1.7 + 0.9 * smoothstep(0.90, 0.99, b_)), uVeil.y); }\n#include <opaque_fragment>');
  };
  const coat = (dry, veil, fog) => LS.toy(false, null, false, { key: 'yard', uniforms: Object.assign({ uVeil: veil }, dry ? { uMuddy: DRY } : null, fog ? { uFog: fog } : null), edit: sieve });

  // Lamps and bulbs: a bright middle and a glow round it, never smaller than a couple of dots. aK: brightness, a number of its own, how badly it flickers, and when it comes on.
  const lampMat = (veil) => new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: Object.assign({ uPix: U.uPix, uTime: U.uTime, uVeil: veil, uLit: { value: 1 } }, LS.bendU()),
    vertexShader: `attribute vec4 aCol, aK; varying vec4 vC; varying float vS; uniform float uPix, uTime, uLit; uniform vec3 uVeil; ${LS.WIND}
      void main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); ${LS.BEND} float d = max(0.4, -mvPosition.z), px = aCol.w / (uPix * d); vS = clamp(px, 3.0, 260.0); gl_PointSize = vS;
        float b = 0.86 + 0.14 * sin(uTime * (2.0 + aK.y * 3.0) + aK.y * 40.0), h = fract(sin(floor(uTime * 11.0 + aK.y * 90.0) * 12.9898 + aK.y * 78.0) * 43758.5); b *= 1.0 - aK.z * step(0.62, h) * step(0.35, fract(uTime * 0.13 + aK.y));
        vC = vec4(aCol.rgb, aK.x * b * smoothstep(1.2, 4.0, d) * uVeil.x * (1.0 - 0.7 * uVeil.y) * step(aK.w, uLit)); }`,
    fragmentShader: `varying vec4 vC; varying float vS; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float w = 3.0 / vS, core = smoothstep(0.26 + w, 0.20 - w * 0.5, r), halo = pow(1.0 - r, 2.6) * 0.62; gl_FragColor = vec4(vC.rgb * halo + mix(vC.rgb, vec3(1.0, 0.97, 0.86), 0.72) * core, core * 0.9) * vC.a; }`,
  });
  function lamps(list, mat) {      // list: [x, y, z, colour, size, brightness, flicker, when it comes on]
    const n = list.length, p = new Float32Array(n * 3), c = new Float32Array(n * 4), k = new Float32Array(n * 4), g = new T.BufferGeometry(); list.forEach(([x, y, z, hex, size, b, f, w], i) => { p.set([x, y, z], i * 3); const q = LS.raw(hex); c.set([q.x, q.y, q.z, size], i * 4); k.set([b === undefined ? 1 : b, (i * 0.61803) % 1, f || 0, w || 0], i * 4); });
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aCol', new T.BufferAttribute(c, 4)); g.setAttribute('aK', new T.BufferAttribute(k, 4)); const m = new T.Points(g, mat); m.frustumCulled = false; m.renderOrder = 6; return m;
  }
  // The wire they hang on: a ribbon that always shows its flat side, at least one dot wide.
  const wireMat = (veil) => new T.ShaderMaterial({
    side: T.DoubleSide, transparent: true, uniforms: Object.assign({ uPix: U.uPix, uVeil: veil }, LS.bendU()),
    vertexShader: `attribute vec3 aB; attribute float aE; varying float vA; uniform float uPix; ${LS.WIND} void main(){ vec3 a = roadBend((modelViewMatrix * vec4(position, 1.0)).xyz), b = roadBend((modelViewMatrix * vec4(aB, 1.0)).xyz); vec2 d = b.xy / max(0.3, -b.z) - a.xy / max(0.3, -a.z); d = length(d) > 1e-5 ? normalize(d) : vec2(1.0, 0.0); vA = smoothstep(0.8, 3.0, -a.z); a.xy += vec2(-d.y, d.x) * aE * max(0.013, -a.z * uPix * 0.62); gl_Position = projectionMatrix * vec4(a, 1.0); }`,
    fragmentShader: 'varying float vA; uniform vec3 uVeil; void main(){ gl_FragColor = vec4(mix(vec3(0.075, 0.058, 0.045), vec3(0.85, 0.52, 0.16), uVeil.y), vA * uVeil.x * (1.0 - 0.4 * uVeil.y)); }',
  });
  const SEG = 12;
  function wires(runs, mat) {      // runs: [from, to, how far it sags]
    const n = runs.length * (SEG + 1) * 2, p = new Float32Array(n * 3), b = new Float32Array(n * 3), e = new Float32Array(n), ix = [], P = [0, 0, 0], Q = [0, 0, 0]; let v = 0;
    for (const r of runs) for (let i = 0; i <= SEG; i++) { hang(r, i / SEG, P); hang(r, i / SEG + 0.02, Q); for (const w of [-1, 1]) { p.set(P, v * 3); b.set(Q, v * 3); e[v++] = w; } if (i < SEG) ix.push(v - 2, v - 1, v, v - 1, v + 1, v); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aB', new T.BufferAttribute(b, 3)); g.setAttribute('aE', new T.BufferAttribute(e, 1)); g.setIndex(ix); const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; return m;
  }
  const hang = ([a, b, sag], u, out) => { for (let k = 0; k < 3; k++) out[k] = a[k] + (b[k] - a[k]) * u; out[1] -= sag * 4 * u * (1 - u); return out; };
  const GLASS = ['#FFC061', '#FFC061', '#FF6A3C', '#FFD27A', '#6FD36A', '#FFC061', '#5FB4F0', '#FF8AB0'];
  function bulbs(runs, gap, size) { const l = []; runs.forEach((r, j) => { const n = Math.max(2, Math.round(Math.hypot(r[1][0] - r[0][0], r[1][2] - r[0][2]) / gap)); for (let i = 1; i < n; i++) { const p = hang(r, i / n, [0, 0, 0]), q = (j * 7 + i * 13) % 23; l.push([p[0], p[1] - 0.13, p[2], GLASS[(j * 3 + i) % GLASS.length], size, 1, q === 0 ? 1 : q === 9 ? 0.6 : 0, (j + i / n) / runs.length]); } }); return l; }

  /* ---------- water ---------- */
  // Flat sheets of any outline, and what falls from one to the next. aW: how far this spot is, across and along, from where something lands in it; how much it froths anyway; and 1 for falling water.
  const waterMat = (veil, hex) => LS.bend(new T.MeshStandardMaterial({ color: hex, roughness: 0.07, metalness: 0, transparent: true, opacity: 0.93, side: T.DoubleSide, depthWrite: false }), 'yardwater', (s) => {
    s.uniforms.uNoise = U.uNoise; s.uniforms.uVeil = veil; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aW; varying vec4 vF; varying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aW; vQ = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vF; varying vec3 vQ; uniform sampler2D uNoise; uniform vec3 uVeil; float froth_; vec2 tilt_;')
      .replace('#include <map_fragment>', `vec3 na = texture2D(uNoise, vQ.xz * 0.31 + vec2(uTime * 0.05, -uTime * 0.04)).rgb, nb = texture2D(uNoise, vQ.xz * 0.87 - vec2(uTime * 0.09, uTime * 0.05)).rgb; float d_ = length(vF.xy), ring_ = sin(d_ * 15.0 - uTime * 9.0) * exp(-d_ * 1.9);
        tilt_ = (na.rg - 0.5) * 0.55 + (nb.gb - 0.5) * 0.45 + vF.xy / max(0.05, d_) * ring_ * 0.50; froth_ = smoothstep(0.42, 0.80, exp(-d_ * 2.4) * 1.15 + (nb.r - 0.5) * 1.1 + (na.b - 0.5) * 0.6 + vF.z);
        if (vF.w > 0.5) { float st_ = texture2D(uNoise, vec2((vQ.x + vQ.z) * 1.7, vQ.y * 0.34 + uTime * 1.05)).g * 0.6 + texture2D(uNoise, vec2((vQ.x - vQ.z) * 3.1, vQ.y * 0.5 + uTime * 1.7)).r * 0.4; froth_ = smoothstep(0.30, 0.66, st_) * 0.9; diffuseColor.a *= 0.35 + 0.65 * froth_; }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.88, 0.88), froth_ * 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.62, 0.2), uVeil.y * 0.7); diffuseColor.a = mix(diffuseColor.a, 1.0, froth_ * 0.6) * uVeil.x * (1.0 - 0.45 * uVeil.y);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.07, 0.75, froth_);').replace('#include <normal_fragment_maps>', 'if (vF.w < 0.5) normal = normalize((viewMatrix * vec4(tilt_.x, 1.0, tilt_.y, 0.0)).xyz);');
  });
  // sheets: { y, edge: [[x, z]...] all the way round, at: [x, z] where something lands, froth }. falls: [[x, y, z, half width]...] a strip from the top down, running along x or, with z set, along z
  function pools(sheets, falls, mat) {
    const p = [], w = [], n = [], ix = [];
    for (const q of sheets) { const o = p.length / 3, c = q.edge.reduce((a, e) => [a[0] + e[0] / q.edge.length, a[1] + e[1] / q.edge.length], [0, 0]), at = q.at || [99, 99], add = (x, z) => { p.push(x, q.y, z); n.push(0, 1, 0); w.push(x - at[0], z - at[1], q.froth || 0, 0); }; add(...c); q.edge.forEach((e) => add(...e)); for (let i = 0; i < q.edge.length; i++) ix.push(o, o + 1 + ((i + 1) % q.edge.length), o + 1 + i); }
    for (const f of falls || []) { const o = p.length / 3; f.forEach(([x, y, z, hw, along]) => { for (const e of [-1, 1]) { p.push(x + (along ? 0 : e * hw), y, z + (along ? e * hw : 0)); n.push(along ? 1 : 0, 0.3, along ? 0 : 1); w.push(9, 9, 0, 1); } }); for (let i = 0; i < f.length - 1; i++) { const a = o + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('aW', new T.Float32BufferAttribute(w, 4)); g.setIndex(ix); const m = new T.Mesh(g, mat); m.renderOrder = 3; m.receiveShadow = true; return m;
  }
  const oval = (a, b, p, n) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, c = Math.cos(t), s = Math.sin(t); return [a * Math.sign(c) * Math.pow(Math.abs(c), p), b * Math.sign(s) * Math.pow(Math.abs(s), p)]; });

  /* ---------- his number plate, on three things ---------- */
  // One picture holds all three: along the top the board over the gates, then the yacht's name, then what it says under the statue.
  const SHEET = 1024, ROW = { gates: [0, 200], yacht: [200, 244], statue: [444, 332] }, MOTTO = ['WENT A LONG WAY', 'SITTING DOWN'];
  function letters(cv, plate) {
    const x = cv.getContext('2d'), R = Sim.rng(41), W = SHEET, one = (t, px, cy, max, fill, line) => { let n = px; x.font = `${n}px Stencil, sans-serif`; const w = x.measureText(t).width; if (w > max) { n = (n * max) / w; x.font = `${n}px Stencil, sans-serif`; } x.lineJoin = 'round'; if (line) { x.lineWidth = n * 0.13; x.strokeStyle = line; x.strokeText(t, W / 2, cy); } x.fillStyle = fill; x.fillText(t, W / 2, cy); };
    x.clearRect(0, 0, W, W); x.textAlign = 'center'; x.textBaseline = 'middle'; const P = (plate || '').trim() || 'DAD 1', [g0, g1] = ROW.gates, [y0, y1] = ROW.yacht, [s0, s1] = ROW.statue;
    one(P, 178, g0 + g1 / 2 + 8, W - 60, '#F6D98C', '#1A130B'); one('S.S. ' + P, 172, y0 + y1 / 2 + 8, W - 50, '#F4ECD8', '#4A1A12'); one(P, 120, s0 + 78, W - 90, '#2B1A08'); one(MOTTO[0], 74, s0 + 186, W - 80, '#3A250D'); one(MOTTO[1], 74, s0 + 268, W - 80, '#3A250D'); const says = { gates: P, yacht: 'S.S. ' + P, statue: [P, ...MOTTO].join(' ') };
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 700; i++) { x.globalAlpha = 0.2 + R() * 0.6; x.beginPath(); x.ellipse(R() * W, R() * (s0 + s1), 1 + R() * R() * 7, 0.6 + R() * 2, R() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';      /* chipped, like everything else here */ return says;
  }
  const window_ = (g, [a, h]) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - (a + (1 - u.getY(i)) * h) / SHEET); return g; };
  // The bow of the yacht is curved both ways, so the name goes on a strip bent to match: from PALACE.md
  const NAME = [[[2.35, 3.69, -2.48], [3.06, 3.74, -2.42], [3.76, 3.8, -2.29], [4.46, 3.85, -2.15], [5.16, 3.91, -1.97], [5.86, 3.97, -1.75], [6.56, 4.03, -1.5], [7.26, 4.09, -1.21]], [[2.35, 3.14, -2.23], [3.06, 3.19, -2.15], [3.76, 3.25, -1.99], [4.46, 3.3, -1.82], [5.16, 3.36, -1.62], [5.86, 3.42, -1.39], [6.56, 3.48, -1.13], [7.26, 3.54, -0.83]], [[2.35, 2.59, -2.0], [3.06, 2.64, -1.91], [3.76, 2.7, -1.73], [4.46, 2.75, -1.54], [5.16, 2.81, -1.31], [5.86, 2.87, -1.07], [6.56, 2.93, -0.8], [7.26, 2.99, -0.49]]];
  function nameStrip() {
    const p = [], u = [], ix = [], n = NAME[0].length; for (const back of [false, true]) { const o = p.length / 3; NAME.forEach((r, j) => r.forEach(([x, y, z], i) => { p.push(x, y, back ? -z : z); const s = i / (n - 1); u.push(back ? s : 1 - s, 1 - j / 2); })); for (let j = 0; j < 2; j++) for (let i = 0; i < n - 1; i++) { const a = o + j * n + i, b = a + 1, c = a + n, d = c + 1; ix.push(...(back ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  function both(w, h, z, y) { const p = [], u = [], n = [], ix = []; for (const f of [1, -1]) { const o = p.length / 3; for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { p.push(a * f * w / 2, y + (b * h) / 2, z * f); u.push((a + 1) / 2, (b + 1) / 2); n.push(0, 0, f); } ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; }

  /* ---------- the glass of the space helmet ---------- */
  let glass = null;
  LS.bowl = function () {
    if (!glass) {
      const g = new T.SphereGeometry(0.393, 28, 14, 0, TAU, 0.447, 1.94); g.translate(0, 0.365, -0.055);
      glass = [g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: Object.assign({}, LS.bendU()), vertexShader: `varying vec3 vN, vP; ${LS.WIND} void main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); ${LS.BEND} vP = mvPosition.xyz; vN = normalMatrix * normal; }`, fragmentShader: 'varying vec3 vN, vP; void main(){ float k = 1.0 - abs(dot(normalize(vN), normalize(vP))); vec3 h = normalize(vec3(-0.45, 0.62, 0.64)); float g = pow(max(0.0, dot(normalize(vN), h)), 60.0); gl_FragColor = vec4(vec3(0.863, 0.922, 0.933), min(1.0, 0.05 + 0.62 * pow(k, 2.6) + g * 0.8)); }' })];
    }
    const m = new T.Mesh(...glass); m.renderOrder = 6; m.frustumCulled = false; return m;
  };

  LS.YardSpots = SPOT;      // so that things can be moved about from outside while the game is running, to see how they look

  /* ---------- the yard ---------- */
  LS.Yard = function (scene, world, o) {
    const root = new T.Group(), Q = [], low = o.low, fx = () => o.fx, sound = o.sound, STEP = 25 / (low ? 12 : 16); root.visible = false; scene.add(root);
    const cv = LS.canvas(SHEET, SHEET, () => {}), signs = LS.tex(cv, { clamp: true, aniso: Math.min(8, LS.aniso || 4) }); let snap = false, plate = null, words = null, save = null, shown = true, focus = -1, mo = null, wait = null, sel = -1, again = -1, place = -1, clock = 0, play = 0, volley = -1, puffT = 0, slide = 0, live = false, laid = -1;
    const sign = () => LS.bend(new T.MeshStandardMaterial({ map: signs, transparent: true, roughness: 0.75, metalness: 0, depthWrite: false, emissive: '#FFFFFF', emissiveMap: signs, emissiveIntensity: 0.32, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'yardsign');

    // the drawn ground at a spot, from the corners of the bit of net it is in
    function net(x, s) {
      const a = Math.abs(x), g = x < 0 ? -1 : 1; let i = 1; while (i < COLS.length - 1 && COLS[i] < a) i++; const x0 = COLS[i - 1], x1 = COLS[i], u = (a - x0) / (x1 - x0), s0 = Math.floor(s / STEP) * STEP, v = (s - s0) / STEP;
      return lerp(lerp(world.land(s0, g * x0), world.land(s0, g * x1), u), lerp(world.land(s0 + STEP, g * x0), world.land(s0 + STEP, g * x1), u), v);
    }
    const foot = (x, s, r) => { let y = net(x, s); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; y = Math.min(y, net(x + Math.cos(a) * r, s + Math.sin(a) * r)); } return y; };
    const spot = (id) => { const q = SPOT[id]; return q[place] ? Object.assign({}, q, q[place]) : q; };

    const part = (th, name, dry, to) => { const d = dry ? 1 : 0, own_ = th.fog ? th.clear[d] : still[d], m = new T.Mesh(typeof name === 'string' ? LS.model(name) : name, own_); th.coats[d] = th.coats[d] || coat(d, th.veil, th.fog); m.userData.skins = [own_, th.coats[d]]; m.castShadow = m.receiveShadow = true; (to || th.g).add(m); th.parts.push(m); return m; };
    const many = (th, name, n, dry) => { const d = dry ? 1 : 0, m = new T.InstancedMesh(LS.model(name), still[d], n); th.coats[d] = th.coats[d] || coat(d, th.veil); m.userData.skins = [still[d], th.coats[d]]; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; th.g.add(m); th.parts.push(m); return m; };
    const text = (th, g, to) => { const m = new T.Mesh(g, sign()); m.renderOrder = 2; (to || th.g).add(m); th.text = th.text || []; th.text.push(m); return m; };
    const glow = (th, list, to) => { const m = lamps(list, (th.lampM = th.lampM || lampMat(th.veil))); (to || th.g).add(m); return m; };
    const M = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), p3 = new V3(), s3 = new V3(), lay = (x, y, z, ry, k, sy) => M.compose(p3.set(x, y, z), q4.setFromEuler(e3.set(0, ry, 0)), s3.set(k, sy === undefined ? k : sy, k));

    /* ----- what each is made of, and what it does all day ----- */
    const MAKE = {
      lights: {
        build(th) { th.poles = many(th, 'y_pole', POLES.length * 2); th.at = []; for (const s of POLES) for (const x of [-PX, PX]) th.at.push([x, s, x < 0 ? 0 : Math.PI]); },
        stand(th) {
          th.at.forEach((q, i) => { q[3] = foot(q[0], q[1], 0.5) - 0.05; th.poles.setMatrixAt(i, lay(q[0], q[3], -q[1], q[2], 1)); }); th.poles.instanceMatrix.needsUpdate = true; for (const m of [th.wire, th.bulb]) if (m) { th.g.remove(m); m.geometry.dispose(); }
          const hook = (n, side) => { const q = th.at[n * 2 + (side > 0 ? 1 : 0)], c = Math.cos(q[2]), s = Math.sin(q[2]); return [q[0] + 0.27 * c - 0.05 * s, q[3] + 5.19, -q[1] - 0.27 * s - 0.05 * c]; }, runs = [[hook(0, -1), hook(0, 1), 1.5]], n = POLES.length;
          for (let i = 0; i < n - 1; i++) { runs.push([hook(i, -1), hook(i + 1, -1), 0.8], [hook(i, i % 2 ? 1 : -1), hook(i + 1, i % 2 ? -1 : 1), 1.7], [hook(i, 1), hook(i + 1, 1), 0.8]); }
          th.wireM = th.wireM || wireMat(th.veil); th.lampM = th.lampM || lampMat(th.veil); th.g.add((th.wire = wires(runs, th.wireM)), (th.bulb = lamps(bulbs(runs, 1.25, 0.92), th.lampM)));
        },
        room: () => POLES.flatMap((s) => [[-PX, s, 0.5], [PX, s, 0.5]]), see: { mid: [0, 3.6, 5], half: [7, 3, 6], a: 0.32, e: 0.13 },
      },
      palms: {
        build(th) { th.sets = {}; for (const [n] of PALMS) if (!th.sets[n]) th.sets[n] = many(th, n, PALMS.filter((q) => q[0] === n).length); },
        stand(th) { th.ys = PALMS.map(([, x, s]) => foot(x, s, 0.5) - 0.06); this.tick(th, 0); },
        tick(th, t) { const c = {}; PALMS.forEach(([n, x, s, ry, k], i) => { const j = (c[n] = c[n] === undefined ? 0 : c[n] + 1); lay(x, th.ys[i] + (th.lift ? th.lift[i] : 0), -s, ry + Math.sin(t * 0.7 + i * 2) * 0.03, k); th.sets[n].setMatrixAt(j, M); }); for (const n in th.sets) th.sets[n].instanceMatrix.needsUpdate = true; },
        room: () => PALMS.map(([, x, s]) => [x, s, 0.9]), see: { mid: [13.6, 3.1, -14], half: [2.6, 3.4, 2.6], e: 0.03 },
      },
      tub: {
        build(th) { part(th, 'y_tub'); th.duck = part(th, 'y_duck', true); th.water = pools([{ y: 1.11, edge: [[-1.83, -0.465], [1.79, -0.465], [1.79, 1.11], [-1.83, 1.11]], at: [-1.04, 0.78], froth: 0.10 }], null, waterMat(th.veil, '#1E8F96')); th.g.add(th.water); },
        tick(th, t, dt) { th.duck.position.set(0.55 + Math.sin(t * 0.31) * 0.62, 1.11 + Math.sin(t * 2.1) * 0.035, 0.32 + Math.cos(t * 0.23) * 0.34); th.duck.rotation.set(Math.sin(t * 1.7) * 0.07, 2.4 + t * 0.21, Math.sin(t * 2.3) * 0.08); steam(th, dt, 5, -1.5, 1.5, 1.15, -0.3, 1.0, 0.24); }, see: { e: 0.36 },
      },
      van: {
        build(th) { part(th, 'y_van'); glow(th, [[-0.55, 2.55, -1.32, '#FFC36B', 1.5, 0.42], [0.75, 2.55, -1.32, '#FFC36B', 1.5, 0.42]]); },
        tick(th, t, dt) { steam(th, dt, 2.2, 0.8, 1.2, 4.0, -0.3, 0.2, 0.18); }, see: { da: 0.35, e: 0.1 },
      },
      ball: {
        build(th) { part(th, 'y_rig'); th.ball = part(th, 'y_ball', true); th.ball.position.set(1.55, 7.43, 0); th.spots = spots(th); th.spots.renderOrder = 4; root.add(th.spots); },
        stand(th) { sprinkle(th); },
        tick(th, t) { th.ball.rotation.set(Math.sin(t * 0.9) * 0.03, t * 0.42, Math.sin(t * 0.7) * 0.03); if (mo && mo.i === th.i) th.spots.visible = mo.t > 1; }, see: { e: 0.05 },
      },
      band: {
        build(th) {
          part(th, weld([['y_stand', 0, 0, 0], ...PLAYERS.map((p) => ['y_' + p.id + '_a', p.x, 0.6, p.z, p.ry])])); th.men = PLAYERS.map((p) => { const m = part(th, 'y_' + p.id + '_b', true); m.position.set(p.x, 0.6 + p.w, p.z); m.rotation.y = p.ry; return m; });
          th.sticks = [-1, 1].map((e) => { const m = part(th, 'y_stick', true, th.men[3]); m.position.set(0.46 * e, 0.56, 0.02); m.scale.x = e < 0 ? 1 : -1; return m; }); glow(th, [[-3.4, 1.16, -1.42, '#FFC36B', 1.7, 0.9], [3.4, 1.16, -1.42, '#FFC36B', 1.7, 0.9]]);
        },
        tick(th, t) { const k = 0.16 + 0.84 * ease(0, 0.6, play), b = t * TAU * 1.05; th.men.forEach((m, i) => { m.rotation.x = k * (0.055 + 0.115 * Math.sin(b + PLAYERS[i].off)); m.position.y = 0.6 + PLAYERS[i].w + k * 0.02 * Math.abs(Math.sin(b + PLAYERS[i].off)); }); th.sticks.forEach((m, i) => { m.rotation.x = 0.10 + k * 0.52 * Math.max(0, Math.sin(b * 2 + i * Math.PI)); }); },
        see: { da: -0.5, e: 0.12 },
      },
      bangs: { build(th) { part(th, 'y_battery'); }, see: { da: -0.75, e: 0.2 } },
      gates: {
        build(th) { part(th, weld([['y_post', 13, 0, 0, 0, 1], ['y_post', -13, 0, 0, 0, -1], ['y_arch', 0, 0, 0]])); text(th, window_(both(7.7, 1.42, 0.258, 10.62), ROW.gates)); glow(th, [[13.42, 8.1, -0.82, '#FFC36B', 2.4, 0.9], [-13.42, 8.1, -0.82, '#FFC36B', 2.4, 0.9]]); },
        room: () => { const g = spot('gates'); return [[-13, g.s, 2.2], [13, g.s, 2.2]]; }, near: 13, see: { e: 0.05 },
      },
      fountain: {
        build(th) {
          part(th, 'y_fountain'); th.water = pools([{ y: 0.42, edge: oval(2.2, 2.2, 1, 24), at: [1.05, 0.2], froth: -0.05 }, { y: 1.5, edge: oval(0.875, 0.39, 0.72, 16), at: [0.45, 0.05], froth: 0.05 }, { y: 2.76, edge: oval(0.55, 0.38, 0.4, 16), at: [0.42, -0.06], froth: 0.05 }],
            [[[0.42, 4.23, -0.06, 0.055], [0.42, 3.6, -0.06, 0.06], [0.42, 2.76, -0.06, 0.09]], [[0.42, 4.23, -0.06, 0.055, 1], [0.42, 3.6, -0.06, 0.06, 1], [0.42, 2.76, -0.06, 0.09, 1]]], waterMat(th.veil, '#3E7F86')); th.g.add(th.water);
        },
      },
      statue: { build(th) { th.fog = { value: 0.004 }; th.clear = [LS.toy(false, null, false, { key: '', uniforms: { uFog: th.fog } }), LS.toy(false, null, false, { key: '', uniforms: { uFog: th.fog, uMuddy: DRY } })];      /* it stands a long way off, and gold gone grey in the haze is no good to anybody */
        part(th, 'y_plinth'); th.turn = (t) => { th.t0 = t; }; th.man = part(th, 'y_statue', true); th.man.position.y = 5.5; text(th, window_(new T.PlaneGeometry(3.3, 1.07).rotateY(Math.PI).translate(0, 2.45, -3.03), ROW.statue)); }, tick(th, t) { th.fog.value = U.uFog.value * 0.55; th.man.rotation.y = 0.35 + (t - (th.t0 || 0)) * 0.13; }, see: { e: 0.02 } },
      yacht: { build(th) { part(th, 'y_yacht'); text(th, window_(nameStrip(), ROW.yacht)); }, room() { const q = spot('yacht'), c = Math.cos(q.ry), s = Math.sin(q.ry); return [-7, -3.5, 0, 3.5, 7].map((d) => [q.x + d * c, q.s + d * s, 3.4]); }, see: { a: -2.5, e: 0.07 } },
      dream: {
        build(th) { const paint = K.CAR[K.DREAM].stock; th.paint = LS.ownPaint(); th.paint.uMuddy = DRY; LS.dress(paint, paint, 0, 0, th.paint); const skin = LS.toy(true, null, false, { key: '', uniforms: th.paint }), sk2 = LS.toy(true, null, false, { key: 'yard', uniforms: Object.assign({ uVeil: th.veil }, th.paint), edit: sieve }), add = (g, x, y, z, f) => { const m = new T.Mesh(LS.model(g), skin); m.userData.skins = [skin, sk2]; m.position.set(x, y, z); if (f) m.scale.x = f; m.castShadow = m.receiveShadow = true; th.g.add(m); th.parts.push(m); }; add('shell_classic', 0, UP, 0); add('lid_classic', 0, UP, 0);
          const [r, x] = WHEELS; for (const e of [-1, 1]) for (const z of [-1.25, 1.25]) add('wheel_wire', x * e, r + 0.17, z, e); const b = brickwork(); part(th, b); },
        stand(th) { th.paint.uFloor.value = th.g.position.y; }, see: { da: 0.62, e: 0.16 },
      },
      moon: { build(th) { th.disc = moonDisc(th); root.add(th.disc); } },
    };
    const PLAYERS = [{ id: 'tuba', x: 2.7, z: 0.1, w: 0.62, ry: -0.12, off: 0 }, { id: 'trumpet', x: 1.0, z: 0.3, w: 0.98, ry: -0.04, off: 1.1 }, { id: 'trombone', x: -0.9, z: -0.1, w: 0.46, ry: 0.06, off: 2.3 }, { id: 'drum', x: -2.7, z: 0.3, w: 0.74, ry: 0.14, off: 0.4 }], WHEELS = [0.55, 1.08], UP = 0.17;

    function brickwork() { const l = [], c = ['#7A3B27', '#8A4A32', '#6B3322']; let k = 0; for (const x of [-0.78, 0.78]) for (const z of [-1.7, 1.7]) for (let i = 0; i < 2; i++) { const g = new T.BoxGeometry(0.46, 0.24, 0.3); g.rotateY((k % 3) * 0.12 - 0.1); g.translate(x, 0.10 + i * 0.25, z); l.push(LS.simple(g, c[k++ % 3], 0.95, 0, 0, 0)); }
      let n = 0, m = 0; for (const g of l) { n += g.attributes.position.count; m += g.index.count; } const out = new T.BufferGeometry(); for (const [a, w] of [['position', 3], ['normal', 3], ['aC', 4], ['aM', 4], ['aN', 4]]) { const f = new Float32Array(n * w); let at = 0; for (const g of l) { f.set(g.attributes[a].array, at); at += g.attributes[a].array.length; } out.setAttribute(a, new T.BufferAttribute(f, w)); } const ix = new Uint16Array(m); let at = 0, v = 0; for (const g of l) { const I = g.index.array; for (let i = 0; i < I.length; i++) ix[at++] = I[i] + v; v += g.attributes.position.count; } out.setIndex(new T.BufferAttribute(ix, 1)); out.userData = { lo: [-1, 0, -1.9], hi: [1, 0.5, 1.9], r: 2 }; return out; }

    function steam(th, dt, rate, x0, x1, y, z0, z1, a) { if (th.a < 0.9 || th.ghost > 0.1 || far > 60 || !dt) return; th.puff = (th.puff || 0) + dt * rate; while (th.puff > 1) { th.puff--; p3.set(rnd(x0, x1), y, rnd(z0, z1)).applyMatrix4(th.g.matrixWorld); fx().puff(p3.x, p3.y, p3.z, rnd(-0.15, 0.15), rnd(0.5, 1.1), rnd(-0.15, 0.15), rnd(1.6, 2.8), 0.5, rnd(1.6, 2.6), '#E9E2D6', a, 0, -0.12, 0.3); } }
    let far = 0;

    /* ----- the mirror ball's spots of light, crawling over the ground ----- */
    const RINGS = 9, SPOKES = 36, REACH = 14;
    function spots(th) {
      const n = (RINGS + 1) * (SPOKES + 1), g = new T.BufferGeometry(), ix = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aP', new T.BufferAttribute(new Float32Array(n * 2), 2)); for (let i = 0; i < RINGS; i++) for (let j = 0; j < SPOKES; j++) { const a = i * (SPOKES + 1) + j, b = a + SPOKES + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } g.setIndex(ix);
      const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: Object.assign({ uTime: U.uTime, uVeil: th.veil }, LS.bendU()), vertexShader: `attribute vec2 aP; varying vec2 vP; ${LS.WIND} void main(){ vP = aP; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); ${LS.BEND} }`,
        fragmentShader: `varying vec2 vP; uniform float uTime; uniform vec3 uVeil; void main(){ float r = length(vP), a = atan(vP.y, vP.x) + uTime * 0.17, phi = atan(r, 7.0), row = floor(phi / 0.125), n = floor(6.2832 * sin((row + 0.5) * 0.125) / 0.17) + 1.0, q = a / 6.2832 * n + row * 0.37, c = floor(q); vec2 d = vec2((fract(q) - 0.5) * 6.2832 / n * r, (fract(phi / 0.125) - 0.5) * 0.125 * 7.0 / pow(cos(phi), 2.0)); float h = fract(sin(mod(c, n) * 12.9898 + row * 78.233) * 43758.5), k = smoothstep(0.46, 0.12, length(d)) * smoothstep(${REACH.toFixed(1)}, 8.0, r) * smoothstep(0.8, 2.2, r) * step(0.18, h);
          vec3 col = h > 0.86 ? vec3(1.0, 0.35, 0.45) : h > 0.72 ? vec3(0.35, 0.75, 1.0) : vec3(1.0, 0.86, 0.60); gl_FragColor = vec4(col * k * 0.55 * uVeil.x * (1.0 - uVeil.y), 1.0); }` })); m.frustumCulled = false; return m;
    }
    function sprinkle(th) { const q = spot('ball'), c = Math.cos(th.g.rotation.y), s = Math.sin(th.g.rotation.y), cx = q.x + 1.55 * c, cs = q.s + 1.55 * s, a = th.spots.geometry.attributes; let v = 0; for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SPOKES; j++) { const r = 0.6 + (REACH - 0.6) * (i / RINGS), t = (j / SPOKES) * TAU, dx = Math.cos(t) * r, ds = Math.sin(t) * r; a.position.setXYZ(v, cx + dx, net(cx + dx, cs + ds) + 0.05, -(cs + ds)); a.aP.setXY(v++, dx, ds); } a.position.needsUpdate = a.aP.needsUpdate = true; }

    /* ----- the moon: a picture in the sky, behind everything ----- */
    const sky = { az: { v: 0, d: 0 }, off: { v: 0.10, d: 0 }, el: { v: 0.09, d: 0 }, big: { v: 0.037, d: 0 }, rise: 1, t0: -9 }, moonAt = new V3(), moonU = { value: new T.Vector4(0, 0.09, 0.037, 1) }, face = { value: null };
    function moonDisc(th) {
      face.value = LS.pics.moonface; const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uFace: face, uAt: moonU, uVeil: th.veil },
        vertexShader: 'varying vec2 vU; varying float vE; uniform vec4 uAt; void main(){ vU = position.xy * 3.2; vec3 d = vec3(sin(uAt.x) * cos(uAt.y), sin(uAt.y), -cos(uAt.x) * cos(uAt.y)), r = vec3(cos(uAt.x), 0.0, sin(uAt.x)), u = cross(r, d); vec3 p = d + (r * vU.x + u * vU.y) * uAt.z; vE = p.y; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p * 100.0, 1.0); }',
        fragmentShader: `varying vec2 vU; varying float vE; uniform sampler2D uFace; uniform vec4 uAt; uniform vec3 uVeil; void main(){ float r = length(vU), k = uAt.w * uVeil.x; float disc = smoothstep(1.0, 0.975, r), dip = smoothstep(-0.035, 0.03, vE); vec3 c = pow(texture2D(uFace, clamp(vU * 0.5 + 0.5, 0.0, 1.0)).rgb, vec3(1.0 / 2.2)); c = mix(c, c * vec3(1.0, 0.95, 0.84), 0.6) * 1.12 + 0.03; vec3 g = vec3(1.0, 0.86, 0.62) * (exp(-max(0.0, r - 1.0) * 2.6) * 0.34 * smoothstep(3.2, 1.6, r)) * (1.0 - disc); float l = dot(c, vec3(0.3, 0.6, 0.1)), a = disc * mix(0.70, 1.0, smoothstep(0.02, 0.35, l));
          c = mix(c, vec3(1.0, 0.62, 0.2) * (0.25 + l), uVeil.y * 0.8); a *= 1.0 - uVeil.y * 0.45; gl_FragColor = vec4(c * a + g, a) * k * dip; }` })); m.frustumCulled = false; m.renderOrder = -9; return m;
    }
    const hd = new V3();
    // How far to one side of where he is looking it hangs: wherever there is sky on that shape of screen. In the quarry and at the beach the high ground is on the left, so there it goes over to the right, under his coins.
    const right_ = () => (place === 1 || place === 2) && (o.mode === 'home' || o.mode === 'load') && innerWidth / innerHeight >= 0.62 && innerWidth <= innerHeight, flat = () => innerWidth > innerHeight * 2,      /* a small phone on its side */
      moonSide = () => (innerWidth / innerHeight < 0.62 ? -0.08 : innerWidth > innerHeight ? (o.mode === 'home' || o.mode === 'load' ? (flat() ? 0.087 : 0.052) : flat() ? 0.28 : 0.21) : right_() ? 0.255 : -0.192);      /* on its side it hangs between his coins and the mirror ball */
    function stepMoon(th, dt, cam) {
      cam.getWorldDirection(hd); const head = Math.atan2(hd.x, -hd.z), P = cam.projectionMatrix.elements, H = innerHeight, R = 0.037, tall = innerWidth / H < 0.62, top = (1 - (2 * (tall ? 52 : right_() ? 97 : flat() ? 42 : 66)) / H + P[9]) / P[5], hor = -Math.asin(clamp(hd.y, -1, 1)), el = clamp(Math.atan(top) - hor - R * 1.25, 0.045, 0.16), on = focus === th.i || (mo && mo.i === th.i), slow = clock - (o.mode === 'load' ? (sky.t0 = clock) : sky.t0) < 1 ? 0.001 : 0.6;
      LS.glide(sky.off, on ? 0 : moonSide(), slow, dt); sky.az.v = head + Sim.wrap(sky.az.v - head); const want = head + sky.off.v; LS.glide(sky.az, want, on ? 0.25 : slow, dt); if (Math.abs(sky.az.v - want) > 0.9) { sky.az.v = want + 0.9 * Math.sign(sky.az.v - want); }      /* never further off than just out of the picture, so it is soon back */
      LS.glide(sky.el, on ? (mo ? 0.27 : 0.21) : el, on ? 0.5 : slow, dt); LS.glide(sky.big, on ? 0.062 : 0.037, 0.5, dt); moonU.value.set(sky.az.v, lerp(-0.08, sky.el.v, sky.rise), sky.big.v, 1);
    }

    /* ----- one of each kind of paint, never seen: getting them ready takes a moment, and that moment must not be while he is looking ----- */
    let warmed = null, eye_ = null; const stageWarm = new T.Group();
    function warm() {
      if (warmed) return; warmed = new T.Group(); warmed.visible = false; const v = { value: new V3() }, g = LS.model('y_duck'), a = coat(0, v), sq = [{ y: 0, edge: oval(1, 1, 1, 4) }], one = (m) => warmed.add(m);
      one(new T.Mesh(g, still[0])); one(new T.InstancedMesh(g, still[0], 1)); one(new T.Mesh(g, a)); one(new T.InstancedMesh(g, a, 1)); one(new T.Mesh(g, LS.toy(true, null, false, { key: 'yard', uniforms: Object.assign({ uVeil: v }, LS.ownPaint()), edit: sieve }))); one(pools(sq, null, waterMat(v, '#1E8F96')));
      one(new T.Mesh(new T.PlaneGeometry(1, 1), sign())); one(wires([[[0, 0, 0], [1, 0, 0], 0]], wireMat(v))); one(lamps([[0, 0, 0, '#FFFFFF', 1]], lampMat(v))); one(spots({ veil: v })); one(moonDisc({ veil: v })); root.add(warmed);
      stageWarm.add(new T.Mesh(g, still[0]), new T.Mesh(new T.PlaneGeometry(1, 1), sign()), pools(sq, null, waterMat(v, '#1E8F96')), new T.Mesh(g, LS.toy(true)));
    }
    const soon = (p) => Promise.race([p.catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);

    /* ----- putting them there ----- */
    for (const q of Y) { const S = MAKE[q.id], th = { id: q.id, i: NO[q.id], S, g: null, veil: { value: new V3(0, 0, 0.01) }, a: 0, ghost: 0, coats: [], parts: [], skin: -1, rings: [], y: 0, q: SPOT[q.id] }; Q.push(th); }
    function make(th) { if (th.g) return th; th.g = new T.Group(); th.g.visible = false; root.add(th.g); th.S.build(th); if (place >= 0) put(th); laid = -1; return th; }      // (and the land has to be laid again round it)
    function put(th) {
      const q = (th.q = spot(th.id)); if (q.r) { th.y = foot(q.x, q.s, q.r * 0.8) - (q.sink || 0.05); th.g.position.set(q.x, th.y, -q.s); th.g.rotation.set(0, q.to ? Math.atan2(-(q.to[0] - q.x), q.to[1] - q.s) : q.ry || 0, 0); th.g.scale.setScalar(q.k || 1); } else if (th.id === 'gates') { th.y = Math.min(foot(-13, q.s, 1.5), foot(13, q.s, 1.5)) - 0.1; th.g.position.set(0, th.y, -q.s); }
      th.rings = th.S.room ? th.S.room() : q.r ? [[q.x, q.s, q.r]] : []; th.lane = []; if (q.clear) { const dx = CAMS[0] - q.x, ds = CAMS[1] - q.s, L = Math.hypot(dx, ds); for (let d = q.r + 2; d < q.clear; d += 4) th.lane.push([q.x + (dx / L) * d, q.s + (ds / L) * d, q.r + 0.5]); } th.g.updateMatrixWorld(true); if (th.S.stand) th.S.stand(th); th.view = null;
    }
    // What is out has changed: the scenery makes room, the land is drawn far enough back, and the sun looks that way too.
    const rings = [], lanes = [], ask = { keep, posts: [], behind: 0, lean: new V3() };
    function keep(name, x, s, k) { const u = LS.model(name).userData, w = name === 'weeds' ? 0.25 : Math.max(u.hi[0] - u.lo[0], u.hi[2] - u.lo[2]) * k * 0.42; for (const r of rings) if (Math.hypot(x - r[0], s - r[1]) < w + r[2]) return true; if (w > 0.6) for (const r of lanes) if (Math.hypot(x - r[0], s - r[1]) < w + r[2]) return true; return false; }
    function send() {
      let key = (place + 1) | (live ? 8 : 0) | ((focus + 1) << 4) | ((mo ? mo.i + 1 : 0) << 8); for (let i = 0; i < Q.length; i++) if (stays(Q[i])) key |= 1 << (12 + i); if (key === laid) return; laid = key; rings.length = lanes.length = ask.posts.length = 0; if (!live) { world.yard(null); return; }
      let back = 0; for (const th of Q) if (th.g && (stays(th) || focus === th.i || (mo && mo.i === th.i))) { lanes.push(...th.lane); if ((focus === th.i || (mo && mo.i === th.i)) && th.q.r) { const v = at(th.i), r = Math.max(th.q.r, 2.4); for (let d = r + 2; d < r + 20; d += 3.5) lanes.push([v.mid.x + Math.sin(v.a) * d, -v.mid.z - Math.cos(v.a) * d, r]); } for (const r of th.rings) { rings.push(r); if (r[1] > 0 || th.id === 'bangs') ask.posts.push([r[1], r[0]]); } if (th.q.s < -25) back = Math.max(back, th.id === 'statue' && place !== 1 ? 125 : 50); } if (stays(Q[NO.moon]) && (place === 1 || place === 2)) { const az = 2.66 + moonSide(); for (let d = 42; d < 170; d += 7) lanes.push([-6.5 + Math.sin(az) * d, 13 + Math.cos(az) * d, d * 0.062]); }      // no rock stands in front of the moon he has bought
      ask.behind = back; world.yard(ask);
    }
    const stays = (th) => !!save && K.out(th.i, save) && !(th.id === 'dream' && (save.wear.car | 0) === K.DREAM);

    /* ----- a new one arrives ----- */
    // mo: what is coming, how long it has been, and what has already happened. Every one has a thud in it somewhere; the four dear ones get there their own way.
    const FALL = 0.62, on_ = (was, t, at) => was < at && t >= at;
    // Dropped from a height: down, a bounce, and a wobble as it takes the weight. from: how high, at: when it lands
    const drop = (t, h, at) => { if (t < at) { const k = t / at; return h * (1 - k * k); } const b = t - at; return b < 0.26 ? 13 * b * (0.26 - b) : 0; }, jelly = (t, at) => (t < at ? 0 : Math.exp(-(t - at) * 8) * Math.cos((t - at) * 24) * 0.16);
    const COME = {
      any(th, m, was, t) { const g = th.g, q = jelly(t, FALL), z = th.q.k || 1, w = th.q.r ? z * (1 + q * 0.5) : z; g.position.y = th.y + drop(t, 15, FALL); g.scale.set(w, z * (1 - q), w); if (th.water) th.water.visible = t > FALL + 0.25; if (on_(was, t, FALL)) thud(th); if (on_(was, t, FALL + 0.25) && th.water) spray(th); if (on_(was, t, 1.05)) cheer(m); },
      // the poles go in, and then the bulbs come on one after another
      lights(th, m, was, t) { th.g.position.y = th.y + drop(t, 15, FALL); th.lampM.uniforms.uLit.value = t > 2 ? 1 : ease(0.75, 1.9, t) - 0.001; if (on_(was, t, FALL)) thud(th); for (let i = 0; i < 5; i++) if (on_(was, t, 0.8 + i * 0.22)) sound.play('tick', i); if (on_(was, t, 1.9)) cheer(m); },
      // four trees and a flamingo, one at a time
      palms(th, m, was, t) { th.lift = th.lift || []; for (let i = 0; i < PALMS.length; i++) { const at = 0.5 + i * 0.14; th.lift[i] = drop(t, 16, at); if (on_(was, t, at)) thud(th, i); } if (on_(was, t, 1.35)) { th.lift = null; cheer(m); } },
      // the block he stands on, and then the man himself on a parachute
      statue(th, m, was, t) {
        const at = 0.5, down = 2.3, k = clamp((t - at) / (down - at), 0, 1), e = 1 - k, sway = Math.sin(t * 2.3) * 0.07 * e; th.g.position.y = th.y + drop(t, 24, at); th.man.visible = t > at; th.man.position.set(Math.sin(t * 1.6) * 1.1 * e, 5.5 + 25 * e * (0.35 + 0.65 * e), 0); th.man.rotation.z = sway; const j = jelly(t, down); th.man.scale.set(1 + j * 0.4, 1 - j * 0.7, 1 + j * 0.4);
        const c = (th.chute = th.chute || canopy()), f = clamp((t - down) / 1.1, 0, 1); if (c.parent !== th.g) th.g.add(c); c.visible = t > at && f < 1; c.position.set(th.man.position.x + f * f * 9, th.man.position.y + 21.5 + f * 2.5 - f * f * 12, f * 5); c.rotation.set(0, t * 0.2, sway * 1.5 - f * 1.1); c.scale.set(1 - f * 0.55, 1 - f * 0.8, 1 - f * 0.55);
        if (on_(was, t, at)) { thud(th); sound.play('yardchute'); } if (on_(was, t, down)) { thud(th, -1, 5.5); th.t0 = clock; } if (on_(was, t, down + 0.25)) { cheer(m); for (let i = 0; i < 3; i++) fx().sparks(th.q.x + rnd(-3, 3), th.y + rnd(9, 20) * (th.q.k || 1), -th.q.s, 26, '#FFD760', 12); }
      },
      // bow up, and it rocks on its props before it settles
      yacht(th, m, was, t) { const at = 0.8, b = Math.max(0, t - at); th.g.position.y = th.y + drop(t, 30, at); th.g.rotation.z = t < at ? 0.30 : 0.30 * Math.exp(-b * 3.2) * Math.cos(b * 9); if (on_(was, t, at)) thud(th); if (on_(was, t, at + 0.35)) sound.play('yardhorn'); if (on_(was, t, 1.35)) cheer(m); },
      // under a bit of carpet, and then it is not
      dream(th, m, was, t) { const c = (th.cloth = th.cloth || carpet(th)); if (c.m.parent !== th.g) th.g.add(c.m); c.m.visible = t < 2; c.step(t - 0.85); if (on_(was, t, 0.85)) sound.play('yardsheet'); if (on_(was, t, 1.0)) { const q = th.q; fx().dust(q.x, th.y, -q.s, 14, 5, 0, 1.2); sound.play('yardthud'); } if (on_(was, t, 1.45)) { cheer(m); sound.play('rocket'); } },
      moon(th, m, was, t) { sky.rise = ease(0.1, 2.3, t); if (on_(was, t, 0.35)) sound.play('yardmoon'); if (on_(was, t, place === 3 ? 0.9 : 2.2)) cheer(m); },      /* (no moon in the sky when he is on it) */
    }, LAST = { lights: 3.9, statue: 4.9, yacht: 3.7, dream: 3.8, moon: 4.8 };
    function stepMoment(dt) { const m = mo, th = Q[m.i], was = m.t; m.t += dt; (COME[th.id] || COME.any)(th, m, was, m.t); if (mo === m && m.t > m.end) finish(); }
    function thud(th, only, up) {
      sound.play('yardthud'); o.buzz([50, 30, 30]); const big = th.id === 'yacht' || th.id === 'statue', many_ = th.rings.length > 6; if (!(only > 0)) o.shake(big ? 0.9 : 0.6);
      for (let i = 0; i < th.rings.length; i++) { if (only >= 0 && i !== only) continue; const [x, s, r] = th.rings[i], y = (up ? th.y : net(x, s)) + (up || 0) * (th.q.k || 1); fx().dust(x, y, -s, many_ ? 5 : big ? 34 : 20, 6 + r * 2.4, 0, 1 + r * 0.28); fx().sparks(x, y + 0.4, -s, many_ ? 6 : 26, '#FFB23A', 9 + r); if (!many_ && !up) fx().ring(x, y + 0.15, -s, r * 2.6, '#E8D2A8'); }
    }
    const spray = (th) => { for (let i = 0; i < 22; i++) { p3.set(rnd(-1.4, 1.4), th.id === 'tub' ? 1.2 : 2.8, rnd(-0.5, 0.9)).applyMatrix4(th.g.matrixWorld); fx().puff(p3.x, p3.y, p3.z, rnd(-2, 2), rnd(3, 7), rnd(-2, 2), rnd(0.5, 0.9), 0.16, 0.5, '#D8ECEE', 0.8, 0, 13, 0.4); } };
    function cheer(m) { const th = Q[m.i], q = Y[m.i]; sound.play('fanfare'); o.buzz([20, 40, 40, 20, 90]); o.ui.reveal(m.i === NO.moon && place === 3 ? 'You are standing on it' : q.say, q.name); if (th.q.r && th.g) { const { x, s: s_, r } = th.q; for (let i = 0; i < 3; i++) fx().sparks(x + rnd(-r, r), th.y + rnd(1.5, 4), -s_, 26, i % 2 ? '#FFC23A' : '#FFF0B8', 11); } own(th); if (m.i === NO.band) play = 7; if (m.i === NO.bangs) volley = 0; }

    // The parachute: army surplus, the same as the one on the back of his car.
    function canopy() {
      const g = new T.Group(), N = 14, geo = new T.SphereGeometry(5.6, N * 2, 8, 0, TAU, 0, 1.25), a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), k = 1 + 0.05 * Math.cos(Math.atan2(z, x) * N) * (Math.hypot(x, z) / 5.6); a.setXYZ(i, x * k, a.getY(i) * 0.72 - 1.4, z * k); } geo.computeVertexNormals();
      const pic_ = LS.canvas(512, 128, (x, W, H) => { const R = Sim.rng(9); for (let i = 0; i < N; i++) { x.fillStyle = i % 2 ? '#A5341F' : '#D9CCA8'; x.fillRect((i * W) / N, 0, W / N + 1, H); } for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(60,38,18,${R() * 0.22})`; x.beginPath(); x.ellipse(R() * W, R() * H, 4 + R() * 40, 3 + R() * 16, 0, 0, 7); x.fill(); } });
      const cap = new T.Mesh(geo, LS.bend(new T.MeshStandardMaterial({ map: LS.tex(pic_), side: T.DoubleSide, roughness: 0.95 }), 'plain')); cap.castShadow = true; const pts = []; for (let i = 0; i < N; i++) { const t = (i / N) * TAU, r = 5.6 * Math.sin(1.25); pts.push(0, -7.4, 0, Math.cos(t) * r, 5.6 * Math.cos(1.25) * 0.72 - 1.4, Math.sin(t) * r); }
      const cords = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pts, 3)), LS.bend(new T.LineBasicMaterial({ color: '#2A231A' }), 'line')); cap.frustumCulled = cords.frustumCulled = false; g.add(cap, cords); g.visible = false; return g;
    }

    // The carpet over the dream car: laid over the shape of it like a cloth, then pulled off by one end.
    function carpet() {
      const NX = 16, NZ = 26, W = 3.5, L = 5.9, n = (NX + 1) * (NZ + 1), h = new Float32Array(n), g = LS.model('shell_classic').attributes.position.array, at = (i, j) => j * (NX + 1) + i, base = new Float32Array(n * 3), p = new Float32Array(n * 3), u = [], ix = [];
      for (let k = 0; k < g.length; k += 3) { const i = Math.round((g[k] / W + 0.5) * NX), j = Math.round((g[k + 2] / L + 0.5) * NZ); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (i + a >= 0 && i + a <= NX && j + b >= 0 && j + b <= NZ) h[at(i + a, j + b)] = Math.max(h[at(i + a, j + b)], g[k + 1] + UP + 0.05); }
      for (let q = 0; q < 30; q++) for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { let m = h[at(i, j)]; if (i) m = Math.max(m, h[at(i - 1, j)] - 0.42); if (i < NX) m = Math.max(m, h[at(i + 1, j)] - 0.42); if (j) m = Math.max(m, h[at(i, j - 1)] - 0.36); if (j < NZ) m = Math.max(m, h[at(i, j + 1)] - 0.36); h[at(i, j)] = m; }
      for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const v = at(i, j); base[v * 3] = (i / NX - 0.5) * W * 0.94; base[v * 3 + 1] = Math.max(0.10, h[v]) + 0.02 * Math.sin(i * 2.1 + j * 1.3); base[v * 3 + 2] = (j / NZ - 0.5) * L * 0.95; u.push(i / NX, j / NZ); if (i < NX && j < NZ) ix.push(v, v + NX + 1, v + 1, v + 1, v + NX + 1, v + NX + 2); } p.set(base);
      const rug = LS.canvas(256, 416, (x, w, H) => { const R = Sim.rng(3); x.fillStyle = '#7C2A1E'; x.fillRect(0, 0, w, H); x.strokeStyle = '#C9A24A'; x.lineWidth = 9; x.strokeRect(17, 17, w - 34, H - 34); x.lineWidth = 3; x.strokeRect(31, 31, w - 62, H - 62); for (let k = 0; k < 3; k++) { const y = H * (0.25 + 0.25 * k); x.save(); x.translate(w / 2, y); for (let i = 0; i < 8; i++) { x.rotate(TAU / 8); x.fillStyle = i % 2 ? '#C9A24A' : '#2C4A48'; x.beginPath(); x.ellipse(0, -30, 9, 21, 0, 0, 7); x.fill(); } x.fillStyle = '#E2CF9A'; x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill(); x.restore(); } for (let i = 0; i < 900; i++) { x.fillStyle = R() < 0.5 ? 'rgba(30,16,10,.16)' : 'rgba(210,180,130,.10)'; x.fillRect(R() * w, R() * H, 1 + R() * 9, 1 + R() * 3); } x.fillStyle = '#D8C9A2'; for (let i = 0; i < w; i += 5) { x.fillRect(i, 0, 3, 7); x.fillRect(i, H - 7, 3, 7); } });
      const G = new T.BufferGeometry(), P = new T.BufferAttribute(p, 3); G.setAttribute('position', P); G.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); G.setIndex(ix); G.computeVertexNormals(); const m = new T.Mesh(G, LS.bend(new T.MeshStandardMaterial({ map: LS.tex(rug, { clamp: true }), side: T.DoubleSide, roughness: 0.95 }), 'plain')); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; let still_ = true;
      return { m, step(t) { if (t <= 0) { if (!still_) { p.set(base); P.needsUpdate = true; G.computeVertexNormals(); still_ = true; } return; } still_ = false; for (let v = 0; v < n; v++) { const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2], far_ = 0.5 - z / L, d = Math.max(0, t - far_ * 0.30), f = Math.min(1, d * 5); p[v * 3] = x * (1 - 0.25 * f) + d * d * 3 + Math.sin(z * 2.2 - t * 13) * 0.16 * f; p[v * 3 + 1] = y + d * (4.6 - far_ * 1.4) + d * d * 5 + Math.sin(x * 1.7 + z * 2.8 - t * 17) * 0.24 * f; p[v * 3 + 2] = z + d * 3.5 + d * d * 13; } P.needsUpdate = true; G.computeVertexNormals(); } };
    }
    const own = (th) => { const n = { tub: 'yardtub', fountain: 'yardjet', band: 'yardband', van: 'yardvan' }[th.id]; if (n) sound.play(n); }, hear = own;
    function finish() { if (!mo) return; const m = mo, th = Q[m.i]; mo = null; sky.rise = 1; th.lift = null; if (th.g) { put(th); th.g.rotation.z = 0; } if (th.lampM) th.lampM.uniforms.uLit.value = 1; if (th.water) th.water.visible = true; if (th.man) { th.man.visible = true; th.man.position.set(0, 5.5, 0); th.man.rotation.z = 0; th.man.scale.setScalar(1); } if (th.chute) th.chute.visible = false; if (th.cloth) th.cloth.m.visible = false; laid = -1; if (m.done) m.done(); }

    // The panel shuts, it arrives, and the panel opens again on the same card. All but the moon: when that is his, there is nothing left to buy.
    function arrive() {
      const i = wait.i; wait = null; o.begin({ id: 'yard', L: [[0, 0, -1], 1, [0, 0, 0]], hit: true, until: 1e9 }); o.ui.closeSheet(); o.ui.hint('');
      api.drop(i, () => { again = i; o.end(); if (i === NO.moon && o.act.moonBought) { again = -1; o.act.moonBought(); } else o.ui.openSheet('yard'); });
    }

    /* ----- rockets off the back of the yard ----- */
    const MOUTH = [[-1.17, 1.46, -0.32, -0.30, 0.94, -0.19], [-0.84, 1.72, 0.34, -0.25, 0.96, 0.14], [-0.22, 1.35, -0.21, -0.06, 0.99, -0.11], [0.28, 1.69, 0.40, 0.08, 0.98, 0.19], [0.68, 1.45, -0.28, 0.16, 0.97, -0.16], [1.26, 1.58, 0.25, 0.33, 0.94, 0.08]], SKY = ['#FF4A2A', '#FFB81E', '#6FDC3E', '#38B4FF', '#FF62B4', '#B980FF'], v3 = new V3(); let nth = 0;
    function pipe(i) { const th = Q[NO.bangs], [x, y, z, a, b, c] = MOUTH[i]; if (!th.g) return; p3.set(x, y, z).applyMatrix4(th.g.matrixWorld); v3.set(a, b, c).transformDirection(th.g.matrixWorld); for (let k = 0; k < 7; k++) { const s = rnd(10, 24); fx().spark(p3.x, p3.y, p3.z, v3.x * s + rnd(-2, 2), v3.y * s, v3.z * s + rnd(-2, 2), rnd(0.3, 0.8), k % 2 ? '#FFC23A' : '#FF8A3A'); } fx().puff(p3.x, p3.y, p3.z, v3.x * 3, v3.y * 4, v3.z * 3, 1.4, 0.4, 2.8, '#CFC4B4', 0.45, 0, -0.3, 1.2); fx().puff(p3.x, p3.y, p3.z, 0, 0, 0, 0.16, 0.8, 2.6, '#FFE0A0', 0.9, 1); }
    // It is broad daylight, so half of what shows is coloured smoke.
    function burst(run) {
      const v = run.v || 0, x = rnd(-12, 12), y = run.y + rnd(15, 20), z = -run.s - rnd(50, 64) - v * 0.32, c = SKY[nth++ % SKY.length], F = fx();
      for (let i = 0; i < (low ? 26 : 48); i++) {
        const a = Math.random() * TAU, e = Math.asin(rnd(-1, 1)), w = rnd(13, 19), vx = Math.cos(a) * Math.cos(e) * w, vy = Math.sin(e) * w, vz = Math.sin(a) * Math.cos(e) * w; F.spark(x, y, z, vx, vy + 5, vz, rnd(0.8, 1.4), i % 5 ? c : '#FFF6DC');
        if (i % 3) F.puff(x, y, z, vx * 0.88, vy * 0.88 + 4, vz * 0.88, rnd(1, 1.7), 2.2, 0.5, i % 7 ? c : '#FFF6DC', 0.95, 1, 10, 0.8); if (i % 3 === 0) F.puff(x, y, z, vx * 0.7, vy * 0.7 + 1, vz * 0.7, rnd(1.6, 2.5), 1.4, 4.6, c, 0.42, 0, 1.2, 1.5);
      }
      F.puff(x, y, z, 0, 0, 0, 0.42, 4, 22, c, 0.85, 1); sound.play('yardbang');
    }
    const FUSE = [0, 0.09, 0.2, 0.28, 0.42, 0.5], BANG = [0.40, 0.80, 1.20];

    /* ----- for the camera: the middle of it, how it is best looked at, and the points that have to fit in the picture ----- */
    const bx = new T.Box3(), bv = new V3();
    function at(i) {
      const th = Q[i]; if (th.id === 'moon') return MOONVIEW; if (th.id === 'dream' && (save.wear.car | 0) === K.DREAM) return CARVIEW; if (!LS.yardReady) return null; make(th); if (th.view) return th.view; const V = th.S.see || {}; let mid, half;
      if (V.mid) { mid = new V3(V.mid[0], V.mid[1] + net(V.mid[0], V.mid[2]), -V.mid[2]); half = V.half; }
      else { bx.makeEmpty(); th.g.updateMatrixWorld(true); for (const m of th.parts) { const u = m.geometry.userData; for (let k = 0; k < 8; k++) bx.expandByPoint(bv.set((k & 1 ? u.hi : u.lo)[0], (k & 2 ? u.hi : u.lo)[1], (k & 4 ? u.hi : u.lo)[2]).applyMatrix4(m.matrixWorld)); } bx.min.y = Math.max(bx.min.y, th.y); mid = bx.getCenter(new V3()); half = bx.getSize(new V3()).multiplyScalar(0.5).toArray(); }
      const pts = []; for (let k = 0; k < 8; k++) pts.push((k & 1 ? 1 : -1) * half[0], (k & 2 ? 1 : -1) * half[1], (k & 4 ? 1 : -1) * half[2]); const a = V.a === undefined ? Math.atan2(CAMS[0] - mid.x, -CAMS[1] - mid.z) + (V.da || 0) : V.a; return (th.view = { mid, pts, a, e: V.e === undefined ? 0.13 : V.e, far: Math.hypot(...half) });
    }
    const CARVIEW = { mid: new V3(0, 0.9, 0), pts: [-1.4, -0.9, -2.5, 1.4, 1.3, 2.5, 1.4, -0.9, -2.5, -1.4, 1.3, 2.5], a: -2.35, e: 0.14, far: 3 }, MOONVIEW = { mid: new V3(0, 4.3, 0), pts: [-1.5, -3, 0, 1.5, 3, 0], a: -2.5, e: -0.17, far: 5, r: 12.5 }, over = (x, z) => Math.max(world.land(-z, x) + 0.7, 6.4 * (1 - ease(2.2, 7.5, Math.hypot(x, z))));

    /* ----- pictures for the cards ----- */
    let lit = 0; const stage = new T.Scene(), stCam = new T.PerspectiveCamera(26, 1, 0.1, 400), SZ = 192, pics = {}, HOLD = ['uBend', 'uFloor', 'uMuddy', 'uCv', 'uS0', 'uPix', 'uFog', 'uPane', 'uAmp'];
    const PIC = { lights: [0.5, 0.18, 1], palms: [0.5, 0.12, 1], tub: [-0.5, 0.62, -1], van: [-0.5, 0.2, -1], ball: [-0.45, 0.12, -1], band: [-0.35, 0.22, -1], bangs: [-0.5, 0.4, -1], gates: [-0.32, 0.12, -1], fountain: [-0.5, 0.35, -1], statue: [-0.3, 0.02, -1], yacht: [-0.1, 0.12, -1] };
    // The lights for them, and the paint got ready under those lights first. Until it is, a card has no picture; then they all come.
    function light() {
      if (lit) return; lit = 1; const k = new T.DirectionalLight('#FFD9A8', 4.6), f = new T.HemisphereLight('#D9DEE6', '#8A6A48', 2.4), b = new T.DirectionalLight('#FFF0DC', 2.6); k.position.set(-4, 6, -5); b.position.set(5, 3, 4); stage.add(k, f, b); stage.environment = world.envs.dusk; stage.environmentIntensity = 1.1;
      warm(); soon(o.renderer.compileAsync(stageWarm, stCam, stage)).then(() => { lit = 2; if (o.ui.open === 'yard') o.ui.refresh(); });
    }
    function pic(i) {
      const id = Y[i].id; if (pics[id]) return pics[id]; if (id === 'dream') return LS.has('shell_classic') ? (pics[id] = o.pic(`car:${K.DREAM}:0`)) : null; if (!LS.yardReady) return null; light(); if (lit < 2 && id !== 'moon') return null;
      if (id === 'moon') { const im = LS.pics.moonface.image; return (pics[id] = LS.canvas(SZ, SZ, (x) => { const g = x.createRadialGradient(96, 96, 60, 96, 96, 96); g.addColorStop(0, 'rgba(255,220,160,.55)'); g.addColorStop(1, 'rgba(255,220,160,0)'); x.fillStyle = g; x.fillRect(0, 0, SZ, SZ); x.save(); x.beginPath(); x.arc(96, 96, 78, 0, 7); x.clip(); x.drawImage(im, 18, 18, 156, 156); x.restore(); })); }
      const g = new T.Group(), one = (n, x, y, z, ry, dry) => { const m = new T.Mesh(typeof n === 'string' ? LS.model(n) : n, still[dry ? 1 : 0]); m.position.set(x || 0, y || 0, z || 0); m.rotation.y = ry || 0; g.add(m); return m; }, V = { value: new V3(1, 0, 0.01) }; let keepOut = null;
      if (id === 'lights') { one('y_pole', -2.6, 0, 0, 0); one('y_pole', 2.6, 0, -1.2, Math.PI); const a = [-2.33, 5.19, -0.05], b = [2.33, 5.19, -1.15], r = [[a, b, 1.1], [a, [0.2, 4.6, 6], 0.8], [b, [3.4, 4.4, 6], 0.7]]; g.add(wires(r, wireMat(V)), lamps(bulbs(r, 0.75, 0.75), lampMat(V))); keepOut = [[-3, 0, -1.4], [3, 5.6, 0.4]]; }
      else if (id === 'palms') { one('y_palm1', 0.4, 0, 0, 0.4); one('y_palm2', -2.2, 0, 0.6, 2.4); one('y_flamingo', 1.9, 0, 1.4, 2.4); } else if (id === 'tub') { one('y_tub'); one('y_duck', 0.5, 1.11, 0.3, 2.5, 1); g.add(pools([{ y: 1.11, edge: [[-1.83, -0.465], [1.79, -0.465], [1.79, 1.11], [-1.83, 1.11]], at: [-1.04, 0.78], froth: 0.1 }], null, waterMat(V, '#1E8F96'))); }
      else if (id === 'van') one('y_van'); else if (id === 'ball') { one('y_rig'); one('y_ball', 1.55, 7.43, 0, 0, 1); } else if (id === 'band') { one('y_stand'); for (const p of PLAYERS) { one('y_' + p.id + '_a', p.x, 0.6, p.z, p.ry); one('y_' + p.id + '_b', p.x, 0.6 + p.w, p.z, p.ry, 1); } } else if (id === 'bangs') one('y_battery');
      else if (id === 'gates') { one(weld([['y_post', 13, 0, 0, 0, 1], ['y_post', -13, 0, 0, 0, -1], ['y_arch', 0, 0, 0]])); g.add(new T.Mesh(window_(both(7.7, 1.42, 0.258, 10.62), ROW.gates), sign())); } else if (id === 'fountain') one('y_fountain'); else if (id === 'statue') { one('y_plinth'); one('y_statue', 0, 5.5, 0, -0.35, 1); } else if (id === 'yacht') { one('y_yacht'); g.add(new T.Mesh(window_(nameStrip(), ROW.yacht), sign())); }
      const was = HOLD.map((k) => (U[k].value.clone ? U[k].value.clone() : U[k].value)); U.uBend.value = 0; U.uCv.value.set(0, 0); U.uS0.value = -1e6; U.uFloor.value = -50; U.uMuddy.value = 0; U.uPane.value = 0; U.uAmp.value.set(0, 0); stage.add(g); g.updateMatrixWorld(true);
      const pts = []; if (keepOut) for (let k = 0; k < 8; k++) pts.push(new V3((k & 1 ? keepOut[1] : keepOut[0])[0], (k & 2 ? keepOut[1] : keepOut[0])[1], (k & 4 ? keepOut[1] : keepOut[0])[2])); else g.traverse((m) => { const u = m.geometry && m.geometry.userData; if (!u || !u.lo) return; for (let k = 0; k < 8; k++) pts.push(new V3((k & 1 ? u.hi : u.lo)[0], Math.max(0, (k & 2 ? u.hi : u.lo)[1]), (k & 4 ? u.hi : u.lo)[2]).applyMatrix4(m.matrixWorld)); });
      const mid = new T.Box3().setFromPoints(pts).getCenter(new V3()), d = new V3(...PIC[id]).normalize(), tn = Math.tan((13 * Math.PI) / 180); stCam.position.copy(mid).addScaledVector(d, 60); stCam.lookAt(mid); stCam.updateMatrixWorld(); let D = 1; for (const v of pts) { v.applyMatrix4(stCam.matrixWorldInverse); D = Math.max(D, Math.max(Math.abs(v.x), Math.abs(v.y)) / tn + v.z + 60); } D *= 0.94; stCam.position.copy(mid).addScaledVector(d, D); stCam.lookAt(mid); stCam.updateMatrixWorld(); U.uPix.value = (2 * tn) / SZ;
      const R = o.renderer, el = R.domElement, dpr = o.dpr, cs = [0, 1].map((w) => { R.setClearColor(w ? '#ffffff' : '#000000', 1); R.setViewport(0, 0, SZ / dpr, SZ / dpr); R.setScissor(0, 0, SZ / dpr, SZ / dpr); R.setScissorTest(true); R.render(stage, stCam); const c = LS.canvas(SZ, SZ, () => {}), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(el, 0, el.height - SZ, SZ, SZ, 0, 0, SZ, SZ); return x.getImageData(0, 0, SZ, SZ); });
      const A = cs[0].data, B = cs[1].data; for (let j = 0; j < A.length; j += 4) { const a = 255 - Math.max(0, Math.max(B[j] - A[j], B[j + 1] - A[j + 1], B[j + 2] - A[j + 2])), k = a > 0 ? 255 / a : 0; A[j] = Math.min(255, A[j] * k); A[j + 1] = Math.min(255, A[j + 1] * k); A[j + 2] = Math.min(255, A[j + 2] * k); A[j + 3] = a; }
      stage.remove(g); R.setScissorTest(false); R.setViewport(0, 0, innerWidth, innerHeight); R.setClearColor('#000', 1); HOLD.forEach((k, n) => { if (U[k].value && U[k].value.copy) U[k].value.copy(was[n]); else U[k].value = was[n]; }); return (pics[id] = LS.canvas(SZ, SZ, (x) => x.putImageData(cs[0], 0, 0)));
    }

    /* ----- every picture ----- */
    const X_ = new V3(LS.dir.z, 0, -LS.dir.x).normalize(), Y_ = new V3().crossVectors(LS.dir, X_), aim = new V3(), segD = (px, ps, ax, as, bx_, bs) => { const L = (bx_ - ax) ** 2 + (bs - as) ** 2 || 1, u = clamp(((px - ax) * (bx_ - ax) + (ps - as) * (bs - as)) / L, 0, 1); return Math.hypot(ax + (bx_ - ax) * u - px, as + (bs - as) * u - ps); };
    const api = {
      root, Q, get words() { return words; }, get focus() { return focus; }, get moment() { return mo; }, at, pic, make: (i) => make(Q[i]), net, spot,
      // Back on the start line, or the save has changed: what is out, and what his number plate says.
      set(s) {
        save = s; if (s.plate !== plate) { plate = s.plate; words = letters(cv, plate); signs.needsUpdate = true; delete pics.gates; delete pics.yacht; } const tr = o.track; if (!tr || !LS.yardReady) return; const r = tr.rooms[0].room; if (r > 3 || o.racing()) { place = -1; return; }
        place = r; snap = true; sky.t0 = clock; warm(); for (const th of Q) if (th.g) put(th); else if (stays(th)) make(th); laid = -1;
      },
      show(v) { shown = v; if (!v) { root.visible = false; } },
      launch() { if (!live) return; if (stays(Q[NO.band])) { play = 7; sound.play('yardband'); } if (stays(Q[NO.bangs])) volley = 0; },
      /* ----- the panel ----- */
      get sel() { return sel; }, visits: 0,
      // Which one he is looking at. The camera goes over to it, and if it is not his yet it stands there half made of light.
      see(i) { sel = focus = i; if (i < 0 || !LS.yardReady || place < 0) return; if (Q[i].id !== 'moon') make(Q[i]); if (Q[i].turn) Q[i].turn(clock); o.sling.hide(true, true); const v = at(i); if (!o.eye.on) { o.eye.on = true; o.eye.from(o.cp, o.cl); } o.eye.aim(v.a, v.e); },
      // Opened: on the next thing he is saving up for, or the one that has just arrived.
      opened() {
        const w = K.wants(save), i = again >= 0 ? again : w >= 0 ? w : sel >= 0 ? sel : 0; again = -1; sel = i; api.visits++; save.seen.yard = 1; if (LS.yardReady) { this.see(i); return; }
        LS.loadYard().then(() => { api.set(save); return warmed && eye_ ? soon(o.renderer.compileAsync(warmed, eye_, scene)) : null; }).then(() => { if (o.ui.open === 'yard') { api.see(sel); o.ui.refresh(); } }).catch(() => { if (o.ui.open === 'yard') o.ui.say('That has not arrived yet. Try again in a minute', 'small'); });
      },
      closed() { focus = -1; },
      // Paid for and his at once, whatever happens next. The coins are seen to go, and then the panel gets out of the way and it arrives.
      buy(i) {
        if (!LS.yardReady) { again = i; sound.play('no'); api.opened(); return false; }      /* the files have not come: it says so, and asks for them again */
        const q = Y[i]; if (o.mode !== 'home' || mo || wait || place < 0 || K.owns(i, save) || save.coins < q.p) { sound.play('no'); return false; } const from = save.coins; save.coins -= q.p; K.settle(i, save); o.keep(); o.buzz([20, 40, 40]); sound.play('buy'); o.ui.purseTo(from, save.coins, 450); wait = { i, t: 0.55 }; return true;
      },
      stow(i, on) { if (wait || mo) return; K.stow(i, save, on); o.keep(); sound.play(on ? 'bolt' : 'door'); o.buzz(12); if (on) hear(Q[i]); api.see(i); o.ui.refresh(); },
      // The dream car: in it or out of it. The one he was driving before is the one he goes back to.
      drive(on) { if (wait || mo || o.mode !== 'home') return; if (on) save.parked = save.wear.car | 0; Q[NO.dream].view = null; o.act.tryOn('car', on ? K.DREAM : save.parked | 0); api.see(NO.dream); },
      // the camera, when it is looking at one of these: the same way it goes round the car in the garage
      look(dt, W, H, wide, sheet, gp, gl) {
        const i = mo ? mo.i : focus, v = i >= 0 && at(i), f = W / H < 0.62 ? 54 : 40, qx = sheet ? sheet[0] : 0, qy = sheet ? sheet[1] : 0, top = sheet ? 58 : 14, low_ = sheet ? 0 : 96; if (!v) { gp.copy(o.cp); gl.copy(o.cl); return [f, -qx / 2, qy / 2]; }
        o.eye.step(dt, v.mid, v.r || o.eye.fit(v.pts, f, W / H, (W - qx - 20) / W, clamp((H - qy - top - low_) / H, 0.2, 1)) * (mo ? 1.02 : 0.96), 150, over, gp, gl); gp.y -= 0.6 * LS.dropAt(-gp.z); gl.y -= LS.dropAt(-gl.z); return [f, -qx / 2, (qy + low_ - top) / 2 - (wide ? 0 : 4)];      /* the ground falls away behind him too, and main.js only moves the camera some of the way down with it */
      },
      // Bought: it comes down where it goes. A tap skips to the end of it.
      drop(i, done) { const th = make(Q[i]); mo = { i, t: 0, end: LAST[th.id] || 3.3, done }; focus = -1; th.a = 1; th.ghost = 0; if (i === NO.moon) sky.rise = 0; laid = -1; const v = at(i); if (v) { o.eye.on = true; o.eye.aim(v.a + (i === NO.moon ? 0 : 0.18), v.e + 0.03); } if (i !== NO.moon) sound.play('whoosh'); },
      tap() { if (!mo) return false; if (mo.t > 0.35) finish(); return true; },
      update(dt, run, cam) {
        clock += dt; eye_ = cam; const m = o.mode, was = live; live = shown && place >= 0 && LS.yardReady && !o.racing() && !world.indoors && m !== 'trip' && m !== 'grid' && run.s < 130; root.visible = live; if (live !== was) laid = -1; if (!live) { send(); return; }
        if (wait && (wait.t -= dt) <= 0) arrive(); if (mo) stepMoment(dt); send(); const cx = cam.position.x, cs = -cam.position.z, home = m === 'home' || m === 'show' || m === 'load', bare = world.bare, look = focus >= 0 || mo ? at(mo ? mo.i : focus) : null, tx = look ? look.mid.x : run.x, ts = look ? -look.mid.z : run.s, back = Math.floor((run.s - 44 - (ask.behind && home ? ask.behind : 0)) / 25) * 25 + 2; far = run.s;
        play = Math.max(0, play - dt); if (volley >= 0) { const v0 = volley; volley += dt; for (let i = 0; i < FUSE.length; i++) if (FUSE[i] >= v0 && FUSE[i] < volley) pipe(i); for (let i = 0; i < BANG.length; i++) if (BANG[i] >= v0 && BANG[i] < volley) burst(run); if (volley > 2) volley = -1; }
        const mine_ = mo ? mo.i : focus;
        for (const th of Q) {
          const mine = mine_ === th.i, have = stays(th); if (!th.g) { if (!have && !mine) continue; make(th); } const his = K.owns(th.i, save); let to = have || (mine && (!his || (mo && mo.i === th.i))) ? 1 : 0, gh = focus === th.i && !his ? 1 : 0, nr = 0.01;
          let gone = 0; if (to) for (let k = 0; k < th.rings.length; k++) { const x = th.rings[k][0], s = th.rings[k][1], r = th.rings[k][2]; if (s - r < back) { if (home) { to = 0; break; } gone++; continue; } const d = Math.hypot(x - cx, s - cs); if (d < r + (th.S.near || 4)) nr = th.S.near || 3.4; if (mine) continue; if (bare && Math.hypot(x, s) - r < bare) { to = 0; break; } if (home && r > 1 && segD(x, s, cx, cs, tx, ts) < r + 0.5) { to = 0; break; } }      /* too near the car in the garage, or stood between him and what he is looking at */
          if (th.i === NO.lights && (mine_ === NO.moon || mine_ === NO.band)) to = 0;      /* no wire across its face, and no lamp post in front of the band */
          if (gone && gone === th.rings.length) to = 0;      /* the ground it stood on has been rolled up behind him. Strings of lights stay until he is out from under the last of them */
          const step = dt * (home ? 3.4 : 6); th.a = dt && !(snap && home) ? th.a + clamp(to - th.a, -step, step) : to; th.ghost += clamp(gh - th.ghost, -step, step); th.veil.value.set(th.a, th.ghost, nr); const see = th.a > 0.001; if (th.g.visible !== see) th.g.visible = see; if (th.spots) th.spots.visible = see; if (th.disc) { th.disc.visible = see && place !== 3; if (th.disc.visible) stepMoon(th, dt || 1e-3, cam); } if (!see) continue;
          const sk = th.a >= 1 && th.ghost === 0 && nr < 0.1 ? 0 : 1, sh = th.a > 0.5 && th.ghost < 0.5; if (th.skin !== sk) { th.skin = sk; for (const p of th.parts) p.material = p.userData.skins[sk]; } if (th.shade !== sh) { th.shade = sh; for (const p of th.parts) p.castShadow = sh; } if (th.text) for (const p of th.text) p.material.opacity = th.a * (1 - th.ghost * 0.4) * (nr > 5 ? ease(5, 13, Math.abs(cs - th.q.s)) : 1);
          if (th.S.tick) th.S.tick(th, clock, dt);
        }
        snap = false;      // (back on the start line, everything is simply there: it only fades while he is watching)
        // His own shadow must not crawl, so the sun is only ever moved over by whole dots of its picture.
        const any = home && Q.some((th) => th.a > 0.5 && th.id !== 'moon'), w = any && !mo ? 26 : mo && look ? clamp(-ts - 12, 0, 60) : 0; slide += clamp((focus >= 0 && look && ts < -30 ? clamp(-ts - 12, 0, 160) : w) - slide, -dt * 160, dt * 160); const n = world.sun.shadow.mapSize.x || 2048, a = 68 / n, b = 52 / n; ask.lean.copy(X_).multiplyScalar(Math.round((slide * X_.z) / a) * a).add(aim.copy(Y_).multiplyScalar(Math.round((slide * Y_.z) / b) * b));
      },
    };
    return api;
  };
})();
