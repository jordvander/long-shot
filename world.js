/* Long Shot: the house he drives through. Rooms, doorways, the tape-measure track, and everything on it. */
(function () {
  'use strict';
  const T = window.THREE, LS = window.LS, Sim = window.Sim, { ROOMS, BASE, clamp, lerp, rng, roomAt } = Sim;
  const CH = 25, VIEW = 285, BACK = 40, X_WALL = 58;

  const now = new Date(), xmas = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);

  /* One entry per room, in driving order. Tracks stay in the blue family so gold coins always stand out. */
  const LOOK = [
    { fog: '#E3C299', top: '#B98A58', sun: '#FFDDA6', sunI: 3.3, sky: '#FFE9CB', gnd: '#B98553', amb: 1.5, env: 'indoor', envI: 0.75, rim: '#FFDFAE',
      track: '#2B69B3', rail: '#F47B20', tick: '#FFF1D0', floor: 'bench', tile: 36, rough: 0.62, wall: 'peg', wt: 30, wh: 120, skirt: '#8A5A33',
      near: ['paintcan', 'tape', 'nut', 'screw', 'woodblock', 'nut', 'screw'], mid: ['screwdriver', 'spanner', 'glue', 'hammer', 'paintcan', 'tape'], far: ['toolbox', 'lampdesk', 'jars'] },
    { fog: '#F3EBD8', top: '#C8E2DD', sun: '#FFF3DC', sunI: 3.1, sky: '#FFFFFF', gnd: '#D9CDB4', amb: 1.75, env: 'indoor', envI: 0.8, rim: '#FFFFFF',
      track: '#12858C', rail: '#F6F3EC', tick: '#FFF6DF', floor: 'tiles', tile: 44, rough: 0.2, wall: 'brick', wt: 44, wh: 120, skirt: '#F6F3EC',
      near: ['sugar', 'strawberry', 'apple', 'salt', 'mug', 'cupcake', 'sugar'], mid: ['teapot', 'milk', 'cereal', 'toaster', 'banana', 'cupcake'], far: ['fridge', 'chairleg', 'cereal'] },
    { fog: '#E9B98C', top: '#A85F4C', sun: '#FFD08C', sunI: 3.0, sky: '#FFDDB8', gnd: '#A8683C', amb: 1.5, env: 'indoor', envI: 0.75, rim: '#FFD39A',
      track: '#6547A8', rail: '#FFC62B', tick: '#FFEFD2', floor: 'parquet', tile: 40, rough: 0.42, wall: 'stripe', wt: 40, wh: 120, skirt: '#F6F3EC',
      near: ['domino', 'skittle', 'dice', 'abc', 'tennis', 'domino', 'skittle'], mid: ['books', 'teddy', 'plant', 'abc'].concat(xmas ? ['gift', 'gift'] : []), far: ['sofa', 'bookcase'].concat(xmas ? ['tree'] : ['plant']) },
    { fog: '#CDE9EF', top: '#4FA3E3', sun: '#FFF4D2', sunI: 3.6, sky: '#DDF1FF', gnd: '#7FB24A', amb: 1.7, env: 'outdoor', envI: 0.75, rim: '#FFF7D8', cloud: 1,
      track: '#3568C8', rail: '#E2392B', tick: '#FFF6DF', floor: 'lawn', tile: 34, rough: 0.95, wall: 'hedge', wt: 40, wh: 30, skirt: '',
      near: ['toadstool', 'dandelion', 'stone', 'snail', 'toadstool', 'stone'], mid: ['daisy', 'tulip', 'can', 'flowerpot', 'gnome', 'daisy', 'tulip'], far: ['fence', 'bigtree', 'shed', 'bigtree'], grass: 9 },
    { fog: '#D3F0F2', top: '#2F97DE', sun: '#FFF1C6', sunI: 3.8, sky: '#E4F6FF', gnd: '#EAD3A0', amb: 1.75, env: 'outdoor', envI: 0.8, rim: '#FFF7D8', cloud: 0.8, sea: true,
      track: '#0F86AE', rail: '#FF7A59', tick: '#FFF6DF', floor: 'sand', tile: 38, rough: 0.96, wall: '',
      near: ['shell', 'starfish', 'castle', 'crab', 'shell', 'starfish'], mid: ['bucket', 'spade', 'icecream', 'beachball', 'castle'], far: ['parasol', 'palm', 'deckchair', 'palm'] },
    { fog: '#171A38', top: '#05060F', sun: '#FFFFFF', sunI: 3.7, sky: '#8FA6FF', gnd: '#5B5D70', amb: 0.85, env: 'moon', envI: 0.9, rim: '#7FB2FF', star: 1,
      track: '#2D3270', rail: '#48E4FF', railGlow: 0.75, tick: '#9FF1FF', floor: 'moon', tile: 60, rough: 0.97, wall: '',
      near: ['crystal', 'moonrock', 'alien', 'crystal', 'moonrock'], mid: ['lander', 'ufo', 'spire', 'cheese', 'spire'], far: ['toyrocket', 'planet', 'spire', 'spire'] },
  ];
  LS.LOOK = LOOK; LS.xmas = xmas;

  /* ---------- a stack of identical things drawn in one go ---------- */
  class Pool {
    constructor(geo, mat, cap, cast) {
      this.geo = geo; this.mat = mat; this.cast = cast; this.n = 0; this.make(cap);
    }
    make(cap) {
      const m = new T.InstancedMesh(this.geo, this.mat, cap);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = !!this.cast; m.receiveShadow = !!this.cast; m.count = 0; m.visible = false;
      this.mesh = m; this.cap = cap;
    }
    begin() { this.n = 0; }
    add(M) { if (this.n < this.cap) this.mesh.setMatrixAt(this.n++, M); }
    end() {
      const m = this.mesh; m.count = this.n; m.visible = this.n > 0;
      if (this.n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, this.n * 16); m.instanceMatrix.needsUpdate = true; }
    }
  }
  LS.Pool = Pool;

  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), E = new T.Euler();
  const place = (x, y, z, rx, ry, rz, sx, sy, sz) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz));

  /* ---------- track pieces built here ---------- */
  function rampGeo(len, hgt, hw, mega) {
    const N = mega ? 16 : 9, t3 = [], y = (t) => hgt * t * t * (1.6 - 0.6 * t) + 0.03;
    for (let i = 0; i < N; i++) {
      const a = i / N, b = (i + 1) / N, za = -a * len, zb = -b * len, ya = y(a), yb = y(b), c = i % 2 ? '#24272C' : '#FFC62B', skirt = mega ? '#E2392B' : '#F47B20';
      const m = Math.min(0.9, len / N * 0.5), zm = (z) => z - m;
      for (const s of [-1, 1]) {     // two halves per row, slanted into an arrow
        const o = s * hw, p1 = [0, ya + (yb - ya) * 0.5, zm(za)], p2 = [o, ya, za], p3 = [o, yb, zb], p4 = [0, yb + (yb - ya) * 0.5 * (i < N - 1 ? 1 : 0), i < N - 1 ? zm(zb) : zb];
        const q = i === 0 ? [0, ya, za] : p1;
        t3.push(s > 0 ? [[q, p2, p3], c, 0.45] : [[q, p3, p2], c, 0.45], s > 0 ? [[q, p3, p4], c, 0.45] : [[q, p4, p3], c, 0.45]);
        const w = [o, 0, za], x = [o, 0, zb];
        t3.push(s > 0 ? [[p2, w, x], skirt, 0.4] : [[p2, x, w], skirt, 0.4], s > 0 ? [[p2, x, p3], skirt, 0.4] : [[p2, p3, x], skirt, 0.4]);
        const e = s * (hw + 0.14), up = 0.2;
        t3.push(s > 0 ? [[[o, ya + up, za], [e, ya + up, za], [e, yb + up, zb]], '#F6F3EC', 0.35] : [[[o, ya + up, za], [e, yb + up, zb], [e, ya + up, za]], '#F6F3EC', 0.35]);
        t3.push(s > 0 ? [[[o, ya + up, za], [e, yb + up, zb], [o, yb + up, zb]], '#F6F3EC', 0.35] : [[[o, ya + up, za], [o, yb + up, zb], [e, yb + up, zb]], '#F6F3EC', 0.35]);
        t3.push(s > 0 ? [[[o, ya + up, za], [o, yb + up, zb], [o, yb, zb]], '#F6F3EC', 0.35] : [[[o, ya + up, za], [o, yb, zb], [o, yb + up, zb]], '#F6F3EC', 0.35]);
        t3.push(s > 0 ? [[[o, ya + up, za], [o, yb, zb], [o, ya, za]], '#F6F3EC', 0.35] : [[[o, ya + up, za], [o, ya, za], [o, yb, zb]], '#F6F3EC', 0.35]);
      }
    }
    const yb = y(1);
    const face = (x, lo, hi, z, c) => t3.push([[[-x, lo, z], [-x, hi, z], [x, hi, z]], c, 0.5], [[[-x, lo, z], [x, hi, z], [x, lo, z]], c, 0.5]);
    face(hw, 0, yb, -len, mega ? '#E2392B' : '#F47B20'); face(hw - 0.35, 0, yb - 0.4, -len - 0.02, mega ? '#8E1F16' : '#A84B0C');      // the back, framed, for when the camera looks round at it
    return LS.solid(t3);
  }

  LS.World = function (scene, o) {
    const low = o.low, renderer = o.renderer;
    const envs = LS.makeEnvs(renderer);

    /* ----- light ----- */
    const sun = new T.DirectionalLight('#fff', 3), hemi = new T.HemisphereLight('#fff', '#888', 1);
    const dir = new T.Vector3(-0.62, 1, 0.42).normalize();
    sun.castShadow = true; sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 34, bottom: -26, near: 10, far: 150 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3;
    scene.add(sun, sun.target, hemi);
    scene.fog = new T.Fog('#fff', 70, VIEW - 10);

    /* ----- sky ----- */
    const raw = (hex) => { const c = new T.Color(hex).convertLinearToSRGB(); return new T.Vector3(c.r, c.g, c.b); };
    const skyU = { uTop: { value: raw('#fff') }, uHor: { value: raw('#fff') }, uCloud: { value: 0 }, uStar: { value: 0 }, uTime: LS.U.uTime, uSun: { value: dir } };
    const sky = new T.Mesh(new T.SphereGeometry(600, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: skyU,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uTop, uHor, uSun; uniform float uCloud, uStar, uTime;
        float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec3 d = normalize(vD); float h = d.y;
          vec3 c = mix(uHor, uTop, smoothstep(-0.02, 0.5, h));
          if (uCloud > 0.01) {
            vec2 p = d.xz / (max(h, 0.0) + 0.16) * 1.5 + vec2(uTime * 0.006, 0.0);
            float f = n2(p) * 0.55 + n2(p * 2.1 + 4.0) * 0.28 + n2(p * 4.3 + 9.0) * 0.17;
            float k = smoothstep(0.5, 0.68, f) * smoothstep(0.0, 0.14, h) * uCloud;
            c = mix(c, mix(vec3(0.86, 0.92, 0.98), vec3(1.0), smoothstep(0.52, 0.8, f)), k * 0.92);
            c += vec3(1.0, 0.94, 0.75) * pow(max(dot(d, uSun), 0.0), 60.0) * 0.5 * uCloud;
          }
          if (uStar > 0.01) {
            vec2 q = vec2(atan(d.x, -d.z) * 26.0, h * 40.0), id = floor(q); float r = h1(id);
            vec2 o = fract(q) - 0.5 - (vec2(h1(id + 3.1), h1(id + 7.7)) - 0.5) * 0.7;
            float s = step(0.62, r) * smoothstep(0.10 + r * 0.06, 0.0, length(o)) * (0.65 + 0.35 * sin(uTime * 2.0 + r * 50.0));
            c += s * uStar * vec3(0.9, 0.95, 1.0);
            vec3 e = normalize(vec3(0.42, 0.34, -1.0)); float a = distance(d, e);
            if (a < 0.17) {
              vec2 u = vec2(dot(d - e, normalize(cross(e, vec3(0,1,0)))), (d - e).y) / 0.17;
              float land = smoothstep(0.5, 0.56, n2(u * 2.6 + 5.0) * 0.65 + n2(u * 6.0) * 0.35), cl = smoothstep(0.52, 0.7, n2(u * 4.0 + uTime * 0.01 + 20.0));
              vec3 g = mix(vec3(0.13, 0.42, 0.86), vec3(0.32, 0.66, 0.34), land); g = mix(g, vec3(1.0), cl * 0.8);
              g *= 0.35 + 0.85 * smoothstep(-0.7, 0.6, dot(vec3(u, sqrt(max(0.0, 1.0 - dot(u, u)))), normalize(vec3(-0.6, 0.6, 0.5))));
              c = mix(c, g, uStar * smoothstep(0.17, 0.166, a));
            }
            c += vec3(0.3, 0.55, 1.0) * smoothstep(0.26, 0.165, a) * step(0.166, a) * 0.5 * uStar;
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

    /* ----- floors and side walls: two of each, this room's and the next one's ----- */
    function ground(kind) {
      const lo = { value: 0 }, hi = { value: 0 }, tile = { value: 30 }, sea = { value: 0 }, skirt = { value: new T.Color() }, top = { value: 100 };
      const mat = new T.MeshStandardMaterial({ map: LS.painted('bench'), roughness: 0.7, metalness: 0 });
      LS.bend(mat, 'ground' + kind, (s) => {
        Object.assign(s.uniforms, { uLo: lo, uHi: hi, uTile: tile, uSea: sea, uSkirt: skirt, uWallTop: top });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uTile;')
          .replace('#include <project_vertex>', `#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;
            vMapUv = ${kind === 'floor' ? 'vW.xz' : kind === 'side' ? 'vW.zy' : 'vW.xy'} / uTile;`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uLo, uHi, uSea, uTime, uWallTop; uniform vec3 uSkirt;')
          .replace('#include <map_fragment>', `
            if (-vW.z < uLo || -vW.z > uHi) discard;
            #include <map_fragment>
            float wet_ = 0.0;
            ${kind === 'floor' ? `if (uSea > 0.5) {
              float e = -33.0 + sin(vW.z * 0.045 + uTime * 0.5) * 5.0 + sin(vW.z * 0.13 - uTime * 0.7) * 1.8;
              wet_ = smoothstep(e + 0.6, e - 0.6, vW.x);
              float damp = smoothstep(e + 9.0, e + 1.0, vW.x);
              diffuseColor.rgb *= 1.0 - 0.28 * damp;
              float dep = smoothstep(0.0, 70.0, e - vW.x), rip = sin(vW.x * 0.32 + sin(vW.z * 0.12 + uTime) * 2.2 + uTime * 0.9);
              vec3 w = mix(vec3(0.10, 0.62, 0.66), vec3(0.015, 0.20, 0.42), dep) + 0.05 * smoothstep(0.86, 1.0, rip);
              float foam = smoothstep(2.6, 0.0, abs(vW.x - e + 0.8)) + 0.75 * smoothstep(1.3, 0.0, abs(vW.x - e + 9.0 + sin(vW.z * 0.07 - uTime * 0.6) * 3.0));
              diffuseColor.rgb = mix(diffuseColor.rgb, mix(w, vec3(0.95), clamp(foam, 0.0, 1.0)), wet_);
            }` : `if (uWallTop > 60.0) {
              diffuseColor.rgb = mix(uSkirt, diffuseColor.rgb, step(9.0, vW.y));
              diffuseColor.rgb *= 1.0 - 0.45 * step(9.0, vW.y) * smoothstep(10.2, 9.0, vW.y) - 0.3 * step(7.6, vW.y) * step(vW.y, 8.0);
            } else diffuseColor.rgb *= 0.55 + 0.45 * smoothstep(0.0, 26.0, vW.y);`}`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.16, wet_);');
      });
      return { mat, set(L, a, b) {
        lo.value = a; hi.value = b; const name = kind === 'floor' ? L.floor : L.wall; if (!name) return false;
        mat.map = LS.painted(name); tile.value = kind === 'floor' ? L.tile : L.wt; mat.roughness = kind === 'floor' ? L.rough : 0.85; sea.value = L.sea ? 1 : 0; top.value = L.wh || 0; if (L.skirt) skirt.value.set(L.skirt); return true;
      } };
    }
    const floorGeo = new T.PlaneGeometry(700, 420, 10, 56).rotateX(-Math.PI / 2).translate(0, 0, -150);
    const wallGeo = new T.PlaneGeometry(420, 1, 56, 4).translate(0, 0.5, 0).rotateY(Math.PI / 2).translate(0, 0, -150);
    const shells = [0, 1].map(() => {
      const f = ground('floor'), w = ground('side');
      const floor = new T.Mesh(floorGeo, f.mat); floor.receiveShadow = true;
      const L = new T.Mesh(wallGeo, w.mat), R = new T.Mesh(wallGeo.clone().scale(-1, 1, 1), w.mat);
      const ix = R.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
      L.position.x = -X_WALL; R.position.x = X_WALL;
      R.geometry.attributes.normal.array.forEach((v, i, a) => { if (i % 3 === 0) a[i] = -Math.abs(v) || 0; });
      for (const m of [floor, L, R]) { m.frustumCulled = false; scene.add(m); }
      return { f, w, floor, L, R, room: -1 };
    });
    function setShell(sh, r) {
      if (sh.room === r) return;
      sh.room = r;
      const on = r >= 0 && r < ROOMS.length; sh.floor.visible = sh.L.visible = sh.R.visible = on;
      if (!on) return;
      const a = r ? ROOMS[r].start : -400, b = ROOMS[r + 1] ? ROOMS[r + 1].start : 1e9, L = LOOK[r];
      sh.f.set(L, a, b); const w = sh.w.set(L, a, b); sh.L.visible = sh.R.visible = w; sh.L.scale.y = sh.R.scale.y = L.wh || 1;
    }

    /* ----- the walls between rooms, each with its own way through ----- */
    const doors = {}, doorGlow = new T.Mesh(new T.PlaneGeometry(1, 1), LS.bend(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }), 'glow'));
    scene.add(doorGlow); doorGlow.visible = false;
    const HOLE = [null, { w: 40, h: 74, kind: 'rect', frame: '#F6F3EC' }, { w: 42, h: 72, kind: 'arch', frame: '#8A5A33' }, { w: 48, h: 74, kind: 'rect', frame: '#F6F3EC', bars: true }, { w: 34, h: 24, kind: 'arch', frame: '#4F9E3A' }, { w: 46, h: 46, kind: 'round', frame: '#48E4FF', glow: 1 }];
    function hole(p, h, grow) {
      const w = h.w / 2 + grow, H = h.h + grow;
      if (h.kind === 'rect') { p.moveTo(-w, -2); p.lineTo(-w, H); p.lineTo(w, H); p.lineTo(w, -2); p.lineTo(-w, -2); }
      if (h.kind === 'arch') { p.moveTo(-w, -2); p.lineTo(-w, H - w); p.absarc(0, H - w, w, Math.PI, 0, true); p.lineTo(w, -2); p.lineTo(-w, -2); }
      if (h.kind === 'round') p.absarc(0, h.h / 2 - 7, w, 0, Math.PI * 2, true);
      return p;
    }
    function door(r) {
      if (doors[r]) return doors[r];
      const h = HOLE[r], L = LOOK[r - 1], g = new T.Group(), tall = L.wh ? Math.max(L.wh, h.h + 14) : 84;
      const wall = new T.Shape(); wall.moveTo(-X_WALL - 90, -2); wall.lineTo(X_WALL + 90, -2); wall.lineTo(X_WALL + 90, tall); wall.lineTo(-X_WALL - 90, tall); wall.closePath();
      wall.holes.push(hole(new T.Path(), h, 0));
      const w = ground('door'); w.set(r === 5 ? { wall: 'space', wt: 46, wh: 40 } : L, -1e9, 1e9);
      const wm = new T.Mesh(new T.ExtrudeGeometry(wall, { depth: 5, bevelEnabled: false, curveSegments: 24 }), w.mat); wm.position.z = -5;
      const fs = hole(new T.Shape(), h, 3); fs.holes.push(hole(new T.Path(), h, -0.4));
      const c = new T.Color(h.frame), fm = new T.Mesh(new T.ExtrudeGeometry(fs, { depth: 8, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 2, curveSegments: 32 }), LS.bend(new T.MeshStandardMaterial({ color: c, roughness: 0.4, emissive: h.glow ? c : '#000', emissiveIntensity: h.glow ? 1.1 : 0 }), 'plain'));
      fm.position.z = -6.5; g.add(wm, fm);
      if (h.bars) for (const x of [-h.w / 2 - 27, h.w / 2 + 27]) {     // windows either side of the garden door
        const win = new T.Mesh(new T.BoxGeometry(38, 58, 1.2), LS.bend(new T.MeshBasicMaterial({ color: '#D9F3FF' }), 'basic')); win.position.set(x, 46, 0.4); g.add(win);
        for (const [bw, bh, dx, dy] of [[42, 3, 0, 30], [42, 3, 0, -30], [3, 63, 20.5, 0], [3, 63, -20.5, 0], [1.6, 58, 0, 0], [38, 1.6, 0, 8]]) { const b = new T.Mesh(new T.BoxGeometry(bw, bh, 2.4), fm.material); b.position.set(x + dx, 46 + dy, 1); g.add(b); }
      }
      g.position.z = -ROOMS[r].start; g.traverse((m) => { m.frustumCulled = false; });
      scene.add(g); return (doors[r] = g);
    }
    // Something behind the start line, for when the camera looks back at the car.
    const backWall = ground('door'); backWall.set(LOOK[0], -1e9, 1e9);
    const back = new T.Mesh(new T.PlaneGeometry(X_WALL * 2, 120, 8, 8).translate(0, 60, 0).rotateY(Math.PI), backWall.mat); back.position.z = 88; scene.add(back);

    /* ----- track ----- */
    const ROWS = 13, X = [];       // cross-section, left to right: x, y, normal x, normal y, 0 = deck / 1 = rail
    { const r = [[-6.3, -0.52, -1, 0], [-6.3, 0.5, -1, 0], [-6.22, 0.62, -0.7, 0.7], [-6.05, 0.68, 0, 1], [-5.88, 0.62, 0.7, 0.7], [-5.72, 0.3, 0.95, 0.3], [-5.5, 0.03, 0.6, 0.8]];
      for (const p of r) X.push([...p, 1]);
      X.push([-5.5, 0, 0, 1, 0], [0, 0, 0, 1, 0], [5.5, 0, 0, 1, 0]);
      for (const p of r.slice().reverse()) X.push([-p[0], p[1], -p[2], p[3], 1]); }
    const trackMat = LS.bend(new T.MeshStandardMaterial({ map: LS.tape(), vertexColors: true, roughness: 0.58, metalness: 0 }), 'track', (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aK; varying vec4 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vK;')
        .replace('#include <map_fragment>', '').replace('#include <color_fragment>', 'float ink_ = texture2D(map, vMapUv).r; diffuseColor.rgb = mix(vColor.rgb, vK.rgb, ink_);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * vK.a + vK.rgb * ink_ * vK.a * 0.6;');
    });
    const decalMat = () => LS.bend(new T.MeshStandardMaterial({ transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'plain');
    const idx = []; for (let r = 0; r < ROWS - 1; r++) for (let i = 0; i < X.length - 1; i++) { if (i === 6 || i === 9) continue; const a = r * X.length + i, b = a + 1, c = a + X.length, d = c + 1; idx.push(a, b, d, a, d, c); }
    const chunks = [];
    function newChunk() {
      const g = new T.BufferGeometry(), n = ROWS * X.length;
      for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['aK', 4], ['uv', 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s).setUsage(T.DynamicDrawUsage));
      g.setIndex(idx);
      const m = new T.Mesh(g, trackMat); m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
      const dg = new T.PlaneGeometry(6.4, 3.2, 1, 4).rotateX(-Math.PI / 2), cv = LS.canvas(256, 128, () => {}), dm = decalMat(); dm.map = LS.tex(cv, { clamp: true });
      const num = new T.Mesh(dg, dm); num.receiveShadow = true; num.frustumCulled = false; num.visible = false; num.renderOrder = 2; scene.add(num);
      return { k: null, m, g, num, cv, text: '' };
    }
    const cA = new T.Color(), cB = new T.Color(), cT = new T.Color();
    function fillChunk(c, k) {
      c.k = k;
      const s0 = k * CH, L = LOOK[roomAt(Math.max(0, s0 + 1))], a = c.g.attributes; let v = 0;
      cA.set(L.track); cB.set(L.rail); cT.set(L.tick);
      for (let r = 0; r < ROWS; r++) {
        const s = s0 + (r / (ROWS - 1)) * CH, h = track.height(s), sl = (track.height(s + 0.4) - track.height(s - 0.4)) / 0.8, q = 1 / Math.sqrt(1 + sl * sl);
        for (const [x, y, nx, ny, rail] of X) {
          a.position.setXYZ(v, x, h + y, -s); a.normal.setXYZ(v, nx, ny * q, ny * sl * q);
          const col = rail ? cB : cA; a.color.setXYZ(v, col.r, col.g, col.b); a.aK.setXYZW(v, cT.r, cT.g, cT.b, rail ? L.railGlow || 0 : 0);
          a.uv.setXY(v, rail ? 0.5 : (x + 5.5) / 11, rail ? 0.4 : s / 10); v++;
        }
      }
      for (const n in a) a[n].needsUpdate = true;
      const at = s0; c.num.visible = false;
      if (at > 0 && at % 50 === 0) {
        const text = at.toLocaleString('en-GB'), x = c.cv.getContext('2d'); x.clearRect(0, 0, 256, 128);
        x.font = '92px "Days One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = L.tick; x.fillText(text, 128, 70, 246);
        c.num.material.map.needsUpdate = true; c.num.visible = true; c.num.material.opacity = 0.9;
        const p = c.num.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const z = ((i / 2) | 0) / 4 * 3.2 - 1.6, s = at + 3.4 - z; p.setY(i, track.height(s) + 0.04); p.setZ(i, -s); } p.needsUpdate = true;
      }
    }

    /* ----- props at the sides ----- */
    const propMat = LS.toy(false), itemMat = LS.toy(false), goldMat = LS.toy(false, null, true), props = {}, itemPools = {};
    const propPool = (n) => { if (!props[n]) { props[n] = new Pool(LS.model(n), propMat, n === 'grass' ? 420 : 56, false); scene.add(props[n].mesh); } return props[n]; };
    const itemPool = (n, geo) => { if (!itemPools[n]) { itemPools[n] = new Pool(geo || LS.model(n), n === 'coin' || n === 'bigcoin' ? goldMat : itemMat, n === 'coin' ? 260 : 60, true); scene.add(itemPools[n].mesh); } return itemPools[n]; };
    const shade = new Pool(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), LS.bend(new T.MeshBasicMaterial({ map: LS.dot(), color: '#000', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'blob'), 700, false);
    shade.mesh.renderOrder = 1; scene.add(shade.mesh);
    const pillar = new Pool(LS.model('pillar'), propMat, 120, false); scene.add(pillar.mesh);
    let seed = 1, track = null;
    const put = (name, x, s, ry, k) => {
      const g = LS.model(name), y = name === 'planet' ? 0 : 0; propPool(name).add(place(x, y, -s, 0, ry, 0, k));
      const w = (g.userData.hi[0] - g.userData.lo[0]) * k, d = (g.userData.hi[2] - g.userData.lo[2]) * k, r = Math.min(Math.max(w, d) * 1.5, 60);
      if (name !== 'planet' && name !== 'grass') shade.add(place(x + r * 0.05, 0.03, -s - r * 0.04, 0, 0, 0, r * (name === 'palm' ? 0.4 : 1), 1, r * (name === 'palm' ? 0.4 : 1)));
    };
    function dress(k) {
      const s0 = k * CH, r = roomAt(Math.max(0, s0 + CH / 2)), L = LOOK[r], start = ROOMS[r].start, end = ROOMS[r + 1] ? ROOMS[r + 1].start : 1e9;
      const near = (s, m) => (r > 0 && s - start < m) || end - s < m;
      for (const side of [-1, 1]) {
        const R = rng(seed * 131 + k * 7 + (side > 0 ? 3 : 0)), pick = (a) => a[(R() * a.length) | 0];
        const n = 1 + ((R() * 2.2) | 0);
        for (let i = 0; i < n; i++) { const s = s0 + ((i + R() * 0.8) / n) * CH, x = side * (9.2 + R() * 4.2); if ((s > 16 || s < -26) && !near(s, 7)) put(pick(L.near), x, s, R() * 6.28, 0.95 + R() * 0.5); else { R(); R(); } }
        if (R() < 0.78) { const s = s0 + R() * CH, x = side * (15.5 + R() * 9.5); if ((s > 8 || s < -30) && !near(s, 12)) put(pick(L.mid), x, s, side * -0.6 + (R() - 0.5) * 1.6, 1.15 + R() * 0.75); }
        if (((k + (side > 0 ? 1 : 0)) % 2 + 2) % 2 === 0) { const s = s0 + R() * 12, sea = L.sea && side < 0, x = side * (sea ? 27 : 32 + R() * 13); if (!near(s, 34)) { const name = L.far[(((k >> 1) + (side > 0 ? 1 : 0)) % L.far.length + L.far.length) % L.far.length]; if (!(sea && name === 'deckchair')) put(name, x, s, side * -1.15 + (R() - 0.5) * 0.5, name === 'planet' ? 1.1 : 1.25 + R() * 0.45); } }
        if (L.grass) for (let i = 0; i < L.grass; i++) { const s = s0 + R() * CH; if (!near(s, 3)) put('grass', side * (8.4 + R() * R() * 34), s, R() * 6.28, 0.7 + R() * 0.9); }
      }
      for (const s of [s0 + 4, s0 + 16]) { const h = track.height(s) - 0.5; if (h > 0.5) for (const x of [-5.2, 5.2]) pillar.add(place(x, 0, -s, 0, 0, 0, 1, h, 1)); }
    }

    /* ----- things on the track ----- */
    const kick = rampGeo(11, 2.3, 2.1), mega = rampGeo(24, 6, 4.4, true);
    let vis = 0, k0 = null, bits = [], pops = [], tidy = 0;
    const padMat = LS.toy(false); padMat.emissive = new T.Color('#000');
    const slopeAt = (it) => { if (it.gy === undefined) { it.gy = track.ground(it.s, it.x); it.rx = Math.atan((track.height(it.s + 0.5) - track.height(it.s - 0.5))); } return it.gy; };
    const ALIVE = { ufo: 1, alien: 1, crab: 1, snail: 1, gnome: 1, beachball: 1 };
    const halo = new Pool(new T.PlaneGeometry(1, 1), LS.bend(new T.MeshBasicMaterial({ map: LS.dot(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, color: '#9BFF6A', opacity: 0.55 }), 'halo'), 24, false);
    scene.add(halo.mesh);

    function drawItems(run, dt, cam) {
      const { items } = track, s = run.s, t = LS.U.uTime.value;
      for (const k in itemPools) itemPools[k].begin(); halo.begin();
      while (vis < items.length && items[vis].s < s - 34) vis++;
      tidy = run.done ? Math.min(1, tidy + dt * 4) : 0;                  // clear a space round the car for the flag
      for (let i = vis; i < items.length; i++) {
        const it = items[i];
        if (it.s > s + VIEW + 60) break;
        if (it.s > s + VIEW - 20 || it.s < s - 30) continue;
        const y = slopeAt(it), z = -it.s;
        if (it.t === 'ramp') { const k = tidy && it.s < s + 26 && it.s + it.len > s - 22 ? 1 - tidy : 1; if (k > 0) itemPool(it.mega ? 'mega' : 'kick', it.mega ? mega : kick).add(place(it.x, track.height(it.s), z, 0, 0, 0, 1, k, 1)); continue; }
        if (it.t === 'pad') { itemPool('pad').add(place(it.x, y + 0.02, z, it.rx, 0, 0, it.hw / 1.6, 1, 1)); continue; }
        if (it.gone || it.t === 'door') continue;
        const q = tidy && Math.abs(it.s - s) < 17 ? 1 - tidy : 1; if (q <= 0) continue;
        switch (it.t) {
          case 'coin': itemPool('coin').add(place(it.x, (it.y || y + 1) + Math.sin(t * 3 + it.s * 0.3) * 0.08, z, 0, t * 3.4 + it.s * 0.16, 0, 1.15 * q)); break;
          case 'big': itemPool('bigcoin').add(place(it.x, (it.y || y + 1) + 0.3, z, 0, t * 2.6, 0, 1.25 * q)); break;
          case 'bat': itemPool('battery').add(place(it.x, y + 1.5 + Math.sin(t * 3) * 0.15, z, 0, t * 2, 0.25, 1.25 * q)); halo.add(M.compose(P.set(it.x, y + 1.5, z), cam.quaternion, S.setScalar(5 * q))); break;
          case 'rkt': itemPool('spare').add(place(it.x, y + 1.5 + Math.sin(t * 3) * 0.15, z, 0.35, t * 2, 0, 1.3 * q)); halo.add(M.compose(P.set(it.x, y + 1.5, z), cam.quaternion, S.setScalar(5 * q))); break;
          case 'mag': break;
          default: {
            const live = ALIVE[it.model], b = live ? Math.sin(t * 5 + it.id) : 0, up = it.model === 'ufo' ? 0.35 + b * 0.2 : live ? Math.abs(b) * 0.14 : 0;
            const face = live || it.model === 'mug' ? 0 : (it.turn - 0.5) * (it.model === 'domino' || it.model === 'castle' ? 0.4 : 1.6);
            itemPool(it.model).add(place(it.x, y + up, z, it.rx, face + (it.model === 'ufo' ? t : b * 0.12), live && it.model !== 'ufo' ? b * 0.06 : 0, q));
          }
        }
      }
      for (let i = bits.length - 1; i >= 0; i--) {                       // things he has sent flying
        const b = bits[i]; b.t += dt; b.vy -= 26 * b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.s += b.vs * dt; b.a += b.w * dt;
        const inside = Math.abs(b.x) < 6, fl = inside ? track.ground(b.s, b.x) : 0;
        if (b.y < fl && b.vy < 0) { b.y = fl; b.vy *= -0.42; b.vs *= 0.7; b.vx *= 0.7; b.w *= 0.6; }
        if (b.t > 3.2) { bits.splice(i, 1); continue; }
        itemPool(b.model).add(place(b.x, b.y, -b.s, b.a * b.ax, b.a * 0.4, b.a * b.az, b.k * (b.t > 2.7 ? (3.2 - b.t) / 0.5 : 1)));
      }
      for (let i = pops.length - 1; i >= 0; i--) {                       // coins on their way into the car
        const p = pops[i]; p.t += dt / 0.2; if (p.t >= 1) { pops.splice(i, 1); continue; }
        const e = p.t * p.t; itemPool(p.big ? 'bigcoin' : 'coin').add(place(lerp(p.x, run.x, e), lerp(p.y, run.y + 1.3, e) + Math.sin(p.t * 3.14) * 1.1, -lerp(p.s, run.s, e), 0, p.t * 14, 0, 1.15 * (1 - e * 0.7)));
      }
      for (const k in itemPools) itemPools[k].end(); halo.end();
    }

    /* ----- moving from one room's light to the next ----- */
    const mixC = (c, a, b, k) => c.set(a).lerp(cB.set(b), k), va = new T.Vector3();
    let mood = -1;
    function light(s) {
      const r = roomAt(Math.max(0, s)), L = LOOK[r], start = ROOMS[r].start, prev = r && s < start + 34 ? LOOK[r - 1] : L, k = r ? clamp((s - start) / 34, 0, 1) : 1, m = r + k;
      if (m === mood) return; mood = m;
      mixC(sun.color, prev.sun, L.sun, k); sun.intensity = lerp(prev.sunI, L.sunI, k);
      mixC(hemi.color, prev.sky, L.sky, k); mixC(hemi.groundColor, prev.gnd, L.gnd, k); hemi.intensity = lerp(prev.amb, L.amb, k);
      mixC(scene.fog.color, prev.fog, L.fog, k); mixC(LS.U.uRim.value, prev.rim, L.rim, k);
      skyU.uTop.value.copy(raw(prev.top)).lerp(va.copy(raw(L.top)), k); skyU.uHor.value.copy(raw(prev.fog)).lerp(va.copy(raw(L.fog)), k);
      skyU.uCloud.value = lerp(prev.cloud || 0, L.cloud || 0, k); skyU.uStar.value = lerp(prev.star || 0, L.star || 0, k);
      const e = k > 0.5 ? L : prev; scene.environment = envs[e.env]; scene.environmentIntensity = e.envI * (0.35 + 0.65 * Math.abs(k * 2 - 1) || 1);
      if (k === 1) scene.environmentIntensity = L.envI;
    }

    /* ----- the two markers: a banner at his best, a flag at his last ----- */
    const cloth = (w, h, cw, ch) => { const c = LS.canvas(cw, ch, () => {}), geo = new T.PlaneGeometry(w, h, 14, 2), side = (map, s) => new T.Mesh(geo, LS.bend(new T.MeshStandardMaterial({ map, side: s, roughness: 0.7 }), 'plain')), front = LS.tex(c, { clamp: true }), rear = front.clone(); rear.wrapS = T.RepeatWrapping; rear.repeat.x = -1; rear.offset.x = 1;      // printed on both sides, so it reads properly from behind too
      const m = side(front, T.FrontSide); m.add(side(rear, T.BackSide)); m.castShadow = true; m.userData.c = c; m.userData.maps = [front, rear]; m.frustumCulled = false; return m; };
    const wave = (m, amp, t, pin) => { const p = m.geometry.attributes.position, w = m.geometry.parameters.width; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5; p.setZ(i, Math.sin(u * 7 - t * 7) * amp * (pin ? u : Math.sin(u * 3.14))); } p.needsUpdate = true; m.geometry.computeVertexNormals(); };
    const best = new T.Group(), last = new T.Group(), stop = new T.Group();
    {
      const tube = LS.bend(new T.MeshStandardMaterial({ color: '#F6F3EC', roughness: 0.35 }), 'plain'), gold = LS.bend(new T.MeshStandardMaterial({ color: '#F4B533', roughness: 0.25, metalness: 0.9 }), 'plain');
      for (const x of [-6.9, 6.9]) { const p = new T.Mesh(new T.CylinderGeometry(0.17, 0.2, 9.6, 16), tube); p.position.set(x, 4.2, 0); const b = new T.Mesh(new T.SphereGeometry(0.42, 20, 14), gold); b.position.set(x, 9.2, 0); p.castShadow = b.castShadow = true; best.add(p, b); }
      best.userData.f = cloth(13.6, 2.7, 1024, 204); best.userData.f.position.y = 7.4; best.add(best.userData.f);
      for (const [g, col] of [[last, '#F6F3EC'], [stop, '#E2392B']]) {
        const pole = LS.model('flag').clone(), low = g === stop ? 1.15 : 0, q = pole.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 1) q.setY(i, q.getY(i) - low);      // a shorter pole for the stop flag, so the number stays in the picture
        const p = new T.Mesh(pole, itemMat); p.castShadow = true; const f = cloth(3.6, 1.9, 384, 204); f.position.set(1.88, 5.35 - low, 0); g.userData.f = f; g.userData.col = col; g.add(p, f); g.scale.setScalar(0.85); }
      for (const g of [best, last, stop]) { g.visible = false; g.traverse((m) => { m.frustumCulled = false; }); scene.add(g); }
    }
    function write(g, text, banner) {
      const c = g.userData.f.userData.c, x = c.getContext('2d'), W = c.width, H = c.height; x.clearRect(0, 0, W, H);
      if (banner) {
        x.fillStyle = '#FFC62B'; x.fillRect(0, 0, W, H); const q = H / 4;
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#1B2430' : '#fff'; x.fillRect(i * q, j * q, q, q); x.fillRect(W - (i + 1) * q, j * q, q, q); }
        x.fillStyle = '#1B2430'; x.font = '118px "Days One", sans-serif';
      } else { x.fillStyle = g.userData.col; x.fillRect(0, 0, W, H); x.fillStyle = g === stop ? '#fff' : '#1B2430'; x.font = '104px "Days One", sans-serif'; }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, H / 2 + 6, W * (banner ? 0.58 : 0.9)); for (const m of g.userData.f.userData.maps) m.needsUpdate = true;
    }
    const flagAt = (g, s) => { g.position.set(g === best ? 0 : 6.05, track.height(s) + (g === best ? 0 : 0.66), -s); };

    const api = {
      sun, hemi, dir, envs, LOOK, itemMat, propMat, goldMat,
      get track() { return track; },
      set(tr, sd, marks) {
        track = tr; seed = sd; vis = 0; k0 = null; bits = []; pops = []; mood = -1; track.ensure(VIEW + 80);
        for (const [g, v] of [[best, marks.best], [last, marks.last]]) { g.visible = v > 5; if (g.visible) { track.ensure(v + 40); write(g, v.toLocaleString('en-GB') + ' m', g === best); flagAt(g, v); } }
        if (marks.last && marks.best && marks.best - marks.last < 6) last.visible = false;
        stop.visible = false;
        for (const c of chunks) c.k = null;
      },
      stopFlag(s, x) {              // planted right beside the car, and it turns to face whoever is looking
        write(stop, Math.floor(s).toLocaleString('en-GB') + ' m'); const px = x + 2.3, base = track.height(s + 1.6) + (px > 5.4 ? 0.6 : 0); stop.position.set(px, base - 6, -(s + 1.6)); stop.userData.y = base; stop.userData.v = 34; stop.visible = true; if (last.visible && Math.abs(last.position.z + s) < 5) last.visible = false; },
      grab(it) { pops.push({ x: it.x, y: it.y || 1.5, s: it.s, t: 0, big: it.t === 'big' }); },
      knock(it, run, hard) {
        const a = it.x >= run.x ? 1 : -1, v = run.v; const R = Math.random;
        bits.push({ model: it.model, x: it.x, y: it.gy || 0, s: it.s + 1, vx: a * (hard ? 13 + R() * 5 : 5 + R() * 9) * (R() < 0.2 && !hard ? -1 : 1), vy: hard ? 11 + R() * 4 : 8 + R() * 7, vs: v * (hard ? 0.5 : 0.8) + 5, a: 0, w: 6 + R() * 9, ax: R() < 0.5 ? 1 : -1, az: a, k: 1, t: 0, g: ROOMS[run.room].g });
        if (bits.length > 26) bits.shift();
      },
      update(run, dt, cam) {
        const s = run.s, t = LS.U.uTime.value;
        track.ensure(s + VIEW + 60);
        const a = Math.floor((s - BACK) / CH), b = Math.floor((s + VIEW) / CH);
        if (a !== k0) {
          k0 = a;
          while (chunks.length < b - a + 2) chunks.push(newChunk());
          for (const c of chunks) if (c.k !== null && (c.k < a || c.k > b + 1)) c.k = null;
          for (let k = a; k <= b + 1; k++) if (!chunks.some((c) => c.k === k)) fillChunk(chunks.find((c) => c.k === null), k);
          for (const c of chunks) { c.m.visible = c.k !== null; if (c.k === null) c.num.visible = false; }
          for (const n in props) props[n].begin(); shade.begin(); pillar.begin();
          for (let k = a; k <= b + 1; k++) dress(k);
          for (const n in props) props[n].end(); shade.end(); pillar.end();
        }
        const r = roomAt(Math.max(0, s)), nextDoor = ROOMS[r + 1] ? ROOMS[r + 1].start : Infinity, prevDoor = r ? ROOMS[r].start : -Infinity;
        const back_ = s - prevDoor < BACK + 20; // still able to see the room behind
        const want = back_ && nextDoor - s > VIEW ? [r, r - 1] : [r, r + 1];
        if (shells[0].room !== want[0] && shells[1].room === want[0]) shells.reverse();
        setShell(shells[0], want[0]); setShell(shells[1], want[1] < ROOMS.length ? want[1] : -1);
        const grid = 1;
        for (const sh of shells) for (const m of [sh.floor, sh.L, sh.R]) m.position.z = -Math.round(s / grid) * grid + 60;
        for (const k in doors) doors[k].visible = false;
        doorGlow.visible = false;
        if (nextDoor - s < VIEW) {
          door(r + 1).visible = true; const h = HOLE[r + 1], d = nextDoor - s, k = clamp((d - 26) / 120, 0, 1);
          const near = clamp((VIEW - 12 - d) / 80, 0, 1); doorGlow.visible = k * near > 0.01; doorGlow.material.color.set(LOOK[r + 1].fog); doorGlow.material.opacity = k * 0.8 * near * near;
          doorGlow.scale.set(h.w, h.kind === 'round' ? h.h : h.h, 1); doorGlow.position.set(0, h.kind === 'round' ? h.h / 2 - 7 : h.h / 2, -nextDoor - 4); if (h.kind === 'round') doorGlow.visible = false;
        }
        if (back_ && r) door(r).visible = s - prevDoor < BACK;
        back.visible = s < 60;
        light(s);
        sky.position.copy(cam.position);
        const cx = 0, cz = -s - 13; sun.target.position.set(cx, run.y * 0.6, cz); sun.position.copy(sun.target.position).addScaledVector(dir, 80);
        if (best.visible) wave(best.userData.f, 0.28, t); if (last.visible) wave(last.userData.f, 0.3, t, true);
        if (stop.visible) { wave(stop.userData.f, 0.3, t, true); stop.rotation.y = Math.atan2(cam.position.x - stop.position.x, cam.position.z - stop.position.z) - 0.12; if (stop.position.y < stop.userData.y || stop.userData.v > 0) { stop.userData.v -= 70 * dt; stop.position.y += stop.userData.v * dt; if (stop.position.y < stop.userData.y && stop.userData.v < 0) { stop.position.y = stop.userData.y; stop.userData.v = 0; } } }
        drawItems(run, dt, cam);
      },
      warm(r) { for (const n of new Set([...LOOK[r].near, ...LOOK[r].mid, ...LOOK[r].far, ...ROOMS[r].heavy.map((h) => h[0]), ...ROOMS[r].light.map((h) => h[0])])) LS.model(n); LS.painted(LOOK[r].floor); if (LOOK[r].wall) LS.painted(LOOK[r].wall); },
      shadowSize(n) { sun.castShadow = n > 0; if (n) { sun.shadow.mapSize.set(n, n); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } },
    };
    return api;
  };
})();
