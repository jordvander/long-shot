/* Long Shot 2: the lightning the M3 comes with. It is in the paint, not stuck on it: one long bolt that goes round the car from the middle of the nose to the middle of the tail, both sides,
   with branches coming off it, crawling along all the time. look.js puts it in the paint, styles.js in the drawn styles. */
(function () {
  'use strict';
  const T = window.THREE, LS = (window.LS = window.LS || {}), Sim = window.Sim;

  /* ---------- the bolt ----------
     5.12 metres of it, 1.28 high, that joins up with its own beginning. For every dot: r how near the bolt is (1 on it, 0 from 20 centimetres), g how near a branch is (0 from 10), both finer the nearer it gets;
     b how strong that branch is there (its end 0), a a number for each branch, so they do not all come and go together. */
  const W = 1024, H = 256, M = 0.005, LONG = W * M, HIGH = H * M; let sheet = null;
  function draw() {
    const R = Sim.rng(41), o = new Uint8Array(W * H * 4), near = [new Float32Array(W * H).fill(9), new Float32Array(W * H).fill(9)];
    const put = (k, ax, ay, bx, by, qa, qb, id) => {      // k: 0 the bolt, 1 a branch
      const reach = k ? 0.10 : 0.20, N = near[k], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-9, x0 = Math.floor((Math.min(ax, bx) - reach) / M), x1 = Math.ceil((Math.max(ax, bx) + reach) / M), y0 = Math.max(0, Math.floor((Math.min(ay, by) - reach) / M)), y1 = Math.min(H - 1, Math.ceil((Math.max(ay, by) + reach) / M));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = (x + 0.5) * M - ax, py = (y + 0.5) * M - ay, t = Math.max(0, Math.min(1, (px * dx + py * dy) / L)), d = Math.hypot(px - dx * t, py - dy * t), i = y * W + (((x % W) + W) % W);
        if (d < N[i]) { N[i] = d; o[i * 4 + k] = 255 * Math.max(0, 1 - Math.sqrt(d / reach)); if (k) { o[i * 4 + 2] = (qa + (qb - qa) * t) * 255; o[i * 4 + 3] = id * 255; } }
      }
    };
    // From nothing to len along, by way of points knocked sideways, each half as far as the last time, until they are a few centimetres apart. Always forwards, so it never ties itself in a knot
    const crack = (len, rough) => { let p = [[0, 0], [len, 0]]; while (p[1][0] - p[0][0] > 0.029) { const q = [p[0]]; for (let i = 1; i < p.length; i++) { const [x, y] = p[i - 1], [X, Y] = p[i], l = Math.hypot(X - x, Y - y), k = (R() - 0.5) * 2 * Math.min(0.105, l * rough), u = 0.38 + R() * 0.24; q.push([Math.max(x + (X - x) * 0.25, Math.min(x + (X - x) * 0.75, x + (X - x) * u - ((Y - y) / l) * k)), y + (Y - y) * u + ((X - x) / l) * k], p[i]); } p = q; } return p; };
    const branch = (x, y, way, len, q, deep, id) => {
      const C = Math.cos(way), S = Math.sin(way), p = crack(len, 0.20).map(([a, b]) => [x + a * C - b * S, y + a * S + b * C]), n = p.length - 1;
      for (let i = 0; i < n; i++) put(1, ...p[i], ...p[i + 1], q * Math.pow(1 - i / n, 0.8), q * Math.pow(1 - (i + 1) / n, 0.8), id);
      if (deep < 2) for (let k = deep ? 1 + (R() < 0.4) : 2 + (R() < 0.6); k--;) { const i = 1 + Math.floor((0.12 + R() * 0.62) * (n - 1)), s = R() < 0.5 ? 1 : -1; branch(...p[i], way + s * (0.35 + R() * 0.65), len * (0.30 + R() * 0.28), q * (1 - i / n) * 0.80 + 0.06, deep + 1, id); }
    };
    const mid = HIGH / 2, t = crack(LONG, 0.21).map(([a, b]) => [a, b + mid]), n = t.length - 1; for (let i = 0; i < n; i++) put(0, ...t[i], ...t[i + 1], 1, 1, 0);
    for (let x = 0.10, s = 1; x < LONG - 0.05; x += 0.20 + R() * 0.26, s = R() < 0.72 ? -s : s) { const i = t.findIndex((p) => p[0] > x); if (i > 0) branch(...t[i], s * (0.30 + R() * 0.62), 0.26 + R() * R() * 0.62, 0.42 + R() * 0.30, 0, R()); }
    const q = new T.DataTexture(o, W, H, T.RGBAFormat); q.wrapS = T.RepeatWrapping; q.wrapT = T.ClampToEdgeWrapping; q.minFilter = T.LinearMipmapLinearFilter; q.magFilter = T.LinearFilter; q.generateMipmaps = true; q.anisotropy = 4; q.needsUpdate = true; return q;
  }

  /* ---------- in the paint ----------
     uBolt: its colour, and whether it is there at all. uVolt: how far it has crawled, the rocket, how far he has driven. */
  const HEAD = `uniform vec4 uBolt, uVolt; float surge_(float u){ return exp(-5.0 * fract(uVolt.x * 0.21 - u * 0.105 + 0.3)); }      // a pulse of light that runs from the nose to the tail
`;
  const GLSL = `uniform sampler2D uArc;
    // How far round the car a place is, from the middle of its side (nose minus 3.1, tail 3.1), and how high up it, carrying on over the edge and in across the bonnet and the boot
    vec2 belt_(vec3 P){ float dz = P.z - 0.11, z = abs(dz), x = abs(P.x); vec2 q = vec2(x - 0.51, z - 1.72); float u, e;
      if (q.y < 0.0) { u = z; e = 1.06 - x; } else if (q.x < 0.0) { u = 2.584 - q.x; e = 2.27 - z; } else { u = 1.72 + 0.55 * atan(q.y, max(q.x, 1e-4)); e = 0.55 - length(q); } return vec2(dz < 0.0 ? -u : u, P.y + max(e, 0.0)); }
    vec4 volt_(vec3 P, vec3 E, float px, vec3 n1, vec3 n2){      // E: from here to the eye. px: how big a dot of the screen is here. n1, n2: slow noise
      vec3 L = normalize(E); P -= L * min(0.10, 0.018 / max(0.18, abs(L.x) + abs(L.y) + abs(L.z) - 0.9)); vec2 b = belt_(P); float t = uVolt.x, u = b.x, v = b.y;
      float end = smoothstep(2.58, 2.92, u), mid = 0.86 + 0.27 * smoothstep(0.0, -2.1, u) + 0.41 * smoothstep(0.1, 2.1, u) - 0.20 * end; vec2 w = (n1.rg - 0.5) * vec2(0.07, 0.15 - 0.09 * end) + (n2.rg - 0.5) * vec2(0.012, 0.022);      // over the arches and the tail lamps, and down into his letters
      vec4 a = texture2D(uArc, vec2((u + w.x - t * 0.16) / ${LONG.toFixed(2)}, (v - mid + w.y) / ${HIGH.toFixed(2)} + 0.5));
      float surge = surge_(u), e0 = 1.0 - a.r, e1 = 1.0 - a.g, d0 = 0.20 * e0 * e0, d1 = 0.10 * e1 * e1, q = a.b, come = smoothstep(0.15, 0.85, 0.5 + 0.5 * sin(t * 2.3 + a.a * 37.0));
      float ends = 1.0 - smoothstep(2.80, 2.86, u), h0 = max(0.0058 * (1.0 + 0.7 * surge + 0.5 * uVolt.y), px * 0.62), h1 = 0.0012 + 0.0050 * q, c0 = clamp((h0 - d0) / px + 0.5, 0.0, 1.0), c1 = clamp((h1 - d1) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * h1 / px) * (0.25 + 0.75 * q) * come;
      float s0 = exp(-d0 * 46.0 / (1.0 + px * 55.0)) * smoothstep(0.20, 0.10, d0), s1 = exp(-d1 * 70.0) * smoothstep(0.10, 0.04, d1) * q * come, wide = max(0.0, 1.0 - d0 / 0.20); wide *= wide;
      vec3 c = uBolt.rgb, deep = c * c * vec3(0.55, 0.65, 1.0); float glow = 0.72 + 1.5 * surge + 0.8 * uVolt.y, core = max(c0, c1 * 0.85), near = max(s0, s1 * 0.8); vec3 o = (deep * wide * (0.20 + 0.36 * surge) * (0.55 + 0.9 * n1.b) + c * near * near * 0.60 * glow + mix(c, vec3(1.0), 0.80) * core * (0.95 + 0.9 * surge)) * ends;
      float soft = near * ends;
      return vec4(o, min(0.8, soft * 0.5)) * uBolt.w; }`;

  LS.Volt = {
    HEAD, GLSL, LONG, HIGH, sheet: () => sheet || (sheet = draw()),
    dials: () => ({ uBolt: { value: new T.Vector4() }, uVolt: { value: new T.Vector4() }, uArc: { value: null }, uCoat: { value: 0 } }),
    // Whether this car has it on, and in what colour. U: whose paint
    set(U, hex) { const B = U.uBolt.value; if (!hex) { B.w = 0; if (!U.uArc.value) U.uArc.value = LS.dot(); return; } const c = new T.Color(hex).convertLinearToSRGB(); B.set(c.r, c.g, c.b, 1); U.uArc.value = this.sheet(); },
  };
})();
