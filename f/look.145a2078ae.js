/* Long Shot 2: how things look. Rust, dirt, wood grain, low sun and haze, and the models made in Blender. */
(function () {
  'use strict';
  const T = window.THREE, LS = (window.LS = window.LS || {}), Sim = window.Sim, V3 = T.Vector3;

  /* ---------- shared dials ---------- */
  LS.raw = (hex) => { const c = new T.Color(hex).convertLinearToSRGB(); return new V3(c.r, c.g, c.b); };      // the colour exactly as written
  const U = (LS.U = {
    uTime: { value: 0 }, uPix: { value: 0.001 },                // seconds; how big one pixel is a metre away
    uBend: { value: 0.00042 }, uS0: { value: 0 }, uCv: { value: new T.Vector2() }, uWay: { value: new T.Vector4(0, 0, 60, 320) }, uAmp: { value: new T.Vector2() },        // the world falls away ahead, and the road winds from where he is now
    uPaint: { value: new T.Color('#5E7C8C') }, uPaint2: { value: new T.Color('#CDBF9C') }, uFinish: { value: new T.Vector4(0.5, 0, 0, 0.5) },      // roughness, metalness, gold trim, how rusty his paint is
    uRim: { value: new T.Color('#FFC890') }, uDust: { value: new T.Color('#A07C55') }, uMud: { value: new T.Color('#4A3525') },
    uHaze: { value: LS.raw('#FFD08A') }, uFog: { value: 0.006 }, uSunV: { value: new V3(0, 0, 1) },
    uFloor: { value: 0 }, uMuddy: { value: 1 }, uNoise: { value: null },
    uShine: { value: new T.Vector4() }, uDeco: { value: null }, uDecoOn: { value: 0 },      // how clean, how sparkly, how deep the colour is; and what is painted on it
    uRoom: { value: new T.Vector4(1, 0, 0, 0) },                   // which way round the kitchen is, and where in it he is
    uPane: { value: 0 },                                         // 1 indoors: the sun comes through the windows
    uAir: { value: new T.Vector4(0, 0, 0.16, 0) }, uAir2: { value: new T.Vector4(0, 0, 0, 0) },      // how dark the shade of a passing cloud is, how smeared the ground is, how bright an edge is with the sun behind it, sand blowing over the road; and mist lying in the distance, the sun's glare, how deep the ruts are, water in the gutters
  });
  Object.assign(U, LS.Volt.dials());      // how deep the lacquer on it is, and the lightning in the paint: only the M3 has them (volt.js)
  /* ---------- the light and the air, as sets that can be swapped ----------
     sun: where it stands (x across, y up, z behind him). cloud: how dark the shade of a passing cloud. smear: how much the ground streaks under him at speed. rim: how bright
     edges are against the sun. sand: blowing over the road. mist: lying low in the distance. glare: beams and bloom round the sun. ruts: how deep the tracks look. glow: light round
     flames and lamps. dust: how much the dust lights up. wide: how much further the view opens when he is flat out. fill: more light in the shade, for when the sun is ahead. pools: water lying in the gutters, where it is wet. */
  /* The rest of the house is only on a page that says so (index.html) and has its files; everywhere else nobody hears of it. */
  LS.roomsOff = () => window.ROOMS !== 'on' || !window.Sim.MAPS || !window.Sim.MAPS.house;
  const SETS = (LS.LOOKS = {
    now: { sun: [-0.74, 0.50, 0.30], cloud: 0, smear: 0, rim: 0.16, sand: 0, mist: 0, glare: 0, ruts: 0, glow: 0, dust: 0, wide: 0, fill: 0, pools: 0 },
    left: { sun: [-0.74, 0.50, 0.30], cloud: 0.5, smear: 0.45, rim: 0.16, sand: 0.25, mist: 0.5, glare: 0, ruts: 0.7, glow: 1, dust: 0.5, wide: 1, fill: 0, pools: 1 },
    ahead: { sun: [-0.50, 0.40, -0.76], sky: [-0.36, 0.30, -0.88], cloud: 0.5, smear: 0.45, rim: 1.1, sand: 0.25, mist: 0.4, glare: 1, ruts: 0.7, glow: 1, dust: 1, wide: 1, fill: 0.22, pools: 1 },
  });
  LS.air = Object.assign({}, SETS[window.LIGHT] || SETS.now);
  LS.dir = new V3(...LS.air.sun).normalize(); LS.sunAt = new V3(...(LS.air.sky || LS.air.sun)).normalize();      // where the light comes from, and where the sun is painted in the sky: a touch lower, so there is a glimpse of it on a narrow screen

  /* ---------- the picture's "film": soft shoulder, cool shade, warm light ---------- */
  T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
    vec3 CustomToneMapping( vec3 color ) {
      vec3 c = color * toneMappingExposure * 0.62;
      c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 0.90);
      return clamp(c * mix(vec3(0.93, 1.00, 1.09), vec3(1.05, 1.00, 0.92), smoothstep(0.02, 0.55, l)), 0.0, 1.0);
    }`);

  /* ---------- where the road goes ---------- */
  // The rules run on a straight road. Only the picture bends: every point slides sideways by how far the road
  // has wandered by then, measured from where he is now, so the car itself never moves.
  const C = Sim.CURVE, f = (n) => n.toFixed(6); let road = Sim.bends({ k: 0 });
  LS.WIND = `uniform float uBend, uS0; uniform vec2 uCv, uAmp; uniform vec4 uWay;
    float curveC(float s){ float t = clamp((s - uWay.z) / (uWay.w - uWay.z), 0.0, 1.0); return t * t * (3.0 - 2.0 * t) * (uAmp.x * sin(s * ${f(C.f1)} + uWay.x) + uAmp.y * sin(s * ${f(C.f2)} + uWay.y)); }
    vec3 roadBend(vec3 mv){ float s = -dot(viewMatrix[2].xyz, mv - viewMatrix[3].xyz), d = s - uS0, far_ = max(0.0, abs(d) - 14.0); return mv + viewMatrix[0].xyz * (curveC(s) - uCv.x - uCv.y * d) - viewMatrix[1].xyz * (uBend * far_ * far_); }`;
  LS.BEND = '{ mvPosition.xyz = roadBend(mvPosition.xyz); gl_Position = projectionMatrix * mvPosition; }';
  LS.bendU = () => ({ uBend: U.uBend, uS0: U.uS0, uCv: U.uCv, uWay: U.uWay, uAmp: U.uAmp });
  LS.setWay = (track) => { road = track; const w = track.way; U.uWay.value.set(w.p1, w.p2, w.from, w.to); U.uAmp.value.set(w.a1 * w.k, w.a2 * w.k); U.uBend.value = w.k && !track.walk ? 0.00042 : 0; walk = track.walk; LS.swing.on = false; if (!walk) { LS.room.identity(); LS.dir.copy(OUT); U.uRoom.value.set(1, 0, 0, 0); } };
  LS.windAt = (s) => road.curve(s) - U.uCv.value.x - U.uCv.value.y * (s - U.uS0.value);         // the same thing, for the camera
  LS.dropAt = (s) => { const d = Math.max(0, Math.abs(s - U.uS0.value) - 14); return U.uBend.value * d * d; };
  // The kitchen's road really turns, but he still drives on a straight one. So the room, and the sun outside it, are swung round him as he goes,
  // and whatever lies further on is put where the road has got to by then.
  const now_ = [0, 0, 0, 0], then_ = [0, 0, 0, 0], DIR = new V3(-0.74, 0.50, 0.30).normalize(), OUT = LS.dir.clone(); let walk = null;      // DIR: indoors, where the windows are. OUT: on the road
  LS.setLook = (k) => { LS.air = Object.assign({}, SETS.now, typeof k === 'string' ? SETS[k] : k); OUT.set(...LS.air.sun).normalize(); LS.turnSun(0); };
  LS.turnSun = (moon) => { if (walk) return; LS.dir.copy(OUT).lerp(DIR, moon).normalize(); LS.sunAt.set(...(LS.air.sky || LS.air.sun)).normalize().lerp(DIR, moon).normalize(); };      // up on the moon the light always comes from the side: the rocks need it
  LS.room = new T.Matrix4(); LS.swing = { on: false, c: 1, n: 0, x: 0, z: 0, s: 0 };
  LS.wind = (s) => {
    const s0 = U.uS0.value; U.uS0.value = s; U.uCv.value.set(road.curve(s), road.curveSlope(s)); if (!walk) return;
    const [X0, Z0, h0, l0] = now_; walk(s, now_); const [X, Z, h, l] = now_, c = Math.cos(h), n = Math.sin(h), W = LS.swing, x = X0 - X, z = Z0 - Z; W.on = !(l === l0 && l >= 0) && Math.abs(s - s0) < 6;
    if (W.on) { W.c = Math.cos(h - h0); W.n = Math.sin(h - h0); W.x = c * x + n * z; W.z = c * z - n * x - s; W.s = s0; }      // how far everything loose in the air has to be moved round since the last picture
    LS.room.set(c, 0, n, -(c * X + n * Z), 0, 1, 0, 0, -n, 0, c, n * X - c * Z - s, 0, 0, 0, 1); U.uRoom.value.set(c, n, X, Z); LS.dir.set(c * DIR.x + n * DIR.z, DIR.y, c * DIR.z - n * DIR.x); LS.sunAt.copy(LS.dir);
  };
  const place_ = (s) => { walk(s, then_); if (then_[3] === now_[3] && then_[3] >= 0) return false; const x = then_[0] - now_[0], z = then_[1] - now_[1], c = U.uRoom.value.x, n = U.uRoom.value.y; then_[0] = c * x + n * z; then_[1] = c * z - n * x - U.uS0.value; return true; };
  LS.fold = (M, s) => {
    if (!walk || !place_(s)) return M; const E = M.elements, d = then_[2] - now_[2], c = Math.cos(d), n = Math.sin(d); E[14] += s;
    for (let i = 0; i < 16; i += 4) { const a = E[i], b = E[i + 2]; E[i] = a * c - b * n; E[i + 2] = a * n + b * c; } E[12] += then_[0]; E[14] += then_[1]; return M;
  };
  LS.foldAt = (v) => { if (!walk || !place_(-v.z)) return v; const d = then_[2] - now_[2]; v.z = v.x * Math.sin(d) + then_[1]; v.x = v.x * Math.cos(d) + then_[0]; return v; };
  LS.toRoom = (x, z, out) => { const R = U.uRoom.value, a = -z - U.uS0.value; out[0] = walk ? R.z + R.x * x + R.y * a : x; out[1] = walk ? R.w + R.y * x - R.x * a : z; return out; };

  const FOG = `#ifdef USE_FOG
      { float fd_ = vFogDepth, ff_ = 1.0 - exp(-pow(fd_ * uFog, 1.4)); ff_ = max(ff_, smoothstep(fogFar * 0.70, fogFar, fd_));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uHaze, pow(max(0.0, dot(normalize(vMv), uSunV)), 3.0)), ff_); }
    #endif`;

  LS.FOG = FOG;
  // The same, with mist lying in the low ground a long way off, so what stands further back rises out of it
  const FOG2 = FOG.replace('gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor', 'if (uAir2.x > 0.0) { float wy_ = dot(vMv - viewMatrix[3].xyz, viewMatrix[1].xyz); ff_ += (1.0 - ff_) * uAir2.x * exp(-max(0.0, wy_ + 1.0) * 0.16) * smoothstep(45.0, 190.0, fd_); }\n        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor'); if (FOG2 === FOG) console.warn('no mist');
  // Indoors the low sun only gets in where there is glass: one tall window every thirty metres down the wall by the hob, with bars.
  // Further in it comes through the glass in the roof, and at the far end through the open doors.
  const PANES = `uniform float uPane; uniform vec4 uRoom, uAir, uAir2;
    float glass(vec2 p, float e, float w){ vec2 a = vec2(abs(mod(p.x + 27.0, 104.8) - 52.4), abs(mod(p.y + 216.6, 89.2) - 44.6)), b = smoothstep(vec2(w), vec2(-w), a - vec2(15.0, 12.0) + e); return b.x * b.y * smoothstep(0.30, 0.30 + w, abs(a.x - 5.0)); }
    float skylight(vec2 p, float e){ return glass(p, e, 0.2); }
    float panes(){ vec3 w = (vMv - viewMatrix[3].xyz) * mat3(viewMatrix); if (uPane < 0.5) { if (uAir.x < 0.01) return 1.0; vec2 q = w.xz; return 1.0 - uAir.x * smoothstep(0.1, 1.2, sin(q.x * 0.043 - q.y * 0.019 + uTime * 0.21) + sin(q.y * 0.031 + q.x * 0.027 + 1.7 - uTime * 0.16) + 0.6 * sin(q.y * 0.0113 + 4.1 + uTime * 0.05)); }      /* outdoors: the shade of clouds going over */
      float a_ = -w.z - uS0; w.xz = uRoom.zw + vec2(uRoom.x * w.x + uRoom.y * a_, uRoom.y * w.x - uRoom.x * a_); if (w.z > ${(Sim.HOME.south + 0.4).toFixed(1)}) return 1.0;
      float q = max(0.0, w.x + 46.0), up = 52.0 - w.y, d_ = (${Sim.HOME.south.toFixed(1)} - w.z) / 0.3; vec2 c_ = vec2(w.x - up * 1.48, w.z + up * 0.6);
      float top_ = c_.x > -40.0 ? glass(c_, 0.0, 0.25 + up * 0.012) * smoothstep(62.0, 80.0, q) : 0.0, x_ = abs(w.x - 0.74 * d_ - ${Sim.walk(1500, [0, 0, 0, 0])[0].toFixed(2)}), y_ = w.y + 0.5 * d_, door_ = smoothstep(14.8, 14.0, x_) * smoothstep(44.0, 43.0, y_); if (q > 80.0) return max(top_, door_);
      float h = w.y + q * 0.676, t = mod(-w.z - q * 0.405 + 10.0, 30.0), e = 0.22 + q * 0.007;
      float a = smoothstep(0.0, e, t) * smoothstep(16.0 + e, 16.0, t), b = smoothstep(0.35, 0.35 + e, abs(t - 8.0)), k = smoothstep(0.35, 0.35 + e, abs(mod(h, 13.0) - 6.5));
      return max(a * b * k * smoothstep(15.0, 17.0, h) * smoothstep(80.0, 62.0, q), top_); }\n`;
  const SUNLIT = 'float panes_ = panes();\n' + T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= panes_;');
  if (!SUNLIT.includes('*= panes_')) console.warn('the sun shines through walls');

  // Everything that stands on the ground goes through here.
  function bend(mat, key, edit) {
    mat.onBeforeCompile = (s) => {
      for (const k of ['uBend', 'uS0', 'uCv', 'uWay', 'uAmp', 'uTime', 'uHaze', 'uFog', 'uSunV', 'uPane', 'uRoom', 'uAir', 'uAir2']) s.uniforms[k] = U[k];
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vMv;\n' + LS.WIND)
        .replace('#include <project_vertex>', '#include <project_vertex>\n' + LS.BEND + ' vMv = mvPosition.xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform float uTime, uFog, uS0; uniform vec3 uHaze, uSunV; varying vec3 vMv;\n#include <common>\n' + PANES).replace('#include <lights_fragment_begin>', SUNLIT).replace('#include <fog_fragment>', FOG2);
      if (edit) edit(s);
    };
    mat.customProgramCacheKey = () => key;
    return mat;
  }
  LS.bend = bend;

  /* ---------- the material every Blender model uses ---------- */
  // The fourth number on each point says what it is: 1 his main paint, .5 his second paint, .3 wood, .2 left out in the rain,
  // .1 cloth and skin, .03 solid gold (LS.gilded makes those), 0 the rest. Rust, scratches, grain and dirt are worked out from that here, so the models carry no pictures.
  LS.GRIME = `uniform sampler2D uNoise; uniform float uPix;
    // Which picture size to read is worked out by hand: the way it is laid on changes from face to face, and letting the phone choose leaves seams.
    vec3 nz(vec2 uv, float k){ return textureLod(uNoise, uv, max(0.0, log2(k * 256.0 * uPix * length(vMv)) + 0.35)).rgb; }`;
  function toy(isCar, more, gleam, own) {      // own: { key, deco (carries stickers), uniforms, edit }
    const m = new T.MeshStandardMaterial(Object.assign({ roughness: 1, metalness: 1 }, more));
    return bend(m, 'toy' + (isCar ? 'car' : '') + (gleam ? 'gleam' : '') + (LS.lite ? 'lite' : '') + (own ? own.key : ''), (s) => {
      if (isCar) for (const k of ['uShine', 'uDeco', 'uDecoOn', 'uCoat', 'uBolt', 'uVolt', 'uArc']) s.uniforms[k] = U[k]; if (own && own.deco) for (const k of ['uGlow', 'uLive']) s.uniforms[k] = LS.Styles.G[k];
      for (const k of ['uPaint', 'uPaint2', 'uFinish', 'uRim', 'uDust', 'uMud', 'uFloor', 'uMuddy', 'uNoise', 'uPix']) s.uniforms[k] = U[k]; if (own && own.uniforms) Object.assign(s.uniforms, own.uniforms);      // last, so somebody else's car keeps its own colours
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 aC, aM, aN; varying vec4 vC, vM, vO; varying vec3 vP; varying vec2 vH; uniform float uFloor; ${own && own.deco ? 'varying vec3 vE;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vC = vec4(pow(aC.rgb, vec3(2.2)), aC.a); vM = aM; vO = aN; vP = position; vec3 wn_ = aN.xyz; float up_ = position.y;
          #ifdef USE_INSTANCING
            wn_ = mat3(instanceMatrix) * wn_; vP += fract(instanceMatrix[3].xzx * vec3(0.137, 0.071, 0.093)) * 9.0; up_ *= length(instanceMatrix[1].xyz);
          #endif
          ${isCar ? 'up_ = (modelMatrix * vec4(position, 1.0)).y - uFloor;' : ''} ${own && own.deco ? 'vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position;' : ''}
          vH = vec2(normalize(mat3(modelMatrix) * wn_).y, up_);`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          ${isCar ? '#define TOYCAR\nuniform vec4 uShine; uniform sampler2D uDeco; uniform float uDecoOn, uCoat; float coat_ = 0.0, live_on = 0.0; vec3 glow_ = vec3(0.0); ' + LS.Volt.HEAD + 'vec3 hue_(vec3 c, float a){ float q = cos(a); return max(vec3(0.0), c * q + cross(vec3(0.57735), c) * sin(a) + vec3(0.57735) * dot(vec3(0.57735), c) * (1.0 - q)); }' : ''}
          ${own && own.deco ? '#define DECO\nvec4 lamp_ = vec4(0.0); varying vec3 vE;\n' + LS.LIVE + LS.Volt.GLSL : ''}
          ${gleam ? '#define GLEAM' : ''}
          ${isCar ? '#define NEAT neat' : '#define NEAT 0.0'}
          ${LS.lite ? '#define LITE' : ''}
          varying vec4 vC, vM, vO; varying vec3 vP; varying vec2 vH; uniform vec3 uPaint, uPaint2, uRim, uDust, uMud; uniform vec4 uFinish; uniform float uMuddy; float hgt_ = 0.0;
          ${LS.GRIME}`)
        .replace('#include <color_fragment>', `
          vec3 base = vC.rgb; float mR = vM.x, mM = vM.y, kind = vM.w, open_ = vC.a;
          #ifdef USE_MAP
            base *= diffuseColor.rgb;
          #endif
          float isP = step(0.75, kind), isQ = step(0.40, kind) * (1.0 - isP);
          #ifdef TOYCAR
            float k_ = 0.38 + 0.62 * min(1.0, open_ * 1.02), shade_ = pow(k_, 1.76);
            base = mix(base, uPaint2 * shade_, isQ); base = mix(base, uPaint * shade_, isP);
            float isM = max(isP, isQ * step(0.95, uFinish.y)); mR = mix(mR, uFinish.x, isM); mM = mix(mM, uFinish.y, isM); float neat = uShine.x * max(max(isP, isQ), step(0.006, kind) * step(kind, 0.0198)), face_ = abs(dot(normalize(vNormal), normalize(vMv))); if (neat > 0.0) mR = mix(mR, min(mR, uFinish.x + 0.12), isQ);
            if (isP > 0.5 && uShine.y + uShine.z + uShine.w > 0.0) {      // metal flake, deep candy, and paint that changes colour as it turns
              base = mix(base, hue_(base, 1.9 - 2.9 * face_), uShine.w); base = mix(base, mix(pow(base, vec3(1.7)) * 0.55, base * 1.75, face_ * face_), uShine.z);
              vec2 fq = vP.xz * 15.0 + vP.y * 9.0; float fl = nz(fq, 15.0).r * 0.5 + nz(fq.yx * 1.9 + 0.3, 28.0).g * 0.5; base *= 1.0 + uShine.y * ((fl - 0.5) * 0.75 + (face_ - 0.62) * 0.8); mR = max(0.08, mR - uShine.y * max(0.0, fl - 0.60) * 0.5);
            }
            coat_ = uCoat * max(isP, isQ * 0.5); if (uCoat > 0.0 && isQ > 0.5) { mM = 0.72; mR = 0.24; }      // his second colour as well, there: like anodised metal
            if (kind > 0.0059 && kind < 0.0098) {      // whatever shines in the colour of the lightning, and flares up when a pulse of it goes by
              coat_ = 1.0; live_on = 1.0; glow_ = vC.rgb * vM.z * 3.2; if (uBolt.w > 0.0) { float w_ = clamp(vC.r / max(vC.b, 0.001), 0.0, 1.0); glow_ = mix(pow(uBolt.rgb, vec3(2.2)), vec3(1.0), w_) * max(vC.r, max(vC.g, vC.b)) * vM.z * 3.2; }
            }
            if (kind > 0.0142 && kind < 0.0198) {      // two things only that car is made of: carbon fibre, and tinted glass
              coat_ = kind < 0.0176 ? 0.8 : 1.7;
              if (kind < 0.0176) {      // over two, under two, and each strand catches the light along its own way
                vec3 ac_ = abs(vO.xyz); vec2 q_ = (ac_.x > ac_.y && ac_.x > ac_.z ? vP.zy : ac_.y > ac_.z ? vP.xz : vP.xy) / 0.017, i_ = floor(q_), f_ = fract(q_) - 0.5; float over_ = step(mod(i_.x + i_.y, 4.0), 1.5), a_ = mix(f_.y, f_.x, over_), near_ = 1.0 - smoothstep(0.20, 0.65, uPix * length(vMv) / 0.017), s_ = 1.0 - 4.0 * a_ * a_;
                base *= mix(1.0, (over_ > 0.5 ? 1.55 : 0.55) * (0.45 + 0.75 * s_), near_); hgt_ = s_ * near_ * 0.5; mR = 0.42; mM = 0.35;
              } else { base *= 0.6 + 0.9 * smoothstep(0.95, 1.6, vP.y); mR = 0.10; mM = 0.0; }
            }
            #ifdef DECO
              float slab_ = live_on * step(vM.x, 0.09); vec2 b_ = belt_(vP); glow_ *= uBolt.w > 0.0 ? 0.72 + 1.15 * surge_(b_.x) + 0.5 * uVolt.y : 1.0;
              if (uBolt.w > 0.0 && max(isP, slab_) > 0.5) { float px_ = uPix * length(vMv); lamp_ = volt_(vP, vE, px_, textureLod(uNoise, vec2(b_.x * 0.045 - uVolt.x * 0.011, b_.y * 0.06 + uVolt.x * 0.017), 0.0).rgb, textureLod(uNoise, vec2(b_.x * 0.16 + uVolt.x * 0.021, b_.y * 0.20 - uVolt.x * 0.013), 0.0).rgb); base *= 1.0 - lamp_.a; }
              if (uDecoOn > 0.5) { vec3 pf_ = uDecoOn > 1.5 ? fold_(vP, vO.xyz) : vP; float sd_ = vO.x > 0.0 ? 1.0 : 0.0; vec2 ds = vec2(sd_ > 0.5 ? 0.5 - vP.z * 0.2 : 0.5 + vP.z * 0.2, 0.75 - sd_ * 0.25 + clamp((vP.y - 0.35) * 0.2, 0.004, 0.246)), dt_ = vec2(0.5 + pf_.z * 0.2, clamp(0.25 - vP.x * 0.2, 0.004, 0.496));
                vec4 d1 = texture2D(uDeco, ds), d2 = texture2D(uDeco, dt_), dk = mix(d2, d1, smoothstep(0.52, 0.70, abs(vO.x))); if (uDecoOn > 1.5) { lamp_ = live_(dk.rgb, pf_) * max(isP, isQ); dk = vec4(0.0, 0.0, 0.0, lamp_.a); } dk.a *= max(isP, isQ); base = mix(base, dk.rgb * shade_, dk.a); mM = mix(mM, mM * 0.45, dk.a); mR = mix(mR, max(mR, 0.2), dk.a); }
            #endif
            float trim = uFinish.z * step(0.5, vM.y) * (1.0 - isP); base = mix(base, vec3(0.90, 0.52, 0.09) * shade_, trim); mR = mix(mR, 0.2, trim);
          #endif
          #ifdef GLEAM
            base *= 1.25; mM *= 0.45; mR = max(mR, 0.24);
          #else
            vec3 an = abs(vO.xyz); bool aX = an.x > an.y && an.x >= an.z, aY = !aX && an.y >= an.z;
            vec2 uv_ = aX ? vP.zy : aY ? vP.xz : vP.xy;
            vec3 n1 = nz(uv_ * 0.33, 0.33); float fine = nz(uv_ * 1.9 + 0.4, 1.9).g;
            float curv = length(fwidth(vO.xyz)) / max(1e-4, length(fwidth(vP))), edge_ = smoothstep(12.0, 46.0, curv * (0.35 + 1.1 * fine)) * smoothstep(60.0, 25.0, length(vMv));      // sharp corners lose their paint first
            bool wood = kind > 0.24 && kind < 0.40, soft_ = kind > 0.05 && kind < 0.15; float wet_ = kind > 0.15 && kind < 0.24 ? 1.0 : 0.0;
            if (wood) {
              float g = floor(vO.w * 3.175 + 0.5); vec2 q = g < 1.5 ? vec2(vP.x, aY ? vP.z : vP.y) : g < 2.5 ? vec2(vP.y, aX ? vP.z : vP.x) : vec2(vP.z, aY ? vP.x : vP.y);
              if ((g < 1.5 && aX) || (g > 1.5 && g < 2.5 && aY) || (g > 2.5 && !aX && !aY)) q = uv_ * vec2(3.0, 1.0);      // the sawn end
              vec3 w = nz(vec2(q.x * 0.16, q.y * 0.95), 0.95); float st = w.b, l = dot(base, vec3(0.33));
              base = mix(base, l * vec3(1.12, 1.0, 0.88), 0.30 + 0.35 * n1.r); base *= 0.50 + 0.95 * st; base *= 1.0 - 0.65 * smoothstep(0.26, 0.12, st); base = mix(base, base * 1.7 + 0.015, edge_ * 0.5);
              hgt_ = st; mR = 0.92;
            } else if (!soft_) {
              float metal = step(0.35, vM.y), amt = max(wet_ * 0.60, max(isP * uFinish.w, isQ * uFinish.w * 0.8)); amt = max(amt, metal * 0.30);
              float r = n1.r * 0.62 + fine * 0.38, th = 1.0 - amt, rust = smoothstep(th, th + 0.09, r + edge_ * 0.16 + (1.0 - open_) * 0.16) * step(0.01, amt);
              vec3 rc = mix(vec3(0.105, 0.030, 0.010), vec3(0.36, 0.125, 0.036), smoothstep(0.25, 0.8, fine)) * (0.35 + 0.65 * open_);
              float chip = edge_ * smoothstep(0.35, 0.6, n1.g + 0.2) * max(max(isP, isQ), wet_) * (1.0 - rust) * step(0.05, uFinish.w + wet_);
              base *= mix(0.80 + 0.34 * n1.r, 1.0, NEAT * 0.9); base = mix(base, vec3(0.40, 0.37, 0.33) * (0.5 + 0.5 * open_), chip); mR = mix(mR, 0.5, chip); mM = mix(mM, 0.7, chip);
              base = mix(base, rc, rust); mR = mix(mR + (n1.g - 0.5) * 0.24 * (1.0 - NEAT * 0.75), 0.94, rust); mM *= 1.0 - rust * 0.95; hgt_ = rust * (0.4 + fine * 0.6);
            } else base *= 0.84 + 0.28 * n1.r;
            float muck = smoothstep(0.35, 0.95, vH.x) * (0.12 + 0.62 * smoothstep(0.35, 0.75, n1.r)) * (soft_ ? 0.35 : 1.0), low_ = smoothstep(0.85, 0.05, vH.y + (n1.r - 0.5) * 1.1) * uMuddy; muck *= 1.0 - NEAT * 0.86; low_ *= 1.0 - NEAT * 0.55;
            base = mix(base, uDust * (0.62 + 0.6 * fine), muck * 0.62); base = mix(base, mix(uMud, uDust, 0.35 * fine) * (0.6 + 0.6 * n1.g), low_ * 0.72); { float d_ = max(muck * 0.8, low_ * 0.85); mR = mix(mR, 0.96, d_); mM *= 1.0 - d_; }
          #endif
          float au_ = step(0.02, kind) * step(kind, 0.045) * step(0.5, vM.y), glint_ = 0.0;
          if (au_ > 0.5) {      // solid gold: no rust, no dirt, and every few seconds a shine runs along it
            float q_ = nz(vP.xz * 0.9 + vP.y * 0.7, 0.9).r; base = vC.rgb * vec3(1.62, 1.60, 1.30) * (0.90 + 0.20 * q_); mR = vM.x + (q_ - 0.5) * 0.10; mM = 1.0;
            float s_ = fract(vP.z * 0.11 + vP.y * 0.16 + vP.x * 0.05 - uTime * 0.21); glint_ = smoothstep(0.055, 0.0, abs(s_ - 0.5)) * vC.a;
          }
          diffuseColor.rgb = base; mR = clamp(mR, 0.06, 1.0);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mR;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mM;')
        .replace('#include <normal_fragment_maps>', `#if !defined(LITE) && !defined(GLEAM)
            { vec3 sx = dFdx(vMv), sy = dFdy(vMv), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec2 dh = clamp(vec2(dFdx(hgt_), dFdy(hgt_)), -0.4, 0.4) * 0.016; normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); }
          #endif`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = ${isCar ? 'mix(vC.rgb * vM.z * 3.2, glow_, live_on)' : 'vC.rgb * vM.z * 3.2'} + (glint_ * 0.75 + au_ * 0.045) * vec3(1.0, 0.72, 0.26);
          #ifdef DECO
            totalEmissiveRadiance += pow(lamp_.rgb, vec3(2.2)) * 1.7;
          #endif
          #ifdef GLEAM
            totalEmissiveRadiance += base * 0.42;
          #endif`)
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= mix(0.25, 1.0, vC.a);')
        .replace('#include <opaque_fragment>', `
          float rim_ = 1.0 - abs(dot(normal, normalize(vMv)));
          #if defined(TOYCAR) && defined(USE_ENVMAP)
            if (coat_ > 0.0) { vec3 v_ = normalize(vViewPosition), n_ = normalize(vNormal), r_ = reflect(-v_, n_), w_ = inverseTransformDirection(r_, viewMatrix); float f_ = 1.0 - abs(dot(n_, v_)), g_ = f_ * f_, F_ = (0.060 + 0.80 * g_ * g_ * f_) * coat_ * mix(0.30, 1.0, vC.a), s_ = max(0.0, dot(r_, uSunV)), s2_ = s_ * s_; s2_ *= s2_; s2_ *= s2_; s2_ *= s2_;
              vec3 sky_ = getIBLRadiance(v_, n_, 0.045) * vec3(0.84, 0.97, 1.16); float hi_ = smoothstep(0.02, 0.30, w_.y), k_ = nz(w_.xz / (abs(w_.y) + 0.42) * 0.17 + vec2(0.0, uVolt.z * 0.01), 0.02).r; sky_ *= mix(1.0, 0.45 + 1.15 * smoothstep(0.38, 0.64, k_), hi_); sky_ += vec3(0.62, 0.78, 1.0) * (1.35 * smoothstep(0.20, 0.42, w_.y) * smoothstep(0.72, 0.44, w_.y) + 0.05 + 0.40 * hi_ * smoothstep(0.40, 0.66, k_) * smoothstep(1.0, 0.55, w_.y));
              outgoingLight = outgoingLight * (1.0 - F_) + sky_ * F_ + vec3(1.0, 0.90, 0.76) * (pow(s2_, 24.0) * 5.0 + s2_ * s2_ * 0.10) * coat_ * panes_ * vC.a; }
          #endif
          outgoingLight += uRim * rim_ * rim_ * rim_ * (uAir.z < 0.17 ? uAir.z : 0.10 + uAir.z * smoothstep(-0.25, 0.75, dot(normal, uSunV)) * panes_ / (rim_ + 0.25)) * vC.a;
          #include <opaque_fragment>`);
      if (own && own.edit) own.edit(s);
    });
  }
  // The scrap parts come in whatever colour they were found in. Once he has picked a paint, a finish or a sticker,
  // everything that was rust, primer or old blue takes it: the same part, with those bits marked as painted.
  const resprayed = {};
  LS.painted = function (name, mv) {
    const key = name + (mv ? mv.join() : ''); if (resprayed[key]) return resprayed[key]; const g = LS.model(name), c = g.attributes.aC.array, m = new Uint8Array(g.attributes.aM.array), o = new T.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
    for (let i = 0; i < m.length; i += 4) { const kind = m[i + 3] / 255; if (kind > 0.24 || (kind > 0.02 && kind < 0.15)) continue; const r = c[i], G = c[i + 1], b = c[i + 2], hi = Math.max(r, G, b), d = hi - Math.min(r, G, b); if (hi < 12) continue; const rust = r === hi && G >= b && d / hi > 0.45 && (G - b) / d < 0.50 && !(r > 212 && (G - b) / d < 0.2), blue = b === hi && G > r && d / hi > 0.28; if (rust || blue) m[i + 3] = 255; }
    o.setAttribute('aM', new T.BufferAttribute(m, 4, true)); o.setIndex(g.index); o.userData = g.userData;
    if (mv) { const p = g.attributes.position, n = g.attributes.normal, q = new Float32Array(p.count * 3), a = new Float32Array(p.count * 4), ix = new (g.index.array.constructor)(g.index.array); for (let i = 0; i < p.count; i++) { q[i * 3] = p.getX(i) * mv[3] + mv[0]; q[i * 3 + 1] = p.getY(i) + mv[1]; q[i * 3 + 2] = p.getZ(i) + mv[2]; a[i * 4] = n.getX(i) * mv[3]; a[i * 4 + 1] = n.getY(i); a[i * 4 + 2] = n.getZ(i); a[i * 4 + 3] = n.getW(i); } if (mv[3] < 0) for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } o.setAttribute('position', new T.BufferAttribute(q, 3)); const nn = new T.BufferAttribute(a, 4); o.setAttribute('normal', nn); o.setAttribute('aN', nn); o.setIndex(new T.BufferAttribute(ix, 1)); }      // moved to where it goes on the car, so the stickers line up across the parts
    return (resprayed[key] = o);
  };
  LS.toy = toy;
  // The same part again in solid gold: what it was made of only shows in how pale or how deep the gold is. Rubber, cloth and lamps stay as they are.
  const RAMP = [[0, [74, 36, 8]], [0.22, [150, 88, 18]], [0.5, [222, 158, 44]], [0.8, [250, 205, 96]], [1, [255, 232, 160]]], gilt = {};
  LS.gilded = function (name) {
    if (gilt[name]) return gilt[name]; const g = LS.model(name), c = new Uint8Array(g.attributes.aC.array), m = new Uint8Array(g.attributes.aM.array), o = new T.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
    for (let i = 0; i < c.length; i += 4) {
      const kind = m[i + 3] / 255, L = (c[i] * 0.3 + c[i + 1] * 0.59 + c[i + 2] * 0.11) / 255; if (m[i + 2] > 12 || (kind > 0.05 && kind < 0.15) || (L < 0.17 && m[i + 1] < 90 && m[i] > 140)) continue; const v = 0.30 + 0.62 * Math.pow(L, 0.7); let k = 1; while (k < RAMP.length - 1 && v > RAMP[k][0]) k++;
      const [a, p] = RAMP[k - 1], [b, q] = RAMP[k], u = (v - a) / (b - a); for (let e = 0; e < 3; e++) c[i + e] = p[e] + (q[e] - p[e]) * u; m[i] = 36 + (m[i] / 255) * 34; m[i + 1] = 255; m[i + 3] = 8;
    }
    o.setAttribute('aC', new T.BufferAttribute(c, 4, true)); o.setAttribute('aM', new T.BufferAttribute(m, 4, true)); o.setIndex(g.index); o.userData = g.userData; return (gilt[name] = o);
  };
  LS.has = (n) => !!(window.MODELS[n] || shelf[n]);

  /* ---------- how the car is dressed: see looks.js for the lists ---------- */
  const tint_ = new T.Color();
  LS.dress = (p, f, gold, rust, to) => {      // to: whose paint. Nobody said: the player's
    const U = to || LS.U; U.uPaint.value.set(p.a); U.uPaint2.value.set(p.b); if (f.tint) { U.uPaint.value.lerp(tint_.set(f.tint[0]), f.tint[1]); if (f.two) U.uPaint2.value.set(f.two); } if (f.lift) { const [r, g, b] = f.lift; U.uPaint.value.r *= r; U.uPaint.value.g *= g; U.uPaint.value.b *= b; }
    U.uFinish.value.set(f.r === undefined ? p.r || 0.52 : f.r, f.m === undefined ? p.m || 0 : f.m, gold, f.rust === undefined ? rust : f.rust); U.uShine.value.set(f.clean || 0, f.flake || 0, f.candy || 0, f.shift || 0); U.uCoat.value = f.coat || 0;
  };
  LS.stickers = (P) => ({ key: 'deco', deco: true, uniforms: P });
  // A set of paints of its own, for a car that is not the player's
  LS.ownPaint = () => { const V4 = () => ({ value: new T.Vector4() }), C = () => ({ value: new T.Color() }); return { uPaint: C(), uPaint2: C(), uFinish: V4(), uShine: V4(), uFloor: { value: 0 }, uDeco: { value: LS.dot() }, uDecoOn: { value: 0 }, ...LS.Volt.dials() }; };

  /* One sheet holds what is painted on the car: his left side, his right side, and the view from above. 205 dots to the metre.
     Left: the nose is at the left edge. Right: it is at the right edge. Above: the nose is at the left, his right-hand side at the bottom. */
  const MET = 204.8, own_sheet = { c: null, t: null, key: '' };
  const DRAW = {
    stripes(k, p) { k.top((x) => { x.fillStyle = p.b; for (const y of [-0.31, 0.09]) x.fillRect(-10, y * MET, 1044, 0.22 * MET); }); k.sides((x) => { x.fillStyle = p.b; x.fillRect(-10, 186, 1044, 15); x.fillRect(-10, 207, 1044, 5); }); },
    number(k) {
      const disc = (x, cx, cy, r) => { x.fillStyle = '#E8DFC8'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = '#1B1813'; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, r - 7, 0, 7); x.stroke(); };
      k.sides((x) => disc(x, 560, 128, 70)); k.words((x) => { x.font = '118px Stencil, sans-serif'; x.fillStyle = '#1B1813'; x.fillText('1', 560, 134); }, 560); k.top((x) => { disc(x, 250, 0, 74); x.save(); x.translate(250, 0); x.rotate(Math.PI / 2); x.font = '124px Stencil, sans-serif'; x.fillStyle = '#1B1813'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('1', 0, 7); x.restore(); });
    },
    splat(k) {
      const R = Sim.rng(21), hue = ['#E8472B', '#F2B01E', '#3E9BC9', '#7DB63A', '#E57BA6', '#EFE6CF'], one = (x, cx, cy, r) => { x.fillStyle = hue[(R() * hue.length) | 0]; x.beginPath(); const n = 22; for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832, q = r * (i % 2 ? 0.55 + R() * 0.3 : 0.85 + R() * 0.75); x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.fill(); for (let i = 0; i < 9; i++) { const a = R() * 6.3, d = r * (1.2 + R() * 1.4); x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2 + R() * r * 0.16, 0, 7); x.fill(); } if (R() < 0.6) x.fillRect(cx - 3, cy, 6, r * (1.2 + R() * 1.6)); };
      k.sides((x) => { for (let i = 0; i < 15; i++) one(x, R() * 1024, 30 + R() * 190, 14 + R() * 34); }); k.top((x) => { for (let i = 0; i < 24; i++) one(x, R() * 1024, (R() - 0.5) * 480, 14 + R() * 38); });
    },
    taxi(k) {
      k.sides((x) => { for (let i = 0; i < 40; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#1B1813' : '#EFE6CF'; x.fillRect(i * 26, 176 + j * 19, 26, 19); } }); k.words((x) => { x.font = '74px Stencil, sans-serif'; x.lineWidth = 12; x.strokeStyle = '#1B1813'; x.fillStyle = '#F2B01E'; x.strokeText("DAD'S TAXI", 540, 118, 430); x.fillText("DAD'S TAXI", 540, 118, 430); }, 540);
      k.top((x) => { for (let i = 0; i < 40; i++) for (const y of [-248, 210]) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#1B1813' : '#EFE6CF'; x.fillRect(i * 26, y + j * 19, 26, 19); } });
    },
    pins(k, p) {
      const g = p.b === '#2B2723' || p.b === '#23241D' || p.b === '#23201D' || p.b === '#1E1C1A' ? '#E2B245' : p.b, curl = (x, cx, cy, s, d) => { x.beginPath(); x.moveTo(cx - 190 * s * d, cy); x.bezierCurveTo(cx - 80 * s * d, cy, cx - 40 * s * d, cy - 60 * s, cx, cy - 34 * s); x.bezierCurveTo(cx + 26 * s * d, cy - 14 * s, cx - 6 * s * d, cy + 10 * s, cx - 14 * s * d, cy - 12 * s); x.stroke(); };
      k.sides((x) => { x.strokeStyle = g; x.lineCap = 'round'; x.lineWidth = 5; x.beginPath(); x.moveTo(60, 96); x.bezierCurveTo(300, 70, 640, 110, 960, 84); x.stroke(); x.lineWidth = 3; x.beginPath(); x.moveTo(60, 110); x.bezierCurveTo(300, 84, 640, 124, 960, 98); x.stroke(); for (const q of [250, 560, 860]) { curl(x, q, 92, 0.8, 1); x.save(); x.translate(0, 192); x.scale(1, -1); curl(x, q, 92, 0.8, 1); x.restore(); } });
      k.top((x) => { x.strokeStyle = g; x.lineCap = 'round'; for (const s of [1, -1]) { x.save(); x.scale(1, s); x.lineWidth = 5; x.beginPath(); x.moveTo(30, 92); x.bezierCurveTo(300, 150, 660, 110, 1000, 150); x.stroke(); x.lineWidth = 3; x.beginPath(); x.moveTo(30, 106); x.bezierCurveTo(300, 164, 660, 124, 1000, 164); x.stroke(); curl(x, 330, 46, 1, 1); curl(x, 240, 26, 0.7, 1); curl(x, 760, 50, 0.9, -1); x.restore(); } });
    },
    bolt(k) {
      const z = (x, s) => { x.beginPath(); for (const [a, b] of [[40, 150], [330, 44], [312, 104], [600, 40], [570, 104], [980, 66], [640, 176], [664, 124], [380, 196], [402, 138]]) x.lineTo(a, b * s); x.closePath(); x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = '#1B1813'; x.stroke(); const g = x.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, '#FFF1B0'); g.addColorStop(0.4, '#FFD02E'); g.addColorStop(1, '#F08A12'); x.fillStyle = g; x.fill(); };
      k.sides((x) => z(x, 1)); k.top((x) => { x.save(); x.translate(0, -118); z(x, 1); x.restore(); });
    },
    flames(k, p, cool) {
      const ramp = cool ? ['#F4FBFF', '#8FDCFF', '#2F86E0', '#23308F'] : ['#FFF0A8', '#FFC02E', '#F2761B', '#C42A17'], tongue = (x, y0, h, L, seed, up) => {
        const R = Sim.rng(seed), n = 5; x.beginPath(); x.moveTo(-20, y0 + h * 0.62 * up); for (let i = 0; i < n; i++) { const y = y0 + h * up * (0.5 - i / (n - 1)), tip = L * (0.55 + R() * 0.45) * (1 - Math.abs(i - 2) * 0.06), wob = (R() - 0.5) * h * 0.24; x.bezierCurveTo(L * 0.30, y + h * 0.20 * up, tip * 0.62, y + h * 0.16 * up + wob, tip, y + wob * 1.7); x.bezierCurveTo(tip * 0.60, y - h * 0.03 * up + wob * 0.4, tip * 0.46, y - h * 0.09 * up, L * (0.24 + R() * 0.10), y - h * 0.10 * up); } x.lineTo(-20, y0 - h * 0.72 * up); x.closePath();
      }, paint = (x, y0, h, L, seed, up) => { x.lineJoin = 'round'; tongue(x, y0, h, L, seed, up); x.strokeStyle = cool ? '#0E1744' : '#5A1408'; x.lineWidth = 9; x.stroke(); const g = x.createLinearGradient(0, 0, L, 0); g.addColorStop(0, ramp[0]); g.addColorStop(0.28, ramp[1]); g.addColorStop(0.62, ramp[2]); g.addColorStop(1, ramp[3]); x.fillStyle = g; x.fill(); };
      k.sides((x) => { paint(x, 128, 190, 760, 5, 1); x.save(); x.translate(560, 0); paint(x, 146, 120, 400, 9, 1); x.restore(); }); k.top((x) => { paint(x, 110, 250, 700, 7, 1); paint(x, -110, 250, 700, 7, -1); });
    },
    zebra(k) {
      const R = Sim.rng(8), band = (x, h, top) => { x.fillStyle = '#17140F'; for (let i = 0; i < 21; i++) { const a = i * 50 + R() * 14, w = 13 + R() * 13, s = (R() - 0.5) * 70; x.beginPath(); x.moveTo(a, top); x.bezierCurveTo(a + s, top + h * 0.3, a - s, top + h * 0.6, a + s * 0.4, top + h); x.lineTo(a + s * 0.4 + w * 0.5, top + h); x.bezierCurveTo(a - s + w * 1.4, top + h * 0.6, a + s + w * 1.2, top + h * 0.3, a + w, top); x.fill(); } };
      const pale = (x, t, h) => { x.fillStyle = '#E9E1CC'; x.fillRect(-10, t, 1044, h); }; k.sides((x) => { pale(x, 0, 256); band(x, 256, 0); }); k.top((x) => { pale(x, -256, 512); band(x, 256, -256); band(x, 256, 0); });
    },
    camo(k) {
      const R = Sim.rng(31), blobs = (x, t, h) => { x.fillStyle = '#6E6B45'; x.fillRect(-10, t, 1044, h); for (const [c, n] of [['#3E4A2C', 26], ['#8E7B52', 20], ['#28251C', 16]]) for (let i = 0; i < n * (h / 256); i++) { const cx = R() * 1024, cy = t + R() * h, r = 26 + R() * 46; x.fillStyle = c; x.beginPath(); for (let j = 0; j < 9; j++) { const a = (j / 9) * 6.2832, q = r * (0.6 + R() * 0.7); x.lineTo(cx + Math.cos(a) * q * 1.6, cy + Math.sin(a) * q * 0.8); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = c; x.stroke(); x.fill(); } };
      k.sides((x) => blobs(x, 0, 256)); k.top((x) => blobs(x, -256, 512));
    },
    shark(k) {
      k.sides((x) => {
        x.beginPath(); x.moveTo(-20, 96); x.bezierCurveTo(120, 88, 250, 92, 372, 58); x.bezierCurveTo(338, 150, 210, 214, -20, 214); x.closePath(); x.fillStyle = '#A3201A'; x.fill(); x.lineWidth = 12; x.strokeStyle = '#14110D'; x.lineJoin = 'round'; x.stroke(); x.save(); x.clip(); x.fillStyle = '#F3ECDA'; for (let i = 0; i < 9; i++) { const a = -8 + i * 42; x.beginPath(); x.moveTo(a, 92 - i * i * 0.35); x.lineTo(a + 40, 90 - i * i * 0.45); x.lineTo(a + 20, 142 - i * 5); x.fill(); x.beginPath(); x.moveTo(a, 220 - i * i * 1.5); x.lineTo(a + 40, 214 - i * i * 1.6); x.lineTo(a + 20, 164 - i * 4); x.fill(); } x.restore(); x.beginPath(); x.moveTo(-20, 96); x.bezierCurveTo(120, 88, 250, 92, 372, 58); x.bezierCurveTo(338, 150, 210, 214, -20, 214); x.stroke();
        x.fillStyle = '#F3ECDA'; x.beginPath(); x.ellipse(292, 34, 42, 22, -0.16, 0, 7); x.fill(); x.lineWidth = 8; x.stroke(); x.fillStyle = '#14110D'; x.beginPath(); x.arc(282, 36, 12, 0, 7); x.fill(); x.lineWidth = 7; x.lineCap = 'round'; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(560 + i * 34, 70); x.quadraticCurveTo(540 + i * 34, 120, 566 + i * 34, 170); x.stroke(); }
      });
    },
    ghost(k, p) { DRAW.flames(k, p, true); },
  };
  LS.sticker = (id, p, to) => {      // to: a set of paints and a sheet of its own, for somebody else's car. The moving ones only move on the player's
    const U = to || LS.U, sheet = to ? to.sheet || (to.sheet = { c: null, t: null, key: '' }) : own_sheet; if (to ? !DRAW[id] : LS.Styles.live(id)) { if (to) U.uDecoOn.value = 0; return; } if (sheet.t) U.uDeco.value = sheet.t; U.uDecoOn.value = id && DRAW[id] ? 1 : 0; const key = id + p.b; if (!U.uDecoOn.value || sheet.key === key) return; sheet.key = key;
    if (!sheet.c) { sheet.c = document.createElement('canvas'); sheet.c.width = sheet.c.height = 1024; sheet.t = LS.tex(sheet.c, { clamp: true, aniso: 4 }); U.uDeco.value = sheet.t; }
    const x = sheet.c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 1024, 1024); const boxed = (y, h, f) => { x.save(); x.beginPath(); x.rect(0, y, 1024, h); x.clip(); f(); x.restore(); };
    DRAW[id]({
      sides(f) { boxed(0, 256, () => f(x)); boxed(256, 256, () => { x.translate(1024, 256); x.scale(-1, 1); f(x); }); },
      words(f, at) { for (const r of [0, 1]) boxed(r * 256, 256, () => { x.translate(r ? 1024 - at * 2 : 0, r * 256); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; f(x); }); },
      top(f) { boxed(512, 512, () => { x.translate(0, 768); f(x); }); },
    }, p);
    const R = Sim.rng(3); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { x.globalAlpha = 0.25 + R() * 0.75; x.beginPath(); x.ellipse(R() * 1024, R() * 1024, 0.6 + R() * R() * 5, 0.5 + R() * 1.6, R() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; sheet.t.needsUpdate = true;
  };

  /* ---------- models ---------- */
  const bytes = (b) => { const s = atob(b), n = s.length, o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = s.charCodeAt(i); return o; };
  const shelf = {};
  LS.model = function (name) {
    if (shelf[name]) return shelf[name];
    const m = window.MODELS[name];
    if (!m) throw new Error('No model called ' + name);
    const q = new Int16Array(bytes(m.p).buffer), n = q.length / 4, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = (q[i * 4 + k] / 32767) * m.h[k] + m.c[k];
    const g = new T.BufferGeometry(), ix = bytes(m.i).buffer, nor = new T.BufferAttribute(new Int8Array(bytes(m.n).buffer), 4, true);
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', nor); g.setAttribute('aN', nor);        // the same numbers twice: the fourth is which way the wood grain runs
    g.setAttribute('aC', new T.BufferAttribute(bytes(m.k), 4, true)); g.setAttribute('aM', new T.BufferAttribute(bytes(m.m), 4, true));
    g.setIndex(new T.BufferAttribute(m.w === 2 ? new Uint16Array(ix) : new Uint32Array(ix), 1));
    g.userData = { lo: [m.c[0] - m.h[0], m.c[1] - m.h[1], m.c[2] - m.h[2]], hi: [m.c[0] + m.h[0], m.c[1] + m.h[1], m.c[2] + m.h[2]], r: Math.hypot(m.h[0], m.h[2]) };
    m.p = m.n = m.k = m.m = m.i = null;                         // the text copy is no longer needed
    return (shelf[name] = g);
  };

  /* ---------- pictures ---------- */
  const canvas = (LS.canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; });
  LS.tex = function (c, o = {}) {
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = o.clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.colorSpace = o.data ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = o.aniso || LS.aniso || 4; return t;
  };
  LS.pics = {};
  const opened = {}, open = (name) => opened[name] || (opened[name] = (async () => {        // dirt, road and noise, from textures.js. Each is opened once, however many ask for it
    const im = new Image(); im.src = window.PICS[name]; await im.decode(); const t = new T.Texture(im); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = /_n$|noise/.test(name) ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = name === 'noise' ? 1 : LS.aniso || 4; t.needsUpdate = true; LS.pics[name] = t; if (name === 'noise') U.uNoise.value = t;
  })().catch((e) => { opened[name] = null; throw e; }));
  LS.loadPics = () => Promise.all(Object.keys(window.PICS).map(open));

  // The kitchen's models and pictures are only fetched when he goes there.
  let home_ = null; const got_ = {}, add = (LS.fetchFile = (src) => got_[src] || (got_[src] = bring(src).catch((e) => { got_[src] = null; throw e; }))); const bring = (src) => new Promise((ok, no) => { const q = document.createElement('script'); q.src = (window.FILES && FILES[src]) || src; q.onload = ok; q.onerror = () => no(new Error('no ' + src)); document.head.append(q); });
  LS.loadHome = () => home_ || (home_ = Promise.all(['home_models.js', 'home_pics.js', 'home2_models.js', 'garden_models.js', 'garden_pics.js'].map(add)).then(() => LS.loadPics()).then(() => { LS.homeReady = true; }).catch((e) => { home_ = null; throw e; }));
  // What he can buy for the start line, and the dream car that is one of them: two model files and the picture of the moon. Fetched when he owns something out of them, or opens the panel. Without them the yard is as bare as it ever was.
  let yard_ = null; LS.loadYard = () => yard_ || (yard_ = Promise.all(['palace_models.js', 'classic_models.js', 'yard_pics.js'].map(add)).then(() => LS.loadPics()).then(() => { LS.yardReady = true; }).catch((e) => { yard_ = null; throw e; }));
  // before the first picture, if he has any of it. A slow line only gets so long: the game starts without, and the panel asks again.
  LS.yardFirst = (save) => { const K = LS.Looks, w = save.wear || {}; if (!K.YARD.some((q, i) => K.owns(i, save)) && (w.car | 0) !== K.DREAM && (w.hat | 0) !== K.BOWL && (w.top | 0) !== K.MOUSE) return null; return Promise.race([LS.loadYard().catch(() => {}), new Promise((r) => setTimeout(r, 15000))]); };
  // Somebody he is racing may turn up in the dream car, or in the helmet or with the mouse that come in the same file. Until it is here they are in a plain one.
  LS.dreamFor = (save) => { const K = LS.Looks, w = (save && save.wear) || {}; return LS.has('shell_classic') || ((w.car | 0) !== K.DREAM && (w.hat | 0) !== K.BOWL && (w.top | 0) !== K.MOUSE) ? null : LS.fetchFile('classic_models.js').catch(() => {}); };
  // So are Danny and Jordan, one file each, named after them. Dad comes with the game, and his name is left blank.
  const sent = {}; LS.manHere = (id) => !!(id ? window.MEN && window.MEN[id] : window.DAD) && !!LS.pics[id || 'dad'];
  LS.loadMan = (id) => (!id || LS.manHere(id) ? Promise.resolve() : sent[id] || (sent[id] = add(id + '.js').then(() => open(id)).then(() => { if (!LS.manHere(id)) throw new Error('no ' + id); }).catch((e) => { sent[id] = null; throw e; })));

  const made = {};
  LS.dot = () => made.dot || (made.dot = LS.tex(canvas(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 63); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.72)'); g.addColorStop(0.7, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), { clamp: true, data: true, aniso: 1 }));
  // One sheet, four across and two down: four puffs of dust, then two clods of earth, a spark and a soft glow.
  LS.puffs = () => made.puffs || (made.puffs = LS.tex(canvas(512, 512, (x) => {
    const R = Sim.rng(5), blob = (cx, cy, r, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.5, `rgba(255,255,255,${a * 0.55})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
    for (let k = 0; k < 4; k++) for (let i = 0; i < 34; i++) { const a = R() * 6.28, d = Math.pow(R(), 0.7) * 34, r = 12 + R() * 15 * (1 - d / 60); blob(k * 128 + 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0.10 + R() * 0.24); }
    for (let k = 0; k < 2; k++) { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + R() * 0.5, r = 22 + R() * 34; x.lineTo(k * 128 + 64 + Math.cos(a) * r, 192 + Math.sin(a) * r); } x.fill(); }
    blob(320, 192, 62, 1); blob(320, 192, 26, 1); blob(448, 192, 62, 0.9); LS.Styles.sprites(x);
  }), { clamp: true, data: true, aniso: 1 }));

  /* ---------- reflections: little painted skies for the metal to mirror ---------- */
  LS.makeEnvs = function (renderer) {
    const pm = new T.PMREMGenerator(renderer), out = {}; let d = OUT;
    const build = (top, mid, low, ground, lamps) => {
      const sc = new T.Scene(), dome = new T.SphereGeometry(20, 32, 24), col = [], t = new T.Color(), [a, b, c, g] = [top, mid, low, ground].map((h) => new T.Color(h)), P = dome.attributes.position;
      for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 20; if (y > 0) { t.copy(c).lerp(b, Math.min(1, y * 3.2)); t.lerp(a, Math.max(0, Math.min(1, (y - 0.25) * 1.7))); } else t.copy(c).lerp(g, Math.min(1, -y * 9)); const sun = Math.max(0, (P.getX(i) * d.x + P.getZ(i) * d.z) / 20); t.multiplyScalar(1 + 0.8 * sun * sun * Math.max(0, 1 - Math.abs(y) * 1.6)); col.push(t.r, t.g, t.b); }
      dome.setAttribute('color', new T.Float32BufferAttribute(col, 3)); sc.add(new T.Mesh(dome, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
      for (const [w, h, hex, k, p] of lamps) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(hex).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); sc.add(m); }
      const e = pm.fromScene(sc, 0.03, 0.1, 60).texture; sc.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); return e;
    };
    const S = [d.x * 17, d.y * 17, d.z * 17];
    out.dusk = build('#5F7C99', '#B79C84', '#F2B877', '#5A4330', [[4.5, 4.5, '#FFC47A', 34, S], [14, 1.4, '#FFE0B0', 1.6, [2, 7, -16]]]);
    out.beach = build('#6C8296', '#A9A6A0', '#E6CBA4', '#6B6459', [[5, 5, '#FFD59A', 26, S], [20, 2, '#FFFFFF', 1.6, [6, 9, -14]]]);
    d = DIR; S.splice(0, 3, d.x * 17, d.y * 17, d.z * 17); out.moon = build('#020308', '#04060D', '#0A0D18', '#4B4E58', [[4, 4, '#FFFFFF', 46, S], [5, 5, '#4F8BFF', 3, [12, 9, -10]]]);
    out.home = build('#D8CDBB', '#B9AA94', '#A08C72', '#8A7458', [...[-13, -4.5, 4.5, 13].map((z) => [5.4, 9, '#FFF3DC', 7, [-17, 4.5, z]]), ...[[-6, -8], [6, -8], [-6, 0], [6, 0], [-6, 8], [6, 8]].map(([a, b]) => [1.5, 1.5, '#FFE9C8', 16, [a, 15, b]]), [10, 9, '#FFF6E6', 3, [0, 3, -18]]]);
    pm.dispose(); return out;
  };
})();
