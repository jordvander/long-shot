/* Long Shot: every sound is made here, from oscillators and noise. No audio files. */
(function () {
  'use strict';
  const LS = (window.LS = window.LS || {}), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  LS.Sound = function (given) {
    let C = given || null, out, fx, bed, gear = 0, hall, noise, eng = null, on = true, streak = 0, streakT = 0;
    const GEARS = [0, 13, 24, 36, 50, 66, 84, 140], SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

    function build() {
      out = C.createGain(); out.gain.value = 0.7;
      const squash = C.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5; squash.attack.value = 0.004; squash.release.value = 0.16;
      const top = C.createDynamicsCompressor(); top.threshold.value = -7; top.knee.value = 3; top.ratio.value = 20; top.attack.value = 0.001; top.release.value = 0.07; const trim = C.createGain(); trim.gain.value = 0.72;
      out.connect(squash); squash.connect(top); top.connect(trim); trim.connect(C.destination);      // squash evens it out, top stops the loudest moments crackling
      fx = C.createGain(); fx.gain.value = 2.1; fx.connect(out); bed = C.createGain(); bed.gain.value = 0.62; bed.connect(out);      // effects sit well above the motor
      const n = C.sampleRate * 1.5; noise = C.createBuffer(1, n, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      hall = C.createConvolver(); const m = C.sampleRate * 0.9, ir = C.createBuffer(2, m, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < m; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / m, 3.4); } hall.buffer = ir;
      const w = C.createGain(); w.gain.value = 0.4; hall.connect(w); w.connect(out);
      engine();
    }
    /* ----- the three things that never stop: motor, wind and tyres ----- */
    function engine() {
      const mk = (type, f) => { const o = C.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; }, ga = (v) => { const g = C.createGain(); g.gain.value = v; return g; };
      const a = mk('sawtooth', 50), b = mk('square', 25), w = mk('sine', 300), f = C.createBiquadFilter(), g = ga(0), wg = ga(0), bg = ga(0.5);
      f.type = 'lowpass'; f.frequency.value = 300; f.Q.value = 2.4; a.connect(f); b.connect(bg); bg.connect(f); f.connect(g); g.connect(bed); w.connect(wg); wg.connect(bed);
      const loop = (type, fr, q) => { const s = C.createBufferSource(); s.buffer = noise; s.loop = true; s.start(); const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.value = fr; fl.Q.value = q; const k = ga(0); s.connect(fl); fl.connect(k); k.connect(bed); return { fl, k }; };
      eng = { a, b, w, f, g, wg, wind: loop('bandpass', 700, 0.5), roll: loop('lowpass', 260, 0.8), jet: loop('bandpass', 420, 0.7), pull: loop('bandpass', 500, 5) };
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
    const FX = {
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
      bat() { tone('sine', 300, 900, 0.25, 0.22); tone('triangle', 600, 1800, 0.25, 0.12, { at: 0.07, hall: true }); },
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
    };

    const api = {
      wake() { if (!C) { const K = window.AudioContext || window.webkitAudioContext; if (!K) return; try { C = new K({ latencyHint: 'interactive' }); build(); } catch (e) { C = null; } } if (C && C.state === 'suspended' && on) C.resume(); },
      play(n, a, b) { if (!C || !on || !FX[n] || (C.state !== 'running' && !given)) return; try { FX[n](a, b); } catch (e) { /* a missed sound must never stop the game */ } },
      drive(run, tier, dt) {
        if (!C || !eng) return;
        const live = run && on && run.phase === 'drive' && !run.done, v = run ? run.v : 0, pw = live && run.bat > 0 ? 1 : 0, k = live ? clamp(v / 90, 0, 1) : 0, wob = live ? 1 + Math.sin(run.t * 23) * 0.012 : 1;
        if (v > GEARS[gear + 1] && gear < GEARS.length - 2) gear++; else if (v < GEARS[gear] - 3 && gear > 0) gear--;       // it changes gear, so the note moves about
        const rev = clamp((v - GEARS[gear]) / (GEARS[gear + 1] - GEARS[gear]), 0, 1.1), f = (62 + 66 * rev + gear * 7 + (run && run.air ? 30 : 0)) * wob; go(eng.a.frequency, f, 0.04); go(eng.b.frequency, f * 0.5, 0.04); go(eng.f.frequency, 220 + v * 15 + tier.engine * 160, 0.06); go(eng.g.gain, pw * (0.075 + 0.018 * tier.engine) * (0.6 + 0.4 * rev), 0.07);
        go(eng.w.frequency, 340 + v * (9 + tier.engine * 3), 0.06); go(eng.wg.gain, pw * (tier.engine >= 2 ? 0.014 + 0.016 * k : 0.006), 0.08);
        go(eng.wind.k.gain, k * k * 0.42 + (live && run.air ? 0.07 : 0), 0.08); go(eng.wind.fl.frequency, 420 + v * 14, 0.1); go(eng.roll.k.gain, live && !run.air ? Math.min(0.15, v * 0.0034) : 0, 0.04); go(eng.jet.k.gain, pw * (tier.engine >= 4 ? 0.12 + 0.2 * k : 0) + (live && run.burn > 0 ? 0.3 : 0), 0.06);
      },
      pull(k, moving) { if (!C || !eng) return; go(eng.pull.fl.frequency, 240 + k * 900, 0.05); go(eng.pull.k.gain, on && k > 0.02 ? (moving ? 0.34 : 0.05) * k : 0, 0.05); },
      mute(m) { on = !m; if (C) { if (m) C.suspend(); else C.resume(); } },
      hush() { if (C && C.state === 'running' && !given) C.suspend(); }, resume() { if (C && on && C.state === 'suspended') C.resume(); },
      build() { if (C) build(); }, names: Object.keys(FX), get on() { return on; },
    };
    return api;
  };
  LS.buzz = (on, p) => { if (on && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* not allowed here */ } };
})();
