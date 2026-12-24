/* Long Shot 2: the place he drives through. The dirt, the scrap beside it, and everything lying in the road. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, { ROOMS, FLAT, RIM, HOUSE, HOME, clamp, lerp, ease, rng, rise } = Sim;
  const CH = 25, VIEW = 280, BACK = 44, ACROSS = 2.42;           // length of one piece of land, how far ahead and behind is drawn, height of the banks

  /* One entry per place, in driving order. */
  const LOOK = [
    { fog: '#C39A72', haze: '#FFD798', top: '#6A859F', mid: '#D3AC84', cloud: 0.75, sun: '#FFBE7C', sunI: 4.7, sky: '#A7B9D2', gnd: '#8A6443', amb: 1.15, env: 'dusk', envI: 0.55, rim: '#FFC890',
      dust: '#A67F56', mud: '#432E1F', tint: [1, 1, 1], sat: 1, grass: 0.9, wet: 1, fogK: 0.0050, line: 'yard' },
    { fog: '#D0AA7E', haze: '#FFE2AC', top: '#7E96A8', mid: '#DDBC92', cloud: 0.35, sun: '#FFCB8E', sunI: 4.9, sky: '#B4BFCC', gnd: '#A47C50', amb: 1.15, env: 'dusk', envI: 0.55, rim: '#FFDCA8',
      dust: '#C49C67', mud: '#6A4C2D', tint: [1.24, 1.05, 0.80], sat: 0.95, grass: 0.3, wet: 0.5, fogK: 0.0060, line: 'quarry' },
    { fog: '#AFA9A2', haze: '#FFDCAE', top: '#586E84', mid: '#B9B0A6', cloud: 1, sun: '#FFD3A0', sunI: 3.9, sky: '#B4C2D2', gnd: '#8B8172', amb: 1.25, env: 'beach', envI: 0.6, rim: '#FFE4C4',
      dust: '#B7A88F', mud: '#5A5043', tint: [1.10, 1.06, 1.02], sat: 0.45, grass: 0.35, wet: 1, fogK: 0.0050, line: 'beach', sea: true },
    { fog: '#0E1017', haze: '#262B3A', top: '#020308', mid: '#07090F', cloud: 0, star: 1, sun: '#FFFFFF', sunI: 5.2, sky: '#3C4660', gnd: '#3A3C46', amb: 0.75, env: 'moon', envI: 0.5, rim: '#9DB8FF',
      dust: '#8B8D97', mud: '#585A64', tint: [0.94, 0.97, 1.06], sat: 0.05, grass: 0, wet: 0, fogK: 0.0030, line: 'moon' },
    { fog: '#D9BE97', haze: '#FFE3B4', top: '#6A859F', mid: '#D3AC84', cloud: 0.75, sun: '#FFC98E', sunI: 5.4, sky: '#CFC8C0', gnd: '#8E7A62', amb: 1.45, env: 'home', envI: 0.62, rim: '#FFDDB0',
      dust: '#C9B99E', mud: '#5A3418', tint: [1, 1, 1], sat: 1, grass: 0, wet: 0, fogK: 0.0013, line: 'yard' },
  ];
  LS.LOOK = LOOK;
  // The same four places in other weather, so no two levels in a row look alike. The long road always has its own.
  const WEATHER = {
    mist: { fog: '#B4AEA2', haze: '#F0DDBB', top: '#79899A', mid: '#C6BBAA', cloud: 0.9, sun: '#FFDDB2', sunI: 3.3, sky: '#BCC6D0', gnd: '#857866', amb: 1.35, rim: '#FFE7C8', fogK: 0.0088, wet: 1 },
    ember: { fog: '#A65C40', haze: '#FF9C52', top: '#3C3B56', mid: '#B0644C', cloud: 0.95, sun: '#FF8C4C', sunI: 4.7, sky: '#9088A8', gnd: '#6E3F2C', amb: 1.0, rim: '#FF9C5C', fogK: 0.0058 },
    storm: { fog: '#878A81', haze: '#CDCBAA', top: '#3D484F', mid: '#7A817C', cloud: 1, sun: '#F0E6BE', sunI: 2.9, sky: '#A4AEB2', gnd: '#6A6658', amb: 1.35, rim: '#E6E4CC', fogK: 0.0074, wet: 1, sat: 0.72 },
    noon: { fog: '#D6C6A6', haze: '#FFF0CE', top: '#5F88A8', mid: '#C6CBC0', cloud: 0.2, sun: '#FFF1DA', sunI: 5.6, sky: '#C4D2E0', gnd: '#B08E62', amb: 1.2, rim: '#FFF0D0', fogK: 0.0046, wet: 0.2 },
    night: { fog: '#26344C', haze: '#7E98BE', top: '#0B1322', mid: '#1E2C44', cloud: 0.5, star: 0.8, sun: '#A9C6FF', sunI: 4.0, sky: '#5C7298', gnd: '#3A3E4C', amb: 1.35, rim: '#A8C8FF', dust: '#7C8090', fogK: 0.0052, sat: 0.6 },
    red: { fog: '#2A0F0C', haze: '#7A2A1A', top: '#0A0304', mid: '#1E0A09', sun: '#FFB48C', sunI: 4.8, sky: '#7A4438', gnd: '#5A2A20', amb: 0.95, rim: '#FF9A70', dust: '#9A6A58', tint: [1.34, 0.80, 0.66], sat: 0.35, fogK: 0.0034 },
    blue: { fog: '#0C1626', haze: '#2C5A8E', top: '#02060E', mid: '#081426', sun: '#CFE4FF', sunI: 4.8, sky: '#3E6090', gnd: '#30405C', amb: 1.0, rim: '#8EC2FF', tint: [0.80, 0.95, 1.22], fogK: 0.0034 },
  };
  const FORECAST = [[null, 'storm', 'ember'], [null, 'noon', 'ember'], [null, 'storm', 'night'], [null, 'blue', 'red']], LATER = [['mist', 'night', null], ['mist', 'night', null], ['noon', 'ember', 'mist'], ['red', 'blue', null]];
  function lookFor(map) { if (map.id !== 'level') return LOOK; const r = map.rooms[0].room, first = Sim.LEVELS[map.n - 1], w = first ? FORECAST[r][(map.n - 1) % 3] : LATER[r][Math.floor((map.n - 13) / 4) % 3], L = LOOK.slice(); if (w) L[r] = Object.assign({}, LOOK[r], WEATHER[w]); return L; }
  { const now = new Date(); LS.xmas = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6); }

  /* ---------- a stack of identical things drawn in one go ---------- */
  class Pool {
    constructor(geo, mat, cap, cast) {
      const m = (this.mesh = new T.InstancedMesh(geo, mat, cap)); this.cap = cap; this.n = this.near = 0;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = !!cast; m.count = 0; m.visible = false;
      m.onBeforeShadow = () => { m.count = this.near; }; m.onAfterShadow = () => { m.count = this.n; };        // only what is close enough throws a shadow
    }
    begin() { this.n = this.near = 0; }
    add(M) { if (this.n < this.cap) this.mesh.setMatrixAt(this.n++, M); }
    mark() { this.near = this.n; }
    end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, this.n * 16); m.instanceMatrix.needsUpdate = true; } }
  }
  LS.Pool = Pool;

  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), E = new T.Euler();
  const place = (x, y, z, rx, ry, rz, sx, sy, sz) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz));

  /* ---------- lumps and bumps ---------- */
  const TAB = (() => { const R = rng(77), a = new Float32Array(4096); for (let i = 0; i < 4096; i++) a[i] = R(); return a; })();
  const hash = (i, j) => TAB[(Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) & 4095];
  function n2(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }

  // Any three.js shape, made fit for the same material as the Blender models.
  LS.simple = function (geo, hex, rough, metal, glow, kind) {
    const g = geo.index ? geo : geo, n = g.attributes.position.count, c = new T.Color(hex).convertLinearToSRGB(), a = new Float32Array(n * 4), m = new Float32Array(n * 4), q = new Float32Array(n * 4), N = g.attributes.normal;
    for (let i = 0; i < n; i++) { a.set([c.r, c.g, c.b, 0.9], i * 4); m.set([rough, metal, glow || 0, kind || 0], i * 4); q.set([N.getX(i), N.getY(i), N.getZ(i), 0], i * 4); }
    g.setAttribute('aC', new T.BufferAttribute(a, 4)); g.setAttribute('aM', new T.BufferAttribute(m, 4)); g.setAttribute('aN', new T.BufferAttribute(q, 4)); return g;
  };

  /* ---------- lit arrows and running bulbs, for pads and ramps ---------- */
  function lights(len, hgt, hw, pad) {
    const pos = [], uv = [], k = [], ix = [], y = (t) => (pad ? 0.115 : hgt * rise(t) + 0.10), add = (p, u, a) => { pos.push(...p); uv.push(...u); k.push(...a); return pos.length / 3 - 1; };
    const quad = (a, b, c, d) => ix.push(a, b, c, a, c, d), N = pad ? 1 : 18, w = pad ? hw - 0.25 : hw - 0.45, z = (t) => (pad ? len / 2 - t * len : -t * len);
    for (let i = 0; i <= N; i++) { const t = i / N; for (const x of [-w, 0, w]) add([x, y(t), z(t)], [x, t * len], [0, 0, 0]); }
    for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; quad(a, a + 1, a + 4, a + 3); }
    const B = Math.round(len / (pad ? 0.75 : len > 20 ? 1.3 : 0.95));
    for (let i = 0; i <= B; i++) for (const s of [-1, 1]) {
      const t = i / B, x = s * (pad ? hw + 0.09 : hw + 0.03), h = y(t) + (pad ? 0.12 : 0.16), q = z(t), r = pad ? 0.075 : 0.095, b = [], e = 1.0 * (pad ? 0.8 : 1);
      for (let a = 0; a < 6; a++) b.push(add([x + Math.cos(a * 1.047) * r, h, q + Math.sin(a * 1.047) * r], [0, t * len], [1, i, s])); const top = add([x, h + r * 1.2, q], [0, t * len], [1, i, s]); for (let a = 0; a < 6; a++) ix.push(b[(a + 1) % 6], b[a], top);
      const f = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => add([x + u * e, h + v * e, q + 0.05], [u, v], [2, i, s])); quad(...f);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aK', new T.Float32BufferAttribute(k, 3)); g.setIndex(ix); return g;
  }
  const lightMat = (hot, white, w) => new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: LS.U.uTime, ...LS.bendU(), uHot: { value: LS.raw(hot) }, uWhite: { value: LS.raw(white) }, uW: { value: w } }, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: `attribute vec3 aK; varying vec3 vK; varying vec2 vUv; varying float vD; ${LS.WIND}
      void main(){ vK = aK; vUv = uv; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); ${LS.BEND} vD = length(mvPosition.xyz); }`,
    fragmentShader: `varying vec3 vK; varying vec2 vUv; varying float vD; uniform float uTime, uW; uniform vec3 uHot, uWhite;
      void main(){ vec3 c; float run = pow(0.5 + 0.5 * cos(6.2832 * (vK.y / 5.0 - uTime * 2.4)), 5.0);
        if (vK.x < 0.5) { float ph = fract((vUv.y + abs(vUv.x) * 0.85) / 2.0 - uTime * 1.9), a = smoothstep(0.0, 0.05, ph) * smoothstep(0.50, 0.44, ph), sweep = 0.45 + 0.75 * pow(0.5 + 0.5 * cos(6.2832 * (vUv.y / 9.0 - uTime * 1.3)), 3.0), side = smoothstep(uW, uW - 0.12, abs(vUv.x));
          c = (mix(uHot, uWhite, smoothstep(0.25, 0.45, ph) * 0.45) * a * 1.15 + uHot * 0.10) * sweep * side; }
        else if (vK.x < 1.5) c = mix(uHot * 0.55, uWhite, run) * (0.5 + 1.2 * run);
        else { float r = 1.0 - min(1.0, length(vUv)); c = uHot * r * r * r * (0.10 + 0.95 * run); }
        gl_FragColor = vec4(c * exp(-vD * 0.0034), 1.0); }`,
  });

  /* ---------- the far distance, drawn as cut-outs: red is the far row, green the near one ---------- */
  const lines = {};
  function skyline(kind) {
    if (lines[kind]) return lines[kind];
    const c = LS.canvas(4096, 256, (x, W2, H) => {
      x.scale(2, 1); const W = W2 / 2;
      const R = rng({ yard: 4, quarry: 9, beach: 14, moon: 21 }[kind]), bas = H * 0.72; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
      const wavy = (col, base, amp, f, step) => { x.fillStyle = col; const ph = [R() * 9, R() * 9, R() * 9]; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += step) { const u = (i / W) * 6.2832; let y = Math.sin(u * f + ph[0]) * 0.5 + Math.sin(u * f * 2 + ph[1]) * 0.3 + Math.sin(u * f * 5 + ph[2]) * 0.2; if (step > 8) y = Math.round(y * 3) / 3 + (R() - 0.5) * 0.25; x.lineTo(i, base - amp * (0.5 + 0.5 * y)); } x.lineTo(W, H); x.fill(); };
      const G = '#0f0', line = (a, b, d, e, w) => { x.strokeStyle = G; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); }, box = (a, b, w, h) => { x.fillStyle = G; x.fillRect(a, b - h, w, h + 90); };
      const pylon = (a, h) => { for (const s of [-1, 1]) { line(a + s * h * 0.11, bas + 6, a + s * 2, bas - h, 2.2); } for (let i = 0; i < 6; i++) { const u = i / 6, v = (i + 1) / 6, p = (q) => h * 0.11 * (1 - q) + 2; line(a - p(u), bas - h * u, a + p(v), bas - h * v, 1); line(a + p(u), bas - h * u, a - p(v), bas - h * v, 1); } for (const y of [0.72, 0.86, 1]) line(a - h * 0.17, bas - h * y, a + h * 0.17, bas - h * y, 2); };
      const crane = (a, h, s) => { box(a - 10, bas, 22, 12); line(a, bas - 8, a + s * h * 0.75, bas - h, 4); line(a, bas - 8, a + s * h * 0.75, bas - h, 4); line(a - s * 10, bas - 26, a + s * h * 0.75, bas - h, 1); line(a + s * h * 0.75, bas - h, a + s * h * 0.75, bas - h * 0.55, 1); box(a + s * h * 0.75 - 5, bas - h * 0.50, 10, 5 - 90); };
      if (kind === 'yard') {
        // far: hills, a power station and its smoke. near: works, sheds, heaps and cranes, all half knocked down
        const smoke = (a, y, r, n, run, up) => { for (let i = 0; i < n; i++) { const t = i / n, cx = a + run * t * (0.8 + 0.4 * t) + (R() - 0.5) * r * 0.7, cy = y - up * Math.sqrt(t) + (R() - 0.5) * r * 0.6, q = r * (0.55 + 1.5 * t), g = x.createRadialGradient(cx, cy, 0, cx, cy, q); g.addColorStop(0, `rgba(170,0,0,${0.20 * (1 - t)})`); g.addColorStop(1, 'rgba(170,0,0,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, q, q * 0.8, 0, 0, 7); x.fill(); } };
        const cool = (a, h, w) => { x.fillStyle = '#a00'; x.beginPath(); x.moveTo(a - w, H); x.lineTo(a - w, bas + 4); x.quadraticCurveTo(a - w * 0.40, bas - h * 0.55, a - w * 0.58, bas - h); x.lineTo(a + w * 0.58, bas - h); x.quadraticCurveTo(a + w * 0.40, bas - h * 0.55, a + w, bas + 4); x.lineTo(a + w, H); x.fill(); smoke(a, bas - h + 2, w * 0.62, 46, 74, 46); };
        const stack = (a, h, w) => { x.fillStyle = '#a00'; x.beginPath(); x.moveTo(a - w, H); x.lineTo(a - w * 0.55, bas - h); x.lineTo(a + w * 0.55, bas - h); x.lineTo(a + w, H); x.fill(); x.fillRect(a - w * 0.75, bas - h, w * 1.5, 3); smoke(a, bas - h, w * 1.4, 34, 96, 26); };
        wavy('#a00', bas - 2, 30, 3, 4); for (const [a, h, w] of [[196, 92, 15], [232, 86, 14], [1072, 96, 15], [1108, 90, 14], [1142, 84, 13], [1690, 90, 15]]) cool(a, h, w); for (const [a, h, w] of [[262, 122, 4], [968, 128, 4], [984, 106, 3.4], [1330, 112, 4], [1735, 126, 4]]) stack(a, h, w);
        wavy(G, bas + 12, 12, 7, 3);
        const torn = (a, w, h) => { x.fillStyle = G; x.beginPath(); x.moveTo(a, H); let y = bas + 6 - h; x.lineTo(a, y); for (let i = 0; i < w; i += 2 + R() * 3) { if (R() < 0.3) y = bas + 6 - h * (0.55 + R() * 0.45); x.lineTo(a + i, y); if (R() < 0.10) { x.lineTo(a + i, y - 7 - R() * 9); x.lineTo(a + i + 0.8, y - 1); } } x.lineTo(a + w, H); x.fill(); };
        const saw = (a, n, w, h) => { x.fillStyle = G; for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(a + i * w, H); x.lineTo(a + i * w, bas + 6 - h - 7); x.lineTo(a + (i + 1) * w, bas + 6 - h); x.lineTo(a + (i + 1) * w, H); x.fill(); } };
        const gas = (a, w, h) => { for (let i = 0; i <= 8; i++) { const q = Math.cos((i / 8) * 3.1416) * w; line(a + q, bas + 6, a + q, bas - h, 0.9); } for (let j = 0; j < 4; j++) { x.strokeStyle = G; x.lineWidth = 1.3; x.beginPath(); x.ellipse(a, bas - (h * (j + 1)) / 4, w, 3, 0, 0, 7); x.stroke(); } box(a - w * 0.9, bas + 6, w * 1.8, h * 0.45); };
        const tank = (a, h) => { for (const s of [-1, 1]) line(a + s * 6, bas + 6, a + s * 4, bas - h, 1.1); line(a - 5.5, bas - h * 0.2, a + 4.5, bas - h * 0.75, 0.7); line(a + 5.5, bas - h * 0.2, a - 4.5, bas - h * 0.75, 0.7); x.fillStyle = G; x.fillRect(a - 7, bas - h - 13, 14, 14); x.beginPath(); x.moveTo(a - 8, bas - h - 13); x.lineTo(a, bas - h - 20); x.lineTo(a + 8, bas - h - 13); x.fill(); };
        const heap = (a, w, h) => { x.fillStyle = G; x.beginPath(); x.moveTo(a - w, H); for (let i = -w; i <= w; i += 2.5) x.lineTo(a + i, bas + 7 - h * Math.pow(Math.max(0, 1 - Math.abs(i / w)), 0.8) * (0.8 + R() * 0.3)); x.lineTo(a + w, H); x.fill(); };
        for (let i = 0; i < 64; i++) { const a = R() * W, k = R(); if (k < 0.5) torn(a, 9 + R() * 26, 9 + R() * R() * 40); else if (k < 0.72) saw(a, 3 + ((R() * 4) | 0), 7 + R() * 4, 8 + R() * 7); else heap(a, 14 + R() * 26, 8 + R() * 18); }
        for (const [a, w, h] of [[720, 15, 30], [1196, 17, 34], [1905, 14, 28]]) gas(a, w, h); for (const [a, h] of [[884, 30], [1262, 24], [330, 26], [1560, 32]]) tank(a, h);
        for (let i = 0; i < 9; i++) pylon(60 + i * 226 + R() * 60, 66 + R() * 14); for (const [a, h, s] of [[560, 96, 1], [930, 74, -1], [1166, 66, 1], [1480, 104, 1], [1890, 80, -1]]) crane(a, h, s);
      } else if (kind === 'quarry') {
        wavy('#a00', bas - 30, 62, 2, 26); wavy(G, bas + 6, 44, 3, 18); for (const a of [330, 1160, 1750]) { line(a, bas, a + 130, bas - 86, 7); for (let i = 1; i < 5; i++) line(a + i * 27, bas + 8, a + i * 27, bas - i * 17, 3); box(a + 122, bas - 76, 22, 24 - 90); x.fillStyle = G; x.beginPath(); x.moveTo(a + 90, bas + 8); x.lineTo(a + 146, bas - 44); x.lineTo(a + 208, bas + 8); x.fill(); }
      } else if (kind === 'beach') {
        x.fillStyle = '#a00'; x.fillRect(0, bas + 2, W, H);      // the sea's edge, then the cliffs coming in from the right
        for (const [col, h, w] of [['#a00', 66, 0.52], [G, 48, 0.60]]) { x.fillStyle = col; x.beginPath(); x.moveTo(W * w, H); for (let i = W * w; i <= W; i += 14) { const u = (i / W - w) / (1 - w); x.lineTo(i, bas + 4 - h * Math.min(1, u * 5) * (0.72 + R() * 0.28) * Math.min(1, (1 - u) * 6)); } x.lineTo(W, H); x.fill(); }
        box(430, bas + 3, 64, 7 - 90); box(474, bas - 4, 14, 9 - 90); line(446, bas - 4, 446, bas - 18, 1.6);
      } else { wavy('#a00', bas - 10, 58, 3, 9); wavy(G, bas + 12, 34, 5, 7); }
    });
    const t = LS.tex(c, { data: true, aniso: 1 }); t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return (lines[kind] = t);
  }

  LS.World = function (scene, o) {
    const low = o.low, envs = LS.makeEnvs(o.renderer), U = LS.U, pics = LS.pics;

    /* ----- light ----- */
    const sun = new T.DirectionalLight('#fff', 3), hemi = new T.HemisphereLight('#fff', '#888', 1), dir = LS.dir;
    sun.castShadow = true; sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 30, bottom: -22, near: 10, far: 170 });
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.5; scene.add(sun, sun.target, hemi); let looks = LOOK, rooms = Sim.ROAD.rooms, indoors = false; scene.fog = new T.Fog('#fff', 70, VIEW - 8);

    /* ----- sky ----- */
    const skyU = { uTop: { value: LS.raw('#fff') }, uMid: { value: LS.raw('#fff') }, uFogC: { value: LS.raw('#fff') }, uHaze: U.uHaze, uCloud: { value: 0 }, uStar: { value: 0 }, uTime: U.uTime, uSun: { value: dir }, uTurn: { value: 0 }, uLA: { value: skyline('yard') }, uLB: { value: skyline('yard') }, uLK: { value: 0 }, uNoise: U.uNoise };
    const sky = new T.Mesh(new T.SphereGeometry(600, 32, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: skyU,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uTop, uMid, uFogC, uHaze, uSun; uniform float uCloud, uStar, uTime, uTurn, uLK; uniform sampler2D uLA, uLB, uNoise;
        float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n2(vec2 p){ return textureLod(uNoise, p * 0.045, 0.0).r; }
        void main(){
          vec3 d = normalize(vD); float h = d.y, su = max(0.0, dot(d, uSun)), flat_ = max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))));
          vec3 hor = mix(uFogC, uHaze, pow(su, 3.0)), c = mix(hor, uMid, smoothstep(0.0, 0.22, h)); c = mix(c, uTop, smoothstep(0.10, 0.62, h)); c = mix(c, uHaze, 0.55 * pow(flat_, 3.0) * smoothstep(0.55, 0.0, h) * (1.0 - uStar));
          if (uCloud > 0.01) {           // long torn streaks, lit from underneath
            vec2 p = d.xz / (max(h, 0.0) + 0.13); float a = n2(p * vec2(1.7, 4.2) + vec2(uTime * 0.012, 0.0)) * 0.6 + n2(p * vec2(4.1, 12.0) + 3.0) * 0.4, k = smoothstep(0.50, 0.80, a) * smoothstep(0.02, 0.16, h) * uCloud;
            c = mix(c, mix(uTop * 0.80 + 0.06, mix(uMid, vec3(1.0, 0.93, 0.82), 0.65), smoothstep(0.75, 0.52, a) * (0.45 + 0.55 * flat_)), k * 0.72);
          }
          if (uStar > 0.01) {
            vec2 q = vec2(atan(d.x, -d.z) * 26.0, h * 40.0), id = floor(q); float r = h1(id); vec2 o = fract(q) - 0.5 - (vec2(h1(id + 3.1), h1(id + 7.7)) - 0.5) * 0.7;
            c += step(0.62, r) * smoothstep(0.09 + r * 0.05, 0.0, length(o)) * (0.65 + 0.35 * sin(uTime * 2.0 + r * 50.0)) * uStar * vec3(0.9, 0.95, 1.0);
            vec3 e = normalize(vec3(0.42, 0.34, -1.0)); float a = distance(d, e);
            if (a < 0.17) {
              vec2 u = vec2(dot(d - e, normalize(cross(e, vec3(0, 1, 0)))), (d - e).y) / 0.17; float land = smoothstep(0.52, 0.60, n2(u * 5.0 + 5.0)), cl = smoothstep(0.52, 0.75, n2(u * vec2(7.0, 12.0) + uTime * 0.01 + 20.0));
              vec3 g = mix(vec3(0.07, 0.24, 0.52), vec3(0.24, 0.40, 0.22), land); g = mix(g, vec3(0.95), cl * 0.8); g *= 0.08 + 1.05 * smoothstep(-0.25, 0.7, dot(vec3(u, sqrt(max(0.0, 1.0 - dot(u, u)))), normalize(vec3(-0.74, 0.5, 0.3))));
              c = mix(c, g, uStar * smoothstep(0.17, 0.167, a));
            }
            c += vec3(0.3, 0.55, 1.0) * smoothstep(0.25, 0.165, a) * step(0.1665, a) * 0.35 * uStar;
          }
          vec2 lu = vec2(atan(d.x, -d.z) / 6.2832 + 0.5 + uTurn, 1.0 - (0.18 - h) / 0.26); vec4 L = mix(texture2D(uLA, lu), texture2D(uLB, lu), uLK); float on = step(-0.08, h);
          vec3 far_ = mix(hor, uTop * 0.55, 0.30), near_ = mix(hor, uTop * 0.28, 0.50);
          c = mix(c, far_, smoothstep(0.2, 0.55, L.r) * on); c = mix(c, near_, smoothstep(0.3, 0.7, L.g) * on * smoothstep(-0.08, -0.02, h) * (0.42 + 0.58 * smoothstep(-0.01, 0.055, h))); c = mix(c, hor, smoothstep(-0.015, -0.085, h));
          c += vec3(1.0, 0.86, 0.62) * (pow(su, 220.0) * 0.9 + pow(su, 22.0) * 0.20) * (1.0 - uStar * 0.6);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

    /* ----- the lie of the land beside the road. The road itself comes from the rules, so what he sees is what he drives on ----- */
    let seed = 1, track = null;
    // How much of each place there is at s: they run into each other over sixty metres.
    const slotShare = (s, i) => { const a = i ? ease(rooms[i].start - 30, rooms[i].start + 30, s) : 1, n = rooms[i + 1]; return a * (n ? 1 - ease(n.start - 30, n.start + 30, s) : 1); };
    const share = (s, r) => { for (let i = 0; i < rooms.length; i++) if (rooms[i].room === r) return slotShare(s, i); return 0; };
    const calmed = (s) => (track.height(s - 40) + track.height(s - 20) + track.height(s) + track.height(s + 20) + track.height(s + 40)) / 5;
    function row(s) { return { s, h: track.height(s), c: calmed(s), w: [0, 1, 2, 3].map((r) => share(s, r)) }; }
    function landAt(q, x) {
      if (indoors) return house ? house.land(q.s, x) : q.h; const a = Math.abs(x), g = q.h + track.across(q.s, a > RIM ? Math.sign(x) * RIM : x); if (a <= RIM) return g;
      const s = q.s, sd = x > 0 ? 40 : 0, near = ease(RIM, RIM + 3.5, a), k = ease(RIM, 34, a), lumps = (n2(s * 0.055, x * 0.07 + sd) - 0.5) * 3.4 * ease(RIM, 20, a) + (n2(s * 0.23, x * 0.25) - 0.5) * 0.9 * near;
      const base = lerp(g, q.c + ACROSS, k); let y = 0;
      if (q.w[0]) y += q.w[0] * (base - 0.8 * near + lumps);
      if (q.w[1]) y += q.w[1] * (base - 0.5 * near + lumps + 11 * ease(30, 44, a) + 7 * ease(50, 72, a));
      if (q.w[2]) y += q.w[2] * (x < 0 ? lerp(base - 0.6 * near + lumps * 0.4, -5.4 - Math.max(0, a - 28) * 0.14, ease(RIM, 30, a)) : base + lumps * 1.2 + 5 * ease(26, 50, a));
      if (q.w[3]) y += q.w[3] * (base + lumps * 1.5 + (n2(s * 0.021 + 7, x * 0.026) - 0.42) * 13 * ease(18, 60, a));
      return y;
    }
    const land = (s, x) => landAt(row(s), x);

    const X = [0]; for (const x of [1.7, 3.4, 5.0, 6.2, 7.4, 8.6, 9.7, RIM, 11.9, 13.6, 16, 19.5, 24, 30, 38, 50, 70, 110, 240]) { X.push(x); X.unshift(-x); }
    const NX = X.length, ROWS = low ? 13 : 17, idx = []; for (let r = 0; r < ROWS - 1; r++) for (let i = 0; i < NX - 1; i++) { const a = r * NX + i, b = a + 1, c = a + NX, d = c + 1; if ((i < NX / 2) === (r % 2 === 0)) idx.push(a, b, d, a, d, c); else idx.push(a, b, c, b, d, c); }
    const earth = LS.bend(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), 'earth' + (low ? 'low' : ''), (s) => {
      Object.assign(s.uniforms, { uDirt: { value: pics.dirt }, uDirtN: { value: pics.dirt_n }, uRoad: { value: pics.road }, uRoadN: { value: pics.road_n }, uNoise: U.uNoise });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aT, aG; varying vec4 vT, vG; varying vec3 vW, vN_;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT; vG = aG; vW = position; vN_ = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vT, vG; varying vec3 vW, vN_; uniform sampler2D uDirt, uDirtN, uRoad, uRoadN, uNoise; vec3 nrm_; float gloss_;')
        .replace('#include <map_fragment>', `
          vec2 p_ = vW.xz; float n0 = texture2D(uNoise, p_ * 0.0131).r, n1 = texture2D(uNoise, p_ * 0.067 + 0.3).r, ax_ = abs(vW.x);
          vec3 dA = texture2D(uDirt, p_ / 6.5).rgb, dB = texture2D(uDirt, p_.yx / 17.3 + 0.37).rgb; vec4 mA = texture2D(uDirtN, p_ / 6.5), mB = texture2D(uDirtN, p_.yx / 17.3 + 0.37); float kd = 0.30 + 0.35 * n0;
          vec3 dirt = mix(dA, dB, kd); vec2 dn = mix(mA.xy, mB.yx, kd) * 2.0 - 1.0; float de = mix(mA.z, mB.z, kd);
          // the beaten strip down the middle, laid twice at different lengths so the same tracks never come round
          vec2 rp = vec2(vW.x / 13.0 + 0.5, vW.z / 13.0), rq = vec2(0.5 - vW.x / 13.0, vW.z / 21.7 + 0.21); float kr = smoothstep(0.36, 0.62, texture2D(uNoise, vec2(0.21 + vW.x * 0.004, vW.z * 0.0093)).r);
          vec3 road = mix(texture2D(uRoad, rp).rgb, texture2D(uRoad, rq).rgb, kr); vec4 r1 = texture2D(uRoadN, rp), r2 = texture2D(uRoadN, rq); r2.x = 1.0 - r2.x; vec3 rn = mix(r1.xyz, r2.xyz, kr);
          float worn = smoothstep(7.2, 4.4, ax_ + (n1 - 0.5) * 4.2);
          vec3 col = mix(dirt, road, worn); vec2 n_ = mix(dn * 1.0, (rn.xy * 2.0 - 1.0) * 1.15, worn); float ex = mix(de, rn.z, worn);
          col *= 0.80 + 0.42 * n0; col = mix(vec3(dot(col, vec3(0.30, 0.55, 0.15))), col, vT.a) * vT.rgb;
          float tuft = smoothstep(0.42, 0.66, n1 * 0.6 + n0 * 0.4 + (ax_ - 11.0) * 0.012) * smoothstep(7.5, 11.5, ax_) * vG.x; col = mix(col, col * 0.5 + vec3(0.135, 0.105, 0.040) * (0.5 + 0.9 * de), tuft * 0.75);
          float wet = clamp(smoothstep(0.47, 0.32, ex) * worn * vG.y * 0.85 + vG.z, 0.0, 1.0); col *= 1.0 - 0.42 * wet; gloss_ = mix(0.96, 0.24, wet * smoothstep(0.2, 0.6, wet + n1 * 0.3));
          col *= vG.w; nrm_ = normalize(vN_ + vec3(n_.x, 0.0, n_.y) * (1.0 - 0.55 * wet)); diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gloss_;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(nrm_, 0.0)).xyz);');
    });
    const chunks = [], boards = []; let house = null;
    function newChunk() {
      const g = new T.BufferGeometry(), n = ROWS * NX; for (const [k, s] of [['position', 3], ['normal', 3], ['aT', 4], ['aG', 4]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s).setUsage(T.DynamicDrawUsage)); g.setIndex(idx);
      const m = new T.Mesh(g, earth); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return { k: null, m, g };
    }
    const Yb = new Float32Array((ROWS + 2) * NX);
    function fillChunk(c, k) {
      c.k = k; const s0 = k * CH, st = CH / (ROWS - 1), a = c.g.attributes; let v = 0;
      for (let r = -1; r <= ROWS; r++) { const q = row(s0 + r * st); for (let i = 0; i < NX; i++) Yb[(r + 1) * NX + i] = landAt(q, X[i]); }
      for (let r = 0; r < ROWS; r++) {
        const s = s0 + r * st, w = [0, 1, 2, 3].map((z) => share(s, z)); let t0 = 0, t1 = 0, t2 = 0, sa = 0, gr = 0, wt = 0; for (let z = 0; z < 4; z++) if (w[z]) { const L = looks[z]; t0 += w[z] * L.tint[0]; t1 += w[z] * L.tint[1]; t2 += w[z] * L.tint[2]; sa += w[z] * L.sat; gr += w[z] * L.grass; wt += w[z] * L.wet; }
        for (let i = 0; i < NX; i++, v++) {
          const o = (r + 1) * NX + i, y = Yb[o], l = Math.max(0, i - 1), h = Math.min(NX - 1, i + 1), dx = (Yb[(r + 1) * NX + h] - Yb[(r + 1) * NX + l]) / (X[h] - X[l]), ds = (Yb[o + NX] - Yb[o - NX]) / (2 * st), q = 1 / Math.sqrt(1 + dx * dx + ds * ds);
          a.position.setXYZ(v, X[i], y, -s); a.normal.setXYZ(v, -dx * q, q, ds * q); a.aT.setXYZW(v, t0, t1, t2, sa); a.aG.setXYZW(v, gr, wt, w[2] * (X[i] < 0 ? ease(-4.6, -7.0, y) : 0), 1);
        }
      }
      for (const n in a) a[n].needsUpdate = true;
    }

    /* ----- the sea ----- */
    const sea = new T.Mesh(new T.PlaneGeometry(420, 460, 14, 40).rotateX(-Math.PI / 2), LS.bend(new T.MeshStandardMaterial({ color: '#2E4648', roughness: 0.16, metalness: 0 }), 'sea', (s) => {
      s.uniforms.uNoise = U.uNoise; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uNoise;').replace('#include <map_fragment>', `
          float sh = vW.x + 42.0 + sin(vW.z * 0.05 + uTime * 0.45) * 2.6 + sin(vW.z * 0.17 - uTime * 0.6) * 1.1, tn = texture2D(uNoise, vW.xz * 0.06 + uTime * 0.01).r;
          float foam = smoothstep(-5.5, -0.5, sh) * smoothstep(0.42, 0.66, tn + 0.12) + smoothstep(0.55, 0.0, abs(fract(sh / 13.0 + tn * 0.35 + uTime * 0.09) - 0.5) * 4.0) * smoothstep(-46.0, -4.0, sh) * smoothstep(0.45, 0.7, tn);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.62, 0.58), clamp(foam, 0.0, 0.9));`)
        .replace('#include <normal_fragment_maps>', `{ vec2 a = texture2D(uNoise, vW.xz * 0.043 + uTime * vec2(0.012, 0.019)).rg, b = texture2D(uNoise, vW.zx * 0.11 - uTime * vec2(0.021, 0.013)).rg; vec2 w = (a + b - 1.0) * 0.34 * exp(-length(vMv) * 0.006); normal = normalize((viewMatrix * vec4(normalize(vec3(w.x, 1.0, w.y)), 0.0)).xyz); }`);
    }));
    sea.position.y = -7.4; sea.frustumCulled = false; sea.visible = false; scene.add(sea);

    /* ----- things standing about ----- */
    const propMat = LS.toy(false), itemMat = LS.toy(false), goldMat = LS.toy(false, null, true), props = {}, items_ = {};
    const CAP = { weeds: 760, rock1: 120, rock2: 120, rock3: 120, moonrock: 120, tin1: 40, tin2: 40 };
    const prop = (n) => { if (!props[n]) { props[n] = new Pool(LS.model(n), propMat, CAP[n] || 40, n !== 'weeds'); if (n === 'weeds') props[n].mesh.receiveShadow = true; scene.add(props[n].mesh); } return props[n]; };
    const item = (n, geo, mat) => { if (!items_[n]) { items_[n] = new Pool(geo || LS.model(n), mat || (n === 'coin' || n === 'bigcoin' ? goldMat : itemMat), n === 'coin' ? 240 : n === 'splint' ? 140 : 60, !mat); scene.add(items_[n].mesh); } return items_[n]; };
    const shade = new Pool(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), LS.bend(new T.MeshBasicMaterial({ map: LS.dot(), color: '#0B0704', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'blob'), 420, false); shade.mesh.renderOrder = 1; scene.add(shade.mesh);
    const BLOB = { shed: 0, weeds: 0, pole: 1.4, mast: 1.6, gantry: 0, crane: 0, tree1: 2, tree2: 1.8, cliff1: 0, cliff2: 0, groyne: 0, board: 1.6 };
    // sink: how far into the ground. flat: 1 leans it with the slope along the road.
    function put(name, x, s, ry, k, sink, sy) {
      const y = land(s, x) - (sink || 0); prop(name).add(place(x, y, -s, 0, ry, 0, k, sy || k, k)); const u = LS.model(name).userData, b = BLOB[name] === undefined ? Math.max(u.hi[0] - u.lo[0], u.hi[2] - u.lo[2]) * k * 1.35 : BLOB[name] * k;
      if (b) { const a = (land(s + 1, x) - land(s - 1, x)) / 2, c = (land(s, x + 1) - land(s, x - 1)) / 2; shade.add(place(x, y + (sink || 0) + 0.05, -s, Math.atan(a), 0, Math.atan(c), Math.min(b, 13), 1, Math.min(b, 13))); }
    }
    const DRESS = [
      function yard(k, s0, side, R, pick) {
        const wall = n2(k * 0.37, side * 5 + 9) > 0.44 && s0 > 20, at = (a, b) => a + R() * (b - a), out = (x) => side * x;
        if (wall) { for (let i = 0; i < 2; i++) put(pick(['tin1', 'tin2']), out(14.3 + R() * 0.5), s0 + 6.3 + i * 12.4, side > 0 ? Math.PI : 0, 1.05, 0.3); put(pick(['stack1', 'stack2', 'stack1', 'box1', 'box2']), out(at(18.5, 21)), s0 + at(3, 10), at(-0.3, 0.3) + (R() < 0.3 ? 1.57 : 0), 1.15); if (R() < 0.75) put(pick(['stack2', 'box3', 'heap1', 'stack1', 'box1']), out(at(20, 25)), s0 + at(14, 23), at(-0.4, 0.4), 1.2); }
        else if (s0 > 10 || s0 < -10) { put(pick(['heap2', 'hulk1', 'tyrepile', 'stack2', 'hulk2', 'heap2']), out(at(15, 17.5)), s0 + at(3, 9), R() * 6.28, 1.05, 0.1); put(pick(['hulk1', 'stack1', 'hulk2', 'box2', 'tyrepile', 'heap1']), out(at(18, 24)), s0 + at(13, 22), R() * 6.28, 1.1, 0.1); }
        if (R() < 0.6) put(pick(['heap1', 'box1', 'box3', 'stack1']), out(at(30, 42)), s0 + at(0, 24), R() * 6.28, 1.5, 0.3); if (R() < 0.45) put(pick(['tree1', 'tree2']), out(at(24, 46)), s0 + at(0, 24), R() * 6.28, at(0.9, 1.4), 0.1);
        if (side < 0 && k % 2 === 0) put('pole', -12.4, s0, 0, 1, 0.2); if (side > 0 && ((k % 4) + 4) % 4 === 1) put('mast', 12.9, s0 + 4, Math.PI * 0.92, 1, 0.2); if (((k % 11) + 11) % 11 === (side > 0 ? 3 : 8)) put('crane', out(37), s0 + 10, side > 0 ? Math.PI - 0.5 : 0.5, 1.25, 0.4);
      },
      function quarry(k, s0, side, R, pick) {
        const at = (a, b) => a + R() * (b - a), out = (x) => side * x, turn = side > 0 ? Math.PI : 0;
        put('cliff1', out(at(25.5, 28)), s0 + 5, turn + at(-0.12, 0.12), 1.05, 1, at(1.0, 1.5)); put('cliff2', out(at(24.5, 27.5)), s0 + 18.5, turn + at(-0.12, 0.12), 1.1, 1, at(1.0, 1.6)); if (R() < 0.8) put('cliff1', out(at(44, 50)), s0 + at(0, 24), turn, 1.6, 1, 2);
        for (let i = 0; i < 4; i++) { const z = R(); put(pick(['rock1', 'rock2', 'rock3']), out(z < 0.45 ? at(11.6, 14) : at(15, 23)), s0 + at(0, 25), R() * 6.28, z < 0.45 ? at(0.5, 1.2) : at(1.2, 3), 0.15); }
        if (R() < 0.35) put(pick(['hulk2', 'box3', 'tyrepile', 'stack2', 'hulk1']), out(at(15, 19)), s0 + at(4, 20), R() * 6.28, 1.1, 0.2); if (R() < 0.3) put(pick(['tree2', 'tree1']), out(at(13, 22)), s0 + at(0, 24), R() * 6.28, at(0.7, 1.1), 0.1);
        if (side > 0 && k % 2 === 0) put('pole', 12.6, s0, 0, 1, 0.2); if (((k % 13) + 13) % 13 === (side > 0 ? 4 : 10)) put('crane', out(20), s0 + 12, side > 0 ? Math.PI - 0.7 : 0.7, 0.9, 0.3); if (side < 0 && ((k % 5) + 5) % 5 === 2) put('mast', -12.9, s0 + 6, Math.PI * 1.08, 1, 0.2);
      },
      function beach(k, s0, side, R, pick) {
        const at = (a, b) => a + R() * (b - a);
        if (side < 0) { if (k % 2 === 0) put('groyne', -36, s0 + 8, 0, 1.5, 0.4); if (((k % 7) + 7) % 7 === 3) put('ribs', -22, s0 + 12, at(0.5, 1.2), 1.4, 0.5); for (let i = 0; i < 3; i++) put(pick(['rock1', 'rock2', 'rock3']), -at(12, 33), s0 + at(0, 25), R() * 6.28, at(0.5, 1.8), 0.2); if (R() < 0.3) put(pick(['box3', 'hulk1', 'box1']), -at(17, 24), s0 + at(4, 20), R() * 6.28, 1.05, 0.7); }
        else { for (let i = 0; i < 2; i++) put(pick(['rock1', 'rock3', 'rock2']), at(12, 24), s0 + at(0, 25), R() * 6.28, at(0.6, 2), 0.2); if (k % 2) put(pick(['cliff2', 'cliff1']), at(37, 42), s0 + 10, Math.PI + at(-0.2, 0.2), 1.3, 1, 1.2); if (R() < 0.4) put(pick(['tree1', 'tree2']), at(14, 28), s0 + at(0, 24), R() * 6.28, at(0.8, 1.2), 0.1); if (R() < 0.4) put(pick(['hulk2', 'box2', 'stack2', 'tyrepile']), at(15, 20), s0 + at(3, 20), R() * 6.28, 1.1, 0.4); if (k % 2 === 0) put('pole', 12.8, s0, 0, 1, 0.2); }
      },
      function moon(k, s0, side, R, pick) {
        const at = (a, b) => a + R() * (b - a), out = (x) => side * x; for (let i = 0; i < 5; i++) { const z = R(); put(pick(['moonrock', 'rock1', 'rock3', 'moonrock']), out(z < 0.4 ? at(11.8, 15) : at(16, 44)), s0 + at(0, 25), R() * 6.28, z < 0.4 ? at(0.4, 1) : at(1, 4), 0.2); }
        if (R() < 0.5) put('crystal', out(at(12, 19)), s0 + at(0, 24), R() * 6.28, at(1.2, 2.6), 0.2); if (R() < 0.4) put('spire', out(at(24, 42)), s0 + at(0, 24), R() * 6.28, at(0.8, 1.5), 0.6); if (((k % 9) + 9) % 9 === (side > 0 ? 2 : 6)) put('lander', out(22), s0 + 10, R() * 6.28, 1.1, 0.2); if (((k % 17) + 17) % 17 === 5 && side > 0) put('hulk2', 16, s0 + 6, 2, 1.1, 0.3);
      },
    ];
    function dress(k) {
      const s0 = k * CH, i = track.slotAt(Math.max(0, s0 + 10)), r = rooms[i].room, end = track.goal || (rooms[i + 1] ? rooms[i + 1].start : 1e9); if (i && s0 < rooms[i].start - 2) return;
      for (const side of [-1, 1]) {
        const R = rng(977 + k * 71 + (side > 0 ? 5 : 0)), pick = (a) => a[(R() * a.length) | 0]; DRESS[r](k, s0, side, R, pick);
        const g = Math.round((low ? 10 : 26) * looks[r].grass); for (let i = 0; i < g; i++) { const u = R(), x = side * (9.4 + u * u * 26), s = s0 + R() * CH; if (n2(s * 0.12, x * 0.14) > 0.42) prop('weeds').add(place(x, land(s, x) - 0.03, -s, 0, R() * 6.28, 0, 0.8 + R() * 0.9)); }
      }
      if (k === 0 && r < 2) { put('shed', -19.5, 13, 0.95, 1.05, 0.5); put('tyrepile', -12.6, 3.5, 1, 0.9, 0.1); put('hulk2', 14.4, 5, 2.5, 1.05, 0.1); }
      if (s0 > 0 && s0 % 50 === 0 && !(end - s0 < 4) && !(track.goal && s0 > track.goal - 12)) { const side = s0 % 100 ? -1 : 1, x = side * 9.1; prop('board').add(place(x, land(s0, x) - 0.12, -s0, 0, Math.PI - side * 0.22, 0.02 * side, 1.25)); boards.push([s0, x, side]); }
    }

    /* ----- painted numbers on the boards ----- */
    const nums = []; const numGeo = new T.PlaneGeometry(2.05, 1.03);
    function number(i) {
      if (nums[i]) return nums[i]; const cv = LS.canvas(256, 128, () => {}), m = new T.Mesh(numGeo, LS.bend(new T.MeshStandardMaterial({ map: LS.tex(cv, { clamp: true }), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'plain')); m.frustumCulled = false; m.receiveShadow = true; m.userData = { cv, text: '' }; m.renderOrder = 2; scene.add(m); return (nums[i] = m);
    }
    // Stencilled on with half a tin of paint: letters with bits missing.
    function worn(x, W, H, n, seed_) { const R = rng(seed_); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { x.globalAlpha = 0.25 + R() * 0.6; x.beginPath(); x.ellipse(R() * W, R() * H, 1 + R() * R() * 9, 0.6 + R() * 2.2, R() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    function paintBoards() {
      nums.forEach((m) => { m.visible = false; });
      boards.forEach(([s, x, side], i) => {
        const m = number(i), text = s.toLocaleString('en-GB'); m.visible = true;
        if (m.userData.text !== text) { m.userData.text = text; const c = m.userData.cv.getContext('2d'); c.clearRect(0, 0, 256, 128); c.font = '88px Stencil, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#F1E7CF'; c.fillText(text, 128, 68, 236); worn(c, 256, 128, 120, s); m.material.map.needsUpdate = true; }
        const ry = -side * 0.22, n = 0.155; m.position.set(x + Math.sin(ry) * n, land(s, x) - 0.12 + 2.30, -s + Math.cos(ry) * n); m.rotation.set(0, ry, 0.02 * side);
      });
    }

    /* ----- mud and oil, poured over whatever shape the ground is ----- */
    const PN = 9, PMAX = 16, pg = new T.BufferGeometry(), pv = PN * PN * PMAX; for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['aK', 2]]) pg.setAttribute(k, new T.BufferAttribute(new Float32Array(pv * n), n).setUsage(T.DynamicDrawUsage));
    { const ix = []; for (let q = 0; q < PMAX; q++) for (let i = 0; i < PN - 1; i++) for (let j = 0; j < PN - 1; j++) { const a = q * PN * PN + i * PN + j; ix.push(a, a + 1, a + PN + 1, a, a + PN + 1, a + PN); } pg.setIndex(ix); }
    const pour = new T.Mesh(pg, LS.bend(new T.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'pour', (s) => {
      s.uniforms.uNoise = U.uNoise; s.uniforms.uMud = U.uMud; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aK; varying vec2 vK, vQ; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vQ = uv; vW = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vK, vQ; varying vec3 vW; uniform sampler2D uNoise; uniform vec3 uMud; float thick_;')
        .replace('#include <map_fragment>', `float n_ = texture2D(uNoise, vW.xz * 0.11 + vK.y).r, m_ = texture2D(uNoise, vW.xz * 0.45 + vK.y * 3.0).r; thick_ = 1.0 - length(vQ) + (n_ - 0.5) * 0.75 + (m_ - 0.5) * 0.18;
          float soap_ = step(1.5, vK.x), oil = step(0.5, vK.x); diffuseColor.a = smoothstep(0.10, 0.22, thick_) * mix(0.92, 0.95, oil); vec3 sheen = 0.5 + 0.5 * cos(6.2832 * (thick_ * 2.6 + vec3(0.0, 0.33, 0.67)));
          diffuseColor.rgb = mix(uMud * (0.30 + 0.35 * m_), vec3(0.006, 0.006, 0.008) + sheen * 0.030 * smoothstep(0.55, 0.15, thick_), oil); if (soap_ > 0.5) { diffuseColor.rgb = mix(vec3(0.10, 0.42, 0.09), vec3(0.86, 0.95, 0.84), smoothstep(0.30, 0.12, thick_) * smoothstep(0.35, 0.62, m_)) + sheen * 0.05; diffuseColor.a *= 0.86; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.62, 0.10, smoothstep(0.35, 0.62, thick_)), 0.05, oil);')
        .replace('#include <normal_fragment_maps>', `{ vec2 g = vec2(texture2D(uNoise, vW.xz * 0.45 + vK.y * 3.0 + vec2(0.01, 0.0)).r - m_, texture2D(uNoise, vW.xz * 0.45 + vK.y * 3.0 + vec2(0.0, 0.01)).r - m_) * (1.0 - oil) * smoothstep(0.66, 0.35, thick_) * 2.6; normal = normalize(normal + (viewMatrix * vec4(-g.x, 0.0, -g.y, 0.0)).xyz); }`);
    })); pour.receiveShadow = true; pour.frustumCulled = false; pour.renderOrder = 1; scene.add(pour);
    function pourAll(s) {
      const a = pg.attributes; let q = 0;
      for (const it of track.items) {
        if (it.s < s - 30) continue; if (it.s > s + VIEW + CH || q >= PMAX) break; if (it.t !== 'mud' && it.t !== 'oil') continue;
        for (let i = 0; i < PN; i++) for (let j = 0; j < PN; j++) { const u = (j / (PN - 1)) * 2 - 1, v = (i / (PN - 1)) * 2 - 1, x = it.x + u * it.hw * 1.35, z = it.s + v * it.hl * 1.35, y = track.ground(z, x), n = (q * PN + i) * PN + j, dx = (track.ground(z, x + 0.3) - track.ground(z, x - 0.3)) / 0.6, ds = (track.ground(z + 0.3, x) - track.ground(z - 0.3, x)) / 0.6, l = 1 / Math.hypot(1, dx, ds); a.position.setXYZ(n, x, y + 0.035, -z); a.normal.setXYZ(n, -dx * l, l, ds * l); a.uv.setXY(n, u * 1.2, v * 1.2); a.aK.setXY(n, it.soap ? 2 : it.t === 'oil' ? 1 : 0, it.turn); }
        q++;
      }
      pg.setDrawRange(0, q * (PN - 1) * (PN - 1) * 6); pour.visible = q > 0; for (const k in a) a[k].needsUpdate = true;
    }

    /* ----- things in the road ----- */
    const hot = { pad: lightMat('#FF8A1E', '#FFF1C4', 1.6), kick: lightMat('#FF7A16', '#FFF0C0', 1.85), mega: lightMat('#FF4A1C', '#FFE9C8', 3.75) };
    const tyre = LS.simple(new T.TorusGeometry(0.50, 0.20, 8, 18).rotateX(Math.PI / 2), '#26231F', 0.92, 0), halo = new Pool(new T.PlaneGeometry(1, 1), LS.bend(new T.MeshBasicMaterial({ map: LS.dot(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, color: '#FF7A2B', opacity: 0.42 }), 'halo'), 24, false); scene.add(halo.mesh);
    let vis = 0, k0 = null, bits = [], pops = [], flats = [], tidy = 0, clear = false, poured = -1e9;
    const seat = (it) => { if (it.gy === undefined) { it.gy = track.ground(it.s, it.x); it.rx = Math.atan((track.ground(it.s + 0.8, it.x) - track.ground(it.s - 0.8, it.x)) / 1.6); it.rz = Math.atan((track.ground(it.s, it.x + 0.6) - track.ground(it.s, it.x - 0.6)) / 1.2); } return it.gy; };
    // Some things come in more than one version, picked by their number so they never change while he looks at them.
    const KINDS_OF = { gonk: ['gonk1', 'gonk2', 'gonk3'], bauble: ['bauble', 'baubler'], cracker: ['cracker', 'cracker2'], mug: ['mug', 'mug2'], cube: ['cube', 'cube2'], can: ['can'] };
    const shape = (it) => { if (it.look) return it.look; const k = KINDS_OF[it.model]; return (it.look = k ? k[it.id % k.length] : it.model); };
    const facing = (it) => (it.model === 'gonk' ? (it.turn - 0.5) * 0.7 : it.model === 'cracker' ? (it.turn - 0.5) * 0.9 : it.model === 'mug' ? it.turn * 6.2832 : (it.turn - 0.5) * (it.hl > 2 ? 0.5 : 1.8));
    function drawItems(run, dt, cam) {
      const { items } = track, s = run.s, t = U.uTime.value, all = Object.values(items_); let marked = false;
      for (const p of all) p.begin(); halo.begin(); while (vis < items.length && items[vis].s < s - 36) vis++;
      tidy = run.done || clear ? Math.min(1, tidy + dt * 4) : 0;                 // clear a space round the car for the flag
      for (let i = vis; i < items.length; i++) {
        const it = items[i]; if (it.s > s + VIEW - 10) break; if (it.s < s - 32) continue; if (!marked && it.s > s + 62) { marked = true; for (const p of Object.values(items_)) p.mark(); }
        const y = seat(it), z = -it.s;
        if (it.t === 'ramp') { const q = tidy && it.s < s + 26 && it.s + it.len > s - 22 ? 1 - tidy : 1, n = it.mega ? 'mega' : it.board ? 'board2' : 'kick', b = track.height(it.s) + track.across(it.s, it.x); if (q > 0) { item(n).add(place(it.x, b, z, 0, 0, 0, 1, q, 1)); item(n + '_', it.mega ? lights(24, 7, 4.2) : lights(12, 3.2, 2.3), hot[it.mega ? 'mega' : 'kick']).add(M); } continue; }
        if (it.t === 'pad') { item('padbase').add(place(it.x, y + 0.01, z, it.rx, 0, it.rz, 0.96, 1, 0.96)); item('pad_', lights(5.9, 0, 1.75, true), hot.pad).add(M); continue; }
        if (it.flat) { item(shape(it)).add(place(it.x, y + 0.01, z, it.rx, facing(it), it.rz, 1.28, 0.075, 1.28)); continue; } if (it.gone || it.t === 'door' || it.t === 'mud' || it.t === 'oil') continue; let q = tidy && it.s > s - 17 && it.s < s + 27 ? 1 - tidy : 1; if (it.s < s && (it.t === 'coin' || it.t === 'big' || it.t === 'fuel' || it.t === 'rkt')) q *= clamp((it.s - s + 4.6) / 2.6, 0, 1); if (q <= 0) continue;
        switch (it.t) {
          case 'coin': item('coin').add(place(it.x, (it.y || y + 0.95) + Math.sin(t * 3 + it.s * 0.3) * 0.08, z, 0, t * 3.4 + it.s * 0.16 + it.x, 0, 0.95 * q)); break;
          case 'big': item('bigcoin').add(place(it.x, (it.y || y + 0.95) + 0.3, z, 0, t * 2.6, 0, 1.1 * q)); break;
          case 'fuel': item('fuelcan').add(place(it.x, y + 1.25 + Math.sin(t * 3) * 0.12, z, 0, t * 2, 0.12, 1.55 * q)); halo.add(M.compose(P.set(it.x, y + 1.25, z), cam.quaternion, S.setScalar(4.2 * q))); break;
          case 'rkt': item('spare').add(place(it.x, y + 1.5 + Math.sin(t * 3) * 0.15, z, 0.35, t * 2, 0, 1.2 * q)); halo.add(M.compose(P.set(it.x, y + 1.5, z), cam.quaternion, S.setScalar(4.6 * q))); break;
          default: { const n = shape(it); item(n).add(place(it.x, y - (it.room === HOUSE ? 0 : 0.04), z, it.rx, facing(it), it.rz, q)); if (house && indoors) house.label(n, M, item); }
        }
      }
      if (!marked) for (const p of Object.values(items_)) p.mark();
      for (let i = bits.length - 1; i >= 0; i--) {                       // things he has sent flying
        const b = bits[i]; b.t += dt; b.vy -= 24 * b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.s += b.vs * dt; b.a += b.w * dt; if (b.t > b.life) { bits.splice(i, 1); continue; }
        const fl = land(b.s, clamp(b.x, -30, 30)) + b.r; if (b.y < fl && b.vy < 0) { b.y = fl; b.vy *= -b.up; b.vs *= b.drag; b.vx *= b.drag; b.w *= b.drag; }
        const k = b.k * (b.t > b.life - 0.4 ? (b.life - b.t) / 0.4 : 1); item(b.model, b.model === 'tyre' ? tyre : undefined).add(place(b.x, b.y, -b.s, b.a * b.ax, b.ry + b.a * b.ay, b.a * b.az, k));
      }
      for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt / 0.2; if (p.t >= 1) { pops.splice(i, 1); continue; } const e = p.t * p.t; item(p.big ? 'bigcoin' : 'coin').add(place(lerp(p.x, run.x, e), lerp(p.y, run.y + 0.9, e) + Math.sin(p.t * 3.14) * 1.1, -lerp(p.s, run.s, e), 0, p.t * 14, 0, 0.95 * (1 - e * 0.7))); }
      for (const p of Object.values(items_)) p.end(); halo.end();
    }
    const bit = (o) => { if (bits.length > 90) bits.shift(); bits.push(Object.assign({ t: 0, life: 3, a: 0, ry: 0, w: 5, ax: 1, ay: 0.3, az: 0, k: 1, r: 0.1, up: 0.4, drag: 0.7, g: 1 }, o)); };

    /* ----- moving from one place's light to the next ----- */
    const cB = new T.Color(), mixC = (c, a, b, k) => c.set(a).lerp(cB.set(b), k), mixR = (v, a, b, k) => v.copy(LS.raw(a)).lerp(LS.raw(b), k); let mood = -1;
    function light(s) {
      let r = track.slotAt(Math.max(0, s)), k = 0; const next = rooms[r + 1]; if (next && s > next.start - 70) k = 0.5 * ease(next.start - 70, next.start, s); else if (r && s < rooms[r].start + 70) { r--; k = 0.5 + 0.5 * ease(rooms[r + 1].start, rooms[r + 1].start + 70, s); }
      const m = r + k; if (Math.abs(m - mood) < 1e-4) return; mood = m; const A = looks[rooms[r].room], B = looks[rooms[Math.min(rooms.length - 1, r + (k > 0 ? 1 : 0))].room];
      mixC(sun.color, A.sun, B.sun, k); sun.intensity = lerp(A.sunI, B.sunI, k); mixC(hemi.color, A.sky, B.sky, k); mixC(hemi.groundColor, A.gnd, B.gnd, k); hemi.intensity = lerp(A.amb, B.amb, k); mixC(scene.fog.color, A.fog, B.fog, k); mixC(U.uRim.value, A.rim, B.rim, k); mixC(U.uDust.value, A.dust, B.dust, k); mixC(U.uMud.value, A.mud, B.mud, k);
      mixR(U.uHaze.value, A.haze, B.haze, k); U.uFog.value = lerp(A.fogK, B.fogK, k); mixR(skyU.uTop.value, A.top, B.top, k); mixR(skyU.uMid.value, A.mid, B.mid, k); mixR(skyU.uFogC.value, A.fog, B.fog, k); skyU.uCloud.value = lerp(A.cloud || 0, B.cloud || 0, k); skyU.uStar.value = lerp(A.star || 0, B.star || 0, k); skyU.uLA.value = skyline(A.line); skyU.uLB.value = skyline(B.line); skyU.uLK.value = k;
      const e = k > 0.5 ? B : A; scene.environment = envs[e.env]; scene.environmentIntensity = e.envI * (A.env === B.env ? 1 : 0.3 + 0.7 * Math.abs(k * 2 - 1));
    }

    /* ----- a sheet strung across the road at his best, a rag on a pole at his last, and one where he stops ----- */
    const steel = LS.toy(false), pipe = (r, h) => { const m = new T.Mesh(LS.simple(new T.CylinderGeometry(r, r * 1.1, h, 10), '#6E5038', 0.85, 0.2, 0, 0.2), steel); m.castShadow = true; return m; };
    const cloth = (w, h, cw, ch) => { const c = LS.canvas(cw, ch, () => {}), geo = new T.PlaneGeometry(w, h, 16, 4), side = (map, s) => new T.Mesh(geo, LS.bend(new T.MeshStandardMaterial({ map, side: s, roughness: 0.95, alphaTest: 0.5 }), 'plain')), front = LS.tex(c, { clamp: true }), rear = front.clone(); rear.wrapS = T.RepeatWrapping; rear.repeat.x = -1; rear.offset.x = 1;      // printed on both sides, so it reads properly from behind too
      const m = side(front, T.FrontSide); m.add(side(rear, T.BackSide)); m.castShadow = true; m.userData.c = c; m.userData.maps = [front, rear]; m.frustumCulled = false; return m; };
    const wave = (m, amp, t, pin) => { const p = m.geometry.attributes.position, w = m.geometry.parameters.width, h = m.geometry.parameters.height; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5, v = 0.5 - p.getY(i) / h; p.setZ(i, (Math.sin(u * 7 - t * 7) + 0.4 * Math.sin(u * 17 - t * 11 + v * 2)) * amp * (pin ? u : Math.sin(u * 3.14) * (0.3 + 0.7 * v))); } p.needsUpdate = true; m.geometry.computeVertexNormals(); };
    const best = new T.Group(), last = new T.Group(), stop = new T.Group();
    for (const x of [-9.3, 9.3]) { const p = pipe(0.10, 9.6); p.position.set(x, 4.4, 0); best.add(p); } { const p = pipe(0.045, 18.6); p.rotation.z = Math.PI / 2; p.position.y = 8.8; best.add(p); }
    best.userData.f = cloth(13, 2.7, 1024, 212); best.userData.f.position.y = 7.42; best.add(best.userData.f);
    for (const [g, col, H] of [[last, '#B9AE94', 4.6], [stop, '#A5291C', 4.4]]) { const p = pipe(0.055, H); p.position.y = H / 2; const f = cloth(3.1, 1.65, 384, 204); f.position.set(1.62, H - 0.9, 0); g.userData.f = f; g.userData.col = col; g.add(p, f); }
    for (const g of [best, last, stop]) { g.visible = false; g.traverse((m) => { m.frustumCulled = false; }); scene.add(g); }
    function write(g, text, banner) {
      const c = g.userData.f.userData.c, x = c.getContext('2d'), W = c.width, H = c.height, R = rng(text.length * 7 + 3); x.globalAlpha = 1; x.clearRect(0, 0, W, H); x.fillStyle = banner ? '#CFC3A6' : g.userData.col; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { const px = R() * W, py = R() * H, r = 20 + R() * 90, q = x.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, `rgba(70,46,24,${0.08 + R() * 0.16})`); q.addColorStop(1, 'rgba(70,46,24,0)'); x.fillStyle = q; x.fillRect(0, 0, W, H); }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${banner ? 150 : 104}px Stencil, sans-serif`; x.fillStyle = banner ? '#8E1F14' : g === stop ? '#F1E7CF' : '#241C14'; x.fillText(text, W / 2, H / 2 + 8, W * (banner ? 0.86 : 0.9));
      if (banner) for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(142,31,20,.75)'; const px = W * (0.12 + R() * 0.76); x.fillRect(px, H * 0.72, 3 + R() * 3, R() * H * 0.26); }
      x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 40; i++) { const px = (i / 40) * W, d = 3 + R() * R() * 26; x.beginPath(); x.moveTo(px, H); x.lineTo(px + 9, H - d); x.lineTo(px + 20, H); x.fill(); } if (!banner) for (let i = 0; i < 10; i++) { const py = (i / 10) * H, d = 4 + R() * 26; x.beginPath(); x.moveTo(W, py); x.lineTo(W - d, py + 9); x.lineTo(W, py + 20); x.fill(); } x.globalCompositeOperation = 'source-over';
      for (const m of g.userData.f.userData.maps) m.needsUpdate = true;
    }

    /* ----- the way into the next place: a scaffold with its name on a sheet of tin ----- */
    const gates = {};
    function gate(r) {
      if (gates[r]) return gates[r]; const g = new T.Group(), f = new T.Mesh(LS.model('gantry'), steel); f.castShadow = f.receiveShadow = true; g.add(f);
      const cv = LS.canvas(1024, 200, (x, W, H) => { const R = rng(r * 9); x.fillStyle = '#3B3A34'; x.fillRect(0, 0, W, H); for (let i = 0; i < 15; i++) { x.fillStyle = i % 2 ? '#C9971F' : '#1E1B17'; x.beginPath(); x.moveTo(i * 74 - 30, H); x.lineTo(i * 74 + 44, H); x.lineTo(i * 74 + 64, H - 24); x.lineTo(i * 74 - 10, H - 24); x.fill(); } for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${R() < 0.6 ? '122,62,28' : '20,16,12'},${R() * 0.35})`; x.beginPath(); x.ellipse(R() * W, R() * H, 4 + R() * 46, 3 + R() * 16, 0, 0, 7); x.fill(); } x.font = '116px Stencil, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#EADFC2'; x.fillText(ROOMS[rooms[r].room].name.toUpperCase(), W / 2, H * 0.47, W * 0.92); });
      const sign = new T.Mesh(new T.BoxGeometry(14, 2.7, 0.08), LS.bend(new T.MeshStandardMaterial({ map: LS.tex(cv, { clamp: true }), roughness: 0.7, metalness: 0.2 }), 'plain')); sign.position.set(0, 7.5, 0.75); sign.rotation.z = 0.018; sign.castShadow = true; g.add(sign);
      for (const x of [-6, 6]) { const c = pipe(0.02, 1.4); c.position.set(x, 9.2, 0.7); g.add(c); }
      const s = rooms[r].start; g.position.set(0, track.height(s) + 1.1, -s); g.traverse((m) => { m.frustumCulled = false; }); scene.add(g); return (gates[r] = g);
    }

    /* ----- the finish: a chequered sheet across the road, and the line itself in whitewash ----- */
    const fin = new T.Group(), chq = (x, W, H, n, m, a, b) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect((i * W) / n, (j * H) / m, W / n + 1, H / m + 1); } };
    fin.userData.f = cloth(15.4, 3.1, 1024, 206); fin.userData.f.position.y = -1.55; const hinge = new T.Group(); hinge.position.y = 10.75; hinge.add(fin.userData.f); fin.add(hinge); fin.userData.legs = []; fin.userData.gust = fin.userData.up = 0;
    for (const x of [-9.4, 9.4]) { const q = pipe(0.13, 12.2); q.position.set(x, 5.3, 0); fin.add(q); fin.userData.legs.push(q); } { const q = pipe(0.055, 18.8); q.rotation.z = Math.PI / 2; q.position.y = 10.85; fin.add(q); fin.userData.legs.push(q); }
    { const c = fin.userData.f.userData.c, x = c.getContext('2d'), W = c.width, H = c.height, R = rng(77); x.fillStyle = '#D8CDB0'; x.fillRect(0, 0, W, H); chq(x, W, 58, 30, 2, '#D8CDB0', '#1B1813'); x.save(); x.translate(0, H - 58); chq(x, W, 58, 30, 2, '#1B1813', '#D8CDB0'); x.restore();
      x.font = '92px Stencil, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#A5291C'; x.fillText('FINISH', W / 2, H / 2 + 5); for (let i = 0; i < 34; i++) { const px = R() * W, py = R() * H, r = 16 + R() * 80, q = x.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, `rgba(74,48,24,${0.08 + R() * 0.2})`); q.addColorStop(1, 'rgba(74,48,24,0)'); x.fillStyle = q; x.fillRect(0, 0, W, H); }
      x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 46; i++) { const px = (i / 46) * W, d = 2 + R() * R() * 24; x.beginPath(); x.moveTo(px, H); x.lineTo(px + 9, H - d); x.lineTo(px + 20, H); x.fill(); } for (const m of fin.userData.f.userData.maps) m.needsUpdate = true; }
    const LN = 30, lg = new T.BufferGeometry(), ln = (LN + 1) * 4; for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) lg.setAttribute(k, new T.BufferAttribute(new Float32Array(ln * n), n)); { const ix = []; for (let r = 0; r < 3; r++) for (let i = 0; i < LN; i++) { const a = r * (LN + 1) + i; ix.push(a, a + 1, a + LN + 2, a, a + LN + 2, a + LN + 1); } lg.setIndex(ix); }
    const lineTex = LS.tex(LS.canvas(1024, 128, (x, W, H) => { chq(x, W, H, 24, 3, 'rgba(232,224,204,.95)', 'rgba(24,20,15,.88)'); worn(x, W, H, 420, 12); }), { clamp: true }), line = new T.Mesh(lg, LS.bend(new T.MeshStandardMaterial({ map: lineTex, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 'plain')); line.receiveShadow = true; line.frustumCulled = false; line.renderOrder = 1; scene.add(line);
    fin.visible = line.visible = false; fin.traverse((m) => { m.frustumCulled = false; }); scene.add(fin);
    function setFinish() {
      const g = track.goal; fin.visible = line.visible = g > 0; if (!g) return; const w = indoors ? 15 : RIM + 0.4, a = lg.attributes;
      for (let r = 0; r < 4; r++) for (let i = 0; i <= LN; i++) { const x = ((i / LN) * 2 - 1) * w, q = g - 1.5 + r, n = r * (LN + 1) + i; a.position.setXYZ(n, x, track.ground(q, x) + 0.045, -q); a.normal.setXYZ(n, 0, 1, 0); a.uv.setXY(n, i / LN, r / 3); } for (const k in a) a[k].needsUpdate = true; lg.computeVertexNormals();
      fin.position.set(0, track.height(g), -g); for (const m of fin.userData.legs) m.visible = !indoors; fin.userData.gust = fin.userData.up = 0;
    }

    const api = {
      sun, hemi, dir, envs, LOOK, itemMat, propMat, goldMat, land, get looks() { return looks; }, get track() { return track; },
      set(tr, sd, marks) {
        track = tr; seed = sd; vis = 0; k0 = null; bits = []; pops = []; flats = []; mood = -1; track.ensure(VIEW + 100); for (const k in gates) { scene.remove(gates[k]); delete gates[k]; }
        rooms = tr.rooms; looks = lookFor(tr.map); indoors = tr.map.id === 'kitchen'; LS.setWay(tr); U.uPane.value = indoors ? 1 : 0; if (U.uMuddy) U.uMuddy.value = indoors ? 0.2 : 1; if (indoors && !house) house = LS.Kitchen(scene, { low, item: itemMat }); if (house) house.show(indoors); setFinish();
        for (const [g, v] of [[best, marks.best], [last, marks.last]]) { g.visible = v > 5; if (g.visible) { track.ensure(v + 40); write(g, g === best ? `BEST  ${v.toLocaleString('en-GB')} m` : v.toLocaleString('en-GB') + ' m', g === best); g.position.set(g === best ? 0 : 7.6, g === best ? track.height(v) : land(v, 7.6) - 0.1, -v); } }
        if (marks.last && marks.best && marks.best - marks.last < 6) last.visible = false; stop.visible = false; for (const c of chunks) c.k = null; void seed;
      },
      clear(v) { clear = v; }, gust() { fin.userData.gust = 1; }, get indoors() { return indoors; }, flagSize(k) { stop.scale.setScalar(k); },
      // Is there a post or a board between these two spots? The results camera goes round the other side if so.
      blocked(s0, x0, s1, x1) { const L = (s1 - s0) ** 2 + (x1 - x0) ** 2, near = (s, x) => { const u = clamp(((s - s0) * (s1 - s0) + (x - x0) * (x1 - x0)) / L, 0.12, 1.12); return Math.hypot(s0 + (s1 - s0) * u - s, x0 + (x1 - x0) * u - x) < 2.6; }; return boards.some(([s, x]) => near(s, x)) || (fin.visible && !indoors && [-9.4, 9.4].some((x) => near(track.goal, x))); },
      stopFlag(s, x, k, left) {              // planted right beside the car, and it turns to face whoever is looking
        write(stop, Math.floor(s).toLocaleString('en-GB') + ' m'); const px = x + (left ? 3.4 : 2.4), base = land(s + 1.6, px) - 0.1; stop.position.set(px, base - 6, -(s + 1.6)); stop.scale.setScalar(k || 1); stop.userData.y = base; stop.userData.v = 34; stop.visible = true; if (last.visible && Math.abs(last.position.z + s) < 5) last.visible = false; },
      grab(it) { pops.push({ x: it.x, y: it.y || 1.5, s: it.s, t: 0, big: it.t === 'big' }); },
      knock(it, run, hard) {
        const a = it.x >= run.x ? 1 : -1, v = run.v, R = Math.random, g = ROOMS[run.room].g, y = it.gy || 0;
        if (it.model === 'crate') { for (let i = 0; i < 11; i++) bit({ model: 'splint', x: it.x + (R() - 0.5), y: y + 0.2 + R(), s: it.s + R() - 0.5, vx: (R() - 0.35) * a * 11, vy: 3 + R() * 9, vs: v * (0.45 + R() * 0.6), w: (R() - 0.5) * 26, ry: R() * 6, ax: R(), az: R() - 0.5, r: 0.04, drag: 0.55, k: 0.8 + R() * 0.7, g }); return; }
        if (it.room === HOUSE) { house.smash(it, run, bit, a, v, y, g); return; }
        if (it.model === 'castle') return;                                  // sand: main.js throws a cloud of it
        if (it.model === 'tyres') { for (let i = 0; i < 5; i++) bit({ model: 'tyre', x: it.x + (R() - 0.5) * 0.7, y: y + 0.3 + i * 0.36, s: it.s, vx: a * (2 + R() * 9), vy: 4 + R() * 6, vs: v * (0.25 + R() * 0.5), w: 4 + R() * 9, ry: R() * 6, ax: R() < 0.6 ? 1 : 0.2, r: 0.25, up: 0.55, drag: 0.8, life: 4, g }); return; }
        if (it.model === 'bricks' || it.model === 'block') for (let i = 0; i < 7; i++) bit({ model: 'rock2', x: it.x + R() - 0.5, y: y + 0.4, s: it.s, vx: (R() - 0.3) * a * 10, vy: 3 + R() * 7, vs: v * (0.3 + R() * 0.6), w: 9, k: 0.10 + R() * 0.14, r: 0.05, drag: 0.5, g });
        const big = it.hl > 2 || hard; bit({ model: it.model, x: it.x, y, s: it.s + 0.4, ry: (it.turn - 0.5) * (it.hl > 2 ? 0.5 : 1.8), vx: a * (big ? 6 + R() * 3 : 4 + R() * 7), vy: big ? 3.4 + R() * 1.6 : 7 + R() * 6, vs: v * (big ? 0.35 : 0.8) + 2, w: big ? 1.2 + R() * 1.6 : 5 + R() * 9, ax: big ? 0.25 : 1, ay: big ? a * 1.3 : 0.4, az: big ? -a * 0.25 : a, r: 0, up: big ? 0.18 : 0.42, drag: big ? 0.5 : 0.7, life: 3.4, g });
      },
      update(run, dt, cam) {
        const s = run.s, t = U.uTime.value; track.ensure(s + VIEW + 80); const a = Math.floor((s - BACK) / CH), b = Math.floor((s + VIEW) / CH);
        if (indoors) { if (k0 === null) { k0 = 0; for (const c of chunks) { c.k = null; c.m.visible = false; } for (const p of Object.values(props)) { p.begin(); p.end(); } shade.begin(); shade.end(); boards.length = 0; paintBoards(); pourAll(s); } if (Math.abs(s - poured) > 20) { poured = s; pourAll(s); } house.update(run, dt, cam); }
        else if (a !== k0) {
          k0 = a; while (chunks.length < b - a + 2) chunks.push(newChunk()); for (const c of chunks) if (c.k !== null && (c.k < a || c.k > b + 1)) c.k = null;
          for (let k = a; k <= b + 1; k++) if (!chunks.some((c) => c.k === k)) fillChunk(chunks.find((c) => c.k === null), k); for (const c of chunks) c.m.visible = c.k !== null;
          const all = () => Object.values(props); for (const p of all()) p.begin(); shade.begin(); boards.length = 0; const n0 = a + 1, n1 = a + 5;         // the near pieces first: only those throw shadows
          for (let k = n0; k <= n1; k++) dress(k); for (const p of all()) p.mark(); for (let k = a; k <= b + 1; k++) if (k < n0 || k > n1) dress(k); for (const p of all()) p.end(); shade.end(); paintBoards(); pourAll(s);
        }
        for (let r = 1; r < rooms.length; r++) { const d = rooms[r].start - s, on = d < VIEW && d > -BACK; if (on) gate(r).visible = true; else if (gates[r]) gates[r].visible = false; }
        const bi = rooms.findIndex((q) => q.room === 2), B = bi < 0 ? Infinity : bi ? rooms[bi].start : -Infinity, B1 = bi >= 0 && rooms[bi + 1] ? rooms[bi + 1].start : Infinity; sea.visible = s > B - VIEW && s < B1 + BACK; if (sea.visible) sea.position.set(-238, -7.4, -Math.round(s / 5) * 5 - 130);
        light(s); sky.position.copy(cam.position); skyU.uTurn.value = Math.atan(track.curveSlope(s)) / 6.2832; U.uSunV.value.copy(dir).transformDirection(cam.matrixWorldInverse);
        const cz = -s - 12, gy = track.height(s); sun.target.position.set(0, gy * 0.8, cz); sun.position.copy(sun.target.position).addScaledVector(dir, 90);
        if (fin.visible && Math.abs(track.goal - s) < VIEW) { const G = fin.userData; G.gust = Math.max(0, G.gust - dt * 0.36); G.up += ((G.gust > 0.04 ? 1 : 0.1) - G.up) * (1 - Math.exp(-dt * (G.gust > 0.04 ? 10 : 1.3))); hinge.rotation.x = G.up * 1.62; wave(G.f, 0.26 + G.gust * 0.5, t * (1 + G.gust * 0.4)); } if (best.visible) wave(best.userData.f, 0.30, t); if (last.visible) wave(last.userData.f, 0.26, t, true);
        if (stop.visible) { wave(stop.userData.f, 0.26, t, true); stop.rotation.y = Math.atan2(cam.position.x - stop.position.x, cam.position.z - stop.position.z) - 0.12; if (stop.position.y < stop.userData.y || stop.userData.v > 0) { stop.userData.v -= 70 * dt; stop.position.y += stop.userData.v * dt; if (stop.position.y < stop.userData.y && stop.userData.v < 0) { stop.position.y = stop.userData.y; stop.userData.v = 0; } } }
        drawItems(run, dt, cam);
      },
      warm(r) { if (r === HOUSE) { if (LS.homeReady) for (const m of ['cube', 'can', 'bottle', 'mug', 'pud', 'globe', 'cracker', 'bauble', 'gonk1', 'sprout']) LS.model(m); return; } const n = [['shed', 'tin1', 'tin2', 'stack1', 'stack2', 'box1', 'box2', 'box3', 'heap1', 'heap2', 'hulk1', 'hulk2', 'tyrepile', 'tree1', 'tree2', 'pole', 'mast', 'crane', 'weeds', 'board', 'kick', 'mega', 'padbase', 'coin', 'bigcoin', 'splint', 'fuelcan', 'spare', 'gantry'], ['cliff1', 'cliff2', 'rock1', 'rock2', 'rock3'], ['groyne', 'ribs'], ['moonrock', 'crystal', 'spire', 'lander']][r]; for (const m of [...n, ...ROOMS[r].heavy.map((h) => h[0]), ...ROOMS[r].light.map((h) => h[0])]) LS.model(m); skyline(LOOK[r].line); },
      shadowSize(n) { sun.castShadow = n > 0; if (n) { sun.shadow.mapSize.set(n, n); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } },
    };
    return api;
  };
})();
