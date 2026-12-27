/* Long Shot 2: his progress squeezed into a code short enough to text to himself.
   LS2 and then letters and digits. No I, L, O or U in it, so it can be read off one screen and typed into
   another. It carries its own check, so a code with a letter wrong or a piece missing is refused, not half believed.
   Runs in the browser and in Node, so ../test2/code.js can try thousands. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.LS = root.LS || {}).Code = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // The order is part of the code: only ever add to the ends of these, never shuffle them.
  const UPS = ['sling', 'wheels', 'body', 'coins', 'engine', 'fuel', 'wings', 'rocket'], GOALS = ['dist', 'coins', 'air', 'jump', 'perfect', 'flip', 'smash'], SEEN = ['rocket', 'kitchen', 'home', 'garage', 'out', 'flown', 'ours', 'men', 'yard', 'up', 'cheese', 'house', 'toured', 'tyla', 'callum', 'm3'], KINDS = ['car', 'paint', 'finish', 'deco', 'bump', 'hat', 'top'], MORE = ['style', 'boost', 'glow', 'man', 'yard', 'plain'], MAPS = ['road', 'level', 'kitchen', 'moon', 'cheese', 'house'], AVG = [['got', 10], ['smash', 100], ['air', 10], ['jump', 10], ['dist', 1]];
  const STARS = 160, ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', whole = (v) => (v > 0 && isFinite(v) ? Math.min(Math.round(v), 2 ** 45) : 0);
  const check = (b, n) => { let c = 0xffff; for (let i = 0; i < n; i++) { c ^= b[i] << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c; };

  function pack(s) {
    const b = [0, 1], put = (v) => { v = whole(v); while (v > 127) { b.push((v % 128) | 128); v = Math.floor(v / 128); } b.push(v); };
    put((s.coins || 0) + (s.owed || 0)); put(s.best); put(s.last); put(s.runs); put(s.goals); put(UPS.length); for (const id of UPS) put((s.up || {})[id]); put(s.paint); put(SEEN.reduce((t, k, i) => t + ((s.seen || {})[k] ? 1 << i : 0), 0));
    const p = [...new TextEncoder().encode(String(s.plate || '').slice(0, 8))]; put(p.length); b.push(...p);
    const g = s.goal && GOALS.indexOf(s.goal.t) >= 0 ? s.goal : null; put(g ? GOALS.indexOf(g.t) + 1 : 0); if (g) { put(g.n); put(g.pay); } put(s.avg ? 1 : 0); if (s.avg) for (const [k, m] of AVG) put(s.avg[k] * m);
    // Levels, the kitchen and the garage came later, so they go on the end: a code from before them still reads.
    const M = s.map || {}, w = s.wear || {}, own = s.own || {}, star = (s.star || []).slice(0, STARS); put(s.lvl || 1); put(s.near); put(s.far); put(s.rnd); put(s.gifts); put(s.told); put(M.k ? Math.max(0, MAPS.indexOf(M.k)) : 1); put(M.n); for (let i = 0; i < 3; i++) put((s.box || [])[i]);
    put(KINDS.length); for (const k of KINDS) { put(w[k]); put((own[k] || []).reduce((t, i) => t + 2 ** i, 0)); } put(star.length); for (let i = 0; i < star.length; i += 2) put((star[i] | 0) + (star[i + 1] | 0) * 8);
    // The long kitchen, and how the car is drawn and what colour it burns, came later still. A code that stops short of here is from before the kitchen went all the way round.
    put(s.kit); put(MORE.length); for (const k of MORE) { put(w[k]); put((own[k] || []).reduce((t, i) => t + 2 ** i, 0)); } put(UPS.length); for (const id of UPS) { const q = (s.show || {})[id]; put(q === undefined ? 0 : q + 1); }      // and which look of each part shows: 0 for the newest
    put(s.orb); put(s.far2 || s.arc); put(s.hrnd); put(s.hkit);      // and his own moon: how many times he has got round it, and how far this time
    const x = (s.extra || {})[w.car | 0] || {}, on = ['bump', ...UPS].map((id, i) => [i, x[id]]).filter((q) => q[1] > 0); put(on.length); for (const [i, v] of on) { put(i); put(v); }      // and what he has put on the car he is in, when it is one he keeps as it comes
    b[0] = b.length + 2; const c = check(b, b.length); b.push(c >> 8, c & 255); let out = '', acc = 0, n = 0; for (const v of b) { acc = (acc << 8) | v; n += 8; while (n >= 5) { n -= 5; out += ABC[(acc >> n) & 31]; } acc &= (1 << n) - 1; } if (n) out += ABC[(acc << (5 - n)) & 31];
    return 'LS2-' + out.match(/.{1,4}/g).join('-');
  }

  /* Finds the code in whatever was pasted, a whole message included. Gives back his progress, or null. */
  function unpack(text) {
    const t = String(text || '').toUpperCase(); for (let at = t.indexOf('LS2'); at >= 0; at = t.indexOf('LS2', at + 1)) { const s = read(t.slice(at + 3)); if (s) return s; } return null;
  }
  function read(t) {
    const b = []; let acc = 0, n = 0; for (const ch of t) { const v = ABC.indexOf(ch === 'O' ? '0' : ch === 'I' || ch === 'L' ? '1' : ch); if (v < 0) continue; acc = (acc << 5) | v; n += 5; if (n >= 8) { n -= 8; b.push((acc >> n) & 255); acc &= (1 << n) - 1; if (b.length === b[0]) break; } }
    const L = b[0]; if (!(L > 12) || b.length !== L || b[1] !== 1 || check(b, L - 2) !== b[L - 2] * 256 + b[L - 1]) return null;
    let i = 2; const get = () => { let v = 0, m = 1, c; do { if (i >= L - 2) throw 0; c = b[i++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; };
    try {
      const s = { v: 1, coins: get(), best: get(), last: get(), runs: get(), goals: get(), up: {}, owed: 0 }, k = get(); for (let j = 0; j < k; j++) { const lv = get(); if (UPS[j] && lv) s.up[UPS[j]] = lv; } s.paint = get(); const f = get(); s.seen = {}; SEEN.forEach((q, j) => { if (f & (1 << j)) s.seen[q] = 1; });
      const p = get(); s.plate = new TextDecoder().decode(new Uint8Array(b.slice(i, i + p))); i += p; const g = get(); s.goal = null; if (g) { const G = { t: GOALS[g - 1], n: get(), pay: get() }; if (G.t) s.goal = G; } if (get()) { s.avg = {}; for (const [q, m] of AVG) s.avg[q] = get() / m; } if (i >= L - 2) return s;
      s.lvl = get(); s.near = get(); s.far = get(); s.rnd = get(); s.gifts = get(); s.told = get(); const mk = MAPS[get()] || 'level', mn = get(); s.map = mk === 'road' ? { k: mk } : { k: mk, n: mn || 1 }; s.box = [get(), get(), get()];
      s.wear = {}; s.own = {}; const kn = get(); for (let j = 0; j < kn; j++) { const on = get(); let m = get(); if (!KINDS[j]) continue; s.wear[KINDS[j]] = on; const a = []; for (let x = 0; m > 0; x++) { if (m % 2) a.push(x); m = Math.floor(m / 2); } if (a.length) s.own[KINDS[j]] = a; }
      s.star = []; const sn = get(); for (let j = 0; j < sn; j += 2) { const v = get(); s.star.push(v & 7); if (j + 1 < sn) s.star.push(v >> 3); } if (i >= L - 2) return s;
      s.kit = get(); const mo = get(); for (let j = 0; j < mo; j++) { const on = get(); let m = get(); if (!MORE[j]) continue; s.wear[MORE[j]] = on; const a = []; for (let x = 0; m > 0; x++) { if (m % 2) a.push(x); m = Math.floor(m / 2); } if (a.length) s.own[MORE[j]] = a; } if (i >= L - 2) return s;
      s.show = {}; const po = get(); for (let j = 0; j < po; j++) { const q = get(); if (UPS[j] && q) s.show[UPS[j]] = q - 1; } if (i >= L - 2) return s;
      s.orb = get(); s.arc = s.far2 = get(); if (i >= L - 2) return s;
      s.hrnd = get(); s.hkit = get(); if (i >= L - 2) return s;      // the rest of the house
      const xn = get(), x = {}; for (let j = 0; j < xn; j++) { const q = get(), v = get(), id = q ? UPS[q - 1] : 'bump'; if (id && v) x[id] = v; } if (xn) s.extra = { [s.wear.car | 0]: x }; return s;
    } catch (e) { return null; }
  }
  return { pack, unpack };
});
