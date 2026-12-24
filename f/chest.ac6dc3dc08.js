/* Long Shot 2: the chest that drops in front of him. It lands, rattles twice, and the lid comes off. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, { clamp } = window.Sim;
  const HINGE = [0, 1.10, 0.85]; LS.CHEST_LID = [HINGE, HINGE, HINGE];        // where the lid turns: the same on all three. The garage pictures use it too
  LS.Chest = function (scene, mat) {
    const g = new T.Group(), box = new T.Group(); g.add(box); g.visible = false; scene.add(g); let lid = null, y0 = 0;
    // The light that comes out of it: a pool in the bottom of the box and a fan of rays above. Its colour gives away how good the prize is.
    const fan = document.createElement('canvas'); fan.width = 256; fan.height = 256; { const c = fan.getContext('2d'), rays = [-0.62, -0.44, -0.30, -0.13, 0.02, 0.17, 0.33, 0.47, 0.60]; for (let i = 0; i < rays.length; i++) { const a = rays[i], w = 0.035 + 0.05 * ((i * 7) % 4) / 3, L = 200 + ((i * 53) % 56), q = c.createLinearGradient(128, 250, 128 + Math.sin(a) * L, 250 - Math.cos(a) * L); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(0.55, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(128 + a * 70 - 7, 250); c.lineTo(128 + a * 70 + Math.sin(a - w) * L, 250 - Math.cos(a - w) * L); c.lineTo(128 + a * 70 + Math.sin(a + w) * L, 250 - Math.cos(a + w) * L); c.lineTo(128 + a * 70 + 7, 250); c.fill(); } const h = c.createRadialGradient(128, 246, 4, 128, 246, 118); h.addColorStop(0, 'rgba(255,255,255,.95)'); h.addColorStop(0.35, 'rgba(255,255,255,.38)'); h.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = h; c.fillRect(0, 0, 256, 256); }
    const lit = (map, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), LS.bend(new T.MeshBasicMaterial({ map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }), 'basic')); m.renderOrder = 6; m.frustumCulled = false; g.add(m); return m; };
    const glow = new T.Group(), rays = lit(new T.CanvasTexture(fan), 5.4, 5.4), pool = lit(LS.dot(), 3.6, 2.6); g.add(glow); glow.add(rays, pool); rays.position.y = 3.45; pool.rotation.x = -Math.PI / 2; pool.position.y = 0.72; glow.visible = false;
    const mesh = (n) => { const m = new T.Mesh(LS.model(n), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
    return {
      g, show(n, h, tint) {
        rays.material.color.set(tint || '#FFD36A'); pool.material.color.set(tint || '#FFD36A');
        box.clear(); y0 = h; if (LS.has('chest' + (n + 1))) { box.add(mesh('chest' + (n + 1))); lid = new T.Group(); lid.position.set(...HINGE); lid.add(mesh('chestlid' + (n + 1))); box.add(lid); } else { box.add(mesh('crate')); lid = new T.Group(); box.add(lid); }
        g.position.set(0, h + 12, -4.4); g.rotation.y = -0.30; g.visible = true; glow.visible = false;
      },
      step(t) {
        if (!g.visible) return; const f = clamp(t / 0.42, 0, 1); g.position.y = y0 + 12 * (1 - f * f); const sq = t > 0.42 && t < 0.7 ? Math.sin((t - 0.42) * 22) * 0.12 * (1 - (t - 0.42) / 0.28) : 0; box.scale.set(1 + sq, 1 - sq, 1 + sq);
        const r = (a, k) => (t > a && t < a + 0.32 ? Math.sin((t - a) * 60) * k * (1 - (t - a) / 0.32) : 0); box.rotation.z = r(0.95, 0.09) + r(1.45, 0.16); box.position.y = Math.abs(r(1.45, 0.35)); const o = clamp((t - 1.98) / 0.30, 0, 1); if (lid) lid.rotation.x = 1.95 * (1 - Math.pow(1 - o, 3)) + (o >= 1 ? Math.sin((t - 2.28) * 16) * 0.10 * Math.exp(-(t - 2.28) * 6) : 0);
        glow.visible = o > 0; if (o > 0) { const k = 0.86 + 0.14 * Math.sin(t * 27); rays.material.opacity = Math.min(1, o * 1.1) * k; pool.material.opacity = o; rays.scale.set(0.7 + o * 0.3 + (t - 2) * 0.10, 0.4 + o * 0.6 + (t - 2) * 0.14, 1); rays.position.y = 0.75 + 2.7 * rays.scale.y; }
      }, hide() { g.visible = false; },
    };
  };
})();
