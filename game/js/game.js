'use strict';
registerGame({
  id: 'sheen',
  name: 'Sheen',
  hook: 'Push through a film and two bubbles become one. Give every bubble a full ring of lights.',
  bg: '#14142a',
  fg: '#f4effa',
  accent: '#ffd9a6',
  accentInk: '#1d1830',
  plate: '#1a1830',
  face: '"Josefin Sans", "Century Gothic", sans-serif',
  lights: ['night', 'morning'],
  lightNames: { night: 'Candle', morning: 'Morning' },
  art: SheenArt,
  Sim: SheenRules.Sim,
  levels: SHEEN_LEVELS,
  hero: 7,
  tick: (a) => Sfx.bell(Sfx.note(8, 262), 0.05 * a, 0.3, AIR),
  create: function (o) {
    return new Sheen(this, o);
  },
  make(k, n) {
    const r = seeded(n * 17 + (k === 'd' ? 5 : k === 'b' ? 900001 : 70001)),
      e =
        k === 'd'
          ? { n: 15 + (n % 4), K: 5 + (n % 2), mx: 4 }
          : { n: Math.min(24, 10 + ((n * 5) % 8) + Math.min(6, Math.floor(n / 5))), K: 4 + (n % 3), mx: n % 3 === 0 ? 3 : 4 };
    if (r() < 0.4) e.empty = 1;
    if (r() < 0.4) e.gold = 3;
    let last = null;
    for (let q = 0; q < 30; q++) {
      const s = SheenRules.make(((n * 101 + q * 7919 + (k === 'd' ? 0 : k === 'b' ? 5000011 : 900007)) % 2000000) + 1, e);
      if (!s) continue;
      last = s;
      let wins = 0;
      for (let g = 0; g < 5; g++) {
        const v = new SheenRules.Sim(s),
          p = seeded(g + 3);
        for (;;) {
          const m = v.moves();
          if (!m.length || v.solved()) break;
          const b = Math.max(...m.map((z) => v.gain(z)));
          v.apply(p.pick(m.filter((z) => v.gain(z) === b)));
        }
        wins += v.solved();
      }
      if (!wins) return s;
    }
    return last;
  },
  thumb(ctx, W, H) {
    SheenArt.keep(ctx, W, H, {
      K: 5,
      b: [
        { x: -0.42, y: -0.3, r: 0.46, s: 3 },
        { x: 0.5, y: -0.46, r: 0.36, s: 11 },
        { x: 0.36, y: 0.42, r: 0.42, s: 5 },
        { x: -0.52, y: 0.6, r: 0.32, s: 9 },
      ],
    });
  },
  notes: {
    'The move':
      'Put a thumb in a bubble and push through its wall. The film stretches, breaks, and the two bubbles share their lights. A quick tap on a film works too. A bubble never takes more lights than the ring at the top has places.',
    'What is new':
      'The board is a real foam. Each broken film changes the shape of everything round it, but never who touches whom, so a plan you make holds.',
    'Closest relatives':
      'Tiny Bubbles (Pine Street Codeworks, 2018) also simulates soap cells, but it is a colour-matching game where you inject dye. The counting underneath is close to “make ten” number puzzles.',
    'What worries me':
      'Counting small lights that drift. It is also the easiest of the three to play without thinking on early boards, and then the first dead end can surprise you.',
  },
});
