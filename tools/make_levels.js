'use strict';
/* node tools/make_levels.js
   Makes the 16 path boards: builds many candidates per slot, plays each with a random and a greedy bot, keeps the one closest to the
   difficulty wanted. Writes tools/new_levels.json; nothing in the game changes until you copy boards into game/js/levels.js. */
const { rules: T, seeded } = require('./load.js')();
function rate(s, bot, N = 60) {
  let w = 0;
  for (let k = 0; k < N; k++) {
    const r = seeded(k * 13 + 5);
    const v = new T.Sim(s);
    while (!v.solved()) {
      const m = v.moves();
      if (!m.length) break;
      let p;
      if (bot === 'r') p = r.pick(m);
      else {
        const b = Math.max(...m.map((q) => v.gain(q)));
        p = r.pick(m.filter((q) => v.gain(q) === b));
      }
      v.apply(p);
    }
    w += v.solved();
  }
  return w / N;
}
module.exports = { T, rate };
if (require.main === module) {
  const plan = [
    [{ n: 4, K: 3, mx: 2 }, 'first'],
    [{ n: 6, K: 4, mx: 3 }, ''],
    [{ n: 8, K: 4, mx: 3 }, ''],
    [{ n: 10, K: 5, mx: 3 }, ''],
    [{ n: 12, K: 5, mx: 4 }, ''],
    [{ n: 12, K: 5, mx: 4, empty: 1 }, 'empties'],
    [{ n: 14, K: 5, mx: 4, empty: 1 }, ''],
    [{ n: 14, K: 6, mx: 4 }, 'six'],
    [{ n: 16, K: 6, mx: 4 }, ''],
    [{ n: 14, K: 6, mx: 4, gold: 4 }, 'gold'],
    [{ n: 17, K: 6, mx: 4, gold: 4 }, ''],
    [{ n: 14, K: 4, mx: 3 }, 'breather'],
    [{ n: 19, K: 6, mx: 5, empty: 1, gold: 3 }, ''],
    [{ n: 21, K: 6, mx: 5 }, ''],
    [{ n: 23, K: 6, mx: 5, empty: 1, gold: 4 }, ''],
    [{ n: 26, K: 6, mx: 5, empty: 1, gold: 4 }, ''],
  ];
  const out = [];
  plan.forEach(([o, tag], L) => {
    const pool = [];
    for (let k = 1; k <= (L < 2 ? 200 : 90); k++) {
      const s = T.make(L * 1000 + k, o);
      if (!s) continue;
      const r = rate(s, 'r', 40),
        g = rate(s, 'g', 40);
      const want = [1, 0.65, 0.4, 0.22, 0.15][L] ?? 0.06;
      let q = -Math.abs(r - want) * 4 - (L >= 3 ? g * 3 : 0) + Math.min(0.4, T.raft(s.seed, s.n).min) * 1.5;
      if (L === 0) q = r + (s.sol.length === 2 ? 1 : 0);
      pool.push({ q, s, r, g });
    }
    pool.sort((a, b) => b.q - a.q);
    let best = null;
    for (const c of pool.slice(0, 8)) {
      c.w = T.ways(c.s);
      const w = c.w < 0 ? 0 : c.w;
      c.q += w >= 2 && w <= 12 ? 0.5 : w === 1 ? 0 : 0.2;
      if (!best || c.q > best.q) best = c;
    }
    best.s.ways = best.w;
    console.error(
      L + 1,
      tag,
      JSON.stringify(o),
      'random',
      best.r.toFixed(2),
      'greedy',
      best.g.toFixed(2),
      'ways',
      best.w,
      'pops',
      best.s.sol.length,
      'min',
      T.raft(best.s.seed, best.s.n).min.toFixed(2),
    );
    out.push(best.s);
  });
  const out_file = require('path').join(__dirname, 'new_levels.json');
  require('fs').writeFileSync(out_file, '[' + out.map((x) => JSON.stringify(x)).join(',') + ']');
  console.error('wrote', out_file);
}
