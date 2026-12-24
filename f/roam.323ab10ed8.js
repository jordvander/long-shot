/* Long Shot 2: the cameras that are not tied to the car. A loose one for looking round the kitchen and down the garden, one thumb to move and
   the other to look, and the flight he is given the first time he goes there. Also glide(), which is what makes every camera start and stop gently. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, { HOME, clamp, lerp, ease, walk } = Sim;

  // Eases a number towards a place that may itself be moving: sets off gently, arrives gently, never goes past. q: { v: where it is, d: how fast it is going }
  LS.glide = (q, to, time, dt) => { const w = 2 / Math.max(1e-3, time), x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), c = q.v - to, t = (q.d + w * c) * dt; q.d = (q.d - w * t) * e; q.v = to + (c + t) * e; return q.v; };

  // Goes round one thing and looks at it. Point it at something else and it glides over and stops dead there. Drag, and it turns whichever way he likes and stays where he leaves it.
  LS.Orbit = function () {
    const KEYS = ['a', 'e', 'r', 'x', 'y', 'z'], q = {}; for (const k of KEYS) q[k] = { v: 0, d: 0 }; let A = 0, E = 0, time = 0.5, zoom = 1, va = 0, ve = 0;
    const set = (k, v) => { q[k].v = v; q[k].d = 0; };
    return {
      on: false, free: false, q,
      from(pos, look) { const x = pos.x - look.x, y = pos.y - look.y, z = pos.z - look.z, r = Math.hypot(x, y, z) || 1; set('a', (A = Math.atan2(x, z))); set('e', (E = Math.asin(clamp(y / r, -1, 1)))); set('r', r); set('x', look.x); set('y', look.y); set('z', look.z); },
      aim(a, e) { A = q.a.v + Sim.wrap(a - q.a.v); E = e; zoom = 1; time = 0.52; va = ve = 0; this.free = false; },
      drag(x, y, dt) { if (!this.free) { this.free = true; A = q.a.v; E = q.e.v; } A -= x; E = clamp(E + y, -0.16, 1.38); time = 0.09; const k = 1 / Math.max(0.008, dt || 0.016); va += (-x * k - va) * 0.4; ve += (y * k - ve) * 0.4; },
      let() { A += clamp(va * 0.16, -1.3, 1.3); E = clamp(E + clamp(ve * 0.10, -0.4, 0.4), -0.16, 1.38); va = ve = 0; time = 0.30; },
      pinch(k) { zoom = clamp(zoom * k, 0.42, 2.1); if (!this.free) { this.free = true; A = q.a.v; E = q.e.v; time = 0.2; } },
      rest() { va = ve = 0; },
      // How far off to stand for all of these points to fit in the part of the screen that is free. pts: x, y, z, x, y, z and so on, from the middle. w, h: how much of the screen is free, 0 to 1.
      fit(pts, fov, aspect, w, h) {
        const ca = Math.cos(A), sa = Math.sin(A), ce = Math.cos(E), se = Math.sin(E), t = Math.tan((fov * Math.PI) / 360); let r = 1;
        for (let i = 0; i < pts.length; i += 3) { const X = pts[i], Y = pts[i + 1], Z = pts[i + 2], d = X * sa * ce + Y * se + Z * ca * ce; r = Math.max(r, d + Math.abs(X * ca - Z * sa) / (t * aspect * w), d + Math.abs(-X * sa * se + Y * ce - Z * ca * se) / (t * h)); } return r;
      },
      // c: the middle of the thing. r: how far off, and most: the furthest he may back away. floor(x, z): the ground
      step(dt, c, r, most, floor, pos, look) {
        zoom = Math.min(zoom, Math.max(1, most / r)); LS.glide(q.a, A, time, dt); LS.glide(q.e, E, time, dt); LS.glide(q.r, r * zoom, Math.max(0.14, time), dt); LS.glide(q.x, c.x, 0.52, dt); LS.glide(q.y, c.y, 0.52, dt); LS.glide(q.z, c.z, 0.52, dt);
        const { a, e } = { a: q.a.v, e: q.e.v }, R = q.r.v; look.set(q.x.v, q.y.v, q.z.v); pos.set(look.x + Math.sin(a) * Math.cos(e) * R, look.y + Math.sin(e) * R, look.z + Math.cos(a) * Math.cos(e) * R); pos.y = Math.max(pos.y, floor(pos.x, pos.z));
      },
    };
  };

  const DOORX = walk(HOME.door, [0, 0, 0, 0])[0], NEAR = 1.7, GAP = 15, LINTEL = 44, CEIL = 52, PART = 34, STEP = 46, FENCE = 41.5, OVER = 58;      // the doorway: half its width and how tall. PART, STEP: the corner the room has not got
  LS.Roam = function (world) {
    const p = new T.Vector3(), v = new T.Vector3(), want = new T.Vector3(), d = new T.Vector3(), at = new T.Vector3(), eye = { s: 0, x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1 }; let a = 0, e = 0, a1 = 0, e1 = 0, held = 0;
    const face = () => d.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    // How far along the drive this spot counts as being. Indoors only how far from the back door matters: it decides which light, and how much garden to draw.
    const inn = () => (world.track && world.track.map.inn ? LS.inn : null);
    function know(q, f) { if (inn()) return inn().know(q, f, eye); eye.x = q.x; eye.y = q.y; eye.z = q.z; eye.fx = f.x; eye.fy = f.y; eye.fz = f.z; const o = q.z - HOME.south; eye.s = o > 0 ? HOME.door + o : HOME.door - Math.hypot(o, Math.max(0, Math.abs(q.x - DOORX) - GAP)); return eye; }
    const floorAt = (x, z) => (z > HOME.south + 2 ? world.land(HOME.door + z - HOME.south, DOORX - x) : 0);
    // Not through the walls, the ceiling, the fence or the furniture.
    function keepOut(was) {
      if (inn()) return inn().keepOut(p, was);
      const out = p.z > HOME.south - NEAR && was.z > HOME.south - NEAR ? 1 : 0, inDoor = Math.abs(p.x - DOORX) < GAP - NEAR && p.y < LINTEL - NEAR;
      if (p.z > HOME.south - NEAR && p.z < HOME.south + 1.6 + NEAR && !inDoor) { if (out && was.z >= HOME.south + 1.6 + NEAR - 0.01) p.z = HOME.south + 1.6 + NEAR; else if (was.z <= HOME.south - NEAR + 0.01) p.z = HOME.south - NEAR; else { p.x = clamp(p.x, DOORX - GAP + NEAR, DOORX + GAP - NEAR); p.y = Math.min(p.y, LINTEL - NEAR); } }
      if (p.z > HOME.south) { p.x = clamp(p.x, DOORX - FENCE, DOORX + FENCE); p.z = Math.min(p.z, HOME.south + HOME.end - HOME.door + 30); p.y = clamp(p.y, floorAt(p.x, p.z) + NEAR, OVER); }
      else {
        p.x = clamp(p.x, HOME.west + NEAR, HOME.east - NEAR); p.z = Math.max(p.z, HOME.north + NEAR); p.y = clamp(p.y, NEAR, CEIL - NEAR); if (p.x < PART + NEAR && p.z > STEP - NEAR) { if (PART + NEAR - p.x < p.z - STEP + NEAR) p.x = PART + NEAR; else p.z = STEP - NEAR; }
        for (let n = 0; n < 2; n++) for (const [x0, x1, y0, y1, z0, z1] of LS.homeSolid || []) {
          const b = [p.x - x0 + NEAR, x1 + NEAR - p.x, p.y - y0 + NEAR, y1 + NEAR - p.y, p.z - z0 + NEAR, z1 + NEAR - p.z]; let i = 0; for (let k = 1; k < 6; k++) if (b[k] < b[i]) i = k; if (b[i] <= 0) continue;
          if (i === 0) p.x = x0 - NEAR; else if (i === 1) p.x = x1 + NEAR; else if (i === 2) p.y = y0 - NEAR; else if (i === 3) p.y = y1 + NEAR; else if (i === 4) p.z = z0 - NEAR; else p.z = z1 + NEAR;
        }
      }
    }
    // The flight: from down the garden, in through the back door, over the table and round to where he is sitting. [where it is, what it is looking at], in room measurements
    const WAY = [[[208, 46, 372], [205, 16, 135]], [[206, 27, 226], [205, 15, 120]], [[205.5, 20, 146], [200, 15, 70]], [[203, 27, 62], [150, 14, 66]], [[172, 34, 14], [96, 13, 60]], [[112, 33, -34], [44, 14, -60]], [[52, 28, -44], [6, 18, -52]], [[16, 24.5, -34], [0, 18.6, -8]]];
    const curve = (k, u, i) => { const n = WAY.length - 1, t = clamp(u, 0, 1) * n, j = Math.min(n - 1, Math.floor(t)), w = t - j, g = (q) => WAY[clamp(q, 0, n)][k][i], A = g(j - 1), B = g(j), C = g(j + 1), D = g(j + 2); return 0.5 * (2 * B + (C - A) * w + (2 * A - 5 * B + 4 * C - D) * w * w + (3 * B - A - 3 * C + D) * w * w * w); };
    return {
      p, eye, get heading() { return a; },
      // From wherever the camera is now, looking the way it is looking now.
      start(cam) { p.copy(cam.position); cam.getWorldDirection(d); a = a1 = Math.atan2(d.x, -d.z); e = e1 = Math.asin(clamp(d.y, -1, 1)); v.set(0, 0, 0); held = 0; },
      put(x, y, z, turn, tip) { p.set(x, y, z); a = a1 = turn; e = e1 = tip || 0; v.set(0, 0, 0); },
      look(dx, dy) { a1 += dx; e1 = clamp(e1 + dy, -1.45, 1.45); },
      // x: sideways, y: forwards, up: straight up, each -1 to 1. Keep going flat out and it picks up speed, more so down the garden, which is five kilometres long.
      step(dt, x, y, up) {
        { const w = inn() && inn().ride(dt, p, a, e, x || y || up || Math.abs(a1 - a) + Math.abs(e1 - e) > 1e-3); if (w) { a = a1 = w[0]; e = e1 = w[1]; v.set(0, 0, 0); face(); return know(p, d); } }
        const k = 1 - Math.exp(-dt * 16); a += (a1 - a) * k; e += (e1 - e) * k; face(); const go = Math.min(1, Math.hypot(x, y)), out = p.z > HOME.south; held = go > 0.92 ? held + dt : 0;
        want.copy(d).multiplyScalar(y); want.x += Math.cos(a) * x; want.z += Math.sin(a) * x; want.y += up || 0; want.multiplyScalar((out ? 34 : 26) * (1 + ease(0.9, out ? 5 : 3.5, held) * (out ? 3.2 : 0.8)));
        v.lerp(want, 1 - Math.exp(-dt * (go > 0.05 || up ? 5 : 8))); at.copy(p); const n = Math.max(1, Math.ceil((v.length() * dt) / 1.2)); for (let i = 0; i < n; i++) { p.addScaledVector(v, dt / n); keepOut(at); } return know(p, d);
      },
      place(cam) { cam.position.copy(p); cam.lookAt(at.copy(p).add(d)); },
      // u: 0 to 1 along the flight
      fly(u, pos, look) { if (inn()) return inn().fly(u, pos, look, eye); const q = (k, o) => o.set(curve(k, u, 0), curve(k, u, 1), curve(k, u, 2)); q(0, pos); q(1, look); return know(pos, d.copy(look).sub(pos).normalize()); },
    };
  };
})();
