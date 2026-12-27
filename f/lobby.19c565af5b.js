/* Long Shot 2: the race panel. Host a party or join one, who is in it, how many robots, how long the road is, and where it is. The party itself is in net.js. */
(function () {
  'use strict';
  const LS = window.LS, Sim = window.Sim, COL = ['#B9531C', '#C9A56B', '#4FA3C4', '#8E8AA8'];
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }, esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const face = (id) => `<div class="pic"><img src="${(window.FACES || {})[id || 'dad'] || ''}" alt=""></div>`;
  // Racing is switched on, off, or only there for whoever opened a race link (window.RACE, set in index.html: 'on', 'off', 'link')
  LS.raceOpen = (save) => { const how = window.RACE || 'off'; return how === 'on' || (how === 'link' && !!(save.room || (LS.Net && LS.Net.asked))); };
  LS.Lobby = function (act) {
    let n = 0, pick = false, box = null, due = false, hold = 0;
    // While he is typing his name the panel is left as it is: drawn again, it would take the box and the keyboard away from him. Whatever has changed meanwhile is drawn once he has finished.
    const typing = () => !!box && document.activeElement === box, mine_ = () => /^(race|pals)$/.test(act.sheet() || ''), later = () => { clearTimeout(hold); hold = setTimeout(() => { if (!due || !mine_() || typing()) return; if (document.querySelector('#sheet :active')) later(); else act.refresh(); }, 350); };      // not under a finger: the button would be gone before it was let go
    document.addEventListener('click', (e) => { if (typing() && e.target !== box) box.blur(); }, true);      // on some phones the box keeps hold of the keyboard when something else is tapped
    // (Some iPhones push the page up for the keyboard and leave it there: the scrollTo below puts it back.)
    const V = window.visualViewport; let tall = V ? V.height : 0; if (V) V.addEventListener('resize', () => { if (typing() && V.height > tall + 100) box.blur(); tall = V.height; });      // the back button puts the keyboard away without a word, but there is all that room again
    // Who is holding this phone: a name of his own if he wants one, and who drives. Dad drives until somebody says otherwise, so whoever has never said is asked, once, or they would turn up on the other phones as Dad.
    function who(body, save, first) {
      const race = act.race(), row = el('div', 'who3 pick'), d = el('div', 'slot name'), was = save.name, after = () => { if (act.sheet() === 'pals') LS.Pals.opened(); else LS.Net.enter(act); act.refresh(true); }, done = () => { pick = false; act.sound('tap'); after(); }, i = box = el('input');      // after: on with whichever panel asked
      i.maxLength = LS.called.most; i.value = save.name; i.placeholder = 'Type your name'; i.autocomplete = 'off'; i.spellcheck = false; i.enterKeyHint = 'done'; for (const [k, v] of [['autocapitalize', 'words'], ['autocorrect', 'off'], ['aria-label', 'Your name']]) i.setAttribute(k, v);
      i.oninput = () => { act.save().name = LS.called(i.value); act.keep(); }; i.onblur = () => { setTimeout(() => window.scrollTo(0, 0), 100); i.value = act.save().name; if (i.value !== was) due = true; if (due) later(); }; i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { i.blur(); if (!first) done(); } };
      d.append(i); if (!first) { const b = el('button', 'warn', 'Done'); b.onclick = done; d.append(b); } body.append(el('p', 'ask', 'Who are you?'), d, el('p', 'lab', 'Pick your driver'), row);
      LS.Looks.MAN.forEach((q, i) => { const b = el('button', !first && q.id === race.idOf(save) ? 'you' : '', `${face(q.id)}<b>${q.name}</b>`); b.onclick = () => { const same = q.id === race.idOf(save); save.seen.who = 1; pick = false; act.sits(i); act.keep(); if (same) act.sound('tap'); else act.tryOn('man', i); after(); }; row.append(b); });
    }
    // A row of buttons, one of them on. kind: its class. list: [what it is worth, what it says, what it is called] for each. shut: somebody else picks, or there is no choice
    function bar(body, kind, name, list, now, set, shut) {
      const row = el('div', `bar ${kind}${shut ? ' theirs' : ''}`, `<span>${name}</span>`); for (const [k, t, call] of list) { const b = el('button', k === now ? 'on' : '', t); b.setAttribute('aria-label', call); b.disabled = !!shut; b.onclick = () => { const y = row.getBoundingClientRect().top; act.sound('tap'); set(k); act.refresh(); const q = body.querySelector('.' + kind); if (q) body.scrollTop += q.getBoundingClientRect().top - y; body.style.pointerEvents = 'none'; setTimeout(() => { body.style.pointerEvents = ''; }, 280); }; row.append(b); } body.append(row);      // more faces make the panel longer, so it is moved to keep the buttons under his thumb, and a double tap does not land on whatever is there now
    }
    // How many robots. In a party it goes from none, on his own from one, up to as many as there is room for
    const robots = (body, from, to, now, set) => { if (to >= Math.max(1, from)) bar(body, 'bots', 'Robots', Array.from({ length: to - from + 1 }, (_, i) => [from + i, String(from + i || 'None'), from + i ? `${from + i} robot${from + i > 1 ? 's' : ''}` : 'No robots']), now, set); },
      long = (body, now, set, shut) => bar(body, 'long', 'Map', Sim.SIZES.map((q, i) => [i - 1, q.name, q.name + ' map']), now, set, shut);
    function fill(body, foot, side, save) {
      const race = act.race(), N = LS.Net, can = !!(N && N.can), net = can && N.room ? N : null, rec = save.race || {}, first = LS.Lobby.stranger(save), mine = race.idOf(save), called = save.name || race.CREW[mine].name; due = false; box = null; body.parentNode.classList.toggle('asks', first); if (!n) n = rec.n || 1; if (net) n = net.n; side.innerHTML = rec.runs ? `<b>${rec.wins | 0}</b><i>won of ${rec.runs}</i>` : '';
      const solo = () => Math.max(1, Math.min(race.SEATS - 1, rec.solo || race.LEAST - 1));      // how many robots he has when he is on his own
      if (can && !net && N.typing && !first) { N.pad(body, foot); return; }      // nothing else to look at while he types a code
      if (first || pick) who(body, save, first); if (first) return; const change = () => { pick = true; act.sound('tap'); act.refresh(true); };
      if (can && !net) { if (!pick) { const b = el('button', 'iam', `${face(mine)}<span>You are<b>${esc(called)}</b></span><u>Change</u>`); b.onclick = change; body.append(b); } if (LS.Pals) LS.Pals.strip(body); N.ways(body); }
      else {
        const folk = net ? net.people() : [{ me: true, id: mine, name: called }], fillers = net ? (net.inside ? net.crew : []) : race.crew(folk, solo()), many = folk.length + fillers.length > race.LEAST, row = el('div', 'who3' + (many ? ' many' : ''));
        for (const p of [...folk, ...fillers.map((c) => ({ cpu: true, id: c.id, name: c.name }))]) { const b = el(p.me && can ? 'button' : 'div', (p.me ? 'you' : p.cpu ? 'none' : p.away || p.old || p.race ? '' : 'live') + (p.host ? ' host' : ''), `${face(p.id)}<b>${esc(p.name)}</b>${p.me ? (can ? 'You <u>change</u>' : 'You') : p.cpu ? 'Robot' : p.old ? 'Needs to update' : p.race ? 'Still racing' : p.away ? 'Back in a moment' : many ? '' : 'In the party'}`); if (p.me && can) b.onclick = change; const m = !p.me && !p.cpu && LS.Pals && LS.Pals.mate(p); if (m) b.append(m); row.append(b); }
        if (!pick) body.append(row); if (net) { net.panel(body, foot, save, act, n); if (LS.Pals && net.inside) LS.Pals.strip(body); } else body.append(el('p', 'line', 'On this page it is only against the computer. To race each other, use the game on your phones.'));      // the private page, which cannot reach anything else
      }
      const theirs = net && net.inside ? net.chief : '', z = net ? net.size : rec.size || 0, own = () => robots(body, 1, race.SEATS - 1, solo(), (k) => { save.race = Object.assign({ n: 1, runs: 0, wins: 0 }, save.race, { solo: k }); act.keep(); });
      if (net && net.inside && !theirs) { robots(body, 0, net.spare, net.robots, (k) => net.setRobots(k)); const old = net.holds || net.keeps; if (old) body.append(el('p', 'line', `${esc(old)} has an older version of the game, ${net.holds ? 'and that only takes three cars, on medium maps' : 'with no small or large maps'}`)); } else if (!can) own();
      body.append(el('p', 'lab', theirs ? `Where, picked by ${esc(theirs)}` : net || !can ? 'Where' : 'Or race the computer'));      // in a party the host picks the place
      if (can && !net) own(); long(body, z, (k) => { if (net) { net.setSize(k); return; } save.race = Object.assign({ n: 1, runs: 0, wins: 0 }, save.race, { size: k }); act.keep(); }, theirs || (net && net.keeps));
      const where = el('div', 'where' + (theirs ? ' theirs' : '')); Sim.RACES.forEach((R, i) => { const b = el('button', i + 1 === n ? 'on' : '', `<b>${R.name}</b>${Sim.race(i + 1, z).end.toLocaleString('en-GB')} m`); b.style.setProperty('--c', COL[i]); b.disabled = !!theirs; b.onclick = () => { n = i + 1; act.sound('tap'); if (net) net.pick(n); act.refresh(); }; where.append(b); }); body.append(where);
      const I = LS.icons.drinks, d = race.CREW[mine].drink; body.append(el('div', 'how2', `${I[d]}<div><b>Tap once</b> to tip it out behind you. Whoever drives in it skids.</div>${I[d]}<div><b>Tap again</b> to throw the empty at whoever is in front. It slows them down.</div>`)); body.lastChild.children[2].style.transform = 'rotate(-24deg) scale(.94, .82)';
      if (!net) { const go = el('button', can ? 'big calm' : 'big', can ? 'On my own' : 'Start'); go.onclick = () => act.toRace(n); foot.append(go); }
    }
    return { fill, who, clean() { due = false; box = null; }, change() { pick = true; act.sound('tap'); act.refresh(true); }, get picking() { return pick; }, fresh() { pick = false; }, busy() { if (typing()) due = true; return typing(); }, get n() { return n; }, set n(v) { n = v; } };
  };
  LS.Lobby.stranger = (save) => !!(LS.Net && LS.Net.can && !save.seen.who && !(save.wear && save.wear.man));
})();
