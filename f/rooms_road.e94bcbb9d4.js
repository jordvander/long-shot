/* Long Shot 2: the rest of the house, the rules of it. In at the front door, down the hall, up on to dad's table, past the fire, over the coffee
   table, along the back hallway, through Jordan's room and on to the desk. Nothing in here draws: rooms.js does that. sim.js does the driving.
   This file adds the map to sim.js's list and four places to the end of its list of places, and changes nothing that was there. */
(function (root) {
  'use strict';
  const Sim = typeof module !== 'undefined' && module.exports ? require('./sim.js') : root.Sim, { clamp, G, REST } = Sim;

  /* ---------- where everything is, in metres along the road ---------- */
  // One metre is five centimetres of the real house. Corners first: minus is to the left.
  const TURNS = [-245, 650, -950, 1400, -1745], WAY = Sim.route(TURNS);
  const IN = {
    turns: TURNS, back: -30,                                       // the front door's wall is this far behind the start
    up: 332, on: 388, table: 15, tail: 545, floor: 580,            // the leaning floorboards, dad's table, off the end of it, the floor
    lift: 768, glass: 9, over: 792, lip: 852, off: 876,            // the throw hanging down, the coffee table, and down the far side
    cover: 1618, bed: 12, sheet: 1654, foot: 1725, sill: 1745, desk: 15,        // up the duvet, over the bed, up on to the desk, which goes round the last corner
    end: 2010, lamp: 2058, wall: 2086,                             // the line, the capybara, and the end of the desk
    keep: [390, 548],                                              // along here nothing may lie on the right of the table, and nothing he hits may be thrown that way
  };
  const LAND = [[IN.up, IN.on, 0, IN.table], [IN.on, IN.tail, IN.table, IN.table], [IN.tail, IN.floor, IN.table, 0], [IN.lift, IN.over, 0, IN.glass], [IN.over, IN.lip, IN.glass, IN.glass], [IN.lip, IN.off, IN.glass, 0], [IN.cover, IN.sheet, 0, IN.bed], [IN.sheet, IN.foot, IN.bed, IN.bed], [IN.foot, IN.sill, IN.bed, IN.desk], [IN.sill, 1e5, IN.desk, IN.desk]];

  /* ---------- the four places ---------- */
  // heavy: [model, half width, half length, height]. light: the same and how solid it is. hear: whose noises to use, by its number in sim.js.
  const A = Sim.ROOMS.length, HEAR = Sim.HOUSE, GIFTS = [['gift1', 1.2, 0.95, 1.6], ['gift2', 1.15, 1.15, 2.1]];
  Sim.ROOMS.push(
    { id: 'hall', name: 'The front hall', start: Infinity, pay: 2, g: 1, hear: HEAR,
      heavy: [['h_teds', 1.05, 1.3, 2.2], ['h_polar', 1.35, 1.1, 1.7], ['h_carousel', 1.15, 1.15, 3.1], ['h_guitar', 1.05, 0.95, 2.9], ['h_starl', 1, 1, 2.8], ['h_drum', 1.1, 1.1, 1.9], ...GIFTS],
      light: [['h_mini', 0.55, 0.5, 2.4, 0.5], ['h_heart', 0.65, 0.3, 1.4, 0.3], ['h_reader', 0.55, 0.55, 1.7, 0.6], ['h_bead', 0.6, 0.6, 2.6, 0.4], ['h_ginger', 0.7, 0.3, 1.7, 0.3], ['h_bell', 0.6, 0.6, 1.2, 0.3]] },
    { id: 'lounge', name: 'The living room', start: Infinity, pay: 2.1, g: 1, hear: HEAR,
      heavy: [['l_mouse', 1, 1.7, 1.15], ['l_mouse2', 1, 1.7, 1.15], ['l_crisps', 1.2, 0.8, 2.7], ['l_tissue', 1.2, 1.2, 2.3], ['l_dartr', 0.6, 0.6, 3.4], ['l_dartb', 0.6, 0.6, 3.4], ['l_rem1', 0.75, 0.8, 3.4], ['l_rem2', 2.4, 0.8, 0.95], ['l_log', 1.1, 1.9, 1.3], ['l_mug3', 1.1, 1, 2]],
      light: [['l_pen1', 0.4, 0.4, 2.6, 0.3], ['l_pen2', 0.4, 0.4, 2.6, 0.3], ['l_pen3', 0.4, 0.4, 2.6, 0.3], ['l_ball', 0.7, 0.7, 1.3, 0.2], ['l_coast', 0.8, 0.25, 1.6, 0.3], ['l_crisp', 0.7, 0.6, 0.5, 0.1], ['l_cone', 0.7, 0.7, 1.6, 0.4]] },
    { id: 'hallway', name: 'The back hallway', start: Infinity, pay: 2.2, g: 1, hear: HEAR,
      heavy: [...GIFTS, ['h_teds', 1.05, 1.3, 2.2], ['h_polar', 1.35, 1.1, 1.7], ['h_carousel', 1.15, 1.15, 3.1], ['h_guitar', 1.05, 0.95, 2.9]],
      light: [['h_mini', 0.55, 0.5, 2.4, 0.5], ['h_heart', 0.65, 0.3, 1.4, 0.3], ['h_reader', 0.55, 0.55, 1.7, 0.6], ['h_bead', 0.6, 0.6, 2.6, 0.4], ['h_ginger', 0.7, 0.3, 1.7, 0.3], ['h_bell', 0.6, 0.6, 1.2, 0.3]] },
    { id: 'den', name: 'Jordan\u2019s room', start: Infinity, pay: 2.3, g: 1, hear: HEAR,
      heavy: [['j_bott1', 0.95, 0.95, 2.9], ['j_bott2', 0.85, 0.85, 3.8], ['j_bott3', 1.1, 0.85, 2.6], ['j_bott4', 1, 0.8, 2.8], ['j_spray', 0.75, 0.75, 4], ['j_spray2', 0.75, 0.75, 3.8], ['j_filter', 1.4, 0.7, 2.6], ['j_cream', 1.05, 0.7, 3.4], ['j_mouse', 1.1, 1.8, 1.4], ['j_can', 0.95, 0.95, 3], ['j_plate', 1.5, 1.5, 0.9], ['j_dumb2', 1.9, 0.8, 1.5], ['j_roll', 0.95, 0.95, 2.4], ['j_pouch', 1.3, 0.8, 3.3], ...GIFTS],
      light: [['j_tree', 0.8, 0.3, 1.7, 0.4], ['j_pick', 0.6, 0.25, 1.2, 0.2], ['j_pen', 0.3, 0.3, 2.6, 0.3], ['j_note2', 0.6, 0.6, 1, 0.2], ['j_scoop', 0.7, 0.9, 1, 0.3], ['j_cubie', 0.75, 0.75, 1.5, 0.5], ['j_gumc', 0.6, 0.7, 1.4, 0.4]] },
  );
  const [HALL, LOUNGE, BACK, DEN] = [A, A + 1, A + 2, A + 3], PLACES = [{ room: HALL, start: 0 }, { room: LOUNGE, start: 290 }, { room: BACK, start: 1018 }, { room: DEN, start: 1445 }];
  const RAMPS = { sled: { len: 12, hgt: 3.2, hw: 2.3, deck: 'h_ramp' }, luge: { len: 12, hgt: 3.2, hw: 2.3, deck: 'l_ramp' }, skate: { len: 12, hgt: 3.2, hw: 2.3, deck: 'j_skate' }, games: { len: 24, hgt: 7, hw: 4.2, mega: true, deck: 'l_mega' }, bench: { len: 24, hgt: 7, hw: 4.2, mega: true, deck: 'j_mega' } };

  // How hard it is. DRAG: how much heavier everything rolls in here than out on the road, 1 being the same; it is the one number to turn. LUCK: how often each of four extra cans turns up. NOTES.md has what the test drivers make of it.
  const DRAG = 3.6, LUCK = 0.45;

  /* ---------- what is in the way, a different lot every time ---------- */
  function lay(o) {
    const { map, st, Q, segs, ramps, items, put, thing, coin, handful, loose, roomy, passable, between, pick, height, paceAt } = o, more = map.hard, sg = map.n % 2 ? 1 : -1;
    const listAt = (z) => { let i = 0; while (i + 1 < PLACES.length && z >= PLACES[i + 1].start) i++; return Sim.ROOMS[PLACES[i].room]; };
    for (const [a, b, ha, hb] of LAND) segs.push({ a, b, ha, hb });
    const drop = (name, z, x) => { const L = listAt(z); let i = L.heavy.findIndex((d) => d[0] === name), it = null; if (i >= 0) it = roomy(z, clamp(x, -6.5, 6.5), 1.35, 1.35) ? thing('heavy', z, x, i) : null; else { i = L.light.findIndex((d) => d[0] === name); it = i < 0 ? null : thing('light', z, x, i); } if (it) it.turn = 0.5 + (it.turn - 0.5) * 0.5; return it; };      // turned a bit, never so far that he cannot tell what it is
    const flight = (z0, x, fall, vy, k, wide) => { const g = G * st.float, v = clamp(paceAt(z0), 13, 34), T = Math.min(2.4, (vy + Math.sqrt(vy * vy + 2 * g * fall)) / g), y0 = height(z0 - 0.5); for (let i = 0; i < k; i++) { const t = T * between(0.12, 0.92), z = z0 + v * t; coin(z, x + between(-wide, wide), Math.max(height(z) + 0.95, y0 + vy * t - 0.5 * g * t * t + REST + 0.6 + between(-0.7, 0.9)), i === 0); } };
    const ramp = (at, x, r, k) => { ramps.push({ s: at, len: r.len, hgt: r.hgt, x, hw: r.hw }); put('ramp', at, x, Object.assign({}, r)); const v = clamp(paceAt(at + r.len), 13, 34); flight(at + r.len, x, r.hgt, v * ((r.hgt / r.len) * 1.4) * 0.92, k, r.hw > 3 ? 4 : 2.6); return at + r.len; };
    const pad = (z, x) => put('pad', z, x, { hw: 1.8, hl: 3 }), can = (z, x) => put('fuel', z, x), luck = (z, x) => { if (Q() < LUCK) can(z, x); }, slip = (z, x, k, say) => put('oil', z, x, { hw: between(1.8, 2.5) * k, hl: between(2.2, 3.2) * k, turn: Q(), soap: true, say }), mess = (z, x, w, l, what) => put('mud', z, x, { hw: w, hl: l, turn: Q(), [what]: true });
    const spill = (z, x, k, what) => { for (let i = 0; i < k; i++) drop(typeof what === 'string' ? what : pick(what), z + between(-1.8, 1.8), x + between(-2, 2)); };
    const weave = (z0, z1, list, step_, k) => { let d = Q() < 0.5 ? -1 : 1; for (let z = z0; z < z1; z += step_) { if (Q() < 0.9) drop(pick(list), z + between(-2, 2), d * between(1, 5.4)); if (Q() < 0.25 + more * 0.5) drop(pick(list), z + between(-2, 2), -d * between(4, 6.5)); handful(z, -d * between(1.6, 4.4), k || 2, 1.6, 3); d = -d; } };
    const row = (z, list, gap) => { for (let x = -6.6; x <= 6.6; x += 2.2) if (Math.abs(x - gap) > 2.9) drop(pick(list), z + between(-0.6, 0.6), x); handful(z, gap, 3, 0.9, 4); };
    const DUCKS = ['h_teds', 'h_polar', 'h_carousel', 'h_guitar', 'h_starl', 'h_drum'], BITS = ['h_mini', 'h_heart', 'h_reader', 'h_bead', 'h_ginger', 'h_bell'];

    // the front hall: off the doormat, with whatever has been trodden in, and down the runner
    for (let i = 0; i < 10; i++) coin(between(5, 58), between(-6, 6)); mess(between(12, 18), pick([-1, 1]) * between(3, 5), 2.4, 4, 'flour'); spill(between(26, 34), pick([-1, 1]) * between(1, 4), 4, 'h_bell'); drop(pick(DUCKS), between(44, 54), -sg * between(2, 5)); handful(57, 2.4 * sg, 4, 2, 5);
    const lip = ramp(66, 3.4 * sg, RAMPS.sled, 10); drop(pick(BITS), 72, -1.4 * sg); loose(94, 150, 7); if (Q() < 0.4 + more) drop('h_drum', lip + between(14, 26), 3.4 * sg + between(-1, 1));
    weave(98, 118, DUCKS, 15); pad(124, between(-2, 2)); weave(140, 214, DUCKS, 17); spill(between(150, 170), between(-4, 4), 4, ['h_ginger', 'h_heart']); spill(between(186, 204), between(-4, 4), 4, ['h_mini', 'h_bead', 'h_reader']); loose(160, 236, 8); luck(178, sg * 5.6); pad(228, between(-2, 2));
    slip(between(268, 276), between(-3, 1), 1, 'Floor polish'); handful(282, -4.8, 5, 1.6, 9); handful(300, 4.4, 4, 1.6, 6); for (let i = 0; i < Math.round(more * 5); i++) drop(pick(DUCKS), between(96, 236), between(-6, 6));
    // up the floorboards on to dad's table. The right of it is kept clear until he is past the sideboard
    pad(321, 0); loose(334, 386, 7); const PENS = ['l_pen1', 'l_pen2', 'l_pen3'], DESK = ['l_mouse', 'l_mouse2', 'l_crisps', 'l_tissue', 'l_mug3'], clear = (z) => z > IN.keep[0] && z < IN.keep[1];
    for (const z of [404, 423, 443, 462, 482, 500, 522]) { drop(pick(DESK), z + between(-3, 3), -between(1.6, 6.2)); if (Q() < 0.5) spill(z + 9, -between(3, 6), 2, Q() < 0.5 ? PENS : 'l_crisp'); handful(z + between(-3, 3), between(-7, 1), 2, 1.6, 3); }
    can(434, -6.4); drop('l_coast', 534, -between(2, 5)); pad(511, between(-2, 1)); flight(IN.tail, between(-2, 2), IN.table, 0, 16, 3);
    // the rug in front of the fire, and round the corner in the ash
    spill(between(600, 614), between(-4, 4), 4, 'l_cone'); drop('l_log', between(618, 640), between(-5, 5)); loose(596, 648, 6); pad(604, between(-3, 3)); if (more > 0.3) drop('l_log', between(606, 640), between(-6, 6));
    mess(672, -4, 3.2, 6, 'gravy'); mess(698, 3.6, 2.8, 5, 'gravy'); handful(684, 4.8, 5, 1.6, 9); handful(708, -4, 4, 1.6, 6); pad(726, 0); luck(714, -sg * 5.8);
    // up over the coffee table
    ramp(738, 0, RAMPS.games, 20); const TOP = ['l_rem1', 'l_rem2', 'l_mug3', 'l_crisps']; loose(790, 850, 8); weave(804, 844, TOP, 13); spill(between(812, 838), between(-4, 4), 4, ['l_coast', 'l_crisp']); flight(IN.lip, between(-2, 2), IN.glass, 0, 9, 3);
    pad(886, between(-2, 2)); weave(900, 934, ['l_crisps', 'l_dartr', 'l_dartb', 'l_rem1'], 14); spill(between(908, 930), between(-4, 4), 4, 'l_ball'); loose(884, 946, 7); can(918, sg * 6);
    slip(between(970, 978), between(-3, 1), 1, 'Floor polish'); handful(986, -4.8, 5, 1.6, 9); handful(1004, 4, 4, 1.6, 6);
    // the back hallway, flat out: a boost every couple of seconds if he can stay on the line
    { let x = between(-2, 2); for (let i = 0, z = 1032; z < 1392; z += 45, i++) { pad(z, x); const nx = clamp(x + pick([-1, 1]) * between(2.5, 5.4), -4.8, 4.8); handful(z + 20, (x + nx) / 2, 5, 1.8, 7); if (i % 2) drop(pick(['gift1', 'gift2', 'h_teds', 'h_polar', 'h_carousel', 'h_guitar']), z + between(16, 26), clamp(-(x + nx) / 2 + pick([-1, 1]) * 3.4, -6.4, 6.4)); else spill(z + between(16, 26), nx + between(-1.5, 1.5), 3, BITS); x = nx; } }
    for (let i = 0; i < Math.round(1 + more * 5); i++) drop(pick(['gift1', 'gift2', 'h_drum']), between(1060, 1380), pick([-1, 1]) * between(4, 6.6)); loose(1040, 1390, 12); luck(1204, sg * 6.2);
    slip(between(1424, 1432), between(-1, 3), 1.1, 'Hair gel'); handful(1436, 4.8, 5, 1.6, 9); handful(1456, -4, 4, 1.6, 6);
    // Jordan's room: the rug, the skateboard, the weights bench, the bed
    const KIT = ['j_dumb2', 'j_pouch', 'j_bott1', 'j_bott3', 'j_can', 'j_roll', 'j_plate'], WASH = ['j_spray', 'j_spray2', 'j_cream', 'j_bott2', 'j_bott4', 'j_filter', 'j_mouse', 'j_can'], TOYS = ['j_cubie', 'j_gumc', 'j_tree', 'j_note2', 'j_scoop', 'j_pick'];
    drop(pick(KIT), between(1480, 1488), sg * between(2, 5)); handful(1490, -2.6 * sg, 4, 2, 5); ramp(1500, -3.4 * sg, RAMPS.skate, 10); drop(pick(TOYS), 1506, 1.4 * sg); weave(1534, 1560, KIT, 13); spill(between(1536, 1552), between(-4, 4), 4, ['j_scoop', 'j_cubie']); loose(1526, 1570, 5); can(1545, sg * 6.2);
    pad(1566, between(-2, 2)); pad(1580, 0); ramp(1592, 0, RAMPS.bench, 20); loose(1656, 1722, 8); spill(between(1668, 1684), between(-4, 4), 4, ['j_gumc', 'j_cubie']); spill(between(1700, 1716), between(-4, 4), 4, ['j_gumc', 'j_tree']); drop(pick(['gift1', 'gift2']), between(1686, 1700), between(-5, 5)); pad(1716, between(-3, 3));
    // the desk, and the lamp at the end of it
    slip(between(1768, 1776), between(-3, 1), 1, 'Hair gel'); handful(1782, -4.8, 5, 1.6, 9); handful(1800, 4, 4, 1.6, 6); pad(1822, between(-2, 2)); luck(1836, -sg * 6); weave(1846, 1936, WASH, 16); spill(between(1856, 1880), between(-4, 4), 4, ['j_pen', 'j_pick']); spill(between(1900, 1926), between(-4, 4), 4, ['j_note2', 'j_pen', 'j_cubie']); loose(1830, 1950, 9); if (more > 0.2) row(1944, WASH, sg * between(1, 4)); pad(1958, between(-3, 3)); loose(1966, 2004, 9);

    for (const p of PLACES) if (p.start) put('door', p.start, 0, { room: p.room, snug: true });      // snug: still indoors, so the car stays as slow as it was
    items.sort((a, b) => a.s - b.s);
    for (let i = items.length - 1; i >= 0; i--) {      // no way through, or standing on a boost, or on the clear side of the table: out it goes
      const it = items[i]; if (it.t !== 'heavy' && it.t !== 'light') continue;
      if ((it.t === 'heavy' && (!passable(it) || items.some((p) => p.t === 'pad' && Math.abs(p.s - it.s) < it.hl + 4.5 && Math.abs(p.x - it.x) < it.hw + 2.2))) || (clear(it.s) && it.x > -it.hw - 0.4)) items.splice(i, 1);
    }
  }

  /* ---------- the map ---------- */
  // prize: what the first time over the line starts from. coins: how many he needs for the star. Everything else is read by sim.js.
  const INN = Object.assign({ walk: WAY.walk, throwOf: WAY.throwOf, legs: WAY.legs, prize: 15000, coins: 250, lay }, IN);
  const house = (round) => ({ id: 'house', n: round || 1, name: 'The house', rooms: PLACES, end: IN.end, land: 12, finale: true, hard: clamp(((round || 1) - 1) / 5, 0, 1), way: { k: 0 }, give: { pad: 200, can: 0.85, grow: 0 }, drag: DRAG, inn: INN });
  Sim.MAPS.house = house; Sim.house = house; Sim.INN = INN; Sim.IN = { HALL, LOUNGE, BACK, DEN };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sim;
})(typeof globalThis !== 'undefined' ? globalThis : this);
