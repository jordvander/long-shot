/* Long Shot 2: what he hears. Real recordings from sfx.js (picked and levelled by ../sound/pack.py) and what he shouts, in voice.js.
   The sounds made here out of oscillators only stand in if a recording has not loaded. */
(function () {
  'use strict';
  const LS = (window.LS = window.LS || {}), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  LS.Sound = function (given) {
    let C = given || null, out, fx, bed, voice, real, bank = {}, rounds = {}, ready = null, live = {}, before = {}, now_ = 0, lines = {}, talking = 0, gear = 0, hall, noise, eng = null, on = true, streak = 0, streakT = 0;
    const GEARS = [0, 13, 24, 36, 50, 66, 84, 140], SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

    function build() {
      out = C.createGain(); out.gain.value = 0.7;
      const squash = C.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5; squash.attack.value = 0.004; squash.release.value = 0.16;
      const top = C.createDynamicsCompressor(); top.threshold.value = -7; top.knee.value = 3; top.ratio.value = 20; top.attack.value = 0.001; top.release.value = 0.07; const trim = C.createGain(); trim.gain.value = 0.72;
      out.connect(squash); squash.connect(top); top.connect(trim); trim.connect(C.destination);      // squash evens it out, top stops the loudest moments crackling
      fx = C.createGain(); fx.gain.value = 2.1; fx.connect(out); bed = C.createGain(); bed.gain.value = 0.62; bed.connect(out);      // effects sit well above the motor
      voice = C.createGain(); voice.gain.value = 1.15; voice.connect(top); learn();                  // his voice goes round the squash, so a crash cannot swallow it
      const n = C.sampleRate * 1.5; noise = C.createBuffer(1, n, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      real = C.createGain(); real.gain.value = 1.55; real.connect(out);
      hall = C.createConvolver(); const m = C.sampleRate * 0.9, ir = C.createBuffer(2, m, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < m; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / m, 3.4); } hall.buffer = ir;
      const w = C.createGain(); w.gain.value = 0.4; hall.connect(w); w.connect(out);
      engine();
    }
    /* ----- his voice ----- */
    function learn() {
      const all = window.VOICE || {}; lines = {};
      for (const when in all) { lines[when] = []; for (const [, src] of all[when]) try { const b = atob(src.split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); C.decodeAudioData(u.buffer, (buf) => lines[when].push(buf), () => {}); } catch (e) { /* that one stays unsaid */ } }
    }
    function say(when) {                                 // any one of the lines for this moment, picked at random. One at a time: he never talks over himself
      const a = lines[when], now = C.currentTime; if (!a || !a.length || now < talking) return;
      const s = C.createBufferSource(), at = now + 0.09; s.buffer = a[(Math.random() * a.length) | 0]; talking = at + s.buffer.duration; s.connect(voice); const h = C.createGain(); h.gain.value = 0.16; s.connect(h); h.connect(hall); s.start(at);
      bed.gain.setTargetAtTime(0.26, now, 0.03); bed.gain.setTargetAtTime(0.62, talking, 0.14);      // the motor drops back while he does
    }
    /* ----- the recordings ----- */
    // Unpacked one at a time once the game is up, so nothing stutters. What he hears first comes first.
    const FIRST = ['ratchet', 'tap', 'launch0', 'launch1', 'launch3', 'launch4', 'swish', 'bell', 'coin', 'boost', 'planks', 'land', 'tapd', 'crate', 'cone', 'drum'];
    function load() {
      if (ready) return ready; const S = window.SFX || {}, L = window.LOOPS || {}, D = given || (window.OfflineAudioContext ? new OfflineAudioContext(1, 1, 44100) : null), open = (b64) => new Promise((ok) => { try { const b = atob(b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); D.decodeAudioData(u.buffer, ok, () => ok(null)); } catch (e) { ok(null); } });
      const keys = Object.keys(S).sort((a, b) => (FIRST.indexOf(b) >= 0) - (FIRST.indexOf(a) >= 0) || FIRST.indexOf(a) - FIRST.indexOf(b));
      return (ready = !D ? Promise.resolve() : (async () => { for (const k of ['mower', 'v8', 'grind', 'stretch']) if (L[k]) { const b = await open(L[k][0]); if (b) rounds[k] = [b, L[k][1], L[k][2]]; } for (const k of keys) { bank[k] = (await Promise.all(S[k].map(open))).filter(Boolean); S[k] = null; } for (const k in L) if (!rounds[k]) { const b = await open(L[k][0]); if (b) rounds[k] = [b, L[k][1], L[k][2]]; } for (const k in L) L[k][0] = ''; })());
    }
    // Play one of the takes: never the same one twice running, never at quite the same pitch. False if it has not loaded, and the made-up one steps in.
    function hit(k, o = {}) {
      const a = bank[k]; if (!a || !a.length) return false; let i = (Math.random() * a.length) | 0; if (a.length > 1 && i === before[k]) i = (i + 1) % a.length; before[k] = i;
      const s = C.createBufferSource(), g = C.createGain(), at = C.currentTime + (o.at || 0); s.buffer = a[i]; s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - 0.5) * (o.still ? 0 : 0.08)); g.gain.value = o.vol === undefined ? 1 : o.vol; s.connect(g); g.connect(real); if (o.hall) { const h = C.createGain(); h.gain.value = o.hall; g.connect(h); h.connect(hall); } s.start(at); return true;
    }
    // Something that goes on: started when it is needed, let go when it has been quiet for a bit.
    function round(k, vol, rate, dull, dt) {
      const q = rounds[k]; if (!q) return false; let L = live[k];
      if (vol < 0.004) { if (L) { go(L.g.gain, 0, 0.09); L.idle += dt; if (L.idle > 1.2) { try { L.s.stop(); } catch (e) { /* already stopped */ } L.g.disconnect(); delete live[k]; } } return true; }
      if (!L) { const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = q[0]; s.loop = true; s.loopStart = q[1]; s.loopEnd = q[1] + q[2]; f.type = 'lowpass'; f.frequency.value = dull || 16000; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(bed); s.playbackRate.value = rate || 1; s.start(0, q[1] + Math.random() * q[2] * 0.9); L = live[k] = { s, f, g, idle: 0 }; }
      L.idle = 0; go(L.g.gain, vol, 0.07); if (rate) go(L.s.playbackRate, rate, 0.05); if (dull) go(L.f.frequency, dull, 0.07); return true;
    }
    /* ----- the three things that never stop: motor, wind and tyres ----- */
    function engine() {
      const mk = (type, f) => { const o = C.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; }, ga = (v) => { const g = C.createGain(); g.gain.value = v; return g; };
      const a = mk('sawtooth', 50), b = mk('square', 25), w = mk('sine', 300), f = C.createBiquadFilter(), g = ga(0), wg = ga(0), bg = ga(0.5);
      f.type = 'lowpass'; f.frequency.value = 300; f.Q.value = 2.4; a.connect(f); b.connect(bg); bg.connect(f); f.connect(g); g.connect(bed); w.connect(wg); wg.connect(bed);
      const loop = (type, fr, q) => { const s = C.createBufferSource(); s.buffer = noise; s.loop = true; s.start(); const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.value = fr; fl.Q.value = q; const k = ga(0); s.connect(fl); fl.connect(k); k.connect(bed); return { fl, k }; };
      eng = { a, b, w, f, g, wg, wind: loop('bandpass', 700, 0.5), roll: loop('lowpass', 260, 0.8), grind: loop('bandpass', 2300, 1.6), rattle: loop('bandpass', 950, 5), jet: loop('bandpass', 420, 0.7), pull: loop('bandpass', 500, 5) };
    }
    const go = (p, v, t) => p.setTargetAtTime(v, C.currentTime, t || 0.05);

    function tone(type, f0, f1, t, vol, o = {}) {
      const s = C.currentTime + (o.at || 0), q = C.createOscillator(), g = C.createGain(); q.type = type; q.frequency.setValueAtTime(f0, s); if (f1 !== f0) q.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + t);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + (o.in || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, s + t);
      let end = g; if (o.lp) { const l = C.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = o.lp; g.connect(l); end = l; } q.connect(g); end.connect(fx); if (o.hall) end.connect(hall); q.start(s); q.stop(s + t + 0.05);
    }
    function hiss(type, f0, f1, q, t, vol, o = {}) {
      const s = C.currentTime + (o.at || 0), b = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); b.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, s); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), s + t);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + (o.in || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, s + t); b.connect(f); f.connect(g); g.connect(fx); if (o.hall) g.connect(hall); b.start(s, Math.random() * 0.4); b.stop(s + t + 0.05);
    }
    const note = (n) => 440 * Math.pow(2, n / 12);
    const MADE = {
      tap() { tone('triangle', 620, 420, 0.07, 0.3); },
      no() { tone('square', 170, 120, 0.13, 0.2, { lp: 900 }); },
      notch(k) { tone('triangle', 180 + k * 330, 150 + k * 300, 0.045, 0.24); hiss('bandpass', 1500 + k * 1500, 1200, 4, 0.03, 0.14); },
      green() { tone('sine', 880, 880, 0.09, 0.22); },
      launch(p, tier) {
        hiss('bandpass', 300, 2400, 0.8, 0.55, 0.55 * p, { hall: true }); tone('sine', 150, 42, 0.42, 0.75 * p); tone('sawtooth', 95, 310, 0.34, 0.2 * p, { lp: 1100 });
        if (tier < 3) for (let i = 0; i < 5; i++) tone('triangle', 230 - i * 14, 150, 0.09, 0.16 / (i + 1), { at: 0.1 + i * 0.075 });
        else { tone('sawtooth', 1700, 110, 0.5, 0.17, { lp: 3200, hall: true }); hiss('highpass', 5200, 1800, 0.7, 0.4, 0.26, { hall: true }); }
      },
      perfect() { [0, 4, 7, 12].forEach((n, i) => tone('triangle', note(n + 3), note(n + 3), 0.32, 0.2, { at: i * 0.055, hall: true })); },
      coin() { const t = C.currentTime; streak = t - streakT < 0.75 ? Math.min(SCALE.length - 1, streak + 0.34) : 0; streakT = t; const n = SCALE[Math.floor(streak)] + 10; tone('triangle', note(n), note(n), 0.09, 0.15); tone('sine', note(n + 5), note(n + 5), 0.24, 0.15, { at: 0.045 }); },
      big() { [0, 4, 7, 12, 16].forEach((n, i) => tone('triangle', note(n + 7), note(n + 7), 0.24, 0.15, { at: i * 0.045, hall: true })); },
      fuel() { for (let i = 0; i < 4; i++) tone('sine', 190 + i * 70, 330 + i * 80, 0.09, 0.24, { at: i * 0.08 }); tone('triangle', 500, 900, 0.2, 0.12, { at: 0.3, hall: true }); },
      ramp() { for (let i = 0; i < 7; i++) { hiss('bandpass', 900 + Math.random() * 500, 500, 2, 0.05, 0.4, { at: i * 0.045 }); tone('triangle', 170 + Math.random() * 60, 90, 0.06, 0.3, { at: i * 0.045 }); } tone('sawtooth', 210, 840, 0.36, 0.14, { lp: 2000 }); },
      mud() { hiss('lowpass', 900, 160, 1.4, 0.34, 0.6); tone('sine', 210, 70, 0.2, 0.3); hiss('bandpass', 1800, 500, 2, 0.2, 0.2, { at: 0.06 }); },
      oil() { tone('sine', 900, 1500, 0.16, 0.12); tone('sine', 1500, 760, 0.3, 0.12, { at: 0.14 }); hiss('bandpass', 2600, 1700, 6, 0.36, 0.3); },
      splash() { hiss('lowpass', 2600, 300, 0.8, 0.6, 0.7); hiss('bandpass', 5200, 1800, 1, 0.5, 0.25, { at: 0.08 }); },
      tramp() { tone('sine', 120, 260, 0.28, 0.6); hiss('bandpass', 700, 2200, 1.4, 0.24, 0.24); },
      drift() { hiss('bandpass', 1300, 2600, 3, 0.3, 0.34); tone('sawtooth', 240, 700, 0.26, 0.14, { lp: 1900 }); },
      crash() { tone('sine', 150, 38, 0.42, 0.95); hiss('lowpass', 3200, 160, 0.7, 0.5, 0.85, { hall: true }); for (let i = 0; i < 9; i++) { const f = 500 + Math.random() * 2300; tone(i % 2 ? 'square' : 'triangle', f, f * 0.82, 0.10 + Math.random() * 0.18, 0.09, { at: 0.05 + i * 0.055 + Math.random() * 0.03, lp: 4200, hall: i % 3 === 0 }); } },
      clatter() { for (let i = 0; i < 3; i++) { const f = 700 + Math.random() * 1600; tone('square', f, f * 0.86, 0.06, 0.05, { at: i * 0.03, lp: 3600 }); } hiss('bandpass', 3000, 1500, 2, 0.07, 0.22); },
      whirl(n) { hiss('bandpass', 500 + n * 160, 1900 + n * 300, 1, 0.26, 0.26); tone('triangle', note(n * 3 - 2), note(n * 3 + 5), 0.18, 0.13); },
      trick(n) { [0, 4, 7, 12, 16, 19].slice(0, 2 + Math.min(4, n)).forEach((k, i) => tone('triangle', note(k + 5), note(k + 5), 0.3, 0.17, { at: i * 0.06, hall: true })); tone('sine', 70, 45, 0.3, 0.4); },
      rkt() { tone('square', 330, 660, 0.12, 0.1, { lp: 2400 }); tone('square', 495, 990, 0.16, 0.1, { at: 0.09, lp: 2400, hall: true }); },
      pad() { tone('sawtooth', 160, 760, 0.3, 0.24, { lp: 2200 }); hiss('bandpass', 700, 3200, 1, 0.34, 0.4); },
      rocket() { hiss('lowpass', 240, 1500, 0.6, 1.25, 0.85, { in: 0.03, hall: true }); tone('sawtooth', 62, 120, 1.0, 0.24, { lp: 420, in: 0.03 }); },
      smash(h) { hiss('bandpass', 2600 + Math.random() * 900, 700, 1.1, 0.16, 0.42); tone('triangle', 520 + Math.random() * 320 - h * 60, 170, 0.13, 0.24); tone('square', 1300 + Math.random() * 500, 700, 0.05, 0.05, { at: 0.03 }); },
      knock() { tone('sine', 170, 52, 0.26, 0.75); hiss('lowpass', 1500, 180, 0.8, 0.26, 0.5); tone('square', 240, 110, 0.12, 0.14, { lp: 800 }); },
      land(k) { tone('sine', 105, 40, 0.22, 0.28 + 0.4 * k); hiss('lowpass', 750, 130, 0.7, 0.24, 0.2 + 0.3 * k); for (let i = 0; i < 2; i++) tone('triangle', 330, 200, 0.06, 0.07 * k, { at: 0.07 + i * 0.06 }); },
      room() { [0, 7, 12, 16, 19].forEach((n, i) => tone('triangle', note(n - 2), note(n - 2), 0.7, 0.13, { at: i * 0.085, hall: true })); hiss('bandpass', 400, 2200, 0.6, 0.8, 0.16, { hall: true }); },
      best() { [[0, 0], [0, 0.12], [0, 0.24], [7, 0.36], [4, 0.62], [7, 0.76], [12, 0.92]].forEach(([n, at]) => { tone('square', note(n - 2), note(n - 2), 0.24, 0.09, { at, lp: 2600, hall: true }); tone('triangle', note(n + 10), note(n + 10), 0.24, 0.12, { at, hall: true }); }); },
      flat() { tone('sawtooth', 210, 48, 0.75, 0.12, { lp: 700 }); },
      stop() { hiss('bandpass', 1900, 1300, 5, 0.26, 0.5); tone('sine', 1500, 1250, 0.2, 0.05); },
      flag() { hiss('lowpass', 900, 200, 0.8, 0.09, 0.42); tone('triangle', 240, 130, 0.12, 0.34); },
      buy() { tone('triangle', note(3), note(3), 0.1, 0.16); tone('triangle', note(10), note(10), 0.2, 0.18, { at: 0.07, hall: true }); },
      whoosh() { hiss('bandpass', 260, 1900, 0.8, 0.42, 0.32, { in: 0.2 }); },
      clunk() { tone('sine', 190, 56, 0.24, 0.8); hiss('lowpass', 2600, 260, 0.9, 0.16, 0.5); tone('triangle', 1230, 1190, 0.42, 0.10, { hall: true }); for (let i = 0; i < 9; i++) { hiss('bandpass', 1900, 1500, 3, 0.026, 0.36, { at: 0.2 + i * 0.038 }); tone('square', 118, 108, 0.026, 0.15, { at: 0.2 + i * 0.038, lp: 1000 }); } },
      fanfare() { [[0, 0], [4, 0.1], [7, 0.2], [12, 0.32], [16, 0.32], [19, 0.32]].forEach(([n, at]) => { tone('sawtooth', note(n - 5), note(n - 5), at > 0.3 ? 0.95 : 0.2, 0.075, { at, lp: 2400, hall: true }); tone('triangle', note(n + 7), note(n + 7), at > 0.3 ? 0.95 : 0.2, 0.11, { at, hall: true }); }); },
      tick(k) { tone('square', 900 + (k || 0) * 400, 800, 0.024, 0.13, { lp: 4000 }); },
      pay() { for (let i = 0; i < 9; i++) { const n = SCALE[i] + 10; tone('triangle', note(n), note(n), 0.16, 0.12, { at: i * 0.055, hall: i > 6 }); } },
      shut() { hiss('bandpass', 1500, 420, 0.8, 0.3, 0.26); },
      beep() { tone('square', 523, 523, 0.17, 0.10, { lp: 2600 }); tone('sine', 523, 523, 0.20, 0.26, { hall: true }); }, go() { tone('square', 1046, 1046, 0.55, 0.10, { lp: 3600 }); tone('sine', 1046, 1046, 0.62, 0.26, { hall: true }); tone('sine', 523, 523, 0.5, 0.16); },
    };

    // What each thing in the road sounds like when he hits it.
    const WHAT = { crate: 'crate', cone: 'cone', drum: 'drum', castle: 'sand', crystal: 'crystal', tyres: 'tyres', block: 'stone', bricks: 'stone', rock1: 'stone', rock2: 'stone', rock3: 'stone', moonrock: 'stone', hulk1: 'wreck', hulk2: 'wreck', cube: 'cube', can: 'can', bottle: 'glass', sprout: 'sprout', cracker: 'cracker', bauble: 'bauble', gonk: 'gonk', shaker: 'clonk', applex: 'sprout', mug: 'china', pud: 'sprout', globe: 'glass', pillar: 'clonk', gift1: 'box', gift2: 'box',
      milkpan: 'can', tinm: 'can', jar: 'glass', solar: 'glass', slipper: 'gonk', trainer: 'gonk', tball: 'gonk', daisy: 'gonk', abc: 'clonk', conker: 'clonk', fircone: 'clonk', egg: 'sprout', satsuma: 'sprout', mincep: 'sprout', toadst: 'sprout', carrot: 'sprout', leek: 'sprout', swede: 'sprout', fatball: 'sprout', pot1: 'china', pot2: 'china', snail: 'china', brick1: 'stone', stone1: 'stone', snowm: 'sand', leafp: 'sand',
      m_sat: 'wreck', m_buggy: 'wreck', m_wedge: 'sprout', m_crack: 'crate', m_grater: 'can', m_trap: 'crate', m_blue: 'sprout', m_celery: 'sprout', m_jar: 'glass', m_walnut: 'crate', m_wax: 'box', m_fork: 'clonk', m_bread: 'box', m_knife: 'clonk', m_mouse1: 'gonk', m_mouse2: 'gonk', m_mouse3: 'gonk', m_stick: 'sprout', m_grape: 'sprout', m_onion: 'sprout', m_olive: 'sprout', m_tin: 'can', m_waxie: 'box', m_radish: 'sprout' },
      LOW = { pud: 0.62, applex: 0.85, globe: 0.8, moonrock: 0.85, pillar: 0.85, milkpan: 0.7, tinm: 0.9, jar: 0.82, solar: 1.25, slipper: 0.82, trainer: 0.78, tball: 1.2, conker: 1.35, fircone: 1.25, egg: 1.2, satsuma: 0.92, mincep: 0.8, toadst: 1.1, carrot: 1.15, swede: 0.7, fatball: 0.85, pot1: 0.72, pot2: 0.8, snail: 1.4, brick1: 1.1, stone1: 1.2, snowm: 0.9, leafp: 1.2, m_sat: 1.1, m_wedge: 0.62, m_crack: 1.5, m_grater: 0.65, m_trap: 0.9, m_blue: 0.6, m_celery: 1.15, m_jar: 0.7, m_walnut: 1.3, m_wax: 0.75, m_fork: 0.8, m_bread: 0.65, m_knife: 0.7, m_mouse1: 1.6, m_mouse2: 1.7, m_mouse3: 1.5, m_stick: 1.3, m_grape: 1.4, m_onion: 1.1, m_olive: 1.25, m_tin: 1.1, m_waxie: 1.3, m_radish: 1.2 };
    const thing = (it, vol) => { const n = it && LS.NOISE && LS.NOISE[it.model], k = n ? n[0] : it && WHAT[it.model]; return hit(k || 'crate', { vol, rate: n ? n[1] : (it && LOW[it.model]) || 1, hall: k === 'wreck' || k === 'drum' ? 0.2 : 0.06 }); };
    let lastCoin = 0; const all = (...a) => a[0];      // the first one says whether it had loaded
    const REAL = {
      tap: () => hit('tap'), no: () => hit('nope'), notch: (k) => hit('ratchet', { rate: 0.82 + k * 0.5, vol: 0.55 + k * 0.5 }), green: () => hit('ting', { vol: 0.9 }), bell: () => hit('bell', { still: true, hall: 0.25 }), ring: () => all(hit('bell', { still: true, hall: 0.25 }), hit('bell', { still: true, at: 0.36, vol: 0.85, hall: 0.25 })), tick: (k) => hit('tick', { rate: 1 + (k || 0) * 0.25 }),
      launch: (p, t) => all(hit(t < 2 ? 'launch0' : t === 2 ? 'launch1' : t === 3 ? 'launch3' : 'launch4', { vol: 0.5 + 0.5 * p, hall: 0.3 }), hit('swish', { at: 0.06, vol: 0.7 * p })), perfect: () => all(hit('bell', { still: true, hall: 0.25 }), hit('woo', { at: 0.22, vol: 0.75 })),
      coin() { const t = C.currentTime; if (t - lastCoin < 0.03) return true; lastCoin = t; if (!(bank.coin && bank.coin.length)) return false; streak = t - streakT < 0.75 ? Math.min(SCALE.length - 1, streak + 0.34) : 0; streakT = t; const n = SCALE[Math.floor(streak)]; tone('sine', note(n + 10), note(n + 10), 0.20, 0.045, { at: 0.01 }); return hit('coin', { rate: 0.90 * Math.pow(2, (n / 12) * 0.40), still: true }); },
      big: () => all(hit('coins', { hall: 0.15 }), hit('chime', { vol: 0.6, rate: 1.12, at: 0.04 })), fuel: () => all(hit('fuel'), hit('ting', { at: 0.3, vol: 0.6 })), rkt: () => all(hit('bolton'), hit('ting', { at: 0.12, vol: 0.6, rate: 0.8 })), pad: () => hit('boost', { hall: 0.12 }), ramp: () => all(hit('planks'), hit('swish', { at: 0.16, vol: 0.5 })), mud: () => hit('splash'), oil: (w) => hit(w === 'soap' ? 'suds' : w === 'ice' ? 'iceslide' : 'skid'), splash: () => all(hit('pond', { hall: 0.1 }), hit('splash', { at: 0.05, vol: 0.5 })), tramp: () => all(hit('tramp'), hit('boing', { at: 0.03, vol: 0.55 }), hit('swish', { at: 0.12, vol: 0.5 })),
      drift: () => all(hit('screech', { vol: 0.6 }), hit('boost2', { at: 0.05 })), smash: (h, it) => thing(it, 1), knock: (k, it) => all(thing(it, 1), hit('landbig', { vol: 0.25 + 0.5 * k, rate: 0.9 })), crash: (k, it) => all(hit('crash', { hall: 0.3 }), it && thing(it, 0.7)), squash: (h, it) => all(hit('squash', { vol: 0.85 }), thing(it, 0.45)),
      land: (k) => (k < 0.15 ? hit('tapd') : hit(k > 0.55 ? 'landbig' : 'land', { vol: 0.45 + 0.55 * k })), clatter: () => hit('scrap', { vol: 0.6 }), scrape: () => hit('scrape', { vol: 0.8 }), whirl: (n) => hit('swish', { rate: 0.95 + 0.07 * Math.min(6, n) }), trick: (n) => all(hit('woo'), hit('chime', { vol: 0.7, rate: 0.95 + 0.08 * Math.min(6, n) })),
      rocket: () => hit('rocket', { hall: 0.25 }), flat: () => hit('cough'), stop: () => hit('brake'), flag: () => all(hit('post'), hit('post', { at: 0.17, vol: 0.8, rate: 0.93 })), room: () => hit('truckhorn', { hall: 0.3 }), best: () => all(hit('airhorn', { hall: 0.3 }), hit('woo', { at: 0.4 })), aww: () => hit('aww', { at: 0.35 }),
      win: () => all(hit('cheer', { hall: 0.2 }), hit('ribbon'), hit('airhorn', { at: 0.18, vol: 0.8, hall: 0.3 })), chute: () => hit('chute', { at: 0.16 }), firework: () => hit('firework', { hall: 0.3, vol: 0.7 + Math.random() * 0.3 }), star: (i) => all(hit('chime', { rate: 0.94 * [1, 1.26, 1.5][i || 0], still: true, hall: 0.2 }), hit('stamp', { vol: 0.8 })),
      // a race. n: 2 and 3 are plastic, a shaker and a cup, the others are cans. v: how near it is
      canopen: (v, n) => hit(n > 1 ? 'shakeropen' : 'canopen', { vol: v }), splat: (v) => hit('splat', { vol: 0.8 * v }), throw: (v) => hit('canthrow', { vol: v }), canland: (v, n) => (n > 1 ? hit('clonk', { vol: 0.5 * v }) : hit('canland', { vol: v })), bonk: (v, n) => hit(n > 1 ? 'shakerbonk' : 'canbonk', { vol: v, hall: 0.15 }), incoming: () => hit('incoming'), refill: () => hit('refill'),
      pass: () => all(hit('overtake', { vol: 0.7 }), hit('chime', { vol: 0.5, rate: 1.2, at: 0.05 })), passed: () => hit('overtake', { vol: 0.9, rate: 0.9 }), grid: () => hit('gridrevs', { hall: 0.2, still: true }), win0: (v) => hit('cheer', { vol: 0.35 * v }), launch0_: (v) => hit('launch0', { vol: 0.6 * v, hall: 0.2 }), rocket_: (v) => hit('rocket', { vol: v, hall: 0.2 }),
      buy: () => hit('till'), whoosh: () => hit('swish', { vol: 0.7 }), clunk: () => hit('wrench'), bolt: () => all(hit('wrench', { vol: 0.8 }), hit('bolton', { at: 0.1 })), wrench: () => hit('wrench'), fanfare: () => hit('brass', { hall: 0.2 }), pay: () => hit('payout'), jackpot: () => all(hit('bell', { still: true, hall: 0.3 }), hit('airhorn', { at: 0.12, vol: 0.7 }), hit('woo', { at: 0.3 })), shut: () => hit('shut'),
      spray: () => hit('spray'), sticker: () => hit('sticker'), hat: () => hit('pop'), pop: () => hit('pop'), rattle: () => hit('chest'), chest: () => all(hit('chestopen', { hall: 0.2 }), hit('gong', { at: 0.95, vol: 0.55, hall: 0.3 })), paper: () => hit('paper'), door: () => hit('door'), rip: () => hit('rip'), boing: () => hit('boing'), tour: () => all(hit('chime', { rate: 0.94, still: true, hall: 0.35 }), hit('chime', { rate: 1.18, still: true, at: 0.24, hall: 0.35 }), hit('chime', { rate: 1.41, still: true, at: 0.48, hall: 0.4 })),
      // the far side
      farcrust: () => hit('farcrust', { hall: 0.3 }) || all(hit('stone', { rate: 0.6, hall: 0.3 }), hit('landbig', { at: 0.10, rate: 0.7, vol: 0.8 }), hit('gong', { at: 0.42, rate: 0.8, vol: 0.4, hall: 0.5 })), fararch: () => hit('fararch', { hall: 0.4 }) || hit('swish', { rate: 0.62, hall: 0.5 }),
      cheesehole: () => hit('cheesehole', { hall: 0.15 }) || all(hit('boing', { rate: 0.55, vol: 0.5 }), hit('swish', { rate: 0.6, at: 0.04 }), hit('pop', { rate: 0.6, vol: 0.8 })), mousehit: () => hit('mousehit') || all(hit('gonk', { rate: 1.7 }), hit('pop', { rate: 1.6, vol: 0.6, at: 0.03 })), waxslide: () => hit('waxslide') || all(hit('iceslide', { rate: 0.8 }), hit('swish', { rate: 0.7, at: 0.2, vol: 0.6 })),
      mousecheer: (k = 0.5) => hit('mousecheer', { vol: 0.55 + 0.6 * k, hall: 0.12 }) || all(hit('cheer', { rate: 1.9, vol: 0.35 * k }), hit('woo', { rate: 1.9, vol: 0.30 * k, at: 0.12 })), fonduesplat: (k = 0.5) => hit('fonduesplat', { vol: 0.55 + 0.45 * k }) || all(hit('splat', { rate: 0.7, vol: 0.5 + 0.5 * k }), hit('pond', { rate: 0.7, vol: 0.5 * k, at: 0.05 })),
      crackercrunch: (k = 0) => hit('crackercrunch', { vol: 0.35 + 0.6 * k }) || all(hit('crate', { rate: 1.6, vol: 0.4 + 0.5 * k }), hit('cracker', { rate: 1.2, vol: 0.3 })), farwin: () => hit('farwin', { at: 0.5, still: true, hall: 0.2 }) || all(hit('brass', { rate: 1.35, at: 0.2, hall: 0.3 }), hit('woo', { rate: 1.8, at: 0.6, vol: 0.5 })),
    };
    // The yard. Each has a name of its own to be recorded under; until then the nearest thing there is stands in for it.
    Object.assign(REAL, {
      yardthud: () => hit('yardthud') || all(hit('landbig'), hit('scrap', { vol: 0.5, at: 0.05 })), yardhorn: () => hit('yardhorn', { hall: 0.4 }) || hit('truckhorn', { rate: 0.58, hall: 0.4 }), yardband: () => hit('yardband', { vol: 0.8, hall: 0.2 }) || hit('brass', { vol: 0.8, hall: 0.2 }),
      yardtub: () => hit('yardtub') || hit('pond', { vol: 0.6, rate: 0.8 }), yardjet: () => hit('yardjet') || hit('splash', { vol: 0.6, rate: 0.7 }), yardvan: () => hit('yardvan') || hit('ting', { vol: 0.8 }), yardbang: () => hit('yardbang', { hall: 0.3 }) || hit('firework', { hall: 0.3 }),
      yardmoon: () => hit('yardmoon', { hall: 0.4 }) || hit('gong', { vol: 0.6, rate: 0.7, hall: 0.4 }), yardchute: () => hit('yardchute') || hit('chute'), yardsheet: () => hit('yardsheet') || hit('swish', { rate: 0.7 }),
    });
    const PLACES = ['yard', 'quarry', 'beach', 'moon', 'kitchen', 'garden'];

    const api = {
      load,
      wake() { if (!C) { const K = window.AudioContext || window.webkitAudioContext; if (!K) return; try { C = new K({ latencyHint: 'interactive' }); build(); } catch (e) { C = null; } } if (C && C.state === 'suspended' && on) C.resume(); },
      play(n, a, b) { if (!C || !on || (C.state !== 'running' && !given)) return; try { if (!(REAL[n] && REAL[n](a, b)) && MADE[n]) MADE[n](a, b); } catch (e) { /* a missed sound must never stop the game */ } },
      // at: { room, home, line, pull, moving } = where he is, whether he is on the start line, how near the finish is (0 to 1), how far back he has pulled
      drive(run, tier, dt, at = {}) {
        if (!C || !eng || (C.state !== 'running' && !given)) return;
        const going = run && on && run.phase === 'drive' && !run.done, v = run ? run.v : 0, pw = going && run.bat > 0 && tier.engine ? 1 : 0, k = going ? clamp(v / 90, 0, 1) : 0, down = going && !run.air, inside = at.room === 4;
        if (v > GEARS[gear + 1] && gear < GEARS.length - 2) gear++; else if (v < GEARS[gear] - 3 && gear > 0) gear--;       // it changes gear, so the note moves about
        const rev = clamp((v - GEARS[gear]) / (GEARS[gear + 1] - GEARS[gear]), 0, 1.1), E = tier.engine, rate = (0.72 + 0.46 * rev + 0.028 * gear + (run && run.air ? 0.10 : 0)) * (going ? 1 + Math.sin(run.t * 23) * 0.008 : 1), loud = 0.62 + 0.30 * rev, dull = 1100 + 3600 * rev + E * 500;
        const made = [round('mower', E === 1 ? pw * loud * 0.95 : 0, rate * 1.06, dull, dt), round('v8', E === 2 ? pw * loud : E >= 5 ? pw * 0.35 : 0, rate * 1.02, dull, dt), round('blown', E === 3 || E === 4 ? pw * loud * 1.05 : 0, rate * 1.05, dull, dt)].every(Boolean) ? 0 : 1;
        round('jet', going && run.burn > 0 ? 0.75 : E >= 5 ? pw * (0.34 + 0.34 * k) : 0, 0.78 + 0.34 * k + (going && run.burn > 0 ? 0.12 : 0), 0, dt); round('wind', going ? k * k * 1.15 + (run.air ? 0.20 : 0) : 0, 0.85 + 0.4 * k, 900 + 5200 * k, dt);
        round('grind', down && tier.wheels < 2 ? clamp(v / 24, 0, 1) * (tier.wheels ? 0.45 : 0.85) : 0, 0.85 + clamp(v / 90, 0, 0.5), 0, dt); round('dirt', down && tier.wheels ? clamp(v / 46, 0, 1) * (inside ? 0.16 : 0.42) : 0, 0.8 + 0.5 * k, inside ? 1200 : 7000, dt); round('roller', down && tier.body >= 6 ? clamp(v / 30, 0, 1) * 0.55 : 0, 0.85 + 0.3 * k, 0, dt);
        for (let i = 0; i < PLACES.length; i++) round(PLACES[i], on && at.room === i ? (going ? 0.35 : 0.95) : 0, 1, 0, dt); round('crowd', on ? (at.line || 0) * 0.95 : 0, 1, 0, dt); round('stretch', on && at.pull > 0.02 && at.moving ? 0.35 + at.pull * 0.6 : 0, 0.8 + (at.pull || 0) * 0.5, 0, dt);
        // the made-up motor, until the real one is ready
        const f = (E === 1 ? 96 : 58) + 66 * rev + gear * 7; go(eng.a.frequency, f, 0.04); go(eng.b.frequency, f * 0.5, 0.04); go(eng.f.frequency, 220 + v * 15 + E * 160, 0.06); go(eng.g.gain, made * pw * (0.075 + 0.018 * E) * (0.6 + 0.4 * rev), 0.07); go(eng.w.frequency, 340 + v * (9 + E * 3), 0.06); go(eng.wg.gain, made * pw * 0.012, 0.08);
        go(eng.wind.k.gain, made * k * k * 0.42, 0.08); go(eng.roll.k.gain, made * (down ? Math.min(0.15, v * 0.0034) : 0), 0.04); go(eng.rattle.k.gain, down && tier.wheels < 4 ? clamp(v / 26, 0, 1) * 0.16 * Math.max(0, Math.sin(run.t * 58)) * (tier.wheels ? 0.6 : 1) : 0, 0.012);
      },
      mute(m) { on = !m; if (C) { if (m) C.suspend(); else C.resume(); } },
      hush() { if (C && C.state === 'running' && !given) C.suspend(); }, resume() { if (C && on && C.state === 'suspended') C.resume(); },
      say(when) { if (!C || !on || (C.state !== 'running' && !given)) return; try { say(when); } catch (e) { /* never stop the game for it */ } },
      build() { if (C) build(); }, names: Object.keys(Object.assign({}, MADE, REAL)), real: () => Object.keys(REAL), get loaded() { return [Object.keys(bank).length, Object.keys(rounds).length]; }, get going() { return Object.keys(live); }, get on() { return on; },
    };
    return api;
  };
  LS.buzz = (on, p) => { if (on && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* not allowed here */ } };
})();
