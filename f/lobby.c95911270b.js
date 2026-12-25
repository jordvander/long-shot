/* Long Shot 2: the race panel. Host a party or join one, who is in it, and where it is. The party itself is in net.js. */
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
      const race = act.race(), N = LS.Net, can = !!(N && N.can), net = can && N.room ? N : null, rec = save.race || {}, first = LS.Lobby.stranger(save), mine = race.idOf(save); if (!n) n = rec.n || 1; if (net) n = net.n; side.innerHTML = rec.runs ? `<b>${rec.wins | 0}</b><i>won of ${rec.runs}</i>` : '';
      if (can && !net && N.typing && !first) { N.pad(body, foot); return; }      // nothing else to look at while he types a code
      if (first || pick) who(body, save, first); if (first) return; const change = () => { pick = true; act.sound('tap'); act.refresh(true); };
      if (can && !net) { if (!pick) { const b = el('button', 'iam', `${face(mine)}<span>You are<b>${race.CREW[mine].name}</b></span><u>Change</u>`); b.onclick = change; body.append(b); } N.ways(body); }
      else {
        const folk = net ? net.people() : [{ me: true, id: mine, name: race.CREW[mine].name }], many = folk.length > race.LEAST, row = el('div', 'who3' + (many ? ' many' : '')), fillers = race.crew(save, folk).slice(0, Math.max(0, race.LEAST - folk.length));
        for (const p of [...folk, ...fillers.map((c) => ({ cpu: true, id: c.id, name: c.name }))]) { const b = el(p.me && can ? 'button' : 'div', (p.me ? 'you' : p.cpu ? 'none' : p.away || p.old || p.race ? '' : 'live') + (p.host ? ' host' : ''), `${face(p.id)}<b>${esc(p.name)}</b>${p.me ? (can ? 'You <u>change</u>' : 'You') : p.cpu ? 'Drives itself' : p.old ? 'Needs to update' : p.race ? 'Still racing' : p.away ? 'Back in a moment' : many ? '' : 'In the party'}`); if (p.me && can) b.onclick = change; row.append(b); }
        if (!pick) body.append(row); if (net) net.panel(body, foot, save, act, n); else body.append(el('p', 'line', 'On this page it is only against the computer. To race each other, use the game on your phones.'));      // the private page, which cannot reach anything else
      }
      const theirs = net && net.inside ? net.chief : ''; body.append(el('p', 'lab', theirs ? `Where, picked by ${esc(theirs)}` : net || !can ? 'Where' : 'Or race the computer'));      // in a party the host picks the place
      const where = el('div', 'where' + (theirs ? ' theirs' : '')); Sim.RACES.forEach((R, i) => { const b = el('button', i + 1 === n ? 'on' : '', `<b>${R.name}</b>${Sim.race(i + 1).end.toLocaleString('en-GB')} m`); b.style.setProperty('--c', COL[i]); b.disabled = !!theirs; b.onclick = () => { n = i + 1; act.sound('tap'); if (net) net.pick(n); act.refresh(); }; where.append(b); }); body.append(where);
      const I = LS.icons.drinks, d = race.CREW[mine].drink; body.append(el('div', 'how2', `${I[d]}<div><b>Tap once</b> to tip it out behind you. Whoever drives in it skids.</div>${I[d]}<div><b>Tap again</b> to throw the empty at whoever is in front. It slows them down.</div>`)); body.lastChild.children[2].style.transform = 'rotate(-24deg) scale(.94, .82)';
      if (!net) { const go = el('button', can ? 'big calm' : 'big', can ? 'On my own' : 'Start'); go.onclick = () => act.toRace(n); foot.append(go); }
    }
    return { fill, fresh() { pick = false; }, get n() { return n; }, set n(v) { n = v; } };
  };
  LS.Lobby.stranger = (save) => !!(LS.Net && LS.Net.can && !save.seen.who && !(save.wear && save.wear.man));
})();
