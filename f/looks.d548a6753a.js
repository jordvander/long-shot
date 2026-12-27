/* Long Shot 2: everything that only changes how the car looks. None of it makes the car any better, on purpose:
   that is what the parts on the start line are for. Runs in the browser and in Node, so ../test2/looks.js can check it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.LS = root.LS || {}).Looks = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // The order of each list is part of the save code: only ever add to the ends.
  // p: price. at: free once he has got that far. up: the level of Body it needs. how: how else it is come by. won: his once he has got over that level.
  const CAR = [
    { id: '', name: 'My own build', p: 0 }, { id: 'bath', name: 'The bathtub', p: 2500 }, { id: 'trolley', name: 'Shopping trolley', p: 3000 }, { id: 'bin', name: 'Wheelie bin', p: 3500 }, { id: 'sofa', name: 'The sofa', p: 5000 }, { id: 'tractor', name: 'Old tractor', p: 8000 }, { id: 'pickup', name: 'Pickup truck', p: 10000 },
    { id: 'saloon', name: 'Family saloon', p: 12000 }, { id: 'boat', name: 'Rowing boat', p: 15000 }, { id: 'slipper', name: 'Giant slipper', p: 18000 }, { id: 'hotdog', name: 'Hot dog', p: 22000 }, { id: 'wedge', name: 'The supercar', p: 40000 }, { id: 'rocket', name: 'Moon rocket', p: 75000 },
    // stock: these come in colours of their own, and keep them apart from the rest (see swap). The last four are drawn, not painted: the style is part of the car.
    { id: 'ioniq', name: 'Ioniq 9', p: 0, won: 2, stock: { a: '#EDEBE4', b: '#A9AEB1', r: 0.34, m: 0, clean: 0.6 } },
    { id: 'comic', name: 'Comic book baddie', p: 26000, stock: { a: '#D81E2C', b: '#FFD400', r: 0.5, m: 0, style: 'comic' } },
    { id: 'ink', name: 'Cartoon roadster', p: 20000, stock: { a: '#F1EBDD', b: '#2B2A2C', r: 0.6, m: 0, style: 'ink' } },
    { id: 'sketch', name: 'Unfinished sketch', p: 14000, stock: { a: '#DCD8CE', b: '#5B7FA6', r: 0.7, m: 0, style: 'sketch' } },
    { id: 'anime', name: 'Anime racer', p: 32000, stock: { a: '#D3202B', b: '#F4EFE4', r: 0.4, m: 0, style: 'anime' } },
    // dear: costs more than anything a chest could give away, so it never comes out of one. It is on the yard's list too (see YARD).
    { id: 'classic', name: 'The dream car', p: 12000000, dear: 1, stock: { a: '#0F4A31', b: '#EADFC4', r: 0.14, m: 0, clean: 1.16 } },
    // feet: it has wheels of its own. plain: it starts out as it comes, with none of his upgrades on show (see plain). glow: the light under it. coat: how deep its lacquer is. volt: the lightning in its paint (see volt.js). The model is made from somebody else's: see ../blender/M3.md
    { id: 'm3', name: "Callum's M3", p: 0, plain: 1, feet: 1, stock: { a: '#121A2A', b: '#2B78FF', r: 0.36, m: 0.62, clean: 1.16, flake: 0.8, coat: 1, glow: '#1C74FF', volt: '#2E86FF' } },
  ];
  const PAINT = [      // a: main colour, b: second colour. r, m: how rough and how metal it is while the finish is still "As found"
    { name: 'Scrap blue', a: '#5E7C8C', b: '#CDBF9C', p: 0 }, { name: 'Barn red', a: '#8E3222', b: '#D8CBA8', p: 0 }, { name: 'Tractor green', a: '#4B6A3B', b: '#DDBB4A', p: 0 }, { name: 'Taxi yellow', a: '#CF9A24', b: '#2B2723', p: 0 },
    { name: 'Primer grey', a: '#7C7972', b: '#8E3A26', at: 300, r: 0.9 }, { name: 'Burnt orange', a: '#B9531C', b: '#E4D7BA', at: 700 }, { name: 'Black and gold', a: '#1E1C1A', b: '#B88C36', at: 1500, r: 0.34, m: 0.2 }, { name: 'Bare metal', a: '#BDB9B0', b: '#8E3222', at: 3000, r: 0.30, m: 1 },
    { name: 'Cream', a: '#D6C69C', b: '#7E1B1B', p: 150 }, { name: 'Racing green', a: '#1D3F2B', b: '#D9C9A0', p: 250 }, { name: 'Cherry', a: '#8C0F1E', b: '#E8DDC4', p: 350 }, { name: 'Sky blue', a: '#6FA6BF', b: '#EFE6CF', p: 450 },
    { name: 'Petrol', a: '#0F4C5C', b: '#D98A2B', p: 700 }, { name: 'Lime', a: '#86A81F', b: '#23241D', p: 900 }, { name: 'Hot pink', a: '#C92F72', b: '#23201D', p: 1200 }, { name: 'Purple', a: '#4F2A78', b: '#D0B24A', p: 1600 }, { name: 'Midnight', a: '#141B38', b: '#9FB0D0', p: 2200 }, { name: 'White', a: '#E4E0D4', b: '#1E1C1A', p: 3000 },
  ];
  // lift: metal only shows what is round it, and the yard is brown, so the shiny ones are brightened to still look like metal
  // r rough, m metal, rust, clean 0 to 1, flake (sparkle), candy (deep colour), shift (changes colour as it turns), tint: pulls the paint towards this
  const FINISH = [
    { id: 'rust', name: 'As found', p: 0 }, { id: 'satin', name: 'Satin', p: 400, r: 0.42, m: 0, rust: 0.05, clean: 0.45 }, { id: 'gloss', name: 'Gloss', p: 900, r: 0.13, m: 0, rust: 0, clean: 0.75 }, { id: 'matt', name: 'Matt', p: 1200, r: 0.95, m: 0, rust: 0, clean: 0.60 },
    { id: 'metal', name: 'Metallic', p: 2500, r: 0.30, m: 0.72, rust: 0, clean: 0.80, flake: 1, lift: [1.45, 1.5, 1.6] }, { id: 'candy', name: 'Candy', p: 6000, r: 0.10, m: 0.55, rust: 0, clean: 0.9, candy: 1, flake: 0.35, lift: [1.5, 1.55, 1.65] }, { id: 'shift', name: 'Colour shift', p: 12000, r: 0.16, m: 0.55, rust: 0, clean: 0.9, shift: 1, flake: 0.4 },
    { id: 'chrome', name: 'Chrome', p: 20000, r: 0.05, m: 1, rust: 0, clean: 0.92, tint: ['#D6DADD', 0.85], lift: [1.75, 1.95, 2.25], two: '#7E878F' }, { id: 'gold', name: 'Solid gold', p: 45000, r: 0.17, m: 1, rust: 0, clean: 0.92, tint: ['#F0AE34', 1], lift: [1.55, 1.62, 1.35], two: '#FFE9B0' },
  ];
  const DECO = [
    { id: '', name: 'Nothing', p: 0 }, { id: 'stripes', name: 'Racing stripes', p: 300 }, { id: 'number', name: 'Race number', p: 350 }, { id: 'splat', name: 'Paint fight', p: 450 }, { id: 'taxi', name: "Dad's taxi", p: 600 }, { id: 'pins', name: 'Pinstripes', p: 900 }, { id: 'bolt', name: 'Lightning', p: 1100 },
    { id: 'flames', name: 'Flames', p: 1800 }, { id: 'zebra', name: 'Zebra', p: 2400 }, { id: 'camo', name: 'Camouflage', p: 2800 }, { id: 'shark', name: 'Shark', p: 5000 }, { id: 'ghost', name: 'Blue flames', p: 8000 },
    // live: these move and give off light, in the glow colour he has picked. They are drawn in styles.js
    { id: 'circuit', name: 'Circuit board', p: 3500, live: 1 }, { id: 'wave', name: 'Light waves', p: 4000, live: 1 }, { id: 'bars', name: 'Equaliser', p: 4500, live: 1 }, { id: 'hex', name: 'Energy shield', p: 6000, live: 1 }, { id: 'lava', name: 'Lava', p: 7500, live: 1 }, { id: 'tiger', name: 'Neon tiger', p: 9000, live: 1 }, { id: 'scales', name: 'Dragon scales', p: 10000, live: 1 }, { id: 'storm', name: 'Thunderstorm', p: 12000, live: 1 }, { id: 'aurora', name: 'Northern lights', p: 16000, live: 1 },
  ];
  const BUMP = [
    { id: '', name: 'As it comes', p: 0 }, { id: 'sleeper', name: 'Railway sleeper', p: 500, up: 4 }, { id: 'tyres', name: 'Old tyres', p: 800, up: 4 }, { id: 'chrome', name: 'Chrome bumpers', p: 2200, up: 8 }, { id: 'bull', name: 'Bull bars', p: 3500, up: 8 }, { id: 'spikes', name: 'Spikes', p: 7000, up: 12 }, { id: 'gold', name: 'Gold bumpers', p: 30000, up: 16 },
  ];
  const HAT = [
    { id: '', name: 'No hat', p: 0 }, { id: 'flat', name: 'Flat cap', p: 250 }, { id: 'santa', name: 'Santa hat', p: 0 }, { id: 'paper', name: 'Paper crown', p: 0, how: 'Finish the kitchen' }, { id: 'hard', name: 'Hard hat', p: 600 }, { id: 'cone', name: 'Traffic cone', p: 700 }, { id: 'cowboy', name: 'Cowboy hat', p: 900 },
    { id: 'chef', name: "Chef's hat", p: 1200 }, { id: 'colander', name: 'Colander', p: 1500 }, { id: 'viking', name: 'Viking helmet', p: 3000 }, { id: 'crown', name: 'The crown', p: 25000 },
    { id: 'bowl', name: 'Space helmet', p: 0, how: 'Not from round here' },
  ];
  const TOP = [
    { id: '', name: 'Nothing', p: 0 }, { id: 'duck', name: 'Rubber duck', p: 200 }, { id: 'boot', name: 'Old boot', p: 300 }, { id: 'cone', name: 'Little cone', p: 400 }, { id: 'tap', name: 'Kitchen tap', p: 500 }, { id: 'flag', name: 'Chequered flag', p: 600 }, { id: 'gnome', name: 'Garden gnome', p: 900 }, { id: 'ball', name: 'Tennis ball', p: 1000 },
    { id: 'star', name: 'Star', p: 1500 }, { id: 'skull', name: 'Skull', p: 2500 }, { id: 'disco', name: 'Disco ball', p: 4000 },
    { id: 'mouse', name: 'Moon mouse', p: 0, how: 'Not from round here' },
  ];
  // How the whole car is drawn, wheels, driver and all: see styles.js.
  const STYLE = [
    { id: '', name: 'As it comes', p: 0 }, { id: 'comic', name: 'Comic book', p: 9000 }, { id: 'ink', name: 'Pen and ink', p: 6000 }, { id: 'sketch', name: 'Pencil sketch', p: 4000 }, { id: 'anime', name: 'Eighties anime', p: 14000 }, { id: 'blueprint', name: 'Blueprint', p: 7000 }, { id: 'neon', name: 'Neon', p: 18000 },
  ];
  // The rocket's fire. hex: the colour, core: the inside of it, smoke: what is left behind (or it goes the colour of the fire), many: several at once, thing: what comes out with it.
  const BOOST = [
    { id: '', name: 'Plain fire', p: 0 }, { id: 'blue', name: 'Blue fire', p: 400, hex: '#1F6BFF', core: '#7FD0FF' }, { id: 'green', name: 'Green fire', p: 500, hex: '#18D53A', core: '#B6FF6A' }, { id: 'red', name: 'Red fire', p: 600, hex: '#FF1414', core: '#FF6A3A' }, { id: 'purple', name: 'Purple fire', p: 800, hex: '#8A2BFF', core: '#D08BFF' }, { id: 'pink', name: 'Pink fire', p: 1000, hex: '#FF2F9A', core: '#FFA3D8' },
    { id: 'white', name: 'White hot', p: 1800, hex: '#BFDCFF', core: '#FFFFFF', smoke: '#E9EEF2' }, { id: 'gold', name: 'Gold fire', p: 4500, hex: '#FFAE00', core: '#FFF0A0' }, { id: 'rainbow', name: 'Rainbow fire', p: 15000 },
    { id: 'bubbles', name: 'Bubbles', p: 2000, hex: '#35B8FF', core: '#D6F4FF', smoke: '#DDF1F8', thing: 'bubble' }, { id: 'confetti', name: 'Confetti', p: 3000, many: ['#FF3B5C', '#FFC928', '#35D0FF', '#4BE36A', '#B45CFF'], smoke: '#EDE6EE', thing: 'confetti' }, { id: 'snow', name: 'Snow', p: 3500, hex: '#8FD0FF', core: '#FFFFFF', smoke: '#EAF4FA', thing: 'snow' }, { id: 'leaves', name: 'Autumn leaves', p: 5000, hex: '#FF6A12', core: '#FFD070', smoke: '#CDB79A', thing: 'leaf' },
    { id: 'stars', name: 'Stars', p: 8000, hex: '#6A3BFF', core: '#FFE36B', smoke: '#A99BD6', thing: 'star' }, { id: 'notes', name: 'Banknotes', p: 40000, hex: '#19C96B', core: '#E9FFB0', smoke: '#CFE3CF', thing: 'note' },
  ];
  // The colour the moving stickers shine, and the light under the car.
  const GLOW = [
    { id: '', name: 'As it comes', p: 0, hex: '#48E4FF' }, { id: 'white', name: 'Ice white', p: 300, hex: '#D9EEFF' }, { id: 'blue', name: 'Deep blue', p: 400, hex: '#2A66FF' }, { id: 'violet', name: 'Violet', p: 600, hex: '#9A48FF' }, { id: 'pink', name: 'Hot pink', p: 800, hex: '#FF3AA2' }, { id: 'red', name: 'Red', p: 500, hex: '#FF2626' }, { id: 'orange', name: 'Orange', p: 500, hex: '#FF7A14' },
    { id: 'gold', name: 'Gold', p: 2500, hex: '#FFC020' }, { id: 'lime', name: 'Lime', p: 900, hex: '#A6FF2A' }, { id: 'green', name: 'Green', p: 700, hex: '#1FEF78' }, { id: 'rainbow', name: 'Rainbow', p: 12000 },
  ];
  // Who is driving. All of them are his from the start and never come out of a chest. id is also the name of the file somebody comes in: Dad has none, he comes with the game (dad.js).
  // car: he has one of his own (see sit).
  const MAN = [{ id: '', name: 'Dad', p: 0 }, { id: 'danny', name: 'Danny', p: 0 }, { id: 'jordan', name: 'Jordan', p: 0 }, { id: 'tyla', name: 'Tyla', p: 0 }, { id: 'callum', name: 'Callum', p: 0, car: 'm3' }];
  const KIND = { car: CAR, paint: PAINT, finish: FINISH, deco: DECO, bump: BUMP, hat: HAT, top: TOP, style: STYLE, boost: BOOST, glow: GLOW, man: MAN }, KINDS = Object.keys(KIND);

  const fresh = () => ({ car: 0, paint: 0, finish: 0, deco: 0, bump: 0, hat: 0, top: 0, style: 0, boost: 0, glow: 0, man: 0 });
  // Whether he has it. Things that cost nothing are his already; the old paints still come with distance, as they always did.
  const free = (k, i, save) => { const q = KIND[k][i]; return !!q && ((q.p === 0 && !q.how && !q.won) || (q.won && (save.lvl | 0) > q.won) || (q.at !== undefined && Math.max(save.best | 0, save.far | 0) >= q.at)); };
  const has = (k, i, save) => free(k, i, save) || !!(save.own && save.own[k] && save.own[k].includes(i));
  // Stickers and finishes go on painted metal, so there has to be some: his own nose and mudguards, or a whole car over the top.
  const BARE = 8, bare = (save) => ((save.up && save.up.body) | 0) < BARE && !((save.wear && save.wear.car) | 0);
  const shut = (k, i, save) => { const q = KIND[k][i]; if (i && k === 'deco' && bare(save)) return `Needs Body level ${BARE}`; if (has(k, i, save)) return ''; if (q.at !== undefined) return `Get to ${q.at.toLocaleString('en-GB')}\u00A0m`; if (q.won) return `Win level ${q.won}`; if (q.how) return q.how; if (q.up && ((save.up && save.up.body) | 0) < q.up) return `Needs Body level ${q.up}`; return ''; };
  const give = (k, i, save) => { save.own = save.own || {}; const a = (save.own[k] = save.own[k] || []); if (!a.includes(i)) a.push(i); };

  // A car with colours of its own keeps its paint, finish, sticker and style to itself. All the others share one set, as they always have. So he can get into it and out again and neither has changed.
  const KEPT = ['finish', 'deco', 'style'], suit = (i) => (CAR[i] && CAR[i].stock ? i : 0);
  function swap(i, save) {      // the same save, sat in another car
    const w = save.wear || {}, from = suit(w.car | 0), into = suit(i), out = Object.assign({}, save, { wear: Object.assign({}, w, { car: i }) }); if (from === into) return out;
    out.suit = Object.assign({}, save.suit, { [from]: [save.paint | 0, ...KEPT.map((k) => w[k] | 0)] }); const s = out.suit[into] || [0, 0, 0, 0]; out.paint = s[0] | 0; KEPT.forEach((k, n) => { out.wear[k] = s[n + 1] | 0; }); return out;
  }

  /* ---------- as it comes ---------- */
  // Any car but his own build can be kept just as it came, with nothing he has bolted on showing. It drives the same: everything he has bought still works. Each car is one way or the other, and wear.plain has a bit for every one that is not how it starts out.
  // What he picks for one of those by hand goes on that car and no other. extra has that, under the number of the car.
  const plain = (save, i) => { const w = save.wear || {}, n = i === undefined ? w.car | 0 : i, q = CAR[n]; return !!(n && q) && !!((w.plain >> n) & 1) !== !!q.plain; };
  const extras = (save, i) => (save.extra && save.extra[i === undefined ? (save.wear && save.wear.car) | 0 : i]) || {};
  const asIs = (save, i, on) => { if (!i || !CAR[i]) return; if (plain(save, i) !== !!on) save.wear.plain = (save.wear.plain | 0) ^ (1 << i); if (on && save.extra) { save.extra = Object.assign({}, save.extra); delete save.extra[i]; } };
  const add = (save, id, n) => { const x = Object.assign({}, extras(save)); if (n) x[id] = n; else delete x[id]; save.extra = Object.assign({}, save.extra, { [save.wear.car | 0]: x }); };      // n: which look of it. 0 takes it off again
  const bumpOf = (save) => (plain(save) ? extras(save).bump : save.wear && save.wear.bump) | 0;
  // Which look of a part shows on the car he is in, and whether in gold. t: the newest he has. top: the last there is. rich: he has it in gold. With nothing picked for it a car as it comes has only its wheels: its own, or the first proper set
  const partOf = (save, id, t, top, rich) => { const as = plain(save) && id !== 'sling', w = as ? extras(save)[id] : save.show && save.show[id]; return as && w === undefined ? [id === 'wheels' && !CAR[save.wear.car].feet ? 3 : 0, false] : [w === undefined ? t : Math.min(t, w), !!rich && (w === undefined || w > top)]; };

  // Somebody with a car of his own turns up in it, and after that in whichever he was in last. The others share the one they were in, so it is still there when they get back.
  const mine = (m) => (MAN[m] && MAN[m].car ? CAR.findIndex((q) => q.id === MAN[m].car) : -1);
  function sit(m, save) {      // the same save, with somebody else at the wheel
    const w = save.wear || {}, from = w.man | 0, slot = (n) => (mine(n) < 0 ? 'all' : MAN[n].id), a = slot(from), b = slot(m); let out = save;
    if (a !== b) { const was = w.car | 0, ride = Object.assign({}, save.ride, { [a]: was }), to = ride[b] === undefined ? (mine(m) >= 0 ? mine(m) : was === mine(from) ? 0 : was) : ride[b]; out = Object.assign({}, swap(CAR[to] ? to : 0, save), { ride }); }
    return Object.assign({}, out, { wear: Object.assign({}, out.wear, { man: m }) });
  }

  /* ---------- the yard ---------- */
  // What there is to save up for once the car is as good as it gets. Each costs more than the last, stays at the start line for good, and can be put away and got out again. yard.js draws them.
  // The order is part of the save code. car: this one is a car, and lives in the garage.
  const YARD = [
    { id: 'lights', name: 'Strings of lights', p: 10000, say: 'Like a pier, with more rust' }, { id: 'palms', name: 'Palm trees', p: 25000, say: 'Real tin. The flamingo is free' }, { id: 'tub', name: 'Hot tub', p: 60000, say: 'A skip with bubbles in it' },
    { id: 'van', name: 'Chip van', p: 125000, say: 'Open all hours, and nobody else in the queue' }, { id: 'ball', name: 'Mirror ball', p: 250000, say: 'Hung off a tow truck, as it should be' }, { id: 'band', name: 'Brass band', p: 500000, say: 'They play every time you set off' },
    { id: 'bangs', name: 'Fireworks', p: 1000000, say: 'Every launch goes off with a bang' }, { id: 'gates', name: 'Palace gates', p: 2000000, say: 'With your number plate over the top' }, { id: 'fountain', name: 'Fountain', p: 3000000, say: 'Marble, a bath and a kitchen sink' },
    { id: 'statue', name: 'Gold statue of Dad', p: 5000000, say: 'As tall as the crane, and it turns' }, { id: 'yacht', name: 'The yacht', p: 8000000, say: 'No sea for miles, and it does not matter' }, { id: 'dream', name: 'The dream car', p: 12000000, car: 1, say: 'Never been rained on. Lives in the garage' },
    { id: 'moon', name: 'The moon', p: 20000000, say: 'All of it. Dad\u2019s face comes as standard' },
  ];
  const DREAM = CAR.findIndex((q) => q.dear), BOWL = HAT.findIndex((q) => q.id === 'bowl'), MOUSE = TOP.findIndex((q) => q.id === 'mouse');
  const owns = (i, save) => (YARD[i].car ? has('car', DREAM, save) : !!(save.own && save.own.yard && save.own.yard.includes(i)));
  const away = (i, save) => !!(((save.wear && save.wear.yard) | 0) & (1 << i)), out = (i, save) => owns(i, save) && !away(i, save);      // his, and stood where he can see it
  const wants = (save) => YARD.findIndex((q, i) => !owns(i, save));      // the next thing to save up for, or -1 when he has the lot
  const stow = (i, save, on) => { const m = (save.wear.yard | 0) & ~(1 << i); save.wear.yard = on ? m : m | (1 << i); };
  const settle = (i, save) => { if (YARD[i].car) give('car', DREAM, save); else give('yard', i, save); stow(i, save, true); };      // paid for

  /* ---------- chests ---------- */
  // The treasure chest is always a whole car. Nothing he already has ever comes out of one.
  const CHEST = [
    { name: 'Biscuit tin', p: 350, does: 'A colour, a sticker, a hat, a boost or something for the aerial', kinds: ['paint', 'deco', 'hat', 'top', 'boost', 'glow'], max: 1300 },
    { name: 'Ammo crate', p: 1800, does: 'Something better: a finish, a style, a bumper, a moving sticker', kinds: ['paint', 'finish', 'deco', 'bump', 'hat', 'top', 'style', 'boost', 'glow'], min: 900, max: 13000 },
    { name: 'Treasure chest', p: 9000, does: 'A whole new car. Which one is luck', kinds: ['car'] },
  ];
  function inside(n, save) {      // everything this chest could still hold, and how likely each is: dear things are rarer
    const c = CHEST[n], out = []; for (const k of c.kinds) KIND[k].forEach((q, i) => { if (!q.p || q.dear || has(k, i, save) || q.how || q.at !== undefined || (c.min && q.p < c.min) || (c.max && q.p > c.max) || (q.up && shut(k, i, save)) || (k === 'deco' && bare(save))) return; out.push({ k, i, w: 1 / Math.sqrt(q.p) }); }); return out;
  }
  function draw(n, save, R) { const a = inside(n, save); if (!a.length) return null; let t = a.reduce((x, q) => x + q.w, 0) * (R || Math.random)(); for (const q of a) { t -= q.w; if (t <= 0) return q; } return a[a.length - 1]; }
  const grade = (q) => (q.p >= 20000 ? 3 : q.p >= 5000 ? 2 : q.p >= 900 ? 1 : 0), GRADE = ['Handy', 'Nice', 'Rare', 'One of a kind'];

  // Stars on the road add up to free chests: [stars needed, which chest]. After the list it carries on, every six stars.
  const GIFTS = [[3, 0], [6, 0], [9, 1], [12, 2], [16, 1], [20, 2], [25, 1], [30, 2]];
  const gift = (i) => GIFTS[i] || [30 + (i - GIFTS.length + 1) * 6, (i - GIFTS.length) % 3 === 2 ? 2 : 1];

  return { KIND, KINDS, CAR, PAINT, FINISH, DECO, BUMP, HAT, TOP, STYLE, BOOST, GLOW, MAN, CHEST, GRADE, YARD, DREAM, BOWL, MOUSE, owns, away, out, wants, stow, settle, fresh, free, has, shut, give, swap, plain, extras, asIs, add, bumpOf, partOf, mine, sit, inside, draw, grade, gift };
});
