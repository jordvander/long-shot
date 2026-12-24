/* Long Shot 2: the race panel. Who is in it, where it is, and the way to get somebody else's phone in on it. */
(function () {
  'use strict';
  const LS = window.LS, Sim = window.Sim, COL = ['#B9531C', '#C9A56B', '#4FA3C4', '#8E8AA8'];
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }, esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const face = (id) => `<div class="pic"><img src="${(window.FACES || {})[id || 'dad'] || ''}" alt=""></div>`;
  // Racing is switched on, off, or only there for whoever opened a race link (window.RACE, set in index.html: 'on', 'off', 'link')
  LS.raceOpen = (save) => { const how = window.RACE || 'off'; return how === 'on' || (how === 'link' && !!(save.room || (LS.Net && LS.Net.asked))); };
  LS.Lobby = function (act) {
    let n = 0, pick = false;
    // Who is holding this phone. Dad drives until somebody says otherwise, so whoever has never said is asked, once, or they would turn up on the other phones as Dad.
    function who(body, save, first) {
      const race = act.race(), row = el('div', 'who3 pick'); body.append(el('p', 'ask', 'Who are you?'), row);
      LS.Looks.MAN.forEach((q, i) => { const b = el('button', !first && q.id === race.idOf(save) ? 'you' : '', `${face(q.id)}<b>${q.name}</b>`); b.onclick = () => { const same = q.id === race.idOf(save); save.seen.who = 1; pick = false; save.wear.man = i; act.keep(); if (same) act.sound('tap'); else act.tryOn('man', i); act.refresh(true); LS.Net.enter(act); }; row.append(b); });
    }
    function fill(body, foot, side, save) {
      const race = act.race(), net = LS.Net && LS.Net.room ? LS.Net : null, can = !!(LS.Net && LS.Net.can), rec = save.race || {}, first = LS.Lobby.stranger(save); if (!n) n = rec.n || 1; if (net && net.n) n = net.n; side.innerHTML = rec.runs ? `<b>${rec.wins | 0}</b><i>won of ${rec.runs}</i>` : '';
      if (first || pick) who(body, save, first); if (first) return;
      const mine = race.idOf(save), folk = net ? net.people() : [{ me: true, id: mine, name: race.CREW[mine].name }], row = el('div', 'who3'), fillers = race.crew(save, folk).slice(0, 3 - folk.length);
      for (const p of [...folk, ...fillers.map((c) => ({ cpu: true, id: c.id, name: c.name }))]) { const b = el(p.me && can ? 'button' : 'div', (p.me ? 'you' : p.cpu ? 'none' : p.away || p.old ? '' : 'live') + (p.ready ? ' ok' : ''), `${face(p.id)}<b>${esc(p.name)}</b>${p.me ? (can ? 'You <u>change</u>' : 'You') : p.cpu ? 'Drives itself' : p.old ? 'Needs to update' : p.away ? 'Gone quiet' : p.race ? 'Still racing' : 'On their phone'}`); if (p.me && can) b.onclick = () => { pick = true; act.sound('tap'); act.refresh(true); }; row.append(b); }
      if (!pick) body.append(row); if (can) LS.Net.panel(body, foot, save, act, n); body.append(el('p', 'lab', 'Where'));
      const where = el('div', 'where'); Sim.RACES.forEach((R, i) => { const b = el('button', i + 1 === n ? 'on' : '', `<b>${R.name}</b>${Sim.race(i + 1).end.toLocaleString('en-GB')} m`); b.style.setProperty('--c', COL[i]); b.onclick = () => { n = i + 1; act.sound('tap'); if (net) net.pick(n); act.refresh(); }; where.append(b); }); body.append(where);
      const I = LS.icons.drinks, d = race.CREW[mine].drink; body.append(el('div', 'how2', `${I[d]}<div><b>Tap once</b> to tip it out behind you. Whoever drives in it skids.</div>${I[d]}<div><b>Tap again</b> to throw the empty at whoever is in front. It slows them down.</div>`)); body.lastChild.children[2].style.transform = 'rotate(-24deg) scale(.94, .82)';
      if (!can) body.insertBefore(el('p', 'line', 'On this page it is only against the computer. To race each other, use the game on your phones.'), row.nextSibling);      // the private page, which cannot reach anything else
      if (!can) { const go = el('button', 'big', 'Start'); go.onclick = () => act.toRace(n); foot.append(go); }
    }
    return { fill, get n() { return n; }, set n(v) { n = v; } };
  };
  LS.Lobby.stranger = (save) => !!(LS.Net && LS.Net.can && !save.seen.who && !(save.wear && save.wear.man));
})();
