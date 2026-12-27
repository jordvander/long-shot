/* Long Shot 2: friends. Whoever he has added, whether they are playing just now, and asking them to race wherever they are in the game.
   It is a second line to the same relay as the parties, open for as long as the game is. relay/pals.py is the other end of it, and says what is kept there. Nobody is anybody's friend until they have said yes. */
(function () {
  'use strict';
  const LS = window.LS, K = LS.Looks, local = !location.hostname || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname), WHERE = (local && new URLSearchParams(location.search).get('relay')) || window.RELAY || '';
  const LETTERS = 'CDGHJKLMNPQRTVWXY', LONG = 6, PING = 20, RING = 45, ID = /^[0-9a-f]{16}$/, now = () => performance.now();      // LONG: a friend code is six letters and a party's is four, so nobody can type one for the other. RING: how long somebody has to answer. Seconds
  const int = (v, a, b) => { v = Math.round(+v); return v >= a ? (v <= b ? v : b) : a; }, esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }, btn = (cls, t, f) => { const b = el('button', cls, t); b.onclick = f; return b; }, face = (id) => `<div class="pic"><img src="${(window.FACES || {})[id || 'dad'] || ''}" alt=""></div>`;
  let act = null, ws = null, online = false, again = 0, tries = 0, heard = 0, asked = 0, rest = 0, me = '', code = '', list = {}, asks = {}, news = null, sent = {}, told = '', at = 0;      // rest: until when it is left alone, once it has been turned away
  let typed = null, wrong = false, note = '', bad = false, more = '', noteT = 0, sure = false, waiting = '';      // the panel: the code he is typing, what it says about it, and which friend is opened out

  /* ---------- the line ---------- */
  // His own profile starts the first time he opens Friends or is in a party with somebody. 1: he has one. -1: he has had it deleted, and does not get another until he asks
  const can = !!WHERE && 'WebSocket' in window && !!LS.Net, on_ = () => can && !!act && LS.raceOpen(act.save()), wanted = () => on_() && act.save().pals === 1 && !document.hidden, say = (o) => { if (ws && online && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; };
  const about = () => { const s = act.save(); return { n: s.name || '', d: act.race().idOf(s), s: [s.lvl | 0, (s.race && s.race.wins) | 0], h: s.shy ? 1 : 0 }; }, where = () => (LS.Net.racing ? 3 : LS.Net.inside ? 2 : 1);
  function connect() {
    clearTimeout(again); again = 0; if (!wanted() || ws || now() < rest) return; let w; try { w = ws = new WebSocket(WHERE); } catch (e) { ws = null; later(); return; } const late = setTimeout(() => w.close(), 8000); at = where();
    w.onopen = () => { told = JSON.stringify(about()); w.send(JSON.stringify(Object.assign({ f: 1, k: LS.Net.key, at }, about()))); };
    w.onmessage = (e) => { clearTimeout(late); heard = now(); let m; try { m = JSON.parse(e.data); } catch (q) { return; } if (w === ws && m && typeof m === 'object') take(m); };
    w.onclose = (e) => { clearTimeout(late); if (w !== ws) return; ws = null; if (online) setTimeout(changed, 3000); online = false; if (e.code === 4002) rest = now() + 6e5; later(); };      // 4002: the game is open too many times on this phone
  }
  const naming = () => { const e = document.activeElement; return !!e && e.tagName === 'INPUT'; };      // nobody is told half a name
  const later = () => { if (!again && wanted()) again = setTimeout(connect, Math.min(60000, 1000 * Math.pow(2, tries++)) * (0.7 + Math.random() * 0.6)); };
  const hang = () => { const w = ws; clearTimeout(again); again = 0; ws = null; online = false; if (w) { w.onopen = w.onmessage = w.onclose = null; try { w.close(1000); } catch (e) { /* it is gone already */ } } };
  // Whatever arrives about somebody, it comes out the right shape
  const clean = (q) => { if (!q || typeof q !== 'object' || !ID.test(q.i)) return null; const d = K.MAN.some((m) => m.id === q.d) ? q.d : null, s = Array.isArray(q.s) ? q.s : []; return { i: q.i, n: LS.called(q.n) || (d === null ? 'A friend' : act.race().CREW[d].name), d: d || '', lv: int(s[0], 1, 99999), wins: int(s[1], 0, 99999), at: int(q.at, 0, 3), seen: q.ago >= 0 ? Date.now() - int(q.ago, 0, 1e9) * 1000 : 0 }; };
  const put = (o, q) => { q = clean(q); if (q) o[q.i] = q; return q; }, tell = (t, b) => { note = t; bad = !!b; noteT = now(); }, name = (i) => (list[i] || asks[i] || { n: 'They' }).n;
  function take(m) {
    if (m.me) {
      if (!ID.test(m.me)) return; me = m.me; code = String(m.c || '').replace(/[^A-Z]/g, '').slice(0, LONG); list = {}; asks = {}; for (const q of [].concat(m.fr || [])) put(list, q); for (const q of [].concat(m.q || [])) { const a = put(asks, q); if (a) knock(a); } online = true; tries = 0; heard = now(); heed(m.w); changed(); return;
    }
    if (m.no && !m.inv) { rest = now() + (m.no === 'off' ? 1e12 : 6e5); hang(); changed(); return; }
    if (m.u) {
      const was = list[m.u.i], q = put(list, m.u); if (!q) return; delete asks[q.i]; if (!q.at) q.seen = q.seen || 0;
      if (m.new) { drop('ask', q.i); toast(q, `You and ${q.n} are friends`, q.at ? 'You can see when each other is on' : '', true); act.sound('green'); }
      else if (was && !was.at && q.at && Date.now() - was.seen > 6e4) toast(q, `${q.n} is on`, 'Playing now', true);
      if (sent[q.i] && !q.at) delete sent[q.i]; changed(); return;
    }
    if (m.x) { delete list[m.x]; delete asks[m.x]; delete sent[m.x]; drop('call', m.x); drop('ask', m.x); changed(); return; }
    if (m.ask) { const q = put(asks, m.ask); if (q) knock(q); changed(); return; }
    if (m.did) { delete asks[m.did]; drop('ask', m.did); changed(); return; }
    if (m.add) { added(m); return; }
    if (m.call) { rung(m); return; }
    if (m.un) { drop('call', m.un); return; }
    if (m.inv) { const q = list[m.inv]; if (!q || m.ok || m.no === 'slow') return; delete sent[q.i]; toast(q, m.no === 'race' ? `${q.n} is in a race` : `${q.n} has just gone`, m.no === 'race' ? 'Ask again when it is over' : ''); changed(); return; }
    if ('go' in m) { const c = /^[A-Z0-9]{4,8}$/.test(m.go) ? m.go : ''; if (up && up.k === 'call' && up.i === m.i) shut(); waiting = ''; if (c) act.joinUp(c); else toast(list[m.i], 'Too late', 'That party has finished'); return; }
    if (m.ans) { const q = list[m.ans]; if (!q) return; if (m.y) { sent[q.i] = { st: 'coming', t: now() }; act.sound('bell'); if (act.come()) toast(q, `${q.n} is coming`, ''); else show({ k: 'here', i: q.i, d: q.d, title: `${q.n} is in your party`, text: 'Waiting for you', yes: 'Go', no: 'After this', s: 60, f: () => act.joinUp('') }); } else { sent[q.i] = { st: 'no', t: now() }; toast(q, m.why === 'race' ? `${q.n} is in a race` : `${q.n} can\u2019t just now`, ''); } changed(); return; }
    if ('w' in m) { heed(m.w); if ('had' in m && LS.Selfie) LS.Selfie.took(m.had | 0); } if (m.bye) gone();
  }
  // Once a second: whether there should be a line at all, whether it is still alive, and anything about him that has changed
  function look() {
    const s = act.save(), t = now(); if (!s.pals && LS.Net.inside && !LS.Lobby.stranger(s)) { s.pals = 1; act.keep(); } if (!wanted()) { if (ws) { hang(); changed(); } return; } if (!ws && !again) connect();
    if (online) { const a = where(), q = JSON.stringify(about()); if (a !== at) say({ at: at = a }); if (q !== told && !naming()) { told = q; say(about()); } if (t - asked > PING * 1000) { asked = t; say({ p: 1 }); } if (t - heard > PING * 1000 + 12000) { hang(); connect(); } }
    let k = false; for (const i in sent) if (t - sent[i].t > (sent[i].st === 'asked' ? RING * 1000 + 2000 : 7000)) { if (sent[i].st === 'asked') toast(list[i], `No answer from ${name(i)}`, ''); delete sent[i]; k = true; } if (Object.values(sent).some((q) => q.st === 'asked') && !LS.Net.room) { say({ un: 1 }); sent = {}; k = true; }
    if (note && t - noteT > 9000) { note = ''; k = k || act.sheet() === 'pals'; } if (k) changed(); if (!up) next();
  }

  /* ---------- the button on the start screen, and whatever panel is open ---------- */
  const order = (q) => [2, 0, 0, 1][q.at], folk = () => Object.values(list).sort((a, b) => order(a) - order(b) || (a.at ? 0 : b.seen - a.seen) || a.n.localeCompare(b.n)), ons = () => (online ? folk().filter((q) => q.at) : []);
  let soon = 0; const changed = () => { badge(); clearTimeout(soon); if (!/^(pals|race)$/.test(act.sheet() || '')) return; const go = () => { if (!/^(pals|race)$/.test(act.sheet() || '')) return; if (document.querySelector('#sheet :active')) soon = setTimeout(go, 200); else act.refresh(); }; soon = setTimeout(go, 30); };      // never while a button in it is being pressed
  function badge() { const b = document.querySelector('#pals'), e = b && b.querySelector('em'); if (!e) return; const q = online ? Object.keys(asks).length : 0, n = ons().length; e.textContent = q || n || (act.save().seen.pals ? '' : 'New'); e.className = q ? 'ask' : n ? 'on' : ''; e.hidden = !e.textContent; b.setAttribute('aria-label', `Friends${q ? `, ${q} waiting for an answer` : n ? `, ${n} playing now` : ''}`); }

  /* ---------- the strip that comes down over the game ---------- */
  // k: call (come and race), here (they have come), ask (be friends?), or a word in passing. One at a time, and somebody who wants to race goes first.
  let up = null, line = [], upT = 0; const box = () => document.querySelector('#call'), may = (o) => (o.k === 'call' ? !LS.Net.racing : o.k === 'ask' ? act.mode() === 'home' && act.sheet() !== 'pals' && !!asks[o.i] : !LS.Net.racing) && !(o.end && now() > o.end - 1500);
  function show(o) { if (o.s) o.end = now() + o.s * 1000; line = line.filter((q) => !(q.k === o.k && q.i === o.i)); if (up && up.k === o.k && up.i === o.i) up = null; line.push(o); if (!up || (o.k === 'call' && up.k !== 'call')) { if (up && up.k !== 'word') line.push(up); up = null; next(); } }
  function next() {
    line = line.filter((o) => !(o.end && now() > o.end - 1500)); const o = line.filter(may).sort((a, b) => 'call here ask word'.indexOf(a.k) - 'call here ask word'.indexOf(b.k))[0]; if (!o || !box()) return; line.splice(line.indexOf(o), 1); up = o;
    const e = box(), run = act.mode() === 'run', left = o.end ? o.end - now() : 3800; e.innerHTML = `${face(o.d)}<p><b>${esc(o.title)}</b>${o.text ? `<span>${esc(o.text)}</span>` : ''}</p>`; const yes = o.yes && !(o.k === 'word' && act.mode() !== 'home'); if (yes) e.append(btn('yes', o.yes, () => { act.sound('tap'); if (o.k !== 'call') shut(); o.f(); })); if (o.no) e.append(btn('no', o.no, () => { act.sound('tap'); shut(); if (o.g) o.g(); }));
    if (o.k === 'call') { const b = el('i', '', '<u></u>'); b.firstChild.style.animationDuration = `${o.s}s`; b.firstChild.style.animationDelay = `${(left - o.s * 1000) / 1000}s`; e.append(b); act.sound('ring'); act.buzz([60, 70, 60, 70, 140]); } e.className = `on ${o.k}${run ? ' small' : ''}`; e.setAttribute('aria-hidden', 'false'); clearTimeout(upT); upT = setTimeout(shut, left);
  }
  function shut() { clearTimeout(upT); up = null; const e = box(); if (e) { e.classList.remove('on'); e.setAttribute('aria-hidden', 'true'); } if (line.length) setTimeout(() => { if (!up) next(); }, 350); }
  const drop = (k, i) => { line = line.filter((q) => !(q.k === k && q.i === i)); if (up && up.k === k && up.i === i) shut(); };
  const toast = (q, title, text, ask) => { if (LS.Net.racing) return; const i = q && q.i; show(Object.assign({ k: 'word', i, d: q && q.d, title, text, s: ask ? 5 : 3.8 }, ask && list[i] && list[i].at && !mates().has(i) ? { yes: 'Invite', f: () => invite(i) } : {})); };
  const knocked = new Set(), knock = (q) => { if (knocked.has(q.i)) return; knocked.add(q.i); show({ k: 'ask', i: q.i, d: q.d, title: `${q.n} wants to be friends`, text: '', yes: 'Yes', no: 'Later', s: 14, f: () => answer(q.i, true) }); };      // once each time the game is opened. After that it is the number on the button
  // Somebody wants him to come and race. He has until the bar runs out, whatever he is in the middle of.
  function rung(m) {
    const q = put(list, m.call); if (!q) return; if (LS.Net.racing) { say({ ans: q.i, y: 0, why: 'race' }); return; } drop('call', q.i);
    show({ k: 'call', i: q.i, d: q.d, title: `${q.n} wants to race`, text: act.mode() === 'run' ? 'You keep the coins from this go' : 'Come and join the party', yes: 'Join', no: 'Not now', s: int(m.s, 3, 60), g: () => say({ ans: q.i, y: 0 }), f: () => { if (waiting) return; waiting = q.i; if (!say({ ans: q.i, y: 1 })) { waiting = ''; shut(); toast(q, 'No line just now', ''); return; } const e = box(); e.classList.add('wait'); setTimeout(() => { if (waiting !== q.i) return; waiting = ''; drop('call', q.i); toast(q, 'No line just now', ''); }, 6000); } }); changed();
  }

  /* ---------- asking ---------- */
  const mates = () => new Set(LS.Net.inside ? LS.Net.people().map((p) => p.pal).filter(Boolean) : []);
  // Come and race: into the party he is in, or else one of his own, which makes him the host
  function invite(i) {
    const N = LS.Net, q = list[i]; if (!q || N.racing || sent[i]) return; if (!online) { tell('No line just now. Trying again', true); act.sound('no'); changed(); return; } act.sound('tap'); act.party(); const s = sent[i] = { st: 'asked', t: now() }; changed();
    let n = 0; const go = () => { if (sent[i] !== s) return; if (N.inside) { s.t = now(); say({ inv: i, r: N.room }); return; } if (!N.room || ++n > 120) { delete sent[i]; changed(); return; } setTimeout(go, 100); }; go();      // there has to be a party before anybody can be asked to it
  }
  function answer(i, yes) { if (!say(yes ? { yes: i } : { nah: i })) { tell('No line just now. Trying again', true); changed(); return; } delete asks[i]; drop('ask', i); changed(); }
  const befriend = (i) => { if (!say(asks[i] ? { yes: i } : { add: i, r: LS.Net.room })) { act.sound('no'); return; } act.sound('tap'); sent['+' + i] = { st: 'added', t: now() + 3e5 }; changed(); };
  // What came of asking somebody to be friends
  function added(m) {
    const q = clean(Object.assign({ at: 0, ago: -1 }, m)), n = q ? q.n : ''; if (act.sheet() !== 'pals') { if (m.add === 'full') toast(q, 'No room for more friends', ''); changed(); return; } if (m.add === 'none' || m.add === 'self') { wrong = true; act.sound('no'); tell(m.add === 'self' ? 'That is your own code. Type in theirs' : 'Nobody has that code. Check it with them', true); changed(); return; }
    typed = null; wrong = false; act.sound(m.add === 'full' ? 'no' : 'green'); tell({ asked: `${n} has been asked. You are friends once they say yes`, friends: `You and ${n} are friends`, already: `You and ${n} are friends already`, full: 'One of you has no room for any more friends' }[m.add] || '', m.add === 'full'); changed();
  }
  const gone = () => { const s = act.save(); s.pals = -1; act.keep(); hang(); me = code = ''; list = {}; asks = {}; sent = {}; news = null; line = []; if (up) shut(); changed(); };

  /* ---------- his photos ---------- */
  // Where they have got to: sent, ready (he is in the game), or could he take them again. A card says so when he is next on the start line.
  function heed(w) { news = w && typeof w === 'object' && /^(sent|ready|again)$/.test(w.st) ? { st: w.st, man: String(w.man || '').slice(0, 16), say: String(w.say || '').slice(0, 200) } : null; if (news && news.st !== 'sent') act.moments(); changed(); }
  function card(ui) {
    if (!news || !online) return false; const i = K.MAN.findIndex((q) => q.id === news.man && news.man); if (news.st === 'ready' && i > 0) { news = null; say({ seen: 1 }); act.sound('fanfare'); ui.moment({ faces: [K.MAN[i].id], title: 'You are in the game', text: 'Your own driver is ready. It is in the garage, under Driver.', yes: 'Get in', no: 'Later' }, () => act.tryOn('man', i)); return true; }      // ready, but not in the version on this phone yet: he hears about it once it is
    if (news.st === 'again') { const t = news.say; news = null; say({ seen: 1 }); ui.moment({ art: 'camera', title: 'Could you take those photos again?', text: t || 'Some of them did not come out well enough to make your driver from.', yes: 'Take them', no: 'Later' }, () => act.selfie()); return true; } return false;
  }

  /* ---------- the panel ---------- */
  const ago = (t) => { const s = (Date.now() - t) / 1000, m = Math.round(s / 60), h = Math.round(s / 3600), d = Math.round(s / 86400); return !t ? 'Not on' : m < 2 ? 'On a minute ago' : m < 60 ? `On ${m} minutes ago` : h < 24 ? `On ${h} hour${h > 1 ? 's' : ''} ago` : d < 2 ? 'On yesterday' : d < 21 ? `On ${d} days ago` : 'Not on for a while'; };
  function row(q, small) {
    const N = LS.Net, s = sent[q.i], with_ = mates().has(q.i), live = online && q.at, full = N.inside && N.people().length >= act.race().SEATS, r = el('div', 'pal' + (live ? (q.at === 3 ? ' busy' : ' live') : '') + (small ? ' small' : '')), says = !online ? '' : with_ ? 'In your party' : ['', 'Playing now', 'In a party', 'In a race'][q.at] || ago(q.seen);
    const who = el(small ? 'div' : 'button', 'who', `${face(q.d)}<span><b>${esc(q.n)}</b>${says}</span>`); if (!small) who.onclick = () => { act.sound('tap'); more = more === q.i ? '' : q.i; sure = false; act.refresh(); }; r.append(who);
    if (live && !with_ && q.at < 3 && !N.racing && !full) { const t = !s ? 'Invite' : { asked: 'Asked', coming: 'Coming', no: 'Not now' }[s.st], b = btn('mini' + (s ? ' dull' : ''), t, () => invite(q.i)); b.disabled = !!s; b.setAttribute('aria-label', s ? `${q.n}: ${t}` : `Invite ${q.n} to race`); r.append(b); }
    if (!small && more === q.i) { const d = el('div', 'more', `<span>Level ${q.lv}${q.wins ? `, ${q.wins} race${q.wins > 1 ? 's' : ''} won` : ''}</span>`), b = btn('warn' + (sure ? ' sure' : ''), sure ? 'Tap again to remove' : 'Remove', () => { act.sound('tap'); if (!sure) { sure = true; act.refresh(); return; } sure = false; more = ''; if (say({ rm: q.i })) delete list[q.i]; else tell('No line just now. Trying again', true); act.refresh(); }); d.append(b); r.append(d); } return r;
  }
  // Whoever is on, in the race panel, so nobody has to be sent a code
  function strip(body) { if (!on_() || act.save().pals !== 1) return; const q = ons().filter((p) => p.at < 3 && !mates().has(p.i)); if (!q.length || (LS.Net.inside && LS.Net.people().length >= act.race().SEATS)) return; body.append(el('p', 'lab', 'Friends playing now')); const o = el('div', 'pals'); q.slice(0, 6).forEach((p) => o.append(row(p, true))); body.append(o); }
  // Under somebody's picture in a party
  function mate(p) { if (!me || !p.pal || p.pal === me || !on_()) return null; if (list[p.pal]) return null; const s = sent['+' + p.pal]; if (s && !asks[p.pal]) return el('em', '', 'Asked'); return btn('add', asks[p.pal] ? 'Say yes' : 'Add friend', () => befriend(p.pal)); }
  const key = (c) => { if (typed === null || waiting === 'add') return; if (wrong) { wrong = false; note = ''; typed = c ? '' : typed; } if (!c) typed = typed.slice(0, -1); else if (typed.length < LONG) typed += c; act.sound('tap'); if (typed.length === LONG) { if (typed === code) added({ add: 'self' }); else if (!say({ add: typed })) { wrong = true; tell('No line just now. Try again in a moment', true); act.sound('no'); } } act.refresh(); };
  const read = (t) => { const w = String(t).toUpperCase().match(/[A-Z0-9]+/g) || []; return [...w].reverse().find((q) => q.length === LONG && [...q].every((c) => LETTERS.includes(c))) || ''; }, mine = () => typed !== null && !!act && act.sheet() === 'pals';
  function pad(body, foot) {
    const o = el('div', 'slots six' + (wrong ? ' wrong' : '')), k = el('div', 'pad'); for (let i = 0; i < LONG; i++) o.append(el('i', i === typed.length ? 'next' : '', typed[i] || '')); for (const c of LETTERS) k.append(btn('', c, () => key(c))); const back = btn('rub', '\u232B', () => key('')); back.setAttribute('aria-label', 'Rub one out'); k.append(back);
    body.append(el('p', 'ask', 'Type their friend code'), o, el('p', 'line' + (note && bad ? ' bad' : ''), note || 'They press Friends, and it is under Your friend code'), k); foot.append(btn('big calm', 'Back', () => { typed = null; wrong = false; note = ''; act.sound('tap'); act.refresh(true); }));
  }
  addEventListener('keydown', (e) => { if (!mine() || (e.target && e.target.tagName === 'INPUT') || e.metaKey || e.ctrlKey || e.altKey) return; const c = e.key.toUpperCase(); if (c === 'BACKSPACE' || (c.length === 1 && LETTERS.includes(c))) { key(c.length === 1 ? c : ''); e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener('paste', (e) => { if (!mine()) return; const c = read(e.clipboardData && e.clipboardData.getData('text')); if (c) { typed = c.slice(0, -1); wrong = false; key(c.slice(-1)); } });
  async function send() {
    const text = `Add me on Long Shot! Open the game, press Friends, then Add a friend, and type ${code}`; act.sound('tap'); try { if (navigator.share) { await navigator.share({ text }); return; } await navigator.clipboard.writeText(text); tell('Copied. Paste it in a message to them'); } catch (e) { if (e && e.name === 'AbortError') return; tell(`Tell them the code: ${code}`); } changed();
  }
  const YOU = (save) => { const b = btn('iam you', `<div class="pic">${LS.icons.camera}</div><span>${news && news.st === 'sent' ? 'Jordan has your photos' : 'Not you yet?'}<b>Put your face in the game</b></span>`, () => { act.sound('tap'); act.selfie(); }); void save; return b; };
  function fill(body, foot, side, save, lobby) {
    lobby.clean(); const first = LS.Lobby.stranger(save); body.parentNode.classList.toggle('asks', first); side.innerHTML = ''; if (first || lobby.picking) lobby.who(body, save, first); if (first) return; const n = ons().length; if (n) side.innerHTML = `<b>${n}</b><i>playing now</i>`;
    if (save.pals !== 1) { body.append(el('p', 'line', 'Your profile has been deleted, and your friends with it. You can start another any time.')); foot.append(btn('big', 'Set up a new one', () => { act.sound('tap'); save.pals = 1; act.keep(); rest = 0; connect(); act.refresh(true); })); return; }
    if (typed !== null) { pad(body, foot); return; }
    if (!lobby.picking) body.append(btn('iam', `${face(act.race().idOf(save))}<span>You are<b>${esc(save.name || act.race().CREW[act.race().idOf(save)].name)}</b></span><u>Change</u>`, () => lobby.change()));
    if (!online && now() > 4000) body.append(el('p', 'line bad', now() < rest ? 'Friends is having a rest. Try again in a bit' : navigator.onLine === false ? 'No signal, so nobody can be seen just now' : 'Finding your friends')); if (note) body.append(el('p', 'line' + (bad ? ' bad' : ' good'), esc(note)));
    for (const q of Object.values(asks)) { const r = el('div', 'pal want', `<div class="who">${face(q.d)}<span><b>${esc(q.n)}</b>Wants to be friends</span></div>`); r.append(btn('mini', 'Yes', () => { act.sound('tap'); answer(q.i, true); }), btn('mini dull', 'No', () => { act.sound('tap'); answer(q.i, false); })); body.append(r); }
    const all = folk(), o = el('div', 'pals'); if (all.length) { all.forEach((q) => o.append(row(q))); body.append(o); } else body.append(el('p', 'line', 'Nobody yet. Give somebody your code, or type theirs in. Once you are friends you can see when they are playing, and ask them to race.'));
    const c = el('div', 'room col', ''), top = el('div', 'top'); top.append(el('p', '', `Your friend code<b>${code || '\u2026'}</b>`), btn('mini', 'Send it', send)); if (code) c.append(top); body.append(c); if (!code) c.remove();
    if (LS.Selfie && LS.Selfie.can) body.append(YOU(save));
    const d = el('div', 'set', '<span>Friends can see when I am on</span>'), p = el('div', 'pick'); for (const [v, t] of [[0, 'Yes'], [1, 'No']]) p.append(btn((save.shy | 0) === v ? 'on' : '', t, () => { save.shy = v; act.keep(); act.sound('tap'); act.refresh(); })); d.append(p); body.append(d);
    const e = el('div', 'set', '<span>Your profile<small>Your name, driver and code, your level and races won, who your friends are and who has asked, and when you were last on. That is all that is kept, apart from any photos you send.</small></span>'), x = btn('warn', 'Delete', () => { if (!x.classList.contains('sure')) { x.classList.add('sure'); x.textContent = 'Tap again'; act.sound('tap'); setTimeout(() => { x.classList.remove('sure'); x.textContent = 'Delete'; }, 3500); return; } if (!say({ bye: 1 })) { tell('No line just now, so it has not been deleted. Try again in a moment', true); act.sound('no'); act.refresh(); } }); e.append(x); body.append(e);
    const add = btn('big', 'Add a friend', () => { typed = ''; wrong = false; note = ''; act.sound('tap'); act.refresh(true); }); foot.append(add);
  }

  LS.Pals = {
    can, to: WHERE, fill, strip, mate, card, invite, YOU, get me() { return me; }, get code() { return code; }, get online() { return online; }, get list() { return list; }, get asks() { return asks; }, get news() { return news; }, get up() { return up; }, get refused() { return !online && now() < rest; }, line: () => ws, say, key: (c) => key(c), typing: () => mine(),
    start(a) { act = a; if (!can) return; badge(); setTimeout(look, 400); setInterval(look, 1000); document.addEventListener('visibilitychange', () => { if (document.hidden) hang(); else { tries = 0; look(); } }); addEventListener('pagehide', hang); addEventListener('online', () => { tries = 0; hang(); look(); }); },
    // The panel is open: he has a profile from now on, unless he has had one deleted
    opened() { const s = act.save(); if (up && up.k === 'ask') shut(); typed = null; wrong = false; note = ''; more = ''; sure = false; s.seen.pals = 1; if (!LS.Lobby.stranger(s) && s.pals !== -1) s.pals = 1; act.keep(); if (!online) { tries = 0; look(); } badge(); },
    sent(w) { heed(w); }, wake() { rest = 0; if (act) look(); },
  };
})();
