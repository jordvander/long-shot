/* Long Shot 2: the Yard panel, where he buys things for the start line one at a time. The things themselves, and what happens when one arrives, are in yard.js. */
(function () {
  'use strict';
  const LS = window.LS, K = LS.Looks, Y = K.YARD, $ = (q, e) => (e || document).querySelector(q), num = (n) => Math.round(n).toLocaleString('en-GB');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const price = (n) => (n < 1e6 ? n / 1e3 + 'k' : n / 1e6 + 'm');      // 60k, 5m: short, like the prices of the parts

  LS.YardPanel = function (act) {
    let jobs = 0, seen = -1;
    const yard = () => act.yard();
    // Pictures are taken one at a time, so the panel is up at once and they arrive after it.
    function paint(list) { const me = ++jobs, one = () => { if (me !== jobs || !list.length) return; const [box, i] = list.shift(); if (box.isConnected) { const c = act.pic('yard:' + i); if (c) { const q = document.createElement('canvas'); q.width = c.width; q.height = c.height; q.getContext('2d').drawImage(c, 0, 0); box.replaceChildren(q); } } setTimeout(one, 0); }; one(); }
    const no = (b) => { act.sound('no'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); };
    const driving = (save) => (save.wear.car | 0) === K.DREAM;
    // the button for a thing he has: put it away, or for the car, get in it
    const word = (i, save) => (Y[i].car ? (driving(save) ? 'Park it' : 'Drive it') : K.away(i, save) ? 'Get it out' : 'Put away');
    const press = (i) => { const save = act.save(); if (Y[i].car) yard().drive(!driving(save)); else yard().stow(i, K.away(i, save)); };

    return {
      fill(body, foot, save) {
        const next = K.wants(save), sel = yard().sel, list = [], w = el('div', 'chests yards'), go = (i) => { act.sound('tap'); yard().see(i); act.refresh(); }; foot.innerHTML = ''; body.append(w);
        Y.forEach((q, i) => {
          const mine = K.owns(i, save), can = !mine && save.coins >= q.p, row = el('div', 'chest' + (i === sel ? ' on' : '') + (mine ? ' got' : '') + (can ? ' can' : '')), look = el('button', 'look', `<div class="pic"></div><div><b>${q.name}</b><p>${q.say}</p>${i === next && !can ? `<i class="far"><u style="width:${Math.max(2, Math.min(100, (100 * save.coins) / q.p)).toFixed(1)}%"></u></i><em>${num(q.p - save.coins)} to go</em>` : ''}</div>`), chip = el('button', 'cost' + (q.car ? ' car' : ''), mine ? `<span>${word(i, save)}</span><i class="box">${K.away(i, save) ? '' : LS.icons.tick}</i>` : `${LS.icons.coin}${price(q.p)}`);
          look.onclick = () => { if (sel !== i) go(i); }; chip.onclick = () => { if (mine) press(i); else if (sel === i && can) yard().buy(i); else go(i); };
          chip.setAttribute('aria-label', mine ? `${q.name}: ${word(i, save)}` : `${q.name}, ${num(q.p)} coins`); row.append(look, chip); w.append(row); list.push([$('.pic', row), i]);
        });
        paint(list); if (seen !== sel + 100 * yard().visits) { seen = sel + 100 * yard().visits; const r = w.children[sel]; if (r) setTimeout(() => r.isConnected && r.scrollIntoView({ block: 'nearest' }), 0); }
        if (sel < 0) return; const q = Y[sel], mine = K.owns(sel, save), p = el('p', '', `<b>${q.name}</b>`), miss = q.p - save.coins; foot.append(p);
        p.append(mine ? (q.car ? (driving(save) ? 'You are in it' : 'Parked by the start line') : K.away(sel, save) ? 'Put away for now' : 'Yours, and staying') : miss > 0 ? `${num(miss)} to go` : 'Yours to keep');
        const b = el('button', 'big' + (mine && !(q.car && !driving(save)) ? ' plain' : !mine && miss > 0 ? ' cant' : ''), mine ? word(sel, save) : `Buy it <b>${LS.icons.coin}${price(q.p)}</b>`); b.onclick = () => { if (mine) press(sel); else if (miss > 0) no(b); else yard().buy(sel); }; foot.append(b);
      },
    };
  };
})();
