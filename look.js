/* Long Shot: how things look. Materials, painted textures, reflections, and the models made in Blender. */
(function () {
  'use strict';
  const T = window.THREE, LS = (window.LS = window.LS || {});
  const { rng } = window.Sim;

  /* ---------- shared dials ---------- */
  const U = (LS.U = {
    uBend: { value: 0.00075 },                    // how quickly the world curves away
    uTime: { value: 0 },
    uPaint: { value: new T.Color('#E63B2E') }, uPaint2: { value: new T.Color('#FBF4E4') },
    uFinish: { value: new T.Vector4(0.2, 0, 0, 1) }, // roughness, metalness, gold trim, glow
    uRim: { value: new T.Color('#FFE9C8') },
    uLo: { value: 0 }, uHi: { value: 0 },
  });
  const BEND = '{ float far_ = max(0.0, -mvPosition.z - 16.0); mvPosition.y -= uBend * far_ * far_; gl_Position = projectionMatrix * mvPosition; }';
  LS.BEND = BEND;

  // Everything that should curve away with the ground goes through here.
  function bend(mat, key, edit) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uBend: U.uBend, uTime: U.uTime });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBend; uniform float uTime;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n' + BEND);
      if (edit) edit(s);
    };
    mat.customProgramCacheKey = () => key;
    return mat;
  }
  LS.bend = bend;

  /* ---------- the toy material: every Blender model uses it ---------- */
  function toy(isCar, more, gleam) {
    const m = new T.MeshStandardMaterial(Object.assign({ roughness: 1, metalness: 1 }, more));
    return bend(m, 'toy' + (isCar ? 'car' : '') + (gleam ? 'gleam' : ''), (s) => {
      Object.assign(s.uniforms, { uPaint: U.uPaint, uPaint2: U.uPaint2, uFinish: U.uFinish, uRim: U.uRim });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aC; attribute vec4 aM; varying vec4 vC; varying vec4 vM;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = vec4(pow(aC.rgb, vec3(2.2)), aC.a); vM = aM;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          ${isCar ? '#define TOYCAR' : ''}
          ${gleam ? '#define GLEAM' : ''}
          varying vec4 vC; varying vec4 vM; uniform vec3 uPaint, uPaint2, uRim; uniform vec4 uFinish;`)
        .replace('#include <color_fragment>', `
          vec3 base = vC.rgb; float mR = vM.x, mM = vM.y;
          #ifdef TOYCAR
            float k_ = 0.38 + 0.62 * min(1.0, vC.a * 1.02), shade = pow(k_, 1.76);
            float isP = step(0.75, vM.w), isQ = step(0.25, vM.w) * (1.0 - isP);
            base = mix(base, uPaint2 * shade, isQ); base = mix(base, uPaint * shade, isP);
            mR = mix(mR, uFinish.x, isP); mM = mix(mM, uFinish.y, isP);
            float trim = uFinish.z * step(0.5, vM.y) * (1.0 - isP);
            base = mix(base, vec3(0.90, 0.52, 0.09) * shade, trim); mR = mix(mR, 0.16, trim);
          #endif
          #ifdef GLEAM
            base *= 1.25; mM *= 0.45; mR = max(mR, 0.24);
          #endif
          diffuseColor.rgb = base;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mR;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mM;')
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = base * vM.z * 1.7;
          #ifdef GLEAM
            totalEmissiveRadiance += base * 0.34;
          #endif`)
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= mix(0.35, 1.0, vC.a);')
        .replace('#include <opaque_fragment>', `
          float edge_ = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          outgoingLight += uRim * edge_ * edge_ * edge_ * 0.22 * vC.a;
          #include <opaque_fragment>`);
    });
  }
  LS.toy = toy;

  /* ---------- models ---------- */
  const bytes = (b) => { const s = atob(b), n = s.length, o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = s.charCodeAt(i); return o; };
  const shelf = {};
  LS.model = function (name) {
    if (shelf[name]) return shelf[name];
    const m = window.MODELS[name];
    if (!m) throw new Error('No model called ' + name);
    const q = new Int16Array(bytes(m.p).buffer), n = q.length / 4, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = (q[i * 4 + k] / 32767) * m.h[k] + m.c[k];
    const g = new T.BufferGeometry(), ix = bytes(m.i).buffer;
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(bytes(m.n).buffer), 4, true));
    g.setAttribute('aC', new T.BufferAttribute(bytes(m.k), 4, true));
    g.setAttribute('aM', new T.BufferAttribute(bytes(m.m), 4, true));
    g.setIndex(new T.BufferAttribute(m.w === 2 ? new Uint16Array(ix) : new Uint32Array(ix), 1));
    g.userData = { lo: [m.c[0] - m.h[0], m.c[1] - m.h[1], m.c[2] - m.h[2]], hi: [m.c[0] + m.h[0], m.c[1] + m.h[1], m.c[2] + m.h[2]], r: Math.hypot(m.h[0], m.h[2]) };
    m.p = m.n = m.k = m.m = m.i = null;           // the text copy is no longer needed
    return (shelf[name] = g);
  };

  // Simple solids in the same material, for pieces that are easier to build here than in Blender.
  LS.solid = function (tris) {                     // [[a, b, c], colour, rough, metal, glow]
    const pos = [], nor = [], col = [], mat = [], c = new T.Color(), a = new T.Vector3(), b = new T.Vector3();
    for (const [pts, hex, r = 0.4, m = 0, e = 0] of tris) {
      c.set(hex).convertLinearToSRGB();
      a.set(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]);
      b.set(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]);
      a.cross(b).normalize();
      for (const p of pts) { pos.push(...p); nor.push(a.x, a.y, a.z); col.push(c.r, c.g, c.b, 0.95); mat.push(r, m, e, 0); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('aC', new T.Float32BufferAttribute(col, 4)); g.setAttribute('aM', new T.Float32BufferAttribute(mat, 4));
    return g;
  };

  /* ---------- painted textures ---------- */
  function canvas(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    return c;
  }
  LS.canvas = canvas;
  function tex(c, o = {}) {
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = o.clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
    t.colorSpace = o.data ? T.NoColorSpace : T.SRGBColorSpace;
    t.anisotropy = o.aniso || LS.aniso || 4;
    if (o.repeat) t.repeat.set(1 / o.repeat[0], 1 / o.repeat[1]);
    return t;
  }
  LS.tex = tex;
  const shadeHex = (hex, k) => { const c = new T.Color(hex); const h = {}; c.getHSL(h); c.setHSL(h.h, h.s, Math.max(0, Math.min(1, h.l * k))); return '#' + c.getHexString(); };
  // Marks that wrap round the edges, so a repeating texture shows no seams.
  const wrap = (x, W, H, px, py, r, f) => { for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) if (px + ox > -r && px + ox < W + r && py + oy > -r && py + oy < H + r) { x.save(); x.translate(px + ox, py + oy); f(x); x.restore(); } };

  const PAINT = {
    // Oak bench: long boards with grain, pencil marks and a few paint spots.
    bench(x, W, H) {
      const R = rng(3), n = 8, w = W / n;
      for (let i = 0; i < n; i++) {
        x.fillStyle = shadeHex('#D29A5C', 0.9 + R() * 0.2); x.fillRect(i * w, 0, w, H);
        for (let k = 0; k < 26; k++) {
          const gx = i * w + R() * w, a = 2 + R() * 5, f = 1 + ((R() * 2) | 0), ph = R() * 6.3;
          x.strokeStyle = `rgba(${R() < 0.6 ? '96,54,22' : '255,222,170'},${0.08 + R() * 0.16})`; x.lineWidth = 0.7 + R() * 2.2; x.beginPath();
          for (let y = 0; y <= H; y += 16) x.lineTo(gx + Math.sin((y / H) * 6.283 * f + ph) * a, y);
          x.stroke();
        }
        for (let k = 0; k < 2; k++) {
          const kx = i * w + w * (0.25 + R() * 0.5), ky = R() * H;
          wrap(x, W, H, kx, ky, 30, (c) => { for (let r = 13; r > 2; r -= 2.4) { c.strokeStyle = `rgba(92,50,20,${0.16 + (13 - r) * 0.02})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, 0, r * 0.7, r * 1.5, 0, 0, 7); c.stroke(); } });
        }
        x.fillStyle = 'rgba(60,30,10,.55)'; x.fillRect(i * w - 1.5, 0, 3, H); x.fillStyle = 'rgba(255,235,200,.28)'; x.fillRect(i * w + 1.5, 0, 2, H);
        const cut = R() * H; x.fillStyle = 'rgba(60,30,10,.5)'; x.fillRect(i * w, cut, w, 3);
        for (const dx of [0.18, 0.82]) for (const dy of [-12, 14]) wrap(x, W, H, i * w + w * dx, cut + dy, 6, (c) => { c.fillStyle = 'rgba(70,45,25,.7)'; c.beginPath(); c.arc(0, 0, 3.4, 0, 7); c.fill(); c.fillStyle = 'rgba(255,240,210,.5)'; c.fillRect(-2.4, -0.6, 4.8, 1.2); });
      }
      for (const c0 of ['#2F6FD6', '#E2392B', '#F6F3EC', '#1FA7A0']) for (let k = 0; k < 2; k++) {
        const px = R() * W, py = R() * H, r = 5 + R() * 13;
        wrap(x, W, H, px, py, r * 3, (c) => { c.globalAlpha = 0.75; c.fillStyle = c0; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); for (let q = 0; q < 6; q++) { c.beginPath(); c.arc(Math.cos(q * 1.9) * r * 1.6, Math.sin(q * 2.3) * r * 1.6, r * 0.18, 0, 7); c.fill(); } });
      }
    },
    // Glazed kitchen tiles.
    tiles(x, W, H) {
      const R = rng(5), n = 4, w = W / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const a = (i + j) % 2 === 0;
        x.fillStyle = shadeHex(a ? '#F7EFDC' : '#8CC9C0', 0.97 + R() * 0.05); x.fillRect(i * w, j * w, w, w);
        for (let k = 0; k < 7; k++) { x.strokeStyle = a ? 'rgba(170,150,120,.10)' : 'rgba(255,255,255,.12)'; x.lineWidth = 1 + R() * 5; x.beginPath(); let px = i * w + R() * w, py = j * w + R() * w; x.moveTo(px, py); for (let q = 0; q < 4; q++) { px = Math.min((i + 1) * w - 6, Math.max(i * w + 6, px + (R() - 0.5) * 110)); py = Math.min((j + 1) * w - 6, Math.max(j * w + 6, py + (R() - 0.5) * 110)); x.lineTo(px, py); } x.stroke(); }
        x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(i * w + 6, j * w + 6, w - 12, 3); x.fillRect(i * w + 6, j * w + 6, 3, w - 12);
        x.fillStyle = 'rgba(70,60,50,.16)'; x.fillRect(i * w + 6, (j + 1) * w - 9, w - 12, 3); x.fillRect((i + 1) * w - 9, j * w + 6, 3, w - 12);
        x.strokeStyle = '#C9BFAE'; x.lineWidth = 11; x.strokeRect(i * w, j * w, w, w);
      }
    },
    // Herringbone parquet.
    parquet(x, W, H) {
      const R = rng(8), n = 8, b = W / n;
      x.fillStyle = '#B9773F'; x.fillRect(0, 0, W, H);
      const plank = (px, py, w, h, up) => wrap(x, W, H, px + w / 2, py + h / 2, Math.max(w, h), (c) => {
        const k = 0.86 + ((px * 7 + py * 13) % 29) / 29 * 0.3; c.translate(-w / 2, -h / 2);
        c.fillStyle = shadeHex('#C98A4E', k); c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(90,48,18,.17)'; c.lineWidth = 1.3;
        for (let q = 1; q < 6; q++) { c.beginPath(); if (up) { c.moveTo((w * q) / 6, 2); c.bezierCurveTo((w * q) / 6 + 4, h * 0.3, (w * q) / 6 - 4, h * 0.7, (w * q) / 6, h - 2); } else { c.moveTo(2, (h * q) / 6); c.bezierCurveTo(w * 0.3, (h * q) / 6 + 4, w * 0.7, (h * q) / 6 - 4, w - 2, (h * q) / 6); } c.stroke(); }
        c.strokeStyle = 'rgba(60,30,12,.5)'; c.lineWidth = 2; c.strokeRect(0, 0, w, h);
      });
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const m = (((i - j) % 4) + 4) % 4;
        if (m === 0) plank(i * b, j * b, b * 2, b, false);
        if (m === 3) plank(i * b, j * b, b, b * 2, true);
      }
      R();
    },
    // Striped lawn.
    lawn(x, W, H) {
      const R = rng(11);
      for (let i = 0; i < 2; i++) { x.fillStyle = i ? '#6DB545' : '#5BA33B'; x.fillRect((i * W) / 2, 0, W / 2, H); }
      for (let k = 0; k < 5200; k++) {
        const px = R() * W, py = R() * H, l = 5 + R() * 9, t = (R() - 0.5) * 5;
        x.strokeStyle = R() < 0.5 ? `rgba(38,96,30,${0.16 + R() * 0.2})` : `rgba(176,222,98,${0.12 + R() * 0.2})`; x.lineWidth = 1.3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + t, py - l); x.stroke();
      }
      for (let k = 0; k < 26; k++) wrap(x, W, H, R() * W, R() * H, 8, (c) => { c.fillStyle = '#fff'; for (let q = 0; q < 6; q++) { c.beginPath(); c.arc(Math.cos(q * 1.047) * 3, Math.sin(q * 1.047) * 3, 1.9, 0, 7); c.fill(); } c.fillStyle = '#FFC62B'; c.beginPath(); c.arc(0, 0, 1.8, 0, 7); c.fill(); });
    },
    sand(x, W, H) {
      const R = rng(13);
      x.fillStyle = '#EBCF98'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 24; i++) {
        const y0 = (i / 24) * H;
        for (const [dy, c] of [[0, 'rgba(178,134,74,.24)'], [5, 'rgba(255,246,218,.42)']]) { x.strokeStyle = c; x.lineWidth = 5; x.beginPath(); for (let q = 0; q <= W; q += 12) x.lineTo(q, y0 + dy + Math.sin((q / W) * 12.566 + i * 0.9) * 6 + Math.sin((q / W) * 25.13 + i * 2.1) * 2.6); x.stroke(); }
      }
      for (let k = 0; k < 2600; k++) { x.fillStyle = R() < 0.5 ? 'rgba(140,100,50,.28)' : 'rgba(255,255,240,.5)'; x.fillRect(R() * W, R() * H, 1.6, 1.6); }
    },
    moon(x, W, H) {
      const R = rng(17);
      x.fillStyle = '#A9ABBB'; x.fillRect(0, 0, W, H);
      for (let k = 0; k < 60; k++) { const r = 20 + R() * 60; wrap(x, W, H, R() * W, R() * H, r, (c) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, R() < 0.5 ? 'rgba(90,92,112,.20)' : 'rgba(224,226,240,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }); }
      for (let k = 0; k < 34; k++) {
        const r = 4 + Math.pow(R(), 2.4) * 44;
        wrap(x, W, H, R() * W, R() * H, r * 1.4, (c) => {
          c.fillStyle = 'rgba(236,238,250,.55)'; c.beginPath(); c.arc(-r * 0.05, -r * 0.05, r * 1.12, 0, 7); c.fill();
          const g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#62647A'); g.addColorStop(0.55, '#8D8FA2'); g.addColorStop(1, '#C3C5D4'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
        });
      }
      for (let k = 0; k < 1500; k++) { x.fillStyle = R() < 0.5 ? 'rgba(60,62,80,.25)' : 'rgba(255,255,255,.35)'; x.fillRect(R() * W, R() * H, 1.7, 1.7); }
    },
    // Walls.
    peg(x, W, H) {
      x.fillStyle = '#C89A66'; x.fillRect(0, 0, W, H);
      const n = 8, w = W / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = 'rgba(255,236,204,.5)'; x.beginPath(); x.arc((i + 0.5) * w + 1.5, (j + 0.5) * w + 1.5, w * 0.12, 0, 7); x.fill(); x.fillStyle = '#6B4524'; x.beginPath(); x.arc((i + 0.5) * w, (j + 0.5) * w, w * 0.11, 0, 7); x.fill(); }
    },
    brick(x, W, H) {
      x.fillStyle = '#CFE0DB'; x.fillRect(0, 0, W, H);
      const n = 8, h = H / n, w = W / 4;
      for (let j = 0; j < n; j++) for (let i = -1; i < 5; i++) { const px = i * w + (j % 2 ? w / 2 : 0); x.fillStyle = '#F7F9F4'; x.fillRect(px + 3, j * h + 3, w - 6, h - 6); x.fillStyle = 'rgba(255,255,255,.95)'; x.fillRect(px + 7, j * h + 6, w - 14, 5); x.fillStyle = 'rgba(80,120,115,.13)'; x.fillRect(px + 3, (j + 1) * h - 9, w - 6, 6); }
    },
    stripe(x, W, H) {
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#F2DFC0' : '#D8745E'; x.fillRect((i * W) / 8, 0, W / 8, H); if (i % 2) for (let j = 0; j < 4; j++) { const cx = ((i + 0.5) * W) / 8, cy = ((j + 0.5 + (i % 4 === 1 ? 0 : 0.5)) * H) / 4; for (const oy of [0, -H]) { x.fillStyle = '#D8745E'; for (let q = 0; q < 5; q++) { x.beginPath(); x.ellipse(cx + Math.cos(q * 1.257 - 1.57) * 9, cy + oy + Math.sin(q * 1.257 - 1.57) * 9, 7, 7, 0, 0, 7); x.fill(); } x.fillStyle = '#F2C14E'; x.beginPath(); x.arc(cx, cy + oy, 5, 0, 7); x.fill(); } } }
    },
    hedge(x, W, H) {
      const R = rng(23); x.fillStyle = '#2C6B2C'; x.fillRect(0, 0, W, H);
      for (let k = 0; k < 2600; k++) { const r = 6 + R() * 8, t = k / 2600; wrap(x, W, H, R() * W, R() * H, r * 1.5, (c) => { c.rotate(R() * 6.3); c.fillStyle = shadeHex('#4F9E3A', 0.55 + t * 0.7 + R() * 0.15); c.beginPath(); c.ellipse(0, 0, r, r * 0.55, 0, 0, 7); c.fill(); }); }
      for (let k = 0; k < 16; k++) wrap(x, W, H, R() * W, R() * H, 16, (c) => { c.fillStyle = k % 2 ? '#F58CA6' : '#fff'; for (let q = 0; q < 5; q++) { c.beginPath(); c.arc(Math.cos(q * 1.257) * 6, Math.sin(q * 1.257) * 6, 5, 0, 7); c.fill(); } c.fillStyle = '#FFC62B'; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); });
    },
    space(x, W, H) {
      const R = rng(29); x.fillStyle = '#1E2350'; x.fillRect(0, 0, W, H);
      for (let k = 0; k < 90; k++) wrap(x, W, H, R() * W, R() * H, 16, (c) => { const big = R() < 0.16, r = big ? 9 : 2 + R() * 2; c.fillStyle = big ? '#FFC62B' : '#F6F3EC'; if (!big) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); return; } c.beginPath(); for (let q = 0; q < 10; q++) { const a = (q * Math.PI) / 5, rr = q % 2 ? r * 0.45 : r; c.lineTo(Math.sin(a) * rr, -Math.cos(a) * rr); } c.fill(); });
    },
  };
  const texs = {};
  const SIZE = { bench: 1024, tiles: 1024, parquet: 1024 };
  LS.painted = (name) => { if (!texs[name]) { const n = SIZE[name] || 512; texs[name] = tex(canvas(n, n, PAINT[name])); } return texs[name]; };

  // Tape-measure marks down both edges of the track. White is ink; 10 m of track per repeat.
  LS.tape = function () {
    if (texs.tape) return texs.tape;
    return (texs.tape = tex(canvas(512, 1024, (x, W, H) => {
      x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff';
      const m = H / 10;
      for (let i = 0; i < 20; i++) {
        const big = i === 0, mid = i === 10, whole = i % 2 === 0, l = big ? 92 : mid ? 66 : whole ? 40 : 22, t = big ? 11 : whole ? 7 : 4;
        for (const y of [i * (m / 2), i * (m / 2) - H, i * (m / 2) + H]) { x.fillRect(10, y - t / 2, l, t); x.fillRect(W - 10 - l, y - t / 2, l, t); }
      }
      x.fillStyle = '#5a5a5a';
      for (let i = 0; i < 2; i++) x.fillRect(W / 2 - 4, i * H * 0.5 + H * 0.12, 8, H * 0.26);
    }), { data: true, aniso: 8 }));
  };

  LS.dot = function () {           // soft round spot, used for shade, smoke and glow
    if (texs.dot) return texs.dot;
    return (texs.dot = tex(canvas(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 63); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.72)'); g.addColorStop(0.7, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), { clamp: true, data: true, aniso: 1 }));
  };

  /* ---------- reflections: little painted studios for the paintwork and chrome to mirror ---------- */
  LS.makeEnvs = function (renderer) {
    const pm = new T.PMREMGenerator(renderer), out = {};
    const build = (wall, floor, lamps) => {
      const sc = new T.Scene();
      const add = (geo, hex, k, p, side) => { const c = new T.Color(hex).multiplyScalar(k), m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: c, side: side || T.DoubleSide })); m.position.set(...p); sc.add(m); return m; };
      const dome = new T.SphereGeometry(20, 24, 16), col = [], a = new T.Color(wall[0]), b = new T.Color(wall[1]), c = new T.Color(floor), t = new T.Color();
      const P = dome.attributes.position;
      for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 20; if (y > 0) t.copy(b).lerp(a, Math.min(1, y * 1.4)); else t.copy(b).lerp(c, Math.min(1, -y * 5)); col.push(t.r, t.g, t.b); }
      dome.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      sc.add(new T.Mesh(dome, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
      for (const [w, h, hex, k, p] of lamps) add(new T.PlaneGeometry(w, h), hex, k, p).lookAt(0, 0, 0);
      const e = pm.fromScene(sc, 0.03, 0.1, 60).texture;
      sc.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      return e;
    };
    out.indoor = build(['#8A7F72', '#B7A48C'], '#6E4F33', [[9, 9, '#FFF4DE', 7, [-6, 13, 5]], [5, 12, '#DDEBFF', 5, [-15, 5, -4]], [16, 2.4, '#FFFFFF', 5, [4, 12, -9]], [4, 9, '#FFE3B8', 3, [15, 5, 3]]]);
    out.outdoor = build(['#3E86D8', '#CFE8FA'], '#6E8E4C', [[6, 6, '#FFF6DC', 16, [-9, 14, 6]], [18, 3, '#FFFFFF', 2.4, [2, 6, -16]], [12, 3, '#FFFFFF', 2, [14, 8, 6]]]);
    out.moon = build(['#05060F', '#161A38'], '#5B5D70', [[7, 7, '#FFFFFF', 20, [-9, 12, 7]], [4, 12, '#4F8BFF', 4, [15, 4, -6]], [12, 1.6, '#48E4FF', 5, [0, 9, -14]]]);
    pm.dispose();
    return out;
  };
})();
