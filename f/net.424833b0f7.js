/* Long Shot 2: racing people on other phones.
   One of them hosts a party and gets a code, the others type it in, and the host presses Start. A small relay (relay/relay.py) passes messages
   between the phones in one party and keeps none of them. Each phone drives its own car, tells the others where it is about twelve times a second, and
   draws theirs where they must have got to by now. */
(function () {
  'use strict';
  const LS = window.LS, Sim = window.Sim, K = LS.Looks, { clamp, wrap, REST, UP_IDS } = Sim;
  const local = !location.hostname || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname), asked_ = new URLSearchParams(location.search), WHERE = (local && asked_.get('relay')) || window.RELAY || '';
  const RULES = Sim.RULES | 0, EVERY = 1 / 12, STALE = 0.8, ROLL = 0.45, WIPE = 1.6, GONE = 3, LETTERS = 'CDGHJKLMNPQRTVWXY', LONG = 4, PARTY = 6, OLD = 3, STAY = 9e5;      // seconds: between messages, before a car that has gone quiet starts to slow (and how fast it does), to draw the curtain, before the computer takes their wheel. PARTY: 2 knows about parties, 3 can race with up to six in it, 4 knows small and large roads, 5 knows Tyla, 6 knows Callum. OLD: how many the ones before that can
  const code = (t) => { const s = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length >= 4 && s.length <= 8 ? s : ''; }, some = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => LETTERS[v % LETTERS.length]).join('');
  // A party's code: four letters, all different, none that sound or look like another, and no vowels so it never spells anything
  const newCode = () => { const a = LETTERS.split(''); let t = ''; for (const v of crypto.getRandomValues(new Uint8Array(LONG))) t += a.splice(v % a.length, 1)[0]; return t; };
  // Whatever arrives, it comes out as a number in range
  const num = (v, a, b) => { v = +v; return v >= a ? (v <= b ? v : b) : a; }, int = (v, a, b) => Math.round(num(v, a, b)), ms = () => performance.now(), r2 = (v) => Math.round(v * 100) / 100;
  const KEY = (() => { let k = ''; try { k = localStorage.getItem('ls-phone') || ''; } catch (e) { /* storage is off */ } if (!/^[A-Z0-9]{16}$/.test(k)) { k = some(16); try { localStorage.setItem('ls-phone', k); } catch (e) { /* the same */ } } return k; })();      // the same one every time, so a phone that threw the game out comes back to its own seat

  let act = null, ws = null, room = '', want = false, online = false, seat = -1, folk = {}, last = 0, sent = 0, tries = 0, heard = 0, again = 0, beat = 0, note = '', off = null, drops = 0, lag = 0, pings = [], go = null, state = { race: false, n: 1, r: -1, z: 0 }, guest = false, inside = false, press = 0, typed = null, wrong = false, wait = 0, look = 0, played = false, left = '', soft = false;
  const server = () => ms() + off, say = (o) => { if (ws && ws.readyState === 1 && online) ws.send(JSON.stringify(o)); };

  /* ---------- who they are ---------- */
  // What another phone says about itself. Nothing in it is trusted to be the right shape.
  function tidy(q) {
    q = q && typeof q === 'object' ? q : {}; const up = {}, show = {}, wear = K.fresh(), u = q.up || {}, w = q.wear || {}, h = q.show || {};
    for (const id of UP_IDS) { up[id] = int(u[id], 0, 99); if (h[id] !== undefined) show[id] = int(h[id], 0, 8); } for (const k of Object.keys(wear)) wear[k] = int(w[k], 0, K.KIND[k].length - 1); wear.plain = int(w.plain, 0, 2 ** K.CAR.length - 1); const x = q.extra && typeof q.extra === 'object' ? q.extra : {}, extra = {}; for (const id of UP_IDS) if (x[id] !== undefined) extra[id] = int(x[id], 0, 8); if (x.bump !== undefined) extra.bump = int(x.bump, 0, K.BUMP.length - 1);      /* whether his car is as it comes, and what he has put on it if it is */
    const save = { up, show, wear, extra: { [wear.car]: extra }, own: {}, paint: int(q.paint, 0, K.PAINT.length - 1), plate: String(q.plate || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 8) };
    const f = q.fin && typeof q.fin === 'object' && Array.isArray(q.fin.t) ? { g: int(q.fin.g, 0, 1e9), h: !!q.fin.h, t: q.fin.t.slice(0, 6).map((v) => (typeof v === 'number' ? num(v, -9999, 9999) : 0)) } : null;
    return { save, fin: f, id: K.MAN[wear.man].id, host: !!q.host, race: !!q.race, go: int(q.go, 0, 1e9), off: !!q.off, p: int(q.p, 0, 99), n: int(q.n, 1, 4), r: int(q.r, -1, 5), z: int(q.z || 0, -1, 1), called: LS.called(q.name), pal: /^[0-9a-f]{16}$/.test(q.pal) ? q.pal : '', old: int(q.v, 0, 9999) !== RULES, away: 0, since: ms() };
  }
  const pal_ = () => (LS.Pals && LS.Pals.me) || undefined;      // what his friends know him by (friends.js), so somebody he has raced can be asked to be one without typing a code
  function mine() { const s = act.save(), show = {}; for (const id of UP_IDS) if (s.show && s.show[id] !== undefined) show[id] = s.show[id]; return { v: RULES, p: PARTY, host: mineIt(), off: document.hidden, keep: state.race ? 0 : 600, ready: false, race: state.race, go: go ? go.no : 0, n: state.n, r: state.r, z: state.z, up: s.up, show, wear: s.wear, extra: K.plain(s) ? K.extras(s) : undefined, paint: s.paint, plate: s.plate, name: s.name || '', pal: pal_(), fin: fins() }; }      // keep: how long the relay holds the seat if the line drops, so the party is still there while he is in his messages
  // Who is over the line in the race he is in, or was in last, as far as this phone knows, and whether it is the one looking after the computer's cars. The relay gives everybody's to whoever comes back, so nobody has to have been listening at the time
  let ends = null, back = null, held = false, hush = 0, mute = 0, asked = -1e9, then_ = 0; const fins = () => { const r = act.race(); if (go && r.on) ends = { g: go.no, h: r.host && near() ? 1 : 0, t: r.list() }; else if (ends) ends.h = 0; return ends || undefined; };
  // What the others were last told about him, so a new name, a new driver or a new coat of paint gets to them as well
  const sig = () => { const s = act.save(); return JSON.stringify([s.wear, s.paint, s.plate, s.show, s.extra, s.up, s.name, pal_()]); }; let told = '';
  const tellState = () => { told = sig(); say({ st: mine() }); }, others = () => Object.keys(folk).map(Number).sort((a, b) => a - b).map((i) => folk[i]), miss = (p) => !!(p.away || p.off || p.race), fits = (q) => (q.length < OLD ? q : q.filter((p) => p.p > 2)), here = () => fits(others().filter((p) => !miss(p) && !p.old)), changed = () => { if (act && act.lobby()) act.refresh(); };
  // Whose party it is: the one with his own code. He presses Start and picks the place. If he has gone, it is whoever has been in it longest. (A phone with the game from before there were parties cannot.)
  const mineIt = () => !!room && room === act.save().mine, chief = () => { const q = [{ me: true, i: seat, host: mineIt() }, ...others().filter((p) => p.p && !p.old && !(p.away && ms() - p.away > 3e4))], h = q.filter((p) => p.host); return (h.length ? h : q).sort((a, b) => a.i - b.i)[0]; }, follow = () => { const h = chief(); if (!h.me) { state.n = h.n; state.r = h.r; state.z = h.z; } };
  // How many robots there are with these people in it. r: what the host has picked, or -1. A phone from before there were races for six takes three cars at most
  const old_ = (q) => fits(q).find((p) => p.p < 3), most = (q) => (old_(q) ? OLD : act.race().SEATS), robots = (q) => act.race().fill(q.length + 1, state.r, most(q)), mine_ = () => { const s = act.save(); state.n = (s.race && s.race.n) || state.n; state.r = s.race && s.race.bots !== undefined ? int(s.race.bots, 0, 5) : -1; state.z = int((s.race && s.race.size) || 0, -1, 1); },
    // How long the road is with these people in it: what the host has picked, but a phone from before there was a choice only knows the medium ones
    plain = (q) => fits(q).find((p) => p.p < 4), size = (q) => (plain(q) ? 0 : state.z);
  const me_ = () => { const id = act.race().idOf(act.save()); return { id, name: name({ id, i: seat }) }; }, folk_ = (q) => [me_(), ...q.map((p) => ({ id: p.id, name: name(p) }))];
  // Somebody else's party with nobody left in it is over: he is asked again, so he can host one of his own
  const deserted = () => inside && !go && !mineIt() && !others().length;
  function finished() { const t = left ? `${left} has left. Host a party of your own, or join another` : 'That party has finished'; quit(); note = t; soft = true; changed(); }
  // What somebody goes by: what they have typed, or else the name of whoever is driving. In order of their seats, so it comes out the same on every phone
  function name(p) { const s = act.save(), all = [{ id: act.race().idOf(s), i: seat, called: s.name }, ...others()].sort((a, b) => a.i - b.i); return LS.apart(all.map((q) => q.called || act.race().CREW[q.id].name))[all.findIndex((q) => q.i === p.i)]; }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), named = (p) => esc(name(p));      // named: to go in a panel, where it must not be taken for part of the page

  /* ---------- the line to the relay ---------- */
  // The end of a line, whether it said so or not. A phone that was in his messages for a while can come back with a dead one that still looks open, so silence counts as well.
  const soon = () => Math.min(go ? 2000 : 8000, 400 * Math.pow(2, tries++));      // how long before he tries again: not long in a race, where the others are waiting to hear when he was over the line
  const lost_ = (w) => { if (w !== ws) return; ws = null; if (online) drops++; if (online) for (const p of others()) p.away = p.away || ms(); online = false; clearInterval(beat); if (!want) return; if (!note) note = tries ? 'No line to the others. Trying again' : 'Finding the others'; again = setTimeout(connect, soon()); if (tries > 1) changed(); };
  const cut = () => { const w = ws; if (!w) return; w.onmessage = w.onclose = null; try { w.close(4001); } catch (e) { /* it is gone already */ } lost_(w); }, deaf = (s) => { if (ws && online && ms() - heard > s * 1000) cut(); };
  function connect() {
    clearTimeout(again); if (!want || (ws && ws.readyState < 2)) return; let w; try { w = ws = new WebSocket(WHERE); } catch (e) { ws = null; note = 'No line to the others. Trying again'; again = setTimeout(connect, soon()); changed(); return; }
    const late = setTimeout(() => w.close(), 8000);
    w.onopen = () => w.send(JSON.stringify({ j: room, k: KEY, g: guest && !inside ? 1 : 0, x: act.race().SEATS, st: mine() }));
    w.onmessage = (e) => { clearTimeout(late); heard = ms(); mute = 0; let m; try { m = JSON.parse(e.data); } catch (q) { return; } if (w === ws && m && typeof m === 'object') take(m); };
    w.onclose = (e) => { clearTimeout(late); if (w === ws && e.code === 4002) { drop(1000); note = 'Long Shot is open twice on this phone. Shut the other one'; changed(); return; } lost_(w); };
  }
  function take(m) {
    if ('b' in m) { if (!go || elsewhere(m.f)) return; if (Array.isArray(m.b)) feed(m.b, m.f); else if (m.b && typeof m.b === 'object') event(m.b, m.f); return; }
    if ('p' in m) { const t = ms(), rtt = t - m.p; if (!(rtt >= 0 && rtt < 5000)) return; pings.push([rtt, m.t + rtt / 2 - t]); if (pings.length > 9) pings.shift(); const best = pings.slice().sort((a, b) => a[0] - b[0]).slice(0, 3), o = best.reduce((a, q) => a + q[1], 0) / best.length; off = off === null || !go || link.clock() < -1.5 ? o : off + clamp(o - off, -4, 4); lag = best[0][0]; return; }      // in a race the clock only ever creeps
    if (m.no) { refused(m.no, m.x); return; }
    if ('you' in m) {
      if (guest && !inside && !(m.in || []).length) { refused('none'); return; } const same = inside && seat === m.you, was = folk, k = m.marks && m.marks.go; seat = m.you; online = inside = true; tries = 0; note = ''; folk = {}; for (const q of m.in || []) arrive(q, was); if (go && act.race().on) { const y = others().find((p) => p.fin && p.fin.h && p.fin.g === go.no && !p.away && with_(p.i)); back = y ? { i: y.i, t: ms() } : null; who(act.race().seats); }      /* at once: while his line was down he looked after everybody, and must not say a word for them now. back: somebody else has been doing it meanwhile, and hands them over as they are there */
      if (off === null) off = m.t - ms();
      if (!go && same && k && (k.n | 0) > last) begin(k); if (!go) last = sent = (k && k.n | 0) || 0;      /* Start was pressed just as his line dropped: he can still make it. Otherwise only the next one counts */
      follow(); if (press && !go) setTimeout(() => { if (press && !go && chief().me && here().length) stamp(here()); }, 350); pings = []; for (const w of [0, 130, 260, 390, 520, 1000, 1500, 2000, 3000]) setTimeout(ping, w);      /* spread out, so one hiccup on the line does not spoil the lot */ clearInterval(beat); beat = setInterval(() => { ping(); if (!document.hidden) deaf(11); if (!go && others().some(miss)) changed(); }, 4000); changed(); return;
    }
    if (m.in) { const known = m.in.every(([i]) => folk[i]); for (const q of m.in) arrive(q, folk); follow(); if (!known && !go) act.sound('bell'); look = 0; changed(); return; }
    if (m.st && folk[m.f]) { const p = folk[m.f], q = tidy(m.st); q.i = m.f; if (miss(q) && miss(p)) q.since = p.since; folk[m.f] = q; fetch_(q); follow(); if (go && act.race().on) { if (back && back.i === m.f && !(q.fin && q.fin.h)) back = null; look = 0; } changed(); return; }
    if ('away' in m) { const p = folk[m.away]; if (p) { if (!miss(p)) p.since = ms(); p.away = ms(); } changed(); return; }
    if ('out' in m) { const p = folk[m.out]; if (p) left = named(p); delete folk[m.out]; if (deserted()) { finished(); return; } follow(); changed(); return; }
    if (m.m === 'go') begin(m);
  }
  function arrive([i, st, gone], was) { const p = tidy(st), q = was[i]; p.i = i; if (gone) p.away = (q && q.away) || ms(); if (!q && again_ && miss(p)) p.since = -1e9; folk[i] = p; fetch_(p); }      // since: he has come back to a party the others had gone from already, so he is not made to wait for them
  // Turned away at the door: back to where he can host one or type a code, and told why
  function refused(why, most) {
    const c = room, typing = guest && !inside && !again_; note = { none: typing ? `There is no party with the code ${c}. Check it with whoever is hosting` : 'That party has finished', full: most < act.race().SEATS ? 'That party is full. Somebody in it has an older version of the game, and that only takes three' : 'That party is full: six at a time', busy: 'Too many races on just now. Try again in a bit', rest: 'Racing other phones is having a rest until the 1st' }[why] || 'Could not get in';
    const t = note; quit(); note = t; if (typing && c.length === LONG && why !== 'busy' && why !== 'rest') { typed = c; wrong = true; } act.sound('no'); changed();
  }
  const fetch_ = (p) => { LS.dreamFor(p.save); LS.loadMan(p.id).catch(() => {}); }, ping = () => say({ p: ms() });

  /* ---------- the host presses Start ---------- */
  function start() {
    const q = here(); if (!q.length) { alone(); return; } press = ms(); act.sound('tap'); stamp(q); ping(); changed();
    setTimeout(() => { if (press && !go) deaf(2); }, 2300); setTimeout(() => { if (press && ms() - press > 8900) { press = 0; changed(); } }, 9000);      // a line that died without a word: it is made again, and he is still starting
  }
  // A go against the computer while there is nobody else about, with as many robots as he can see in the party. None would be no race, so then it is as many as he usually has.
  const alone = () => act.toRace(state.n, { no: draw() }, robots([]), size([]));
  // Which robots they are. Every phone works it out for itself, from the party's code and how many races it has had, so the ones on every screen are the ones they will race. A phone from before Tyla or Callum has never heard of them: with one of those in it they are nobody's robot, and it goes the way it goes on that phone
  const draw = () => { let h = last + 1; for (const c of room) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return h >>> 0 || 1; }, crew = (q) => { const race = act.race(), p = Math.min(PARTY, ...q.map((o) => o.p)); return race.crew(folk_(q), robots(q), race.IDS.slice(0, p < 5 ? 3 : p < 6 ? 4 : race.IDS.length), p < 5 ? 0 : draw()); };
  // Who is in it, where it is and when it starts, for all of them.
  function stamp(q) { if (sent > last || go) return; sent = last + 1; const in_ = [{ i: seat }, ...q].map((p) => p.i).sort((a, b) => a - b), rest = crew(q); say({ m: 'go', n: sent, d: { n: state.n, z: size(q), seed: Math.floor(Math.random() * 1e9), s: [...in_, ...rest.map((c) => [c.id, r2(c.skill)])] } }); setTimeout(() => { if (sent > last) sent = last; }, 4000); }
  function begin(m) {
    if (!((m.n | 0) > last)) return; last = m.n | 0; press = 0; const d = m.d, race = act.race(); if (!d || !Array.isArray(d.s) || !d.s.includes(seat) || go) { changed(); return; } const T0 = m.t + (WIPE + race.PAN + race.COUNT) * 1000; if (server() > T0 + 2000) return;
    const s_ = d.s.slice(0, race.SEATS), men = s_.filter((q) => typeof q === 'number'), bots = race.robots(s_.filter((q) => typeof q !== 'number' || (q !== seat && !folk[q])).map((q) => (Array.isArray(q) && race.IDS.includes(q[0]) ? [q[0], num(q[1], 0, 1)] : ['', 0.8])), folk_(others().filter((p) => men.includes(p.i)))), seats = s_.map((q) => {
      if (q === seat) return { kind: 'me', save: act.save(), name: me_().name }; if (typeof q === 'number' && folk[q]) return { kind: 'net', save: folk[q].save, id: folk[q].id, name: name(folk[q]) };
      return bots.shift();
    });
    go = { no: last, T0, slots: s_, men, at: ms() }; state.race = true; act.save().roomT = 0; act.save().partyT = Date.now(); typed = null; played = true; tellState(); wait = 0; const now = go; Promise.resolve(act.toRace(int(d.n, 1, 4), { z: int(d.z || 0, -1, 1), seed: int(d.seed, 0, 1e9), seats, host: Math.min(...men) === seat, link })).then((v) => { if (v === false && go === now) { go = null; state.race = false; tellState(); changed(); } });      /* he was not on the start line */
  }

  /* ---------- in the race ---------- */
  const link = {
    clock: () => (server() - go.T0) / 1000, send: (b) => say({ b }), near: () => near(),
    // Somebody who has lost his line, and may turn out to have been first
    waits() { for (const s of act.race().seats) { const i = go.slots[s.i]; if (s.sure < 2 && typeof i === 'number' && i !== seat && folk[i] && folk[i].away && lost(i)) return s.name; } return ''; },
    over() { fins(); go = back = null; state.race = false; tellState(); },
    // Where this phone's cars are: the player's, and the computer's if this phone is looking after them
    tick(dt, t, seats, me, run, view, pull, host) {
      look -= dt; if (look <= 0) { look = 0.4; who(seats); if (host && !act.race().host) wait = 0; }      // he is not looking after the cars any more: one last word on where they are, for whoever is
      const R = act.race(); hush += dt; if (online && (held !== (R.host && near()) || R.news > 1 || (R.news && hush > 1.5))) { held = R.host && near(); R.news = hush = 0; tellState(); }      // his own time, or one it is up to him to say, goes at once. What he has only heard is passed on in one go. With no line it waits: he can be over the finish in the moment it takes to get one
      const n = ms(); mute += clamp(n - then_, 0, 250); then_ = n; if (online && mute > 1200 && n - asked > 1000) { asked = n; ping(); } if (mute > 6000) deaf(6);      // mute: how long nothing has been heard while the game was running. The relay answers at once, so it does not take the others to be talking. After six seconds of it the line is dead, whatever it says
      wait -= dt; if (wait > 0) return; wait = t < -0.4 ? 0.25 : run.done ? 0.8 : EVERY;
      for (const s of seats) { if (s !== me && !(s.kind === 'cpu' && host)) continue; const r = s === me ? run : s.run || s.view, on = r.phase === 'drive', q = on ? r : s === me && r.v < 0.1 ? view : r, f = (r.air ? 1 : 0) | (r.burn > 0 ? 2 : 0) | (r.shove > 0 ? 4 : 0) | (r.tumble > 0 ? 8 : 0) | (r.done ? 16 : 0) | (r.wet > 0 || r.oil > 0 ? 32 : 0) | (on ? 64 : 0) | (r.stun > 0 ? 128 : 0); say({ b: [s.i, Math.round(t * 1000) / 1000, r2(q.s), r2(q.x), r2(q.y), r2(r.v), r2(r.vx), r2(r.vy), r2(wrap(r.th)), r2(wrap(r.yaw)), r2(r.jx), f, r2(on ? 0 : s === me ? pull : s.pull)] }); }
    },
    // Somebody else's car, drawn where it must be by now, and eased over whatever the last guess got wrong
    move(s, dt, t) {
      const q = s.net, v = s.view; if (!q) return; const g = guess(q, t, v.track), f = Math.exp(-dt / 0.12); for (const k of ERR) q['e' + k] *= f; const on = !!(q.f & 64);
      v.phase = on ? 'drive' : 'sling'; v.s = g.s + q.es; v.x = g.x + q.ex; v.y = Math.max(g.y + q.ey, v.track.ground(v.s, v.x) + REST - 0.25); v.th = q.th + q.eth; v.yaw = q.yaw + q.eyaw; v.v = g.v; v.vx = q.vx; v.vy = q.vy; v.jx += (q.jx - v.jx) * Math.min(1, dt * 12); v.air = !!(q.f & 1); v.burn = q.f & 2 ? 0.5 : 0; v.shove = q.f & 4 ? 0.5 : 0; v.tumble = q.f & 8 ? 0.5 : 0; v.done = !!(q.f & 16); v.wet = q.f & 32 ? 0.5 : 0; v.stun = q.f & 128 ? 0.3 : 0; v.airT = v.air ? v.airT + dt : 0; s.pull = on ? 0 : q.pull; s.at = on ? v.s : 0;
    },
  };
  const ERR = ['s', 'x', 'y', 'th', 'yaw'];
  function guess(q, t, tr) {
    const d = clamp(t - q.T, 0, 6), late = Math.max(0, d - STALE), fade = Math.exp(-late * ROLL), k = Math.min(d, STALE) + (1 - fade) / ROLL, s = q.s + q.v * k, x = q.x + q.vx * Math.min(k, 0.3), g = tr.ground(s, x) + REST; if (!(q.f & 1)) return { s, x, y: g + q.dy, v: q.v * fade };
    const G = Sim.G * Sim.ROOMS[tr.map.rooms[0].room].g; return { s, x, y: Math.max(g, q.y + q.vy * k - 0.5 * G * k * k), v: q.v * fade };
  }
  function feed(p, from) {
    const race = act.race(), s = go && race.on && race.seats[p[0]]; if (!s || s === race.me || p.length < 13) return; const own = go.slots[s.i] === from; if (own ? s.kind !== 'net' : s.kind !== 'cpu' || race.host || from !== boss()) return;      // only whoever is driving it, or looking after it, says where it is
    const q = s.net || (s.net = { T: -99, es: 0, ex: 0, ey: 0, eth: 0, eyaw: 0 }), T = num(p[1], -60, 9999), t = link.clock(); if (T <= q.T) return; const tr = s.view.track, a = q.T > -99 ? Object.assign(guess(q, t, tr), { th: q.th, yaw: q.yaw }) : null;
    q.T = T; q.s = num(p[2], -20, 20000); q.x = num(p[3], -30, 30); q.y = num(p[4], -500, 500); q.v = num(p[5], -20, 140); q.vx = num(p[6], -40, 40); q.vy = num(p[7], -90, 90); q.th = num(p[8], -7, 7); q.yaw = num(p[9], -7, 7); q.jx = num(p[10], -1, 1); q.f = int(p[11], 0, 255); q.pull = num(p[12], 0, 1); q.dy = q.f & 1 ? 0 : clamp(q.y - tr.ground(q.s, q.x) - REST, -0.4, 0.6);
    if (a) { const b = guess(q, t, tr); q.es += a.s - b.s; q.ex += a.x - b.x; q.ey += a.y - b.y; q.eth = wrap(q.eth + a.th - q.th); q.eyaw = wrap(q.eyaw + a.yaw - q.yaw); if (Math.abs(q.es) > 30 || Math.abs(q.ey) > 14) for (const k of ERR) q['e' + k] = 0; }
  }
  // Somebody whose phone says it is in this race. One that has shut the game and come back to the party is not, nor is one that is home already, nor one that has gone off in the next race without waiting. (A phone with an older version does not say which race.)
  const with_ = (i) => { const p = folk[i]; return !!p && p.race && (!p.go || p.go === go.no); }, elsewhere = (i) => { const p = folk[i]; return !!p && p.go > 0 && p.go !== go.no; };
  const lost = (i) => i !== seat && (!online || !folk[i] || (!with_(i) && ms() - go.at > 4000) || (folk[i].away && ms() - folk[i].away > GONE * 1000)), boss = () => { if (back && !lost(back.i) && ms() - back.t < 2000) return back.i; for (const i of go.men) if (!lost(i)) return i; return seat; },
    near = () => online && mute < GONE * 1000;      // in touch with the others
  // Whose line has dropped: the computer drives for them until they are back
  function who(seats) {
    const race = act.race(); for (const p of others()) heed(p, race); for (const s of seats) { const i = go.slots[s.i]; if (typeof i === 'number' && i !== seat && !(s.fin && folk[i] && !with_(i))) race.wheel(s.i, !lost(i)); }      /* over the line and gone home is not dropped out */ race.host = boss() === seat; if (race.host && near()) race.settle();
  }
  // What another phone knows about who is over the line. Everybody's word on himself goes round with the rest, so it gets to whoever missed it even if he has gone home since
  function heed(p, race) {
    const q = p.fin; if (!q || q.g !== go.no) return; const here = !p.away && with_(p.i), any = here || !others().some((o) => !o.away && with_(o.i));
    for (const s of race.seats) {
      if (s === race.me) continue; const i = go.slots[s.i], man = typeof i === 'number', t = q.t[s.i] || 0; if (t < 0) race.put(s, -t, 2); else if (man && !lost(i)) { if (i === p.i) race.clear(s, 2); }      /* he is on the road, whatever the computer made of him while he was away */
      else if (t > 0) { if (!man || any) race.put(s, t, 1); } else if (here && q.h && p.i === boss()) race.clear(s, 1);      /* the one looking after it has it on the road still */
    }
  }
  const KNOWN = { tip: 1, spill: 1, throw: 1, hit: 1, smash: 1, slip: 1, fin: 1 };
  function event(m, from) {
    const race = act.race(); if (!go || !race.on || !KNOWN[m.e] || !go.men.includes(from)) return; const n = race.seats.length - 1, o = { e: m.e, i: int(m.i, 0, n), o: int(m.o, -1, n), by: int(m.by, 0, n), n: int(m.n, 0, race.DRINKS.length - 1), id: int(m.id, 0, 1e7), h: m.h ? 1 : 0, s: num(m.s, -50, 20000), x: num(m.x, -30, 30), T: num(m.T, 0.3, 3), t: num(m.t, 0, 9999) };
    if (race.seats[o.i] === race.me) return; if (o.e === 'fin') { const i = go.slots[o.i]; o.own = i === from; if (!o.own && typeof i === 'number' && !lost(i)) return; } race.told(o);
  }
  document.addEventListener('visibilitychange', () => {
    if (!want) return; if (document.hidden) { if (!go) { const s = act.save(); s.roomT = s.partyT = Date.now(); act.keep(); } tellState(); return; }      // roomT: a phone that throws the game out while he is in his messages comes straight back here
    awake(); pings = []; heard = ms(); mute = GONE * 1000; if (ws && online) { tellState(); for (let i = 0; i < 4; i++) setTimeout(ping, i * 120); setTimeout(() => deaf(2.4), 2600); } else { tries = 0; connect(); }
  });

  // The phone has a signal again: no waiting for the next try
  addEventListener('online', () => { if (!want || online) return; const w = ws; if (w) { w.onopen = w.onmessage = w.onclose = null; ws = null; try { w.close(); } catch (e) { /* it never got anywhere */ } } tries = 0; connect(); });

  /* ---------- the panel ---------- */
  // The screen stays on while he waits for somebody. Not every phone can.
  let lock = null; const awake = () => { try { if (want && !lock && navigator.wakeLock && !document.hidden) { lock = navigator.wakeLock.request('screen'); lock.then((l) => { if (want) l.addEventListener('release', () => { lock = null; }); else { lock = null; l.release(); } }, () => { lock = null; }); } } catch (e) { lock = null; } }, asleep = () => { const l = lock; lock = null; if (l) l.then((q) => q.release()).catch(() => {}); };
  const lately = (s) => Date.now() - (s.partyT || 0) < STAY; let again_ = false;
  // The panel has opened. If he was in a party a moment ago he is back in it.
  function enter(a) {
    act = a; if (!N.can || LS.Lobby.stranger(act.save())) return; const s = act.save(); if (go && !act.race().on && ms() - go.at > 8000) link.over();      /* a race that never got going must not leave every button dead */ if (room && !want && !lately(s)) room = ''; if (!room && s.room && lately(s)) room = code(s.room);
    if (!room) { mine_(); return; } if (want) { if (deserted()) finished(); else if (online) tellState(); return; } again_ = !fromLink; fromLink = false; guest = !mineIt(); if (!guest) mine_(); inside = false; note = ''; want = true; tries = 0; connect(); awake();
  }
  let fromLink = false;
  function drop(c) { want = false; asleep(); press = 0; note = ''; soft = false; clearTimeout(again); clearInterval(beat); const w = ws; ws = null; online = inside = false; folk = {}; if (w) { w.onmessage = w.onclose = null; try { w.close(c); } catch (e) { /* it is gone already */ } } }
  // Shutting the panel keeps his seat for him; Leave gives it up
  function leave() { if (go) return; typed = null; if (want) { act.save().partyT = Date.now(); act.keep(); drop(4000); } note = ''; }
  function quit() { if (go) return; const s = act.save(); drop(1000); room = s.room = ''; s.partyT = s.roomT = 0; typed = null; wrong = false; act.keep(); }
  function join(c) { if (go) return; drop(1000); const s = act.save(); room = s.room = c; s.partyT = Date.now(); act.keep(); last = sent = 0; typed = null; wrong = again_ = played = false; left = ''; guest = !mineIt(); if (guest) state.r = -1; else mine_(); want = true; tries = 0; connect(); awake(); changed(); }
  function host() { const s = act.save(); if (code(s.mine).length !== LONG) { s.mine = newCode(); act.keep(); } join(s.mine); }
  const hash = () => code((/[#&]race=([a-z0-9]+)/i.exec(location.hash) || [])[1]);      // links from before there were codes to type
  async function send() {
    const s = act.save(), text = `Race me on Long Shot! Open the game, press Race, then Join a party, and type ${room}`; s.roomT = s.partyT = Date.now(); act.keep(); act.sound('tap');
    try { if (navigator.share) { await navigator.share({ text }); return; } await navigator.clipboard.writeText(text); note = 'Copied. Paste it in a message to them'; } catch (e) { if (e && e.name === 'AbortError') return; note = `Tell them the code: ${room}`; } changed(); setTimeout(() => { if (/^(Copied|Tell)/.test(note)) { note = ''; changed(); } }, 9000);
  }
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }, btn = (cls, t, f) => { const b = el('button', cls, t); b.onclick = f; return b; };
  // the steps, with the one they are on lit up
  const steps = (k, list) => { const o = el('ol', 'how3'); list.forEach((t, i) => o.append(el('li', i + 1 < k ? 'done' : i + 1 === k ? 'on' : '', `<span>${t}</span>`))); return o; }, list = (q) => { const t = q.map(named); return t.length > 3 ? `${t.length} of them` : t.length > 1 ? `${t.slice(0, -1).join(', ')} and ${t[t.length - 1]}` : t[0] || ''; }, both = (q) => (q.length > 3 ? `${q.length} others are` : `${list(q)} ${q.length > 1 ? 'are' : 'is'}`);
  // A code, or the whole message it came in
  const read = (t) => { const w = String(t).toUpperCase().match(/[A-Z0-9]+/g) || []; return [...w].reverse().find((q) => q.length === LONG && [...q].every((c) => LETTERS.includes(c))) || ''; };
  // Two ways in
  function ways(body) {
    const o = el('div', 'party'), b = (cls, t, more, f) => { const q = btn(cls, `<b>${t}</b><span>${more}</span>`, () => { act.sound('tap'); f(); }); o.append(q); };
    b('host', 'Host a party', 'You get a code to give the others. Up to six can race', host); b('join', 'Join a party', 'Type in the code you were given', () => { typed = ''; wrong = false; note = ''; act.refresh(true); }); body.append(o); if (note) body.append(el('p', soft ? 'line' : 'line bad', note));
  }
  // Typing a code, on letters of its own: no keyboard sliding up over it
  const key = (c) => { if (typed === null) return; if (wrong) { wrong = false; note = ''; typed = c ? '' : typed; } if (!c) typed = typed.slice(0, -1); else if (typed.length < LONG) typed += c; act.sound('tap'); if (typed.length === LONG) join(typed); else changed(); };
  function pad(body, foot) {
    const o = el('div', 'slots' + (wrong ? ' wrong' : '')), k = el('div', 'pad'); for (let i = 0; i < LONG; i++) o.append(el('i', i === typed.length ? 'next' : '', typed[i] || '')); for (const c of LETTERS) k.append(btn('', c, () => key(c))); const back = btn('rub', '\u232B', () => key('')); back.setAttribute('aria-label', 'Rub one out'); k.append(back);
    body.append(el('p', 'ask', 'Type the party code'), o); body.append(el('p', 'line' + (note ? ' bad' : ''), note || 'Whoever is hosting has it on their phone')); body.append(k); foot.append(btn('big calm', 'Back', () => { typed = null; wrong = false; note = ''; act.sound('tap'); act.refresh(true); }));
  }
  const writing = (e) => !!e.target && e.target.tagName === 'INPUT';      // his name, not a code
  addEventListener('keydown', (e) => { if (typed === null || writing(e) || !act || !act.lobby() || e.metaKey || e.ctrlKey || e.altKey) return; const c = e.key.toUpperCase(); if (c === 'BACKSPACE' || (c.length === 1 && LETTERS.includes(c))) { key(c.length === 1 ? c : ''); e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener('paste', (e) => { if (typed === null || writing(e) || !act || !act.lobby()) return; const c = read(e.clipboardData && e.clipboardData.getData('text')); if (c) join(c); });
  // In one: who presses Start, and what everybody is waiting for
  function panel(body, foot, save, a, n) {
    act = a; if (online && told !== sig()) tellState(); const box = el('div', 'room col'), top = el('div', 'top'), me = mineIt(), out = btn('mini dull', 'Leave', () => { act.sound('tap'); quit(); act.refresh(true); }), own = btn('big calm', 'On my own', alone), off_ = (t) => { const b = btn('big cant', t, () => {}); b.disabled = true; return b; };
    if (!inside) { top.append(el('p', '', note || (me ? 'Setting up your party' : `Looking for party ${room}`)), out); box.append(top); body.append(box); foot.append(off_('One moment')); return; }
    const q = here(), all = others(), h = chief(), boss_ = h.me ? '' : named(h), gone = all.filter((p) => miss(p) && !p.old), old = all.find((p) => p.old), late = gone.length && gone.every((p) => ms() - p.since > (guest && !played && !again_ ? 60000 : 10000)), names = list(gone), is = gone.length > 1 ? 'are' : 'is', why = !gone.length ? '' : gone.some((p) => !p.race) ? `${names} ${is} out of the game for a moment` : `${names} ${is} still on the last race`;
    top.append(el('p', me && !all.length ? 'large' : '', `Party code<b>${room}</b>`)); if (all.length && all.length < a.race().SEATS - 1) top.append(btn('mini', 'Send it', send)); top.append(out); box.append(top); body.append(box);
    if (me && !all.length) box.append(steps(1, ['Send them the code', 'They press <b>Race</b>, then <b>Join a party</b>, and type it', 'You press <b>Start</b>']));
    const line = note || (!online ? 'No line to the others. Trying again' : old ? `${named(old)} has an older version of the game. Shut it and open it again there` : !all.length ? (left ? `${left} has left` : 'Nobody else is in yet') : h.me ? why || `${both(q)} in. Press Start when you are ready` : h.off || h.away ? `${boss_} is out of the game for a moment` : h.race ? `${boss_} is still on the last race` : `You are in. ${boss_} presses Start`);
    box.append(el('p', 'now' + (note || !online ? ' bad' : q.length && !(h.me && why) ? ' good' : ''), line));
    if (!me && !q.length && late) { foot.append(own, btn('big', 'Host a party', host)); return; }      // somebody else's party, and they have all gone off somewhere
    if (!h.me) { foot.append(off_(`Waiting for ${boss_}`)); return; }
    if (press) { foot.append(off_('Starting')); return; }
    if (!all.length) { foot.append(own, btn('big', 'Send code', send)); return; }
    if (gone.length && !late) { foot.append(off_('Start')); return; }
    if (!q.length) { foot.append(own); return; }
    foot.append(btn('big' + (gone.length ? '' : ' call'), gone.length ? `Start without ${gone.length > 1 ? 'them' : names}` : 'Start', start));
  }
  const N = LS.Net = {
    can: !!WHERE && 'WebSocket' in window, asked: code(asked_.get('race')) || hash(), hash, key: KEY, use(a) { act = a; }, back: (save) => (Date.now() - (save.roomT || 0) < STAY && code(save.room)) || '', enter, leave, quit, join, host, start, panel, ways, pad, tidy, get typing() { return typed !== null; }, get chief() { const h = chief(); return h.me ? '' : name(h); }, get inside() { return inside; }, get room() { return room; }, get online() { return online; }, get lag() { return lag; }, get off() { return off; }, get drops() { return drops; }, get seat() { return seat; }, get racing() { return !!go; }, get n() { return room ? state.n : 0; },
    pick(v) { if (!chief().me) return; state.n = v; const s = act.save(); s.race = Object.assign({ n: 1, runs: 0, wins: 0 }, s.race, { n: v }); act.keep(); if (online) tellState(); },
    // The robots: how many there are, the most there is room for, whose phone keeps it down, and picking another number
    get robots() { return robots(others()); }, get crew() { return crew(others()); }, get spare() { const q = others(); return Math.max(0, most(q) - Math.max(1, q.length) - 1); }, get holds() { const p = old_(others()); return p ? name(p) : ''; }, setRobots(v) { if (!chief().me) return; state.r = v; const s = act.save(); s.race = Object.assign({ n: 1, runs: 0, wins: 0 }, s.race, { bots: v }); act.keep(); if (online) tellState(); },
    // How long it is, whose phone keeps it at medium, and picking another
    get size() { return size(others()); }, get keeps() { const p = plain(others()); return p ? name(p) : ''; }, setSize(v) { if (!chief().me) return; state.z = v; const s = act.save(); s.race = Object.assign({ n: 1, runs: 0, wins: 0 }, s.race, { size: v }); act.keep(); if (online) tellState(); }, to(c, s) { room = s.room = c; s.partyT = s.roomT = Date.now(); last = sent = 0; fromLink = true; }, get folk() { return folk; }, line: () => ws, drop() { if (ws) ws.close(4000); },
    people() { const race = act.race(), s = act.save(), id = race.idOf(s), me = { me: true, id, i: seat }, h = inside ? chief() : null; me.name = name(me); me.host = !!h && !!h.me; return [me, ...others().map((p) => ({ id: p.id, name: name(p), pal: p.pal, host: h === p, away: p.away || p.off, race: p.race, old: p.old }))]; },
  };
})();
