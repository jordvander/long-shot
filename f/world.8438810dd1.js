/* Long Shot 2: the place he drives through. The dirt, the scrap beside it, and everything lying in the road. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, { ROOMS, FLAT, RIM, HOUSE, GARDEN, BEDS, HOME, clamp, lerp, ease, rng, rise } = Sim;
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
      dust: '#C9B99E', mud: '#5A3418', tint: [1, 1, 1], sat: 1, grass: 0, wet: 0, fogK: 0.0013, line: 'garden' },
    { fog: '#B9C4C8', haze: '#FFE6C8', top: '#7593B2', mid: '#BFCBD2', cloud: 0.6, sun: '#FFE0B4', sunI: 4.5, sky: '#C6D6E8', gnd: '#6F7468', amb: 1.4, env: 'beach', envI: 0.6, rim: '#E8F0FF',
      dust: '#C6D0D6', mud: '#3A2F25', tint: [1, 1, 1], sat: 1, grass: 0, wet: 0, fogK: 0.0046, line: 'garden', pale: 0.62 },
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
  function lookFor(map) { if (map.id !== 'level') return LOOK; const r = map.rooms[0].room, first = Sim.LEVELS[map.n - 1], w = first ? FORECAST[r][(map.n - 1) % 3] : LATER[r][(map.n - 13) % 3], L = LOOK.slice(); if (w) L[r] = Object.assign({}, LOOK[r], WEATHER[w]); return L; }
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
  const lay = (x, y, z, rx, ry, rz, sx, sy, sz) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz)), place = (x, y, z, rx, ry, rz, sx, sy, sz) => LS.fold(lay(x, y, z, rx, ry, rz, sx, sy, sz), -z);      // place: swung round with the room, for things that are set down afresh every picture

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
      const R = rng({ yard: 4, quarry: 9, beach: 14, moon: 21, garden: 33, cheese: 41 }[kind]), bas = H * 0.72; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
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
      } else if (kind === 'garden') {
        // the backs of other people's houses, with bare trees and washing-line posts in front
        const roof = (a, w, h, col, seed) => { const q = rng(seed), y = bas + 4 - h, e = h * 0.40; x.fillStyle = col; x.fillRect(a, y, w, H); x.beginPath(); x.moveTo(a - 2, y + 1); x.lineTo(a + w * 0.16, y - e); x.lineTo(a + w * 0.84, y - e); x.lineTo(a + w + 2, y + 1); x.fill(); for (const u of [0.2, 0.74]) if (q() < 0.8) { const c = a + w * u; x.fillRect(c, y - e - 11, w * 0.10, 15); for (let i = 0; i < 2; i++) x.fillRect(c + i * w * 0.055, y - e - 15, w * 0.035, 5); } if (q() < 0.6) { const c = a + w * (0.3 + q() * 0.4); x.fillRect(c, y - e - 16, 0.8, 17); x.fillRect(c - 5, y - e - 15, 11, 0.9); x.fillRect(c - 3.5, y - e - 12, 8, 0.9); } };
        const bare = (a, h, col) => { const go = (px, py, an, l, w) => { if (l < 4) return; const ex = px + Math.sin(an) * l * 0.5, ey = py - Math.cos(an) * l; x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(ex, ey); x.stroke(); for (let i = 0; i < 3; i++) go(ex, ey, an + (R() - 0.5) * 1.5, l * (0.58 + R() * 0.2), Math.max(0.5, w * 0.62)); }; go(a, bas + 10, (R() - 0.5) * 0.2, h * 0.34, 2.6); };
        wavy('#a00', bas - 4, 20, 3, 4); for (let i = 0; i < 40; i++) roof(i * 52 + R() * 8, 40 + R() * 12, 34 + R() * 10, '#a00', 60 + i); for (let i = 0; i < 26; i++) roof(i * 80 + R() * 22, 52 + R() * 16, 46 + R() * 16, G, 7 + i); for (let i = 0; i < 46; i++) bare(R() * W, 60 + R() * 56, R() < 0.35 ? '#a00' : G); wavy(G, bas + 14, 10, 6, 3);
      } else if (kind === 'quarry') {
        wavy('#a00', bas - 30, 62, 2, 26); wavy(G, bas + 6, 44, 3, 18); for (const a of [330, 1160, 1750]) { line(a, bas, a + 130, bas - 86, 7); for (let i = 1; i < 5; i++) line(a + i * 27, bas + 8, a + i * 27, bas - i * 17, 3); box(a + 122, bas - 76, 22, 24 - 90); x.fillStyle = G; x.beginPath(); x.moveTo(a + 90, bas + 8); x.lineTo(a + 146, bas - 44); x.lineTo(a + 208, bas + 8); x.fill(); }
      } else if (kind === 'beach') {
        x.fillStyle = '#a00'; x.fillRect(0, bas + 2, W, H);      // the sea's edge, then the cliffs coming in from the right
        for (const [col, h, w] of [['#a00', 66, 0.52], [G, 48, 0.60]]) { x.fillStyle = col; x.beginPath(); x.moveTo(W * w, H); for (let i = W * w; i <= W; i += 14) { const u = (i / W - w) / (1 - w); x.lineTo(i, bas + 4 - h * Math.min(1, u * 5) * (0.72 + R() * 0.28) * Math.min(1, (1 - u) * 6)); } x.lineTo(W, H); x.fill(); }
        box(430, bas + 3, 64, 7 - 90); box(474, bas - 4, 14, 9 - 90); line(446, bas - 4, 446, bas - 18, 1.6);
      } else if (kind === 'cheese') LS.farLine(x, W, H, bas, wavy, R); else { wavy('#a00', bas - 10, 58, 3, 9); wavy(G, bas + 12, 34, 5, 7); }
    });
    const t = LS.tex(c, { data: true, aniso: 1 }); t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return (lines[kind] = t);
  }

  LS.World = function (scene, o) {
    const low = o.low, envs = LS.makeEnvs(o.renderer), U = LS.U, pics = LS.pics;

    /* ----- light ----- */
    const sun = new T.DirectionalLight('#fff', 3), hemi = new T.HemisphereLight('#fff', '#888', 1), dir = LS.dir;
    sun.castShadow = true; sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 30, bottom: -22, near: 10, far: 170 });
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.5; scene.add(sun, sun.target, hemi); let looks = LOOK, rooms = Sim.ROAD.rooms, indoors = false, inn = false; const homes = []; scene.fog = new T.Fog('#fff', 70, VIEW - 8);

    /* ----- sky ----- */
    const skyU = { uTop: { value: LS.raw('#fff') }, uMid: { value: LS.raw('#fff') }, uFogC: { value: LS.raw('#fff') }, uHaze: U.uHaze, uCloud: { value: 0 }, uStar: { value: 0 }, uTime: U.uTime, uSun: { value: LS.sunAt }, uTurn: { value: 0 }, uPale: { value: 0 }, uAir2: U.uAir2, uLA: { value: skyline('yard') }, uLB: { value: skyline('yard') }, uLK: { value: 0 }, uNoise: U.uNoise };
    const sky = new T.Mesh(new T.SphereGeometry(600, 32, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: skyU,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uTop, uMid, uFogC, uHaze, uSun; uniform float uCloud, uStar, uTime, uTurn, uLK, uPale; uniform vec4 uAir2; uniform sampler2D uLA, uLB, uNoise;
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
          vec3 far_ = mix(hor, uTop * 0.55, 0.30 * (1.0 - uPale)), near_ = mix(hor, uTop * 0.28, 0.50 * (1.0 - uPale));
          c = mix(c, far_, smoothstep(0.2, 0.55, L.r) * on); c = mix(c, near_, smoothstep(0.3, 0.7, L.g) * on * smoothstep(-0.08, -0.02, h) * (0.42 + 0.58 * smoothstep(-0.01, 0.055, h))); c = mix(c, hor, smoothstep(-0.015, -0.085, h));
          c += vec3(1.0, 0.86, 0.62) * (pow(su, 220.0) * 0.9 + pow(su, 22.0) * 0.20) * (1.0 - uStar * 0.6);
          if (uAir2.y > 0.0 && su > 0.0) {      // beams, turning slowly, and the air lit up round the sun
            vec3 e1 = normalize(cross(uSun, vec3(0.0, 1.0, 0.0))), e2 = cross(e1, uSun); float an = atan(dot(d, e2), dot(d, e1)), b = n2(vec2(an * 9.0, uTime * 0.35 + 7.0)) * 0.6 + n2(vec2(an * 23.0 + 11.0, uTime * 0.6)) * 0.4;
            vec3 lt = mix(uHaze, vec3(1.0, 0.90, 0.72), 0.4) * uAir2.y * (pow(su, 9.0) * 0.34 * smoothstep(0.30, 0.75, b) + pow(su, 5.0) * 0.12 + pow(su, 700.0)) * (1.0 - uStar * 0.8); c = min(c, vec3(1.0, 0.95, 0.84)); c += lt * max(vec3(0.0), vec3(1.0, 0.95, 0.84) - c);      /* towards a warm white, never yellow */
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

    /* ----- the glare of the sun over whatever stands in front of it. One soft square, drawn last ----- */
    const glare = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, blending: T.CustomBlending, blendSrc: T.OneMinusDstColorFactor, blendDst: T.OneFactor, uniforms: { uSun: { value: LS.sunAt }, uHaze: U.uHaze, uAir2: U.uAir2, uSize: { value: new T.Vector2(1, 1) } },
      vertexShader: 'uniform vec3 uSun; uniform vec2 uSize; uniform vec4 uAir2; varying vec2 vQ; varying float vK; void main(){ vQ = position.xy; vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * uSun * 100.0, 1.0); vec2 at = c.xy / max(0.001, c.w); vK = uAir2.y * step(0.001, c.w) * (1.0 - smoothstep(1.0, 1.9, max(abs(at.x), abs(at.y)))); gl_Position = vK > 0.0 ? vec4(at + position.xy * uSize, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }',
      fragmentShader: 'uniform vec3 uHaze; varying vec2 vQ; varying float vK; void main(){ float r = 1.0 - min(1.0, length(vQ)); gl_FragColor = vec4(mix(uHaze, vec3(1.0, 0.92, 0.76), r) * (r * r * r * 0.42 + r * 0.05) * vK, 1.0); }' })); glare.frustumCulled = false; glare.renderOrder = 9; glare.visible = false; scene.add(glare);

    /* ----- the lie of the land beside the road. The road itself comes from the rules, so what he sees is what he drives on ----- */
    let seed = 1, track = null, wide = 0, cheesy = false, far = null, posts = Sim.ROAD.rooms;      // cheesy: he is on his own moon, and far.js knows what it looks like. posts: where the name boards stand. wide: how much further out everything beside the road stands. Only a race has a wide road
    // How much of each place there is at s: they run into each other over sixty metres.
    const slotShare = (s, i) => { const a = i ? ease(rooms[i].start - 30, rooms[i].start + 30, s) : 1, n = rooms[i + 1]; return a * (n ? 1 - ease(n.start - 30, n.start + 30, s) : 1); };
    const share = (s, r) => { for (let i = 0; i < rooms.length; i++) if (rooms[i].room === r) return slotShare(s, i); return 0; };
    const calmed = (s) => (track.height(s - 40) + track.height(s - 20) + track.height(s) + track.height(s + 20) + track.height(s + 40)) / 5;
    function row(s) { return { s, h: track.height(s), c: calmed(s), w: [0, 1, 2, 3].map((r) => share(s, r)) }; }
    function landAt(q, x) {
      if (cheesy) return far.land(q, x); if (indoors) return q.s >= DOOR && !inn ? lawnAt(q, x) : house ? house.land(q.s, x) : q.h; const rim = RIM + wide, out = Math.abs(x), g = q.h + track.across(q.s, out > rim ? Math.sign(x) * rim : x); if (out <= rim) return g; const a = out - wide;
      const s = q.s, sd = x > 0 ? 40 : 0, near = ease(RIM, RIM + 3.5, a), k = ease(RIM, 34, a), lumps = (n2(s * 0.055, x * 0.07 + sd) - 0.5) * 3.4 * ease(RIM, 20, a) + (n2(s * 0.23, x * 0.25) - 0.5) * 0.9 * near;
      const base = lerp(g, q.c + ACROSS, k); let y = 0;
      if (q.w[0]) y += q.w[0] * (base - 0.8 * near + lumps);
      if (q.w[1]) y += q.w[1] * (base - 0.5 * near + lumps + 11 * ease(30, 44, a) + 7 * ease(50, 72, a));
      if (q.w[2]) y += q.w[2] * (x < 0 ? lerp(base - 0.6 * near + lumps * 0.4, -5.4 - Math.max(0, a - 28) * 0.14, ease(RIM, 30, a)) : base + lumps * 1.2 + 5 * ease(26, 50, a));
      if (q.w[3]) y += q.w[3] * (base + lumps * 1.5 + (n2(s * 0.021 + 7, x * 0.026) - 0.42) * 13 * ease(18, 60, a));
      return y;
    }
    const land = (s, x) => landAt(row(s), x);

    /* ----- the garden, on the kitchen map: slabs, then lawn, a frozen pond, a dug bed and lawn again. All of it is worked out from how far he is past the doors ----- */
    const DOOR = HOME.door, FIRST = DOOR / CH, FENCE = 44, plot = new T.Group(), GOTO = (() => { const W = Sim.walk(DOOR, [0, 0, 0, 0]); return new T.Matrix4().makeRotationY(Math.PI).setPosition(W[0], 0, W[1] - DOOR); })(); plot.matrixAutoUpdate = false; scene.add(plot);      // plot: everything out there, put where the room has turned to
    function lawnAt(q, x) {
      const a = Math.abs(x), g = q.h + track.across(q.s, a > RIM ? Math.sign(x) * RIM : x); if (a <= RIM) return g; const d = q.s - DOOR, near = ease(RIM, RIM + 4, a), wild = ease(6, 60, d);
      return lerp(g, q.c + 0.7 * wild, ease(RIM, 34, a)) + wild * ((n2(q.s * 0.052, x * 0.06 + 9) - 0.5) * 1.7 * near + (n2(q.s * 0.21, x * 0.23) - 0.5) * 0.4 * near);
    }
    let turf_ = null; const turf = () => turf_ || (turf_ = LS.bend(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), 'turf' + (low ? 'low' : ''), (s) => {
      Object.assign(s.uniforms, { uLawn: { value: pics.lawn }, uLawnN: { value: pics.lawn_n }, uSlab: { value: pics.slabs }, uSlabN: { value: pics.slabs_n }, uSoil: { value: pics.soil }, uSoilN: { value: pics.soil_n }, uIce: { value: pics.ice }, uNoise: U.uNoise, uMud: U.uMud });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vN_;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN_ = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vW, vN_; uniform sampler2D uLawn, uLawnN, uSlab, uSlabN, uSoil, uSoilN, uIce, uNoise; uniform vec3 uMud; vec3 nrm_; float gloss_;
          float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
          // The same picture turned about from tile to tile, so the one cracked slab does not come round like a clock. Which size to read is worked out before it is turned, or the joins would show.
          vec4 flip(sampler2D t, vec2 u, vec2 dx, vec2 dy, out vec2 way){ vec2 c = floor(u); float r = h2(c); way = vec2(r > 0.5 ? -1.0 : 1.0, fract(r * 7.0) > 0.5 ? -1.0 : 1.0); vec2 f = fract(u); f = mix(1.0 - f, f, step(0.0, way)); return textureGrad(t, f, dx, dy); }`)
        .replace('#include <map_fragment>', `
          vec2 p_ = vW.xz, dx_ = dFdx(p_), dy_ = dFdy(p_); float q_ = -vW.z - ${DOOR}.0, x_ = vW.x, ax_ = abs(x_);
          float n0 = texture2D(uNoise, p_ * 0.0131).r, n1 = texture2D(uNoise, p_ * 0.067 + 0.3).r, n2 = texture2D(uNoise, p_ * 0.45).g, n3 = texture2D(uNoise, p_ * 1.7 + 0.13).b, e_ = (n1 - 0.5) * 9.0 + (n2 - 0.5) * 2.5;
          vec2 la = p_ / 10.0, lb = vec2(p_.y + p_.x * 0.35, p_.x - p_.y * 0.35) / 14.7 + 0.37; float kl = smoothstep(0.36, 0.64, n1 * 0.5 + n0 * 0.5);
          vec3 col = mix(texture2D(uLawn, la).rgb, texture2D(uLawn, lb).rgb, kl), N1 = texture2D(uLawnN, la).xyz, N2 = texture2D(uLawnN, lb).xyz; vec2 nn = mix(N1.xy, N2.yx, kl) * 2.0 - 1.0; float hi_ = mix(N1.z, N2.z, kl), nk = 0.8;
          col *= (0.62 + 0.56 * n0) * (0.86 + 0.28 * n1); gloss_ = 0.95;
          // where he drives the grass has gone and it is all mud, with two ruts in it
          float tw = x_ - (texture2D(uNoise, vec2(0.31, vW.z * 0.0061)).r - 0.5) * 7.0, bald = smoothstep(9.0, 2.5, ax_ + (n1 - 0.5) * 8.0) * smoothstep(0.36, 0.62, n1 * 0.45 + n0 * 0.55 + 0.10), rut = smoothstep(0.75, 0.30, abs(abs(tw) - 1.25)) * smoothstep(0.32, 0.55, n1);
          float mud_ = clamp(bald * 0.80 + rut * 0.55, 0.0, 0.92); col = mix(col, uMud * (0.55 + 0.95 * hi_) * (0.8 + 0.5 * n2), mud_); gloss_ = mix(gloss_, 0.42 + 0.4 * n2, mud_ * smoothstep(0.55, 0.30, hi_));
          float rime = smoothstep(0.50, 0.74, n1 * 0.55 + n2 * 0.45) * (1.0 - mud_ * 0.8); col = mix(col, vec3(0.60, 0.67, 0.72) * (0.55 + 0.6 * hi_), rime * 0.42);
          // the dug bed
          float soil = smoothstep(-2.5, 2.5, q_ - ${BEDS[3].at}.0 + e_ * 0.5) * smoothstep(2.5, -2.5, q_ - ${BEDS[4].at}.0 + e_ * 0.5) * smoothstep(0.7, -0.7, ax_ - 29.0 + e_ * 0.12);
          if (soil > 0.0) { vec2 sa = p_ / 10.0, sb = vec2(0.5 - p_.y, p_.x) / 13.1 + 0.21; vec3 A = mix(texture2D(uSoil, sa).rgb, texture2D(uSoil, sb).rgb, kl), B = mix(texture2D(uSoilN, sa).xyz, texture2D(uSoilN, sb).xyz, kl); float row_ = 0.5 + 0.5 * cos(x_ * 1.5708); A *= (0.70 + 0.5 * n0) * mix(1.0, 0.62 + 0.55 * row_, smoothstep(8.0, 13.0, ax_)); A = mix(A, uMud * (0.5 + 0.8 * B.z), rut * 0.6); col = mix(col, A, soil); nn = mix(nn, B.xy * 2.0 - 1.0, soil); nk = mix(nk, 1.15, soil); gloss_ = mix(gloss_, 0.92 - 0.35 * rut, soil); }
          // the frozen pond, with snow blown up against its edges
          float pond_ = smoothstep(-4.0, 4.0, q_ - ${BEDS[2].at}.0 + e_) * smoothstep(4.0, -4.0, q_ - ${BEDS[3].at}.0 + e_), rim_ = ax_ - 14.5 + e_ * 0.45, ice = pond_ * smoothstep(0.9, -0.9, rim_), drift = pond_ * smoothstep(4.6, 0.6, abs(rim_ - 1.0) + (n2 - 0.5) * 3.0);
          if (ice > 0.0) { vec2 w_; vec3 A = flip(uIce, p_ / 20.0, dx_ / 20.0, dy_ / 20.0, w_).rgb; A *= 0.74 + 0.42 * n0; float dustd = smoothstep(0.56, 0.72, n0 * 0.4 + n1 * 0.6); A = mix(A, vec3(0.62, 0.68, 0.73) * (0.75 + 0.35 * n2), dustd * 0.55); float sk = smoothstep(0.66, 0.74, texture2D(uNoise, vec2(p_.x * 0.9 + p_.y * 0.05, p_.y * 0.028)).g) * smoothstep(9.0, 3.0, ax_); A = mix(A, vec3(0.70, 0.76, 0.80), max(sk * 0.5, rut * 0.35)); col = mix(col, A, ice); nk *= 1.0 - ice; gloss_ = mix(gloss_, 0.13 + 0.5 * dustd + 0.25 * sk + 0.12 * n1, ice); }
          col = mix(col, vec3(0.66, 0.72, 0.77) * (0.78 + 0.26 * n2), clamp(drift, 0.0, 1.0) * 0.85); gloss_ = mix(gloss_, 0.9, drift * 0.85);
          // the slabs: a patio against the house, then a path two wide with the lawn creeping in from both sides
          float path_ = smoothstep(0.55, -0.15, ax_ - 12.0 + (n2 - 0.30) * 1.7), pat = smoothstep(0.4, -0.4, q_ - 72.0 + (n2 - 0.4) * 1.4) * step(ax_, 36.0), slab = max(path_, pat) * smoothstep(5.0, -5.0, q_ - ${BEDS[1].at}.0 + e_ * 1.6);
          if (slab > 0.0) { vec2 w_; vec2 su = vec2(x_, vW.z + 0.0) / 24.0; vec3 A = flip(uSlab, su, dx_ / 24.0, dy_ / 24.0, w_).rgb; vec2 w2; vec3 B = flip(uSlabN, su, dx_ / 24.0, dy_ / 24.0, w2).xyz; float weed = smoothstep(0.62, 0.76, n1 * 0.55 + n2 * 0.45 + smoothstep(8.0, 12.0, ax_) * 0.10 * (1.0 - pat)); A *= (0.62 + 0.52 * n0) * (0.88 + 0.24 * n1); A = mix(A, uMud * (0.7 + 0.8 * n2), rut * 0.45 + smoothstep(0.58, 0.72, n0 * 0.5 + n1 * 0.5) * 0.35); A = mix(A, col, weed * 0.75); A = mix(A, vec3(0.62, 0.69, 0.75), rime * 0.40 * (1.0 - rut)); col = mix(col, A, slab); nn = mix(nn, (B.xy * 2.0 - 1.0) * w2, slab); nk = mix(nk, 1.0, slab); gloss_ = mix(gloss_, mix(0.82, 0.30, smoothstep(0.60, 0.70, n1) * (1.0 - weed)), slab); }
          float byhouse = smoothstep(14.0, 0.0, q_); col *= 1.0 - 0.45 * byhouse; col *= 1.0 - 0.30 * smoothstep(${FENCE - 9}.0, ${FENCE}.0, ax_);
          nrm_ = normalize(vN_ + vec3(nn.x, 0.0, nn.y) * nk); diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gloss_, 0.08, 1.0);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(turned_ * nrm_, 0.0)).xyz);').replace('float h2(vec2 p)', 'uniform mat3 uTurned; \n#define turned_ uTurned\nfloat h2(vec2 p)');
      s.uniforms.uTurned = { value: TURNED };
    }));
    const TURNED = new T.Matrix3();

    // What the wind, the speed and the sun do to the picture. K: how much of it belongs in this place (none on the moon, where there is no air)
    const AT = new T.Vector3();
    function air(run, cam, s) {
      const A = LS.air, q = row(s), bare = cheesy ? 1 : q.w[3], wind = indoors ? 0 : 1 - bare, rough = low ? 0 : 1; if (!indoors) LS.turnSun(bare); const v = run && run.v && run.phase === 'drive' ? run.v : 0, up = run && run.air ? Math.max(0, run.y - track.ground(run.s, run.x)) : 0, a = U.uAir.value, b = U.uAir2.value;
      a.set(A.cloud * wind, indoors ? 0 : rough * A.smear * clamp((v - 16) / 34, 0, 1) * (1 - clamp(up / 9, 0, 0.75)), indoors ? 0.16 : lerp(0.16, A.rim, clamp((-0.05 - AT.setFromMatrixColumn(cam.matrixWorld, 2).dot(dir)) / 0.35, 0, 1)), rough * A.sand * wind * (0.35 + 0.65 * q.w[1] + 0.4 * q.w[2])); b.set(A.mist * wind, A.glare * wind, indoors ? 0 : A.ruts, rough * A.pools * wind); glare.visible = b.y > 0; const t = Math.tan((cam.fov * Math.PI) / 360), n = 0.62 / t; glare.material.uniforms.uSize.value.set(n / cam.aspect, n);
    }
    const X = [0]; for (const x of [1.7, 3.4, 5.0, 6.2, 7.4, 8.6, 9.7, RIM, 11.9, 13.6, 16, 19.5, 24, 30, 38, 50, 70, 110, 240]) { X.push(x); X.unshift(-x); }
    const NX = X.length, X0 = X.slice(), spread = () => { for (let i = 0; i < NX; i++) { const a = Math.abs(X0[i]); X[i] = Math.sign(X0[i]) * (a <= 6.2 ? (a * (6.2 + wide)) / 6.2 : a + wide); } }, uWide = { value: 0 }, ROWS = low ? 13 : 17, idx = []; for (let r = 0; r < ROWS - 1; r++) for (let i = 0; i < NX - 1; i++) { const a = r * NX + i, b = a + 1, c = a + NX, d = c + 1; if ((i < NX / 2) === (r % 2 === 0)) idx.push(a, b, d, a, d, c); else idx.push(a, b, c, b, d, c); }
    const earth = LS.bend(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), 'earth' + (low ? 'low' : ''), (s) => {
      Object.assign(s.uniforms, { uDirt: { value: pics.dirt }, uDirtN: { value: pics.dirt_n }, uRoad: { value: pics.road }, uRoadN: { value: pics.road_n }, uNoise: U.uNoise, uDust: U.uDust, uWide });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aT, aG; varying vec4 vT, vG; varying vec3 vW, vN_;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT; vG = aG; vW = position; vN_ = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vT, vG; varying vec3 vW, vN_; uniform float uWide; uniform vec3 uDust; uniform sampler2D uDirt, uDirtN, uRoad, uRoadN, uNoise; vec3 nrm_; float gloss_;')
        .replace('#include <map_fragment>', `
          vec2 p_ = vW.xz; float n0 = texture2D(uNoise, p_ * 0.0131).r, n1 = texture2D(uNoise, p_ * 0.067 + 0.3).r, ax_ = max(0.0, abs(vW.x) - uWide);
          vec3 dA = texture2D(uDirt, p_ / 6.5).rgb, dB = texture2D(uDirt, p_.yx / 17.3 + 0.37).rgb; vec4 mA = texture2D(uDirtN, p_ / 6.5), mB = texture2D(uDirtN, p_.yx / 17.3 + 0.37); float kd = 0.30 + 0.35 * n0;
          vec3 dirt = mix(dA, dB, kd); vec2 dn = mix(mA.xy, mB.yx, kd) * 2.0 - 1.0; float de = mix(mA.z, mB.z, kd);
          // the beaten strip down the middle, laid twice at different lengths so the same tracks never come round
          float rx_ = vW.x / (uWide > 0.0 ? 11.2 : 13.0) + (uWide > 0.0 ? 1.0 : 0.5); vec2 rp = vec2(rx_, vW.z / 13.0), rq = vec2(1.0 - rx_, vW.z / 21.7 + 0.21);      // a wide road has two sets of tracks
 float kr = smoothstep(0.36, 0.62, texture2D(uNoise, vec2(0.21 + vW.x * 0.004, vW.z * 0.0093)).r);
          vec3 road = mix(texture2D(uRoad, rp).rgb, texture2D(uRoad, rq).rgb, kr); vec4 r1 = texture2D(uRoadN, rp), r2 = texture2D(uRoadN, rq); r2.x = 1.0 - r2.x; vec3 rn = mix(r1.xyz, r2.xyz, kr);
          float worn = smoothstep(7.2, 4.4, ax_ + (n1 - 0.5) * 4.2), smear_ = 0.0;
          if (uAir2.z > 0.0) { vec3 deep_ = textureLod(uRoad, rp, 6.0).rgb; road = max(vec3(0.0), mix(deep_, road, 1.0 + 0.55 * uAir2.z)); rn.xy = (rn.xy - 0.5) * (1.0 + 0.5 * uAir2.z) + 0.5; }
          if (uAir.y > 0.0) {      // close by and going fast, the ground runs into lines
            smear_ = uAir.y * smoothstep(7.0, -6.0, -vW.z - uS0);
            if (smear_ > 0.01) { float li_ = texture2D(uNoise, vec2(vW.x * 0.83, vW.z * 0.016)).g * 0.6 + texture2D(uNoise, vec2(vW.x * 0.29 + 0.4, vW.z * 0.011)).r * 0.4, l2_ = 0.62 + 0.76 * li_;
              road = mix(road, mix(textureLod(uRoad, rp, 4.3).rgb, textureLod(uRoad, rq, 4.3).rgb, kr) * l2_, smear_); dirt = mix(dirt, textureLod(uDirt, p_ / 6.5, 5.0).rgb * l2_, smear_); rn.xy = mix(rn.xy, vec2(0.5), smear_ * 0.7); dn *= 1.0 - smear_ * 0.7; }
          }
          vec3 col = mix(dirt, road, worn); vec2 n_ = mix(dn * 1.0, (rn.xy * 2.0 - 1.0) * 1.15, worn); float ex = mix(de, rn.z, worn);
          col *= 0.80 + 0.42 * n0; col = mix(vec3(dot(col, vec3(0.30, 0.55, 0.15))), col, vT.a) * vT.rgb;
          float tuft = smoothstep(0.42, 0.66, n1 * 0.6 + n0 * 0.4 + (ax_ - 11.0) * 0.012) * smoothstep(7.5, 11.5, ax_) * vG.x; col = mix(col, col * 0.5 + vec3(0.135, 0.105, 0.040) * (0.5 + 0.9 * de), tuft * 0.75);
          float wet = clamp(smoothstep(0.47, 0.32, ex) * worn * vG.y * 0.85 + vG.z, 0.0, 1.0); col *= 1.0 - 0.42 * wet; gloss_ = mix(0.96, 0.24, wet * smoothstep(0.2, 0.6, wet + n1 * 0.3)); float pool_ = 0.0;
          if (uAir2.w > 0.0 && ax_ > 4.8) {      // water lying in the gutters at the foot of the banks. Never where he drives: oil, mud and spilt drinks have to stand out there
            pool_ = smoothstep(0.0, 0.07, (texture2D(uNoise, vec2(0.37 + sign(p_.x) * 0.21, p_.y * 0.0125)).r - 0.5) * 1.5 + (n1 - 0.5) * 0.40 + (0.45 - ex) * 0.45 + 0.07 - 0.20 * abs(ax_ - 6.9) - 11.0 * (1.0 - vN_.y)) * smoothstep(4.8, 5.2, ax_) * smoothstep(0.15, 0.8, vG.y) * uAir2.w;
            col = mix(col, col * 0.20, pool_); gloss_ = mix(gloss_, 0.10, pool_); wet = max(wet, pool_); n_ *= 1.0 - pool_ * 0.94;
          }
          if (uAir.w > 0.0) { float sd_ = texture2D(uNoise, vec2(p_.x * 0.021 - uTime * 0.19, p_.y * 0.115 + sin(p_.x * 0.16 + uTime * 0.7) * 0.03)).r * 0.65 + texture2D(uNoise, vec2(p_.x * 0.047 - uTime * 0.36, p_.y * 0.27)).g * 0.35; sd_ = smoothstep(0.50, 0.72, sd_) * uAir.w * (1.0 - wet); col = mix(col, uDust * 1.25, sd_ * 0.55); }      // sand blowing across
          col *= vG.w; nrm_ = normalize(vN_ + vec3(n_.x, 0.0, n_.y) * (1.0 - 0.55 * wet)); diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gloss_;')
        .replace('#include <emissivemap_fragment>', `if (pool_ > 0.0) { vec3 v_ = normalize(vMv), r_ = reflect(v_, normalize(viewMatrix[1].xyz + 0.05 * vec3(n1 - 0.5, 0.0, n0 - 0.5))); float f_ = 0.05 + 0.80 * pow(1.0 - abs(dot(v_, viewMatrix[1].xyz)), 4.0), su_ = max(0.0, dot(r_, uSunV)); vec3 sk_ = pow(mix(fogColor, uHaze, su_ * su_), vec3(2.2)); totalEmissiveRadiance += pool_ * f_ * (sk_ * 0.95 + vec3(1.0, 0.86, 0.62) * pow(su_, 40.0) * 1.6); }`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(nrm_, 0.0)).xyz);');
    });
    const chunks = [], boards = []; let house = null;
    function newChunk() {
      const g = new T.BufferGeometry(), n = ROWS * NX; for (const [k, s] of [['position', 3], ['normal', 3], ['aT', 4], ['aG', 4]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s).setUsage(T.DynamicDrawUsage)); g.setIndex(idx);
      const m = new T.Mesh(g, earth); m.receiveShadow = true; m.frustumCulled = false; plot.add(m); return { k: null, m, g };
    }
    const Yb = new Float32Array((ROWS + 2) * NX);
    function fillChunk(c, k) {
      c.k = k; const s0 = k * CH, st = CH / (ROWS - 1), a = c.g.attributes, how = indoors ? lawnAt : landAt; let v = 0; c.m.material = indoors ? turf() : cheesy ? far.earth : earth;
      for (let r = -1; r <= ROWS; r++) { const q = row(s0 + r * st); for (let i = 0; i < NX; i++) Yb[(r + 1) * NX + i] = how(q, X[i]); }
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
    const CAP = { weeds: 760, rock1: 120, rock2: 120, rock3: 120, moonrock: 120, tin1: 40, tin2: 40, grassa: 420, grassb: 420, leafa: 260, leafb: 260, clover: 120, sproutst: 60, cabbage: 60, m_lump1: 90, m_lump2: 90, m_lump3: 90, m_tree: 60, m_curl1: 90, m_curl2: 90 }, FLIMSY = { weeds: 1, grassa: 1, grassb: 1, leafa: 1, leafb: 1, clover: 1 };
    const prop = (n) => { if (!props[n]) { props[n] = new Pool(LS.model(n), propMat, CAP[n] || 40, !FLIMSY[n]); if (FLIMSY[n]) props[n].mesh.receiveShadow = true; plot.add(props[n].mesh); } return props[n]; };
    const item = (n, geo, mat) => { if (!items_[n]) { items_[n] = new Pool(geo || LS.model(n), mat || (n === 'coin' || n === 'bigcoin' ? goldMat : itemMat), n === 'coin' ? 240 : n === 'splint' ? 140 : 60, !mat); scene.add(items_[n].mesh); } return items_[n]; };
    const shade = new Pool(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), LS.bend(new T.MeshBasicMaterial({ map: LS.dot(), color: '#0B0704', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'blob'), 420, false); shade.mesh.renderOrder = 1; plot.add(shade.mesh);
    const BLOB = { shed: 0, weeds: 0, pole: 1.4, mast: 1.6, gantry: 0, crane: 0, fencep: 0, ggate: 0, heron: 4, tree1: 2, tree2: 1.8, cliff1: 0, cliff2: 0, groyne: 0, board: 1.6 };
    // sink: how far into the ground. flat: 1 leans it with the slope along the road.
    let bare = 0;      // how much room to leave round him: in the garage the camera goes right round the car, so nothing may stand in its way
    let palace = null;      // what he has bought for the start line (yard.js): where it wants the scenery kept clear, and how far back the land has to go
    function put(name, x, s, ry, k, sink, sy) { if (palace && palace.keep(name, x, s, k)) return;
      if (bare) { const u = LS.model(name).userData; if (Math.hypot(x, s) - Math.max(u.hi[0] - u.lo[0], u.hi[2] - u.lo[2]) * k * 0.6 < bare) return; }
      x += Math.sign(x) * wide;
      const y = land(s, x) - (sink || 0); prop(name).add(lay(x, y, -s, 0, ry, 0, k, sy || k, k)); const u = LS.model(name).userData, b = BLOB[name] === undefined ? Math.max(u.hi[0] - u.lo[0], u.hi[2] - u.lo[2]) * k * 1.35 : BLOB[name] * k;
      if (b) { const a = (land(s + 1, x) - land(s - 1, x)) / 2, c = (land(s, x + 1) - land(s, x - 1)) / 2; shade.add(lay(x, y + (sink || 0) + 0.05, -s, Math.atan(a), 0, Math.atan(c), Math.min(b, 13), 1, Math.min(b, 13))); }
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
    DRESS[Sim.GARDEN] = function garden(k, s0, side, R, pick) {
      const g = k - FIRST, d = s0 - DOOR + 12, bed = Sim.bedOf(s0 + 1), at = (a, b) => a + R() * (b - a), out = (x) => side * x, h2 = (n) => ((g % n) + n) % n, face = -side * Math.PI / 2, last_ = track.goal - s0;
      if (last_ < -80) { if (R() < 0.5) put('bushd', out(at(18, 40)), s0 + at(0, 24), R() * 6, at(1, 1.8), 0.4); return; }
      const shed = (bed === 0 && side > 0 && (g === 9 || g === 10)) || (bed === 4 && side < 0 && (last_ > 300 && last_ <= 350)), hut = shed && (bed === 0 ? g === 9 : last_ > 325);
      if (hut) put('shedg', out(36), s0 + 25, face, 1, 0.9); if (!shed && last_ > 0) panel(side, s0);
      const by = out(at(33, 39)), near = out(at(14, 17)), mid = out(at(20, 29)), z = s0 + at(3, 9), z2 = s0 + at(13, 22);
      if (g === 0) { put('pot3', out(34), s0 + 7, face, 1, 0.1); if (side > 0) { put('gchair', 25, s0 + 17, -0.9, 1, 0.1); put('footb', 19, s0 + 22, 0, 1, 0.1); } else { put('bbq', -25, s0 + 15, 0.8, 1, 0.1); put('hosec', -36, s0 + 21, 0, 1, 0.1); } return; }
      if (g === 1) { if (side > 0) { put('wcan', 19, s0 + 6, 2.2, 1, 0.1); put('gchair', 31, s0 + 12, -1.6, 1, 0.1); } else { put('bucketg', -17, s0 + 8, 0, 1, 0.1); put('gnomeg', -21, s0 + 19, 0.9, 1.15, 0.1); } return; }
      if (shed) { put(pick(['barrowg', 'wcan', 'bucketg']), out(at(13.5, 15)), s0 + (hut ? 4 : 21), face + at(-0.6, 0.6), 1, 0.1); return; }
      const HEDGE = ['bushh', 'bushd', 'bushh', 'bushd', 'pot3', 'bushd'], BITS = [['gnomeg', 'wcan', 'birdt', 'bucketg', 'footb', 'pot3', 'spade', 'hosec', 'gnomeg', 'stump'], ['stump', 'logp', 'hedgeh', 'birdt', 'gchair', 'footb', 'gnomeg', 'bath', 'bushh', 'barrowg'], ['bucketg', 'gnomeg', 'wcan', 'stump', 'logp', 'gnomeg', 'heron', 'spade'], null, ['logp', 'stump', 'gchair', 'bbq', 'barrowg', 'footb', 'birdt', 'gnomeg', 'hedgeh', 'bath', 'hosec']][bed];
      if (bed === 3) {      // rows of winter veg, with canes and whatever he left out there
        const crop = Math.floor(g / 3) % 2 === (side > 0 ? 0 : 1); if (crop) { put('sproutst', out(15), s0 + 6, R() * 6, at(0.9, 1.1), 0.2); put('sproutst', out(15.4), s0 + 18.5, R() * 6, at(0.9, 1.1), 0.2); if (!low) put('sproutst', out(23), s0 + 12, R() * 6, at(0.9, 1.1), 0.2); } else { put('cabbage', out(16), s0 + 7, R() * 6, at(0.9, 1.15), 0.2); put('cabbage', out(16.5), s0 + 19, R() * 6, at(0.9, 1.15), 0.2); if (!low) put('cabbage', out(25), s0 + 13, R() * 6, at(0.9, 1.15), 0.2); }
        if (h2(3) === (side > 0 ? 0 : 1)) put('canes', out(34), s0 + 12, R() * 6, 1, 0.2); if (h2(4) === (side > 0 ? 2 : 0)) put(pick(['spade', 'trowel', 'wcan', 'barrowg', 'bucketg', 'gnomeg']), out(at(19.5, 21)), s0 + 24.5, face + at(-0.5, 0.5), 1.05, 0.2); if (R() < 0.35) put('bushd', by, z, R() * 6, at(0.9, 1.3), 0.3);
      } else {
        put(pick(HEDGE), by, z, R() * 6.28, at(0.9, 1.35), 0.3); if (R() < 0.6) put(pick(HEDGE), by, z2, R() * 6.28, at(0.8, 1.25), 0.3);
        const n = pick(BITS), turn = n === 'heron' || n === 'wcan' ? face + 1.2 : n === 'gnomeg' || n === 'hedgeh' || n === 'birdt' || n === 'logp' || n === 'gchair' || n === 'bbq' || n === 'spade' ? face * at(0.35, 0.95) : R() * 6.28; if (R() < 0.75) put(n, n === 'gnomeg' || n === 'hedgeh' || n === 'footb' || n === 'bucketg' || n === 'wcan' ? near : mid, z2, turn, at(0.95, 1.25), 0.15);
        if (bed === 2) { for (let i = 0; i < 2; i++) put(pick(['rock1', 'rock2', 'rock3']), out(at(15.5, 19)), s0 + at(0, 25), R() * 6.28, at(0.6, 1.7), 0.3); if (h2(5) === (side > 0 ? 1 : 3)) put('heron', out(17.5), s0 + 12, face + 0.9 * side, 1.1, 0.1); }
      }
      if (last_ <= 25 && last_ > 0) for (const x of [25.4, 49.4]) { const y = Math.min(land(track.goal, side * (x - 11)), land(track.goal, side * (x + 11))) - 0.7; prop('fencep').add(lay(side * x, y, -track.goal, 0, 0, 0, 1)); }
      if (last_ <= 25 && last_ > 0 && side > 0) prop('ggate').add(lay(0, track.height(track.goal) - 0.1, -track.goal, 0, 0, 0, 1));
      // what is underfoot: grass in tufts wherever there is lawn, dead leaves everywhere
      const grassy = bed === 1 || bed === 4 ? 1 : bed === 0 ? 0.8 : 0.45, n = Math.round((low ? 7 : 17) * grassy), m = low ? 5 : 11;
      for (let i = 0; i < n; i++) { const u = R(), x = side * ((bed === 0 ? 12.6 : bed === 2 ? 16.5 : bed === 3 ? 29.5 : 9.6) + u * u * 20), s = s0 + R() * CH; if (n2(s * 0.10, x * 0.13) > 0.36 && Math.abs(x) < FENCE - 1) prop(R() < 0.55 ? 'grassa' : 'grassb').add(lay(x, land(s, x) - 0.08, -s, 0, R() * 6.28, 0, 0.55 + R() * (bed === 2 ? 1.1 : 0.55))); }
      for (let i = 0; i < m; i++) { const x = side * Math.pow(R(), 0.7) * 34, s = s0 + R() * CH, y = Math.abs(x) < RIM ? track.ground(s, x) : land(s, x); prop(R() < 0.45 ? 'leafa' : 'leafb').add(lay(x, y + 0.03, -s, 0, R() * 6.28, 0, 0.42 + R() * 0.5)); }
      if (!low && grassy === 1) for (let i = 0; i < 3; i++) { const x = side * at(10, 26), s = s0 + R() * CH; prop('clover').add(lay(x, land(s, x) - 0.04, -s, 0, R() * 6.28, 0, at(0.6, 1))); }
    };
    DRESS[Sim.CHEESE] = (k, s0, side, R, pick) => far.dress(k, s0, side, R, pick);
    // a length of fence, leaning with the slope the way a real one is put up: the posts stay upright
    function panel(side, s0) { const x = side * FENCE, a = land(s0 + 0.5, x), b = land(s0 + CH - 0.5, x), m = lay(x, (a + b) / 2 - 0.9, -(s0 + CH / 2), 0, -side * Math.PI / 2, 0, CH / 24, 1, 1); m.elements[1] += (side > 0 ? -1 : 1) * ((b - a) / CH) * (CH / 24); prop('fencep').add(m); }
    function dress(k) {
      const s0 = k * CH, i = track.slotAt(Math.max(0, s0 + 10)), r = rooms[i].room, end = track.goal || (rooms[i + 1] ? rooms[i + 1].start : 1e9); if (i && s0 < rooms[i].start - 2) return;
      for (const side of [-1, 1]) {
        const R = rng(977 + k * 71 + (side > 0 ? 5 : 0)), pick = (a) => a[(R() * a.length) | 0]; DRESS[r](k, s0, side, R, pick);
        const g = Math.round((low ? 10 : 26) * looks[r].grass); for (let i = 0; i < g; i++) { const u = R(), x = side * (9.4 + wide + u * u * 26), s = s0 + R() * CH; if (n2(s * 0.12, x * 0.14) > 0.42) { const ry = R() * 6.28, k = 0.8 + R() * 0.9; if (!palace || !palace.keep('weeds', x, s, k)) prop('weeds').add(place(x, land(s, x) - 0.03, -s, 0, ry, 0, k)); } }
      }
      if (k === 0 && r < 2) { put('shed', -19.5, 13, 0.95, 1.05, 0.5); put('tyrepile', -12.6, 3.5, 1, 0.9, 0.1); put('hulk2', 14.4, 5, 2.5, 1.05, 0.1); }
      if (s0 > 0 && s0 % (r > 3 ? 100 : 50) === 0 && !(r > 3 && s0 < rooms[i].start + 40) && !(end - s0 < 4) && !(track.goal && s0 > track.goal - 12)) { const side = s0 % (r > 3 ? 200 : 100) ? -1 : 1, x = side * (9.1 + wide); prop('board').add(lay(x, land(s0, x) - 0.12, -s0, 0, Math.PI - side * 0.22, 0.02 * side, 1.25)); boards.push([s0, x, side]); }
    }

    /* ----- painted numbers on the boards ----- */
    const nums = []; const numGeo = new T.PlaneGeometry(2.05, 1.03);
    function number(i) {
      if (nums[i]) return nums[i]; const cv = LS.canvas(256, 128, () => {}), m = new T.Mesh(numGeo, LS.bend(new T.MeshStandardMaterial({ map: LS.tex(cv, { clamp: true }), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'plain')); m.frustumCulled = false; m.receiveShadow = true; m.userData = { cv, text: '' }; m.renderOrder = 2; plot.add(m); return (nums[i] = m);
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
          float fl_ = step(2.5, vK.x) * step(vK.x, 3.5), ic_ = step(3.5, vK.x), soap_ = step(1.5, vK.x) * step(vK.x, 2.5), oil = step(0.5, vK.x) * (1.0 - fl_); diffuseColor.a = smoothstep(0.10, 0.22, thick_) * mix(0.92, 0.95, oil); vec3 sheen = 0.5 + 0.5 * cos(6.2832 * (thick_ * 2.6 + vec3(0.0, 0.33, 0.67)));
          diffuseColor.rgb = mix(uMud * (0.30 + 0.35 * m_), vec3(0.006, 0.006, 0.008) + sheen * 0.030 * smoothstep(0.55, 0.15, thick_), oil); if (soap_ > 0.5) { diffuseColor.rgb = mix(vec3(0.10, 0.42, 0.09), vec3(0.86, 0.95, 0.84), smoothstep(0.30, 0.12, thick_) * smoothstep(0.35, 0.62, m_)) + sheen * 0.05; diffuseColor.a *= 0.86; }
          if (fl_ > 0.5) { diffuseColor.rgb = vec3(0.80, 0.77, 0.71) * (0.62 + 0.55 * m_); diffuseColor.a = smoothstep(0.02, 0.36, thick_ + (m_ - 0.5) * 0.5) * 0.96; } if (ic_ > 0.5) { diffuseColor.rgb = mix(vec3(0.20, 0.27, 0.32), vec3(0.62, 0.70, 0.76), smoothstep(0.30, 0.10, thick_) + smoothstep(0.62, 0.70, m_) * 0.5); diffuseColor.a = smoothstep(0.08, 0.20, thick_) * 0.88; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.62, 0.10, smoothstep(0.35, 0.62, thick_)), 0.05, oil); if (vK.x > 2.5 && vK.x < 3.5) roughnessFactor = 1.0;')
        .replace('#include <normal_fragment_maps>', `{ vec2 g = vec2(texture2D(uNoise, vW.xz * 0.45 + vK.y * 3.0 + vec2(0.01, 0.0)).r - m_, texture2D(uNoise, vW.xz * 0.45 + vK.y * 3.0 + vec2(0.0, 0.01)).r - m_) * (1.0 - oil) * smoothstep(0.66, 0.35, thick_) * 2.6; normal = normalize(normal + (viewMatrix * vec4(-g.x, 0.0, -g.y, 0.0)).xyz); }`);
    })); pour.receiveShadow = true; pour.frustumCulled = false; pour.renderOrder = 1; scene.add(pour);
    const WK = [0, 0, 0, 0]; pour.matrixAutoUpdate = false;
    // eye: the loose camera, when he is looking round without the car. Then what is drawn goes by how far off it is in the room, not how far along the road.
    const spotIn = (it) => { if (it.X === undefined) { const W = track.walk(it.s, WK); it.X = W[0] + Math.cos(W[2]) * it.x; it.Z = W[1] + Math.sin(W[2]) * it.x; } return it; }, offBy = (it, eye) => { spotIn(it); return Math.hypot(it.X - eye.x, it.Z - eye.z); };
    function pourAll(s, eye) {
      const a = pg.attributes; let q = 0;
      for (const it of track.items) {
        if (cheesy) break; if (eye) { if (q >= PMAX) break; if (!(it.t === 'mud' || it.t === 'oil') || offBy(it, eye) > (it.s > DOOR ? 170 : 105)) continue; } else if (it.s < s - 30) continue; if ((!eye && it.s > s + VIEW + CH) || q >= PMAX) break; if ((it.t !== 'mud' && it.t !== 'oil') || it.pool) continue; const W = track.walk && track.walk(it.s, WK), kind = it.flour ? 3 : it.t === 'mud' ? 0 : it.soap ? 2 : indoors && it.s > DOOR ? 4 : 1;
        for (let i = 0; i < PN; i++) for (let j = 0; j < PN; j++) { const u = (j / (PN - 1)) * 2 - 1, v = (i / (PN - 1)) * 2 - 1, x = it.x + u * it.hw * 1.35, z = it.s + v * it.hl * 1.35, y = track.ground(z, x), n = (q * PN + i) * PN + j, dx = (track.ground(z, x + 0.3) - track.ground(z, x - 0.3)) / 0.6, ds = (track.ground(z + 0.3, x) - track.ground(z - 0.3, x)) / 0.6, l = 1 / Math.hypot(1, dx, ds); if (W) { track.walk(z, WK); const c = Math.cos(WK[2]), e = Math.sin(WK[2]); a.position.setXYZ(n, WK[0] + c * x, y + 0.035, WK[1] + e * x); a.normal.setXYZ(n, (-dx * c - ds * e) * l, l, (ds * c - dx * e) * l); } else { a.position.setXYZ(n, x, y + 0.035, -z); a.normal.setXYZ(n, -dx * l, l, ds * l); } a.uv.setXY(n, u * 1.2, v * 1.2); a.aK.setXY(n, kind, it.turn); }
        q++;
      }
      pg.setDrawRange(0, q * (PN - 1) * (PN - 1) * 6); pour.visible = q > 0; for (const k in a) a[k].needsUpdate = true;
    }

    /* ----- drinks tipped out in a race. Each one keeps its own slot, so a new one means one puddle's work ----- */
    const SMAX = 60, SN = 8; let wet = [], tip = null, slot = 0;
    function spillMesh() {
      const g = new T.BufferGeometry(), n = SN * SN * SMAX; for (const [k, m] of [['position', 3], ['normal', 3], ['uv', 2], ['aK', 4]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * m), m).setUsage(T.DynamicDrawUsage)); const ix = []; for (let q = 0; q < SMAX; q++) for (let i = 0; i < SN - 1; i++) for (let j = 0; j < SN - 1; j++) { const a = q * SN * SN + i * SN + j; ix.push(a, a + 1, a + SN + 1, a, a + SN + 1, a + SN); } g.setIndex(ix);
      const m = new T.Mesh(g, LS.bend(new T.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 'spill', (s) => {
        s.uniforms.uNoise = U.uNoise; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aK; varying vec4 vK; varying vec2 vQ; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vQ = uv; vW = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vK; varying vec2 vQ; varying vec3 vW; uniform sampler2D uNoise; float thick_, head_;')
          .replace('#include <map_fragment>', `float n_ = texture2D(uNoise, vW.xz * 0.13 + vK.y).r, m_ = texture2D(uNoise, vW.xz * 0.62 + vK.y * 3.0).r, b_ = texture2D(uNoise, vW.xz * 1.9 + vK.y * 5.0).g, age_ = uTime - vK.z, in_ = 1.0 - exp(-age_ * 7.0), out_ = smoothstep(vK.w, vK.w - 1.6, age_);
            thick_ = in_ * 1.06 - length(vQ) + (n_ - 0.5) * 0.62 + (m_ - 0.5) * 0.16; float a_ = smoothstep(0.06, 0.16, thick_) * out_; if (a_ < 0.01) discard;
            head_ = clamp(smoothstep(0.30, 0.12, thick_) + smoothstep(0.55, 0.66, m_ + (1.0 - smoothstep(0.0, 4.0, age_)) * 0.22), 0.0, 1.0) * (0.55 + 0.45 * b_);      // the froth: thickest at the edge, and it goes down after a few seconds
            vec3 beer = vK.x < 0.5 ? vec3(0.62, 0.30, 0.030) : vK.x < 1.5 ? vec3(0.022, 0.010, 0.006) : vK.x < 2.5 ? vec3(0.86, 0.74, 0.50) : vK.x < 3.5 ? vec3(0.50, 0.30, 0.74) : vec3(0.015, 0.33, 0.92), foam = vK.x < 0.5 ? vec3(0.95, 0.91, 0.80) : vK.x < 1.5 ? vec3(0.80, 0.64, 0.42) : vK.x < 2.5 ? vec3(0.97, 0.91, 0.76) : vK.x < 3.5 ? vec3(0.86, 0.74, 0.97) : vec3(0.20, 0.60, 0.98);
            diffuseColor.rgb = mix(beer * (0.7 + 0.5 * m_), foam * (0.72 + 0.4 * b_), head_); diffuseColor.a = a_ * mix(vK.x < 0.5 ? 0.80 : 0.94, 0.97, head_);
            if (vK.x > 2.5 && vK.x < 3.5) { vec2 g_ = vW.xz * 2.3, c_ = floor(g_), h_ = fract(sin(vec2(dot(c_, vec2(127.1, 311.7)), dot(c_, vec2(269.5, 183.3)))) * 43758.5453), q_ = fract(g_) - 0.28 - 0.44 * h_; float r_ = length(q_), on_ = step(0.38, fract(h_.x * 7.3 + h_.y * 3.1)) * smoothstep(0.24, 0.20, r_) * smoothstep(0.10, 0.24, thick_); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.006, 0.014) + 0.5 * smoothstep(0.10, 0.04, length(q_ + vec2(0.07, 0.08))), on_); head_ *= 1.0 - on_; }      // black pearls all through hers
            if (vK.x > 3.5) { vec2 g_ = vW.xz * 4.6, c_ = floor(g_), h_ = fract(sin(vec2(dot(c_, vec2(127.1, 311.7)), dot(c_, vec2(269.5, 183.3)))) * 43758.5453), q_ = fract(g_) - 0.30 - 0.40 * h_; float t_ = h_.x * 6.2832, r_ = max(abs(q_.x * cos(t_) + q_.y * sin(t_)), 1.5 * abs(q_.y * cos(t_) - q_.x * sin(t_))), on_ = step(0.12, h_.y) * smoothstep(0.10 + 0.14 * h_.x, 0.06 + 0.12 * h_.x, r_) * smoothstep(0.08, 0.20, thick_); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42, 0.80, 1.0), vec3(0.86, 0.97, 1.0), h_.y), on_ * 0.9); head_ *= 1.0 - 0.8 * on_; }      // and crushed ice all through his`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vK.x < 1.5 ? 0.06 : 0.22, 0.85, head_);');
      })); m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 1; m.visible = false; scene.add(m); return m;
    }
    // kind: 0 lager, 1 stout, 2 shake, 3 bubble tea, 4 slush. born, life: in seconds, by the same clock as everything else that moves
    function spill(p) {
      if (!tip) tip = spillMesh(); const a = tip.geometry.attributes, q = slot; slot = (slot + 1) % SMAX; wet = wet.filter((o) => o.q !== q); p.q = q; wet.push(p); tip.visible = true;
      for (let i = 0; i < SN; i++) for (let j = 0; j < SN; j++) { const u = (j / (SN - 1)) * 2 - 1, v = (i / (SN - 1)) * 2 - 1, x = p.x + u * p.hw * 1.3, z = p.s + v * p.hl * 1.3, y = track.ground(z, x), n = (q * SN + i) * SN + j, dx = (track.ground(z, x + 0.3) - track.ground(z, x - 0.3)) / 0.6, ds = (track.ground(z + 0.3, x) - track.ground(z - 0.3, x)) / 0.6, l = 1 / Math.hypot(1, dx, ds); a.position.setXYZ(n, x, y + 0.045, -z); a.normal.setXYZ(n, -dx * l, l, ds * l); a.uv.setXY(n, u * 1.15, v * 1.15); a.aK.setXYZW(n, p.kind, (p.turn || 0), p.born, p.life); }
      for (const k in a) a[k].needsUpdate = true;
    }

    /* ----- things in the road ----- */
    const hot = { pad: lightMat('#FF8A1E', '#FFF1C4', 1.6), kick: lightMat('#FF7A16', '#FFF0C0', 1.85), mega: lightMat('#FF4A1C', '#FFE9C8', 3.75) };
    const tyre = LS.simple(new T.TorusGeometry(0.50, 0.20, 8, 18).rotateX(Math.PI / 2), '#26231F', 0.92, 0), halo = new Pool(new T.PlaneGeometry(1, 1), LS.bend(new T.MeshBasicMaterial({ map: LS.dot(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, color: '#FF7A2B', opacity: 0.42 }), 'halo'), 24, false); scene.add(halo.mesh);
    let vis = 0, k0 = null, bits = [], pops = [], flats = [], tidy = 0, clear = false, poured = -1e9, pouredZ = 0, loose = false;
    // A little trampoline let into the ground: blue pad, black mat, bulbs running round it like the ones on a boost.
    const hoops = []; function bouncer(i) {
      if (hoops[i]) return hoops[i]; if (i === 0) return (hoops[0] = LS.simple(new T.TorusGeometry(3.15, 0.46, 8, 30).rotateX(Math.PI / 2).scale(1, 0.62, 1).translate(0, 0.12, 0), '#2C5C9C', 0.7, 0)); if (i === 1) return (hoops[1] = LS.simple(new T.SphereGeometry(2.8, 24, 6, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(1, 0.14, 1).translate(0, 0.40, 0), '#15161A', 0.85, 0)); const pos = [], uv = [], k = [], ix = [], add = (p, u, a) => { pos.push(...p); uv.push(...u); k.push(...a); return pos.length / 3 - 1; };
      for (let q = 0; q < 26; q++) { const a = (q / 26) * 6.2832, x = Math.cos(a) * 3.62, z = Math.sin(a) * 3.62, v = q * 0.58, b = []; for (let j = 0; j < 6; j++) b.push(add([x + Math.cos(j * 1.047) * 0.10, 0.30, z + Math.sin(j * 1.047) * 0.10], [0, v], [1, q, 1])); const top = add([x, 0.44, z], [0, v], [1, q, 1]); for (let j = 0; j < 6; j++) ix.push(b[(j + 1) % 6], b[j], top); const f = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => add([x + u * 0.8, 0.34 + w * 0.8, z + 0.05], [u, w], [2, q, 1])); ix.push(f[0], f[1], f[2], f[0], f[2], f[3]); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aK', new T.Float32BufferAttribute(k, 3)); g.setIndex(ix); return (hoops[2] = g);
    }
    const seat = (it) => { if (it.gy === undefined) { it.gy = track.ground(it.s, it.x); it.rx = Math.atan((track.ground(it.s + 0.8, it.x) - track.ground(it.s - 0.8, it.x)) / 1.6); it.rz = Math.atan((track.ground(it.s, it.x + 0.6) - track.ground(it.s, it.x - 0.6)) / 1.2); } return it.gy; };
    // Some things come in more than one version, picked by their number so they never change while he looks at them.
    const KINDS_OF = { gonk: ['gonk1', 'gonk2', 'gonk3'], bauble: ['bauble', 'baubler'], cracker: ['cracker', 'cracker2'], mug: ['mug', 'mug2'], cube: ['cube', 'cube2'], can: ['can'], abc: ['blocka', 'blockd'] };
    const shape = (it) => { if (it.look) return it.look; const k = KINDS_OF[it.model]; return (it.look = k ? k[it.id % k.length] : it.model); };
    const facing = (it) => (it.model === 'gonk' ? (it.turn - 0.5) * 0.7 : it.model === 'cracker' ? (it.turn - 0.5) * 0.9 : it.model === 'mug' ? it.turn * 6.2832 : (it.turn - 0.5) * (it.hl > 2 ? 0.5 : 1.8));
    function drawItems(run, dt, cam, eye) {
      const { items } = track, s = run.s, t = U.uTime.value, all = Object.values(items_); let marked = false;
      for (const p of all) p.begin(); halo.begin(); if (eye) vis = 0; else while (vis < items.length && items[vis].s < s - 36) vis++;
      tidy = run.done || clear ? Math.min(1, tidy + dt * 4) : 0;                 // clear a space round the car for the flag
      for (let i = vis; i < items.length; i++) {
        const it = items[i]; if (eye) { if (offBy(it, eye) > (it.s > DOOR ? 190 : 125)) continue; } else { if (it.s > s + VIEW - 10) break; if (it.s < s - 32) continue; } if (!eye && !marked && it.s > s + 62) { marked = true; for (const p of Object.values(items_)) p.mark(); }
        const y = seat(it), z = -it.s;
        if (it.t === 'ramp') { const q = tidy && it.s < s + 26 && it.s + it.len > s - 22 ? 1 - tidy : 1, n = it.deck ? it.deck : it.tray ? 'trayr' : it.pan ? 'dustpan' : it.board ? 'board2' : indoors ? (it.mega ? 'megag' : 'rampg') : cheesy && it.s > Sim.CRUST ? (it.mega ? 'm_mega' : 'm_ramp') : it.mega ? 'mega' : 'kick', b = track.height(it.s) + track.across(it.s, it.x); if (q > 0) { item(n).add(place(it.x, b, z, 0, 0, 0, 1, q, 1)); item(n + '_', it.mega ? lights(24, 7, 4.2) : lights(12, 3.2, 2.3), hot[it.mega ? 'mega' : 'kick']).add(M); } continue; }
        if (it.t === 'pad') { item('padbase').add(place(it.x, y + 0.01, z, it.rx, 0, it.rz, 0.96, 1, 0.96)); item('pad_', lights(5.9, 0, 1.75, true), hot.pad).add(M); continue; }
        if (it.hole) { far.hole(it, y, z, t); continue; } if (it.t === 'tramp') { const q = 1 - 0.35 * Math.exp(-(it.hop === undefined ? 9 : t - it.hop) * 5) * Math.cos((it.hop === undefined ? 0 : t - it.hop) * 26); item('tramp_a', bouncer(0)).add(place(it.x, y + 0.02, z, it.rx, 0, it.rz, 1)); item('tramp_b', bouncer(1)).add(place(it.x, y + 0.02, z, it.rx, 0, it.rz, 1, q, 1)); item('tramp_', bouncer(2), hot.pad).add(M); continue; }
        if (it.flat) { item(shape(it)).add(place(it.x, y + 0.01, z, it.rx, facing(it), it.rz, 1.28, 0.075, 1.28)); continue; } if (it.gone || it.t === 'door' || it.t === 'mud' || it.t === 'oil') continue; let q = tidy && it.s > s - 17 && it.s < s + 27 ? 1 - tidy : 1; if (!eye && it.s < s && (it.t === 'coin' || it.t === 'big' || it.t === 'fuel' || it.t === 'rkt')) q *= clamp((it.s - s + 4.6) / 2.6, 0, 1); if (q <= 0) continue;
        switch (it.t) {
          case 'coin': item('coin').add(place(it.x, (it.y || y + 0.95) + Math.sin(t * 3 + it.s * 0.3) * 0.08, z, 0, t * 3.4 + it.s * 0.16 + it.x, 0, 0.95 * q)); break;
          case 'big': item('bigcoin').add(place(it.x, (it.y || y + 0.95) + 0.3, z, 0, t * 2.6, 0, 1.1 * q)); break;
          case 'fuel': item('fuelcan').add(place(it.x, y + 1.25 + Math.sin(t * 3) * 0.12, z, 0, t * 2, 0.12, 1.55 * q)); halo.add(M.compose(LS.foldAt(P.set(it.x, y + 1.25, z)), cam.quaternion, S.setScalar(4.2 * q))); break;
          case 'rkt': item('spare').add(place(it.x, y + 1.5 + Math.sin(t * 3) * 0.15, z, 0.35, t * 2, 0, 1.2 * q)); halo.add(M.compose(LS.foldAt(P.set(it.x, y + 1.5, z)), cam.quaternion, S.setScalar(4.6 * q))); break;
          default: { if (cheesy && far.stand(it, y, z, q, t)) break; const n = shape(it); item(n).add(place(it.x, y - (it.room === HOUSE || inn ? 0 : 0.04), z, it.rx, facing(it), it.rz, q)); if (house && indoors) house.label(n, M, item); }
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
    const cB = new T.Color(), mixC = (c, a, b, k) => c.set(a).lerp(cB.set(b), k), mixR = (v, a, b, k) => v.copy(LS.raw(a)).lerp(LS.raw(b), k); let mood = -1, lit = null;
    function light(s) {
      let r = track.slotAt(Math.max(0, s)), k = 0; const next = rooms[r + 1]; if (next && s > next.start - 70) k = 0.5 * ease(next.start - 70, next.start, s); else if (r && s < rooms[r].start + 70) { r--; k = 0.5 + 0.5 * ease(rooms[r + 1].start, rooms[r + 1].start + 70, s); }
      const m = r + k; if (Math.abs(m - mood) < 1e-4 && lit === LS.air) return; mood = m; lit = LS.air; blend(looks[rooms[r].room], looks[rooms[Math.min(rooms.length - 1, r + (k > 0 ? 1 : 0))].room], k);
    }
    function blend(A, B, k) {
      mixC(sun.color, A.sun, B.sun, k); sun.intensity = lerp(A.sunI, B.sunI, k); mixC(hemi.color, A.sky, B.sky, k); mixC(hemi.groundColor, A.gnd, B.gnd, k); hemi.intensity = lerp(A.amb, B.amb, k) * (1 + LS.air.fill); mixC(scene.fog.color, A.fog, B.fog, k); mixC(U.uRim.value, A.rim, B.rim, k); mixC(U.uDust.value, A.dust, B.dust, k); mixC(U.uMud.value, A.mud, B.mud, k);
      mixR(U.uHaze.value, A.haze, B.haze, k); U.uFog.value = lerp(A.fogK, B.fogK, k); mixR(skyU.uTop.value, A.top, B.top, k); mixR(skyU.uMid.value, A.mid, B.mid, k); mixR(skyU.uFogC.value, A.fog, B.fog, k); skyU.uCloud.value = lerp(A.cloud || 0, B.cloud || 0, k); skyU.uStar.value = lerp(A.star || 0, B.star || 0, k); skyU.uPale.value = lerp(A.pale || 0, B.pale || 0, k); skyU.uLA.value = skyline(A.line); skyU.uLB.value = skyline(B.line); skyU.uLK.value = k;
      const e = k > 0.5 ? B : A; scene.environment = envs[e.env]; scene.environmentIntensity = e.envI * (A.env === B.env ? 1 : 0.3 + 0.7 * Math.abs(k * 2 - 1));
    }

    /* ----- a sheet strung across the road at his best, a rag on a pole at his last, and one where he stops ----- */
    const steel = LS.toy(false), pipe = (r, h) => { const m = new T.Mesh(LS.simple(new T.CylinderGeometry(r, r * 1.1, h, 10), '#6E5038', 0.85, 0.2, 0, 0.2), steel); m.castShadow = true; return m; };
    const cloth = (w, h, cw, ch) => { const c = LS.canvas(cw, ch, () => {}), geo = new T.PlaneGeometry(w, h, 16, 4), side = (map, s) => new T.Mesh(geo, LS.bend(new T.MeshStandardMaterial({ map, side: s, roughness: 0.95, alphaTest: 0.5 }), 'cloth', (q) => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.80, 0.52) * uAir2.y * 1.5 * max(0.0, -dot(normal, uSunV));'); /* the sun comes through it */ })), front = LS.tex(c, { clamp: true }), rear = front.clone(); rear.wrapS = T.RepeatWrapping; rear.repeat.x = -1; rear.offset.x = 1;      // printed on both sides, so it reads properly from behind too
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
      const cv = LS.canvas(1024, 200, (x, W, H) => { const R = rng(r * 9); x.fillStyle = '#3B3A34'; x.fillRect(0, 0, W, H); for (let i = 0; i < 15; i++) { x.fillStyle = i % 2 ? '#C9971F' : '#1E1B17'; x.beginPath(); x.moveTo(i * 74 - 30, H); x.lineTo(i * 74 + 44, H); x.lineTo(i * 74 + 64, H - 24); x.lineTo(i * 74 - 10, H - 24); x.fill(); } for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${R() < 0.6 ? '122,62,28' : '20,16,12'},${R() * 0.35})`; x.beginPath(); x.ellipse(R() * W, R() * H, 4 + R() * 46, 3 + R() * 16, 0, 0, 7); x.fill(); } x.font = '116px Stencil, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#EADFC2'; x.fillText((posts[r].name || ROOMS[posts[r].room].name).toUpperCase(), W / 2, H * 0.47, W * 0.92); });
      const sign = new T.Mesh(new T.BoxGeometry(14, 2.7, 0.08), LS.bend(new T.MeshStandardMaterial({ map: LS.tex(cv, { clamp: true }), roughness: 0.7, metalness: 0.2 }), 'plain')); sign.position.set(0, 7.5, 0.75); sign.rotation.z = 0.018; sign.castShadow = true; g.add(sign);
      for (const x of [-6, 6]) { const c = pipe(0.02, 1.4); c.position.set(x, 9.2, 0.7); g.add(c); }
      const s = posts[r].start; g.position.set(0, track.height(s) + 1.1, -s); g.traverse((m) => { m.frustumCulled = false; }); scene.add(g); return (gates[r] = g);
    }

    /* ----- the finish: a chequered sheet across the road, and the line itself in whitewash ----- */
    const fin = new T.Group(), chq = (x, W, H, n, m, a, b) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect((i * W) / n, (j * H) / m, W / n + 1, H / m + 1); } };
    const hinge = new T.Group(), sheets = {}; hinge.position.y = 10.75; fin.add(hinge); fin.userData.legs = []; fin.userData.gust = fin.userData.up = 0;
    for (const x of [-9.4, 9.4]) { const q = pipe(0.13, 12.2); q.position.set(x, 5.3, 0); fin.add(q); fin.userData.legs.push(q); } { const q = pipe(0.055, 18.8); q.rotation.z = Math.PI / 2; q.position.y = 10.85; fin.add(q); fin.userData.legs.push(q); }
    const sheet = () => { const far = wide > 0; if (!sheets[far]) { const f = (sheets[far] = cloth(15.4 + wide * 2, 3.1, far ? 1690 : 1024, 206)); f.position.y = -1.55; f.traverse((m) => { m.frustumCulled = false; }); hinge.add(f); const c = f.userData.c, x = c.getContext('2d'), W = c.width, H = c.height, R = rng(77); x.fillStyle = '#D8CDB0'; x.fillRect(0, 0, W, H); { const k = far ? 50 : 30; chq(x, W, 58, k, 2, '#D8CDB0', '#1B1813'); x.save(); x.translate(0, H - 58); chq(x, W, 58, k, 2, '#1B1813', '#D8CDB0'); x.restore(); }
      x.font = '92px Stencil, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#A5291C'; x.fillText('FINISH', W / 2, H / 2 + 5); for (let i = 0; i < 34; i++) { const px = R() * W, py = R() * H, r = 16 + R() * 80, q = x.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, `rgba(74,48,24,${0.08 + R() * 0.2})`); q.addColorStop(1, 'rgba(74,48,24,0)'); x.fillStyle = q; x.fillRect(0, 0, W, H); }
      x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 46; i++) { const px = (i / 46) * W, d = 2 + R() * R() * 24; x.beginPath(); x.moveTo(px, H); x.lineTo(px + 9, H - d); x.lineTo(px + 20, H); x.fill(); } for (const m of f.userData.maps) m.needsUpdate = true; } for (const k in sheets) sheets[k].visible = k === String(far); fin.userData.f = sheets[far]; const L = fin.userData.legs; L[0].position.x = -9.4 - wide; L[1].position.x = 9.4 + wide; L[2].scale.y = (18.8 + wide * 2) / 18.8; };
    const LN = 30, lg = new T.BufferGeometry(), ln = (LN + 1) * 4; for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) lg.setAttribute(k, new T.BufferAttribute(new Float32Array(ln * n), n)); { const ix = []; for (let r = 0; r < 3; r++) for (let i = 0; i < LN; i++) { const a = r * (LN + 1) + i; ix.push(a, a + 1, a + LN + 2, a, a + LN + 2, a + LN + 1); } lg.setIndex(ix); }
    const lineTex = LS.tex(LS.canvas(1024, 128, (x, W, H) => { chq(x, W, H, 24, 3, 'rgba(232,224,204,.95)', 'rgba(24,20,15,.88)'); worn(x, W, H, 420, 12); }), { clamp: true }), line = new T.Mesh(lg, LS.bend(new T.MeshStandardMaterial({ map: lineTex, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 'plain')); line.receiveShadow = true; line.frustumCulled = false; line.renderOrder = 1; scene.add(line);
    fin.visible = line.visible = false; fin.traverse((m) => { m.frustumCulled = false; }); scene.add(fin);
    const swung = (g, s) => { g.updateMatrix(); LS.fold(g.matrix, s); g.matrixWorldNeedsUpdate = true; };
    function setFinish() {
      const g = track.goal; fin.visible = line.visible = g > 0; if (!g) return; sheet(); const w = RIM + wide + 0.4, a = lg.attributes;
      for (let r = 0; r < 4; r++) for (let i = 0; i <= LN; i++) { const x = ((i / LN) * 2 - 1) * w, q = g - 1.5 + r, n = r * (LN + 1) + i; a.position.setXYZ(n, x, track.ground(q, x) + 0.045, -q); a.normal.setXYZ(n, 0, 1, 0); a.uv.setXY(n, i / LN, r / 3); } for (const k in a) a[k].needsUpdate = true; lg.computeVertexNormals();
      fin.position.set(0, track.height(g), -g); fin.userData.gust = fin.userData.up = 0;
    }

    const api = {
      sun, hemi, dir, envs, LOOK, itemMat, propMat, goldMat, land, get looks() { return looks; }, get track() { return track; },
      set(tr, sd, marks) {
        track = tr; seed = sd; vis = 0; k0 = null; bits = []; if (wide !== (tr.wide || 0)) { wide = uWide.value = tr.wide || 0; spread(); } wet = []; pops = []; flats = []; mood = -1; track.ensure(VIEW + 100); for (const k in gates) { scene.remove(gates[k]); delete gates[k]; }
        rooms = tr.rooms; looks = lookFor(tr.map); inn = !!tr.map.inn; indoors = inn || tr.map.id === 'kitchen'; LS.setWay(tr); U.uPane.value = indoors && !inn ? 1 : 0; if (U.uMuddy) U.uMuddy.value = indoors ? 0.2 : 1; if (indoors) { if (house) house.show(false); const k = inn ? 1 : 0; house = homes[k] = homes[k] || (inn ? LS.Rooms : LS.Kitchen)(scene, { low, item: itemMat }); } if (house) house.show(indoors); for (const g of [fin, line, last]) g.matrixAutoUpdate = !inn; pour.matrix.identity(); plot.matrix.identity(); TURNED.identity();
        cheesy = tr.map.id === 'cheese' && !!LS.farReady; if (cheesy && !far) far = LS.Far({ scene, plot, props, low, n2, put, prop, lay, place, item, shade, land, Pool, itemMat, hot, bouncer, hemi, UP: ACROSS, CH }); if (far) far.set(cheesy ? tr : null); if (cheesy && U.uMuddy) U.uMuddy.value = 0.4; posts = cheesy ? far.posts : rooms; setFinish();
        for (const [g, v] of [[best, marks.best], [last, marks.last]]) { g.visible = v > 5; if (g.visible) { track.ensure(v + 40); write(g, g === best ? `BEST  ${v.toLocaleString('en-GB')} m` : v.toLocaleString('en-GB') + ' m', g === best); g.position.set(g === best ? 0 : 7.6, g === best ? track.height(v) : land(v, 7.6) - 0.1, -v); } }
        if (marks.last && marks.best && marks.best - marks.last < 6) last.visible = false; stop.visible = false; for (const c of chunks) c.k = null; void seed;
      },
      // The map between two levels: the road and everything on it is put away, and bits off each place's roadside stand about on a flat sheet instead, small. list: [model, x, z, turn, size]
      table(list, text) {
        for (const c of chunks) { c.k = null; c.m.visible = false; } k0 = null; nums.forEach((m) => { m.visible = false; }); for (const g of [pour, sea, best, last, fin, line, stop]) g.visible = false; for (const r in gates) gates[r].visible = false; if (house) house.show(false); plot.matrix.identity(); mood = -1; boards.length = 0;
        const all = [...Object.values(props), ...Object.values(items_), halo, shade]; for (const p of all) p.begin(); for (const [n, x, z, ry, k] of list) { const u = LS.model(n).userData, b = Math.min(9, Math.max(u.hi[0] - u.lo[0], u.hi[2] - u.lo[2]) * k * 1.3); prop(n).add(lay(x, -0.05, z, 0, ry, 0, k)); shade.add(lay(x, 0.05, z, 0, 0, 0, b, 1, b)); }
        for (const p of [...Object.values(props), ...Object.values(items_), halo, shade]) { p.mark(); p.end(); } write(stop, text);
      },
      tableTop(cam, dt, x, z, A, B, k) { blend(LOOK[A], LOOK[B], k); U.uSunV.value.copy(dir).transformDirection(cam.matrixWorldInverse); sky.position.copy(cam.position); sun.target.position.set(x, 0, z); sun.position.copy(sun.target.position).addScaledVector(dir, 90); if (stop.visible) { wave(stop.userData.f, 0.26, U.uTime.value, true); stop.rotation.y = Math.atan2(cam.position.x - stop.position.x, cam.position.z - stop.position.z) - 0.12; if (stop.position.y > stop.userData.y || stop.userData.v > 0) { stop.userData.v -= 70 * dt; stop.position.y += stop.userData.v * dt; if (stop.position.y < stop.userData.y && stop.userData.v < 0) { stop.position.y = stop.userData.y; stop.userData.v = 0; } } } },
      pin(x, z, k) { stop.position.set(x, 9, z); stop.scale.setScalar(k); stop.userData.y = 0; stop.userData.v = -14; stop.visible = true; },
      spill, dry() { wet = []; if (tip) { tip.visible = false; const a = tip.geometry.attributes.aK; a.array.fill(0); a.needsUpdate = true; } },
      clear(v) { clear = v; }, space(r) { if (bare === r) return; bare = r; k0 = null; }, get bare() { return bare; }, yard(q) { palace = q; k0 = null; }, gust() { fin.userData.gust = 1; }, get indoors() { return indoors; }, flagSize(k) { stop.scale.setScalar(k); },
      // Is there a post or a board between these two spots? The results camera goes round the other side if so.
      blocked(s0, x0, s1, x1) { const L = (s1 - s0) ** 2 + (x1 - x0) ** 2, near = (s, x) => { const u = clamp(((s - s0) * (s1 - s0) + (x - x0) * (x1 - x0)) / L, 0.12, 1.12); return Math.hypot(s0 + (s1 - s0) * u - s, x0 + (x1 - x0) * u - x) < 2.6; }; return (!!palace && palace.posts.some(([s, x]) => near(s, x))) || boards.some(([s, x]) => near(s, x)) || (fin.visible && [-9.4 - wide, 9.4 + wide].some((x) => near(track.goal, x))); },
      stopFlag(s, x, k, left) {              // planted right beside the car, and it turns to face whoever is looking
        write(stop, Math.floor(s).toLocaleString('en-GB') + ' m'); const px = x + (left ? 3.4 : 2.4), base = land(s + 1.6, px) - 0.1; stop.position.set(px, base - 6, -(s + 1.6)); stop.scale.setScalar(k || 1); stop.userData.y = base; stop.userData.v = 34; stop.visible = true; if (last.visible && Math.abs(last.position.z + s) < 5) last.visible = false; },
      grab(it) { pops.push({ x: it.x, y: it.y || 1.5, s: it.s, t: 0, big: it.t === 'big' }); },
      knock(it, run, hard) {
        const a = it.x >= run.x ? 1 : -1, v = run.v, R = Math.random, g = ROOMS[run.room].g, y = it.gy || 0;
        if (it.model === 'crate') { for (let i = 0; i < 11; i++) bit({ model: 'splint', x: it.x + (R() - 0.5), y: y + 0.2 + R(), s: it.s + R() - 0.5, vx: (R() - 0.35) * a * 11, vy: 3 + R() * 9, vs: v * (0.45 + R() * 0.6), w: (R() - 0.5) * 26, ry: R() * 6, ax: R(), az: R() - 0.5, r: 0.04, drag: 0.55, k: 0.8 + R() * 0.7, g }); return; }
        if (cheesy && far.smash(it, run, bit, hard)) return;         if (it.room === HOUSE || inn) { house.smash(it, run, bit, a, v, y, g); return; }
        if (it.room === GARDEN) {
          const m = it.model, toss = (n, k, q) => bit(Object.assign({ model: n, x: it.x + R() - 0.5, y: y + 0.3 + R() * 1.1, s: it.s + R() - 0.5, vx: (R() - 0.35) * a * 10, vy: 4 + R() * 8, vs: v * (0.4 + R() * 0.6), w: (R() - 0.5) * 24, ry: R() * 6, ax: R(), az: R() - 0.5, r: 0.1, up: 0.4, drag: 0.6, k, g }, q));
          if (m === 'snowm') { for (let i = 0; i < 20; i++) toss('cubelet', 0.7 + R() * 1.1); toss('cone', 0.5, { vy: 13, ax: 1, w: 9 }); return; }
          if (m === 'leafp') { for (let i = 0; i < 22; i++) toss(R() < 0.5 ? 'leafa' : 'leafb', 0.5 + R() * 0.6, { vy: 3 + R() * 7, vs: v * (0.3 + R() * 0.5), w: (R() - 0.5) * 9, g: 0.32, drag: 0.4, life: 2.6 + R() }); return; }
          if (m === 'pot1' || m === 'pot2' || m === 'brick1') for (let i = 0; i < 9; i++) toss('chip', 1.3 + R() * 1.4);
          if (m === 'carrot' || m === 'leek' || m === 'swede') for (let i = 0; i < 6; i++) toss('chip', 0.8 + R() * 0.8, { vy: 3 + R() * 5 });
        }
        if (it.model === 'castle') return;                                  // sand: main.js throws a cloud of it
        if (it.model === 'tyres') { for (let i = 0; i < 5; i++) bit({ model: 'tyre', x: it.x + (R() - 0.5) * 0.7, y: y + 0.3 + i * 0.36, s: it.s, vx: a * (2 + R() * 9), vy: 4 + R() * 6, vs: v * (0.25 + R() * 0.5), w: 4 + R() * 9, ry: R() * 6, ax: R() < 0.6 ? 1 : 0.2, r: 0.25, up: 0.55, drag: 0.8, life: 4, g }); return; }
        if (it.model === 'bricks' || it.model === 'block') for (let i = 0; i < 7; i++) bit({ model: 'rock2', x: it.x + R() - 0.5, y: y + 0.4, s: it.s, vx: (R() - 0.3) * a * 10, vy: 3 + R() * 7, vs: v * (0.3 + R() * 0.6), w: 9, k: 0.10 + R() * 0.14, r: 0.05, drag: 0.5, g });
        const big = it.hl > 2 || hard; bit({ model: it.model, x: it.x, y, s: it.s + 0.4, ry: (it.turn - 0.5) * (it.hl > 2 ? 0.5 : 1.8), vx: a * (big ? 6 + R() * 3 : 4 + R() * 7), vy: big ? 3.4 + R() * 1.6 : 7 + R() * 6, vs: v * (big ? 0.35 : 0.8) + 2, w: big ? 1.2 + R() * 1.6 : 5 + R() * 9, ax: big ? 0.25 : 1, ay: big ? a * 1.3 : 0.4, az: big ? -a * 0.25 : a, r: 0, up: big ? 0.18 : 0.42, drag: big ? 0.5 : 0.7, life: 3.4, g });
      },
      update(run, dt, cam, eye) {
        if (loose !== !!eye) { loose = !!eye; k0 = null; poured = -1e9; vis = 0; }
        const s = eye ? eye.s : run.s, t = U.uTime.value; track.ensure(eye ? track.goal + 40 : s + VIEW + 80); let a = Math.floor((s - (eye ? 150 : BACK + (palace ? palace.behind : 0))) / CH), b = Math.floor((s + (eye ? 170 : VIEW)) / CH);
        if (inn) {          // no garden and no yard, only the house. The finish and his last flag are swung round with it when the road turns
          a = 4e5; b = a - 2; if (eye ? Math.hypot(eye.x - poured, eye.z - pouredZ) > 14 : Math.abs(s - poured) > 20) { poured = eye ? eye.x : s; pouredZ = eye ? eye.z : 0; pourAll(s, eye); } house.update(run, dt, cam, eye); pour.matrix.copy(LS.room); pour.matrixWorldNeedsUpdate = true; swung(fin, track.goal); swung(line, track.goal); if (last.visible) swung(last, -last.position.z);
        } else if (indoors) {      // the garden can be seen through the doors from the baking side of the room, and from the far end
          const seen = eye || s > 1180 || (s > 380 && s < 700) || run.done; a = Math.max(a, FIRST); b = Math.max(b, seen ? FIRST + 4 : FIRST - 2); if (eye ? Math.hypot(eye.x - poured, eye.z - pouredZ) > 14 : Math.abs(s - poured) > 20) { poured = eye ? eye.x : s; pouredZ = eye ? eye.z : 0; pourAll(s, eye); } house.root.visible = s < DOOR + 420; house.update(run, dt, cam); plot.matrix.multiplyMatrices(LS.room, GOTO); plot.matrixWorldNeedsUpdate = true; TURNED.setFromMatrix4(plot.matrix); pour.matrix.copy(LS.room); pour.matrixWorldNeedsUpdate = true; if (U.uMuddy) U.uMuddy.value = lerp(0.2, 0.5, ease(DOOR - 20, DOOR + 60, s));
        }
        const key = a * 1e4 + b;
        if (key !== k0) {
          k0 = key; while (chunks.length < b - a + 2) chunks.push(newChunk()); for (const c of chunks) if (c.k !== null && (c.k < a || c.k > b + 1)) c.k = null;
          for (let k = a; k <= b + 1; k++) if (!chunks.some((c) => c.k === k)) fillChunk(chunks.find((c) => c.k === null), k); for (const c of chunks) c.m.visible = c.k !== null;
          const all = () => Object.values(props); for (const p of all()) p.begin(); shade.begin(); boards.length = 0; const n0 = a + (eye ? 4 : 1 + (palace ? palace.behind / CH : 0)), n1 = n0 + 4;         // the near pieces first: only those throw shadows
          const top_ = b + 1, own_ = (k) => k <= top_ && (!indoors || k >= FIRST); for (let k = n0; k <= n1; k++) if (own_(k)) dress(k); for (const p of all()) p.mark(); for (let k = a; k <= top_; k++) if ((k < n0 || k > n1) && own_(k)) dress(k); for (const p of all()) p.end(); shade.end(); paintBoards(); pourAll(s, eye);
        }
        if (!indoors) for (let r = 1; r < posts.length; r++) { const d = posts[r].start - s, on = d < VIEW && d > -BACK; if (on) gate(r).visible = true; else if (gates[r]) gates[r].visible = false; }
        const bi = rooms.findIndex((q) => q.room === 2), B = bi < 0 ? Infinity : bi ? rooms[bi].start : -Infinity, B1 = bi >= 0 && rooms[bi + 1] ? rooms[bi + 1].start : Infinity; sea.visible = s > B - VIEW && s < B1 + BACK; if (sea.visible) sea.position.set(-238, -7.4, -Math.round(s / 5) * 5 - 130);
        light(s); air(run, cam, s); sky.position.copy(cam.position); skyU.uTurn.value = (track.walk ? track.walk(eye ? 0 : s, WK)[2] : Math.atan(track.curveSlope(s))) / 6.2832; U.uSunV.value.copy(dir).transformDirection(cam.matrixWorldInverse);
        const cz = -s - 12, gy = eye ? 0 : track.height(s); if (eye) sun.target.position.set(eye.x + eye.fx * 16, clamp(eye.y + eye.fy * 16, 0, 40), eye.z + eye.fz * 16); else { sun.target.position.set(0, gy * 0.8, cz); if (palace) sun.target.position.add(palace.lean); } sun.position.copy(sun.target.position).addScaledVector(dir, 90);
        if (fin.visible && Math.abs(track.goal - s) < VIEW) { const G = fin.userData; G.gust = Math.max(0, G.gust - dt * 0.36); G.up += ((G.gust > 0.04 ? 1 : 0.1) - G.up) * (1 - Math.exp(-dt * (G.gust > 0.04 ? 10 : 1.3))); hinge.rotation.x = G.up * 1.62; wave(G.f, 0.26 + G.gust * 0.5, t * (1 + G.gust * 0.4)); } if (best.visible) wave(best.userData.f, 0.30, t); if (last.visible) wave(last.userData.f, 0.26, t, true);
        if (stop.visible) { wave(stop.userData.f, 0.26, t, true); stop.rotation.y = Math.atan2(cam.position.x - stop.position.x, cam.position.z - stop.position.z) - 0.12; if (stop.position.y < stop.userData.y || stop.userData.v > 0) { stop.userData.v -= 70 * dt; stop.position.y += stop.userData.v * dt; if (stop.position.y < stop.userData.y && stop.userData.v < 0) { stop.position.y = stop.userData.y; stop.userData.v = 0; } } }
        if (cheesy) far.update(run, dt); drawItems(run, dt, cam, eye);
      },
      warm(r) { if (r >= HOUSE) return; const n = [['shed', 'tin1', 'tin2', 'stack1', 'stack2', 'box1', 'box2', 'box3', 'heap1', 'heap2', 'hulk1', 'hulk2', 'tyrepile', 'tree1', 'tree2', 'pole', 'mast', 'crane', 'weeds', 'board', 'kick', 'mega', 'padbase', 'coin', 'bigcoin', 'splint', 'fuelcan', 'spare', 'gantry'], ['cliff1', 'cliff2', 'rock1', 'rock2', 'rock3'], ['groyne', 'ribs'], ['moonrock', 'crystal', 'spire', 'lander']][r]; for (const m of [...n, ...ROOMS[r].heavy.map((h) => h[0]), ...ROOMS[r].light.map((h) => h[0])]) LS.model(m); skyline(LOOK[r].line); },
      // Everything he can meet on the kitchen map, inside and out, so it can be unpacked a piece at a time while he looks at the start line.
      stock: () => inn ? house.stock() : [...ROOMS[HOUSE].heavy, ...ROOMS[HOUSE].light, ...ROOMS[GARDEN].heavy, ...ROOMS[GARDEN].light].flatMap(([m]) => KINDS_OF[m] || [m]).concat('cubelet crackerh crackerh2 hat eggsh chip cone splint trayr dustpan board2 megag rampg fencep ggate grassa grassb leafa leafb clover sproutst cabbage gnomeg wcan spade trowel barrowg footb bbq gchair pot3 bushh bushd logp birdt canes shedg heron hosec bucketg bath stump hedgeh rock1 rock2 rock3 weeds'.split(' ')).filter((n, i, all) => LS.has(n) && all.indexOf(n) === i),
      shadowSize(n) { sun.castShadow = n > 0; if (n) { sun.shadow.mapSize.set(n, n); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } },
    };
    return api;
  };
})();
