/* Long Shot 2: dust, dirt, sparks, smoke and the marks he leaves behind. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, { clamp, lerp } = window.Sim, rand = (a, b) => a + Math.random() * (b - a);

  LS.Fx = function (scene, o) {
    const U = LS.U, bendU = LS.bendU(), c = new T.Color(), raw = {};
    const col = (hex) => raw[hex] || (raw[hex] = (() => { c.set(hex).convertLinearToSRGB(); return [c.r, c.g, c.b]; })()), dirt = [0.6, 0.5, 0.35], mud = [0.3, 0.22, 0.14];      // the last two follow whatever ground he is on

    /* ----- puffs: one list of soft pictures. Dust and smoke catch the sun on one side ----- */
    const N = o.low ? 300 : 620, P = new Float32Array(N * 3), C = new Float32Array(N * 4), Z = new Float32Array(N * 4), list = []; let head = 0; for (let i = 0; i < N; i++) list.push({ on: false });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aCol', new T.BufferAttribute(C, 4)); g.setAttribute('aS', new T.BufferAttribute(Z, 4));
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: Object.assign({ uMap: { value: LS.puffs() }, uH: { value: 800 }, uSunV: U.uSunV, uGlowD: { value: 0 } }, bendU),
      vertexShader: `attribute vec4 aCol, aS; varying vec4 vC, vS; varying float vN; uniform float uH; ${LS.WIND}
        void main(){ vC = aCol; vS = aS; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vN = smoothstep(2.5, 9.0, -mvPosition.z); ${LS.BEND} vec4 near_ = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + aS.x * 0.5 + 0.2, 1.0); gl_Position.z = near_.z / near_.w * gl_Position.w; gl_PointSize = clamp(aS.x * uH * projectionMatrix[1][1] * 0.5 / max(0.5, -mvPosition.z), 0.0, 500.0); }`,
      fragmentShader: `varying vec4 vC, vS; varying float vN; uniform sampler2D uMap; uniform vec3 uSunV; uniform float uGlowD;
        void main(){ vec2 q = gl_PointCoord - 0.5, r = vec2(q.x * cos(vS.w) - q.y * sin(vS.w), q.x * sin(vS.w) + q.y * cos(vS.w)); float f = floor(vS.z + 0.5), own_ = step(7.5, f), tip_ = 1.0; if (f > 8.5 && f != 10.0 && f != 11.0) { tip_ = cos(vS.w * 1.9 + f); r.x /= max(0.22, abs(tip_)); tip_ = 0.80 + 0.25 * tip_; } if (max(abs(r.x), abs(r.y)) > 0.49) discard; float col_ = mod(f, 4.0), row_ = floor(f / 4.0);
          vec2 uv = vec2((col_ + r.x + 0.5) / 4.0, 1.0 - (row_ + r.y + 0.5) / 4.0); vec4 pic_ = texture2D(uMap, uv); float t = pic_.a, a = t * vC.a * vN; float lit = f < 3.5 ? 0.80 + 0.62 * dot(vec2(q.x, -q.y), normalize(uSunV.xy + 1e-4)) + 0.14 * (1.0 - t) + uGlowD * (0.22 + max(0.0, -uSunV.z) * (0.30 + 0.75 * (1.0 - t))) : 1.0; gl_FragColor = vec4(vC.rgb * mix(vec3(1.0), pic_.rgb * tip_, own_) * lit * a, a * (1.0 - vS.y)); }`,
    });
    const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7; scene.add(pts);
    function puff(x, y, z, vx, vy, vz, life, s0, s1, hex, a, kind, grav, drag) {      // kind: 0 dust or smoke, 1 glow, 2 clod of earth
      const p = list[head]; head = (head + 1) % N; const k = Array.isArray(hex) ? hex : col(hex);
      p.on = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.life = life; p.s0 = s0; p.s1 = s1; p.r = k[0]; p.g = k[1]; p.b = k[2]; p.a = a; p.kind = kind | 0; p.grav = grav || 0; p.drag = drag || 0; p.rot = Math.random() * 6.28; p.spin = rand(-1, 1) * (kind === 2 ? 9 : 0.9); p.f = kind === 1 ? 6 : kind === 2 ? 4 + (Math.random() < 0.5 ? 1 : 0) : (Math.random() * 4) | 0; p.fl = -1e9;
      return p;
    }

    /* ----- sparks: hot streaks, each drawn from where it is to where it just was ----- */
    const K = o.low ? 90 : 190, SA = new Float32Array(K * 12), SB = new Float32Array(K * 12), SC = new Float32Array(K * 16), SQ = new Float32Array(K * 8), hot = []; let hh = 0; for (let i = 0; i < K; i++) hot.push({ on: false });
    const sg = new T.BufferGeometry(), six = []; for (let i = 0; i < K; i++) { SQ.set([-1, 0, 1, 0, 1, 1, -1, 1], i * 8); const a = i * 4; six.push(a, a + 1, a + 2, a, a + 2, a + 3); } sg.setAttribute('position', new T.BufferAttribute(SA, 3)); sg.setAttribute('aB', new T.BufferAttribute(SB, 3)); sg.setAttribute('aCol', new T.BufferAttribute(SC, 4)); sg.setAttribute('aQ', new T.BufferAttribute(SQ, 2)); sg.setIndex(six);
    const sparks_ = new T.Mesh(sg, new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: Object.assign({ uPix: U.uPix }, bendU),
      vertexShader: `attribute vec3 aB; attribute vec4 aCol; attribute vec2 aQ; varying vec4 vC; varying vec2 vQ; uniform float uPix; ${LS.WIND}
        void main(){ vC = aCol; vQ = aQ; vec3 a = roadBend((modelViewMatrix * vec4(position, 1.0)).xyz), b = roadBend((modelViewMatrix * vec4(aB, 1.0)).xyz), p = mix(a, b, aQ.y); vec2 d = a.xy / max(0.3, -a.z) - b.xy / max(0.3, -b.z); d = length(d) > 1e-5 ? normalize(d) : vec2(0.0, 1.0); p.xy += vec2(-d.y, d.x) * aQ.x * max(0.030, -p.z * uPix * 1.1) * (1.0 - 0.6 * aQ.y); gl_Position = projectionMatrix * vec4(p, 1.0); }`,
      fragmentShader: 'varying vec4 vC; varying vec2 vQ; void main(){ float a = (1.0 - vQ.x * vQ.x) * (1.0 - vQ.y) * vC.a; gl_FragColor = vec4(mix(vC.rgb, vec3(1.0, 0.95, 0.8), a * a * 0.7) * a * 1.5, 1.0); }',
    })); sparks_.frustumCulled = false; sparks_.renderOrder = 8; scene.add(sparks_);
    function spark(x, y, z, vx, vy, vz, life, hex, fl) { const p = hot[hh]; hh = (hh + 1) % K; const k = col(hex); p.on = true; p.x = p.px = x; p.y = p.py = y; p.z = p.pz = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.life = life; p.c = k; p.fl = fl === undefined ? -1e9 : fl; }

    /* ----- marks in the dirt ----- */
    const L = 260, W = 2, MP = new Float32Array(L * W * 6), MA = new Float32Array(L * W * 2), mg = new T.BufferGeometry(), mix = []; let mi = 0, lastS = -1e9;
    mg.setAttribute('position', new T.BufferAttribute(MP, 3).setUsage(T.DynamicDrawUsage)); mg.setAttribute('aA', new T.BufferAttribute(MA, 1).setUsage(T.DynamicDrawUsage));
    const uEdge = { value: 0 }, marks = new T.Mesh(mg, new T.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: T.DoubleSide, uniforms: Object.assign({ uTone: { value: new T.Vector3(0.12, 0.08, 0.05) } }, bendU),
      vertexShader: `attribute float aA; varying float vA; varying vec2 vP; ${LS.WIND} void main(){ vP = position.xz; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vA = aA * smoothstep(75.0, 20.0, uS0 + (modelMatrix * vec4(position, 1.0)).z); ${LS.BEND} }`,
      fragmentShader: 'varying float vA; varying vec2 vP; uniform vec3 uTone; void main(){ float n = fract(sin(dot(floor(vP * vec2(9.0, 5.0)), vec2(12.9, 78.2))) * 43758.5); gl_FragColor = vec4(uTone, vA * (0.55 + 0.45 * n)); }',
    })); marks.frustumCulled = false; marks.matrixAutoUpdate = false; marks.renderOrder = 1; scene.add(marks); void uEdge; const at_ = [0, 0];
    for (let i = 0; i < L; i++) { const j = (i + 1) % L; for (let k = 0; k < W; k++) { const a = (i * W + k) * 2, b = (j * W + k) * 2; mix.push(a, a + 1, b + 1, a, b + 1, b); } } mg.setIndex(mix);
    function trail(run, touch, half, dark, cut) {
      if (Math.abs(run.s - lastS) < 0.42 && !cut) return; const jump = cut || Math.abs(run.s - lastS) > 9; lastS = run.s; const put = (al) => {
        for (let k = 0; k < W; k++) { const p = touch[k], q = (mi * W + k) * 2, s = -p.z; for (let e = 0; e < 2; e++) { const x = p.x + (e ? half : -half); LS.toRoom(x, p.z, at_); MP.set([at_[0], run.track.ground(s, x) + 0.02, at_[1]], (q + e) * 3); MA[q + e] = al; } }
        const nx = (mi + 1) % L; for (let k = 0; k < W; k++) { const q = (nx * W + k) * 2; MA[q] = MA[q + 1] = 0; const a = (mi * W + k) * 6, b = (nx * W + k) * 6; for (let e = 0; e < 6; e++) MP[b + e] = MP[a + e]; } mi = nx; };
      if (jump) put(0); put(dark); mg.attributes.position.needsUpdate = mg.attributes.aA.needsUpdate = true;
    }

    /* ----- bits in the light: specks drifting past that catch the sun ----- */
    const motes = []; for (let i = 0; i < (o.low ? 14 : 34); i++) motes.push({ s: -1e9, x: 0, y: 0, p: Math.random() * 9 });
    /* ----- a ring on the ground ----- */
    const rings = []; for (let i = 0; i < 4; i++) { const r = new T.Mesh(new T.RingGeometry(0.90, 1, 56).rotateX(-Math.PI / 2), LS.bend(new T.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide }), 'basic')); r.visible = false; r.frustumCulled = false; r.renderOrder = 4; scene.add(r); rings.push(r); r.userData.t = 9; }

    // A soft light round something hot, for this one picture
    const lamps = []; function glow(x, y, z, size, hex, a) { if (LS.air.glow && lamps.length < 48) lamps.push([x, y, z, size * (0.9 + Math.random() * 0.2), col(hex), a * LS.air.glow, U.uTime.value]); } LS.hot = glow;
    const api = {
      glow, puff, spark, trail, dirt, mud, col, size(h) { m.uniforms.uH.value = h; },
      ring(x, y, z, size, hex) { const r = rings.reduce((a, b) => (a.userData.t > b.userData.t ? a : b)); r.userData.t = 0; r.userData.size = size; r.position.set(x, y + 0.08, z); r.material.color.set(hex || '#fff'); r.visible = true; },
      sparks(x, y, z, n, hex, sp, vz, fl) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, e = rand(0.05, 1.3), v = rand(0.35, 1) * (sp || 12); spark(x, y, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v + (vz || 0), rand(0.25, 0.7), i % 3 ? hex : '#FFE9B8', fl); } },
      dust(x, y, z, n, sp, vz, big) { const b = big || 1; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = rand(0.3, 1) * (sp || 6); puff(x + Math.cos(a) * 0.7, y + 0.2, z + Math.sin(a) * 1.0, Math.cos(a) * v, rand(0.6, 3.0) * b, Math.sin(a) * v + (vz || 0), rand(0.7, 1.5) * (0.7 + 0.3 * b), rand(0.7, 1.2) * b, rand(2.4, 4.4) * b, dirt, 0.50, 0, -0.6, 2.4); } },
      clods(x, y, z, n, sp, vz) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = rand(0.3, 1) * (sp || 6); const p = puff(x, y + 0.1, z, Math.cos(a) * v * 0.7, rand(0.5, 1) * (sp || 6), Math.sin(a) * v * 0.7 + (vz || 0), rand(0.5, 1.1), rand(0.10, 0.30), rand(0.08, 0.22), mud, 1, 2, 22, 0.4); p.fl = y; } },
      coin(x, y, z, vz) { for (let i = 0; i < 6; i++) spark(x, y, z, rand(-6, 6), rand(1, 8), rand(-3, 3) + vz, rand(0.2, 0.42), i % 2 ? '#FFC23A' : '#FFF0B8'); puff(x, y, z, 0, 0, vz, 0.17, 1.0, 2.6, '#FFC94A', 0.55, 1); },
      // Going round a corner in the kitchen: whatever is hanging in the air stays where it is in the room.
      turn(W) { const go = (p) => { const x = p.x, z = p.z + W.s; p.x = x * W.c + z * W.n + W.x; p.z = z * W.c - x * W.n + W.z; if (p.px !== undefined) { p.px = p.x; p.pz = p.z; } const a = p.vx, b = p.vz; p.vx = a * W.c + b * W.n; p.vz = b * W.c - a * W.n; }; for (const p of list) if (p.on) go(p); for (const p of hot) if (p.on) go(p); for (const d of motes) { const x = d.x, z = W.s - d.s; d.x = x * W.c + z * W.n + W.x; d.s = x * W.n - z * W.c - W.z; } },
      update(dt, run, cam, v, calm) {
        marks.matrix.copy(LS.room); if (LS.swing.on) api.turn(LS.swing);
        c.copy(U.uDust.value).convertLinearToSRGB(); const h = U.uHaze.value; dirt[0] = lerp(c.r, h.x, 0.30) * 1.02; dirt[1] = lerp(c.g, h.y, 0.28); dirt[2] = lerp(c.b, h.z, 0.22); c.copy(U.uMud.value).convertLinearToSRGB(); mud[0] = c.r; mud[1] = c.g; mud[2] = c.b; marks.material.uniforms.uTone.value.set(c.r * 0.55, c.g * 0.55, c.b * 0.55); let n = 0;
        for (let i = 0; i < N; i++) {
          const p = list[i]; if (!p.on) continue; p.t += dt; if (p.t >= p.life) { p.on = false; continue; }
          const k = 1 - Math.min(1, p.drag * dt), u = p.t / p.life; p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.fl + 0.05 && p.vy < 0) { p.y = p.fl + 0.05; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; } p.rot += p.spin * dt;
          P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; C[n * 4] = p.r; C[n * 4 + 1] = p.g; C[n * 4 + 2] = p.b; C[n * 4 + 3] = p.a * (p.kind === 1 ? 1 - u * u : p.kind === 2 ? Math.min(1, (1 - u) * 5) : (1 - u) * (1 - u) * Math.min(1, u * 12)); Z[n * 4] = p.s0 + (p.s1 - p.s0) * (p.kind ? u : Math.sqrt(u)); Z[n * 4 + 1] = p.kind === 1 ? 1 : 0; Z[n * 4 + 2] = p.f; Z[n * 4 + 3] = p.rot; n++;
        }
        m.uniforms.uGlowD.value = LS.air.dust; for (const [x, y, z, size, k, a, when] of lamps.splice(0)) { if (n >= N || when !== U.uTime.value) continue; P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; C[n * 4] = k[0]; C[n * 4 + 1] = k[1]; C[n * 4 + 2] = k[2]; C[n * 4 + 3] = a; Z[n * 4] = size; Z[n * 4 + 1] = 1; Z[n * 4 + 2] = 6; Z[n * 4 + 3] = 0; n++; }
        const tw = U.uTime.value; for (const d of motes) {       // drifting specks
          if (n >= N) break; const cs = -cam.position.z; if (d.s < cs + 2.5 || d.s > cs + 46) { d.s = cs + (d.s < -1e8 ? rand(4, 42) : rand(26, 44)); d.x = run.x + rand(-9, 9); d.y = run.y + rand(0.2, 7); } d.x += Math.sin(tw * 0.7 + d.p) * dt * 0.7; d.y += Math.cos(tw * 0.9 + d.p * 2) * dt * 0.4; d.s -= dt * 0.6;
          const a = (0.25 + 0.25 * Math.sin(tw * 3 + d.p * 5)) * (calm ? 0.5 : 1); P[n * 3] = d.x; P[n * 3 + 1] = d.y; P[n * 3 + 2] = -d.s; C[n * 4] = h.x * 0.9; C[n * 4 + 1] = h.y * 0.85; C[n * 4 + 2] = h.z * 0.7; C[n * 4 + 3] = a; Z[n * 4] = 0.085; Z[n * 4 + 1] = 1; Z[n * 4 + 2] = 7; Z[n * 4 + 3] = 0; n++;
        }
        g.setDrawRange(0, n); pts.visible = n > 0; for (const k in g.attributes) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }

        let q = 0; for (let i = 0; i < K; i++) {
          const p = hot[i]; if (!p.on) continue; p.t += dt; if (p.t >= p.life) { p.on = false; continue; } p.vy -= 24 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.fl && p.vy < 0) { p.y = p.fl; p.vy *= -0.45; }
          const u = p.t / p.life, len = 0.045, a = (1 - u) * (0.7 + 0.3 * Math.random()), r = 1, gg = lerp(p.c[1], p.c[1] * 0.45, u), b = lerp(p.c[2], p.c[2] * 0.2, u); for (let e = 0; e < 4; e++) { const w = (q * 4 + e) * 3, x = (q * 4 + e) * 4; SA[w] = p.x; SA[w + 1] = p.y; SA[w + 2] = p.z; SB[w] = p.x - p.vx * len; SB[w + 1] = p.y - p.vy * len; SB[w + 2] = p.z - p.vz * len; SC[x] = p.c[0] * r; SC[x + 1] = gg; SC[x + 2] = b; SC[x + 3] = a; } q++;
        }
        sg.setDrawRange(0, q * 6); sparks_.visible = q > 0; if (q) for (const k of ['position', 'aB', 'aCol']) { const a = sg.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, q * 4 * a.itemSize); a.needsUpdate = true; }
        for (const r of rings) { const u = (r.userData.t += dt / 0.45); if (u >= 1) { r.visible = false; continue; } r.scale.setScalar(1 + r.userData.size * (1 - (1 - u) * (1 - u))); r.material.opacity = (1 - u) * (1 - u) * 0.55; }
      },
      clear() { for (const p of list) p.on = false; for (const p of hot) p.on = false; MA.fill(0); mg.attributes.aA.needsUpdate = true; lastS = -1e9; for (const d of motes) d.s = -1e9; },
    };
    return api;
  };
})();
