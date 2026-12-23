/* Long Shot: sparks, smoke, dust, confetti and speed. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, { clamp } = window.Sim, rand = (a, b) => a + Math.random() * (b - a);

  LS.Fx = function (scene, o) {
    /* ----- puffs and sparks: one list of soft dots, some lit, some smoky ----- */
    const N = o.low ? 260 : 520, P = new Float32Array(N * 3), C = new Float32Array(N * 4), Z = new Float32Array(N * 2), list = []; let head = 0;
    for (let i = 0; i < N; i++) list.push({ on: false });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aCol', new T.BufferAttribute(C, 4)); g.setAttribute('aSize', new T.BufferAttribute(Z, 2));
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uMap: { value: LS.dot() }, uH: { value: 800 }, uBend: LS.U.uBend },
      vertexShader: `attribute vec4 aCol; attribute vec2 aSize; varying vec4 vC; varying float vA, vN; uniform float uH, uBend;
        void main(){ vC = aCol; vA = aSize.y; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vN = smoothstep(2.0, 7.0, -mvPosition.z); ${LS.BEND} vec4 near_ = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + aSize.x * 0.9 + 0.3, 1.0); gl_Position.z = near_.z / near_.w * gl_Position.w; gl_PointSize = clamp(aSize.x * uH * projectionMatrix[1][1] * 0.5 / max(0.5, -mvPosition.z), 0.0, 420.0); }`,
      fragmentShader: 'varying vec4 vC; varying float vA, vN; uniform sampler2D uMap; void main(){ float a = texture2D(uMap, gl_PointCoord).a * vC.a * vN; gl_FragColor = vec4(vC.rgb * a, a * (1.0 - vA)); }',
    });
    const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7; scene.add(pts);
    const c = new T.Color(), raw = {}; const col = (hex) => raw[hex] || (raw[hex] = (() => { c.set(hex).convertLinearToSRGB(); return [c.r, c.g, c.b]; })());
    function puff(x, y, z, vx, vy, vz, life, s0, s1, hex, a, lit, grav, drag) {
      const p = list[head]; head = (head + 1) % N; const k = col(hex);
      Object.assign(p, { on: true, x, y, z, vx, vy, vz, t: 0, life, s0, s1, r: k[0], g: k[1], b: k[2], a, lit: lit ? 1 : 0, grav: grav || 0, drag: drag || 0 });
    }

    /* ----- confetti ----- */
    const K = 170, conf = new T.InstancedMesh(new T.PlaneGeometry(0.34, 0.2), LS.bend(new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false }), 'basic'), K), bits = []; conf.frustumCulled = false; conf.count = 0; scene.add(conf);
    const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), A = new T.Vector3(), S = new T.Vector3(1, 1, 1), hues = ['#E2392B', '#FFC62B', '#2F6FD6', '#3FA34D', '#F58CA6', '#1FA7A0', '#F6F3EC'].map((h) => new T.Color(h));
    for (let i = 0; i < K; i++) conf.setColorAt(i, hues[i % hues.length]);

    /* ----- speed lines ----- */
    const L = o.low ? 20 : 44, lines = new T.InstancedMesh(new T.BoxGeometry(0.045, 0.045, 1), LS.bend(new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 'basic'), L), ls = []; lines.frustumCulled = false; lines.renderOrder = 8; scene.add(lines);
    for (let i = 0; i < L; i++) ls.push({ x: 0, y: 0, s: -1e9 });

    /* ----- shock rings ----- */
    const rings = []; for (let i = 0; i < 4; i++) { const r = new T.Mesh(new T.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2), LS.bend(new T.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide }), 'basic')); r.visible = false; r.frustumCulled = false; r.renderOrder = 4; scene.add(r); rings.push(r); r.userData.t = 9; }

    const api = {
      puff,
      size(h) { m.uniforms.uH.value = h; },
      ring(x, y, z, size, hex) { const r = rings.reduce((a, b) => (a.userData.t > b.userData.t ? a : b)); r.userData.t = 0; r.userData.size = size; r.position.set(x, y + 0.08, z); r.material.color.set(hex || '#fff'); r.visible = true; },
      sparks(x, y, z, n, hex, sp, vz) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, e = rand(0.1, 1.3), v = rand(0.4, 1) * (sp || 12); puff(x, y, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v + (vz || 0), rand(0.25, 0.6), rand(0.16, 0.34), 0.03, i % 3 ? hex : '#FFFFFF', 1, true, 26, 1.2); } },
      dust(x, y, z, n, hex, sp, vz) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = rand(0.3, 1) * (sp || 6); puff(x + Math.cos(a) * 0.6, y + 0.15, z + Math.sin(a) * 0.9, Math.cos(a) * v, rand(0.4, 2.4), Math.sin(a) * v + (vz || 0), rand(0.45, 0.95), rand(0.5, 0.9), rand(1.7, 3), hex, 0.42, false, -1, 2.6); } },
      coin(x, y, z, vz) { for (let i = 0; i < 5; i++) puff(x, y, z, rand(-5, 5), rand(1, 7), rand(-3, 3) + vz, rand(0.2, 0.42), rand(0.3, 0.5), 0.05, i % 2 ? '#FFD75A' : '#FFF6D8', 1, true, 10, 1); puff(x, y, z, 0, 0, vz, 0.16, 1.1, 2.6, '#FFC94A', 0.7, true); },
      confetti(x, y, z, n, vz) { for (let i = 0; i < n; i++) { if (bits.length >= K) bits.shift(); bits.push({ x: x + rand(-6, 6), y: y + rand(-1, 3), z: z + rand(-3, 3), vx: rand(-7, 7), vy: rand(4, 15), vz: rand(-8, 8) + (vz || 0), a: rand(0, 6), b: rand(0, 6), w: rand(-9, 9), t: 0 }); } },
      update(dt, run, cam, v, calm) {
        let n = 0;
        for (let i = 0; i < N; i++) {
          const p = list[i]; if (!p.on) continue; p.t += dt; if (p.t >= p.life) { p.on = false; continue; }
          const k = 1 - Math.min(1, p.drag * dt), u = p.t / p.life; p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; C[n * 4] = p.r; C[n * 4 + 1] = p.g; C[n * 4 + 2] = p.b; C[n * 4 + 3] = p.a * (p.lit ? 1 - u * u : (1 - u) * Math.min(1, u * 9)); Z[n * 2] = p.s0 + (p.s1 - p.s0) * (p.lit ? u : Math.sqrt(u)); Z[n * 2 + 1] = p.lit; n++;
        }
        g.setDrawRange(0, n); pts.visible = n > 0; for (const k in g.attributes) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }

        for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; if (b.t > 3.6) { bits.splice(i, 1); continue; } const q = 1 - Math.min(1, dt * 1.7); b.vx *= q; b.vz *= q; b.vy = Math.max(-4.2, b.vy - 17 * dt); b.x += (b.vx + Math.sin(b.t * 5 + b.a) * 1.6) * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
        for (let i = 0; i < bits.length; i++) { const b = bits[i]; conf.setMatrixAt(i, M.compose(A.set(b.x, b.y, b.z), Q.setFromEuler(E.set(b.a + b.t * b.w, b.b + b.t * 3, b.t * b.w * 0.6)), S.setScalar(b.t > 3 ? (3.6 - b.t) / 0.6 : 1))); }
        conf.count = bits.length; conf.visible = bits.length > 0; if (bits.length) conf.instanceMatrix.needsUpdate = true;

        const fast = calm ? 0 : clamp((v - 42) / 55, 0, 1); lines.visible = fast > 0.01; lines.material.opacity = fast * 0.36;
        if (lines.visible) { for (let i = 0; i < L; i++) { const l = ls[i]; if (l.s < run.s - 8 || l.s > run.s + 160) { const side = Math.random() < 0.5 ? -1 : 1; l.x = side * rand(6.6, 21); l.y = run.y * 0.6 + rand(0.6, 13); l.s = run.s + rand(50, 150); } lines.setMatrixAt(i, M.compose(A.set(l.x, l.y, -l.s), Q.identity(), S.set(1, 1, 2 + v * 0.085))); } lines.instanceMatrix.needsUpdate = true; }
        S.set(1, 1, 1);
        for (const r of rings) { const u = (r.userData.t += dt / 0.45); if (u >= 1) { r.visible = false; continue; } r.scale.setScalar(1 + r.userData.size * (1 - (1 - u) * (1 - u))); r.material.opacity = (1 - u) * (1 - u) * 0.8; }
      },
      clear() { for (const p of list) p.on = false; bits.length = 0; for (const l of ls) l.s = -1e9; },
    };
    return api;
  };
})();
