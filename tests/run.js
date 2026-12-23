'use strict';
/* node tests/run.js
   Replays data/golden.json and data/boards.json against the rules in game/js. A port should pass the same data: see docs/PORTING.md. */
const fs = require('fs'),
  path = require('path');
const { game, seeded } = require('../tools/load.js')();
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '../data', f), 'utf8'));
const gold = read('golden.json'),
  boards = read('boards.json'),
  levels = read('levels.json').levels;
const state = (s) => ({ g: [...s.g], v: [...s.v], lonely: [...s.lonely()] });
let checks = 0,
  bad = 0;
const same = (what, a, b) => {
  checks++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    bad++;
    if (bad < 10) console.log('DIFFERENT', what, '\n  want', JSON.stringify(b), '\n  got ', JSON.stringify(a));
  }
};
const look = (what, s, want) => {
  const now = { ...state(s), note: s.note, moves: s.moves().length, solved: s.solved(), stuck: s.stuck() };
  for (const k of Object.keys(want)) same(what + ' ' + k, now[k], want[k]);
};
for (const t of gold.rng) {
  const r = seeded(t.seed),
    q = seeded(t.seed);
  same(
    'rng ' + t.seed,
    t.raw.map(() => r()),
    t.raw,
  );
  same(
    'rng int ' + t.seed,
    t.int0to10.map(() => q.int(0, 10)),
    t.int0to10,
  );
  same('rng shuffle ' + t.seed, seeded(t.seed).shuffle([0, 1, 2, 3, 4, 5, 6, 7]), t.shuffle0to7);
}
levels.forEach((L, i) => same('levels.json p' + i, L, game.levels[i]));
for (const p of gold.paths) {
  const s = new game.Sim(levels[+p.key.slice(1)]);
  look(p.key + ' start', s, p.steps[0]);
  p.sol.forEach((m, i) => {
    same(p.key + ' legal', s.legal(m), true);
    s.apply(m);
    look(p.key + ' after move ' + (i + 1), s, p.steps[i + 1]);
  });
  same(p.key + ' way', s.way(), p.way);
}
for (const d of gold.deadEnds) {
  const s = new game.Sim(levels[+d.key.slice(1)]);
  d.play.forEach((m) => s.apply(m));
  look(d.key + ' dead end', s, d.end);
}
let made = 0;
for (const kind of ['daily', 'endless', 'bonus'])
  for (const [key, want] of Object.entries(boards[kind])) {
    if (made++ % 6 === 0) same('generator ' + key, game.make(key[0], +key.slice(1)), want);
    const s = new game.Sim(want);
    for (const m of want.sol) s.apply(m);
    same(key + ' solved by its stored answer', s.solved(), true);
  }
console.log(bad ? `${bad} of ${checks} checks FAILED` : `all ${checks} checks pass`);
process.exitCode = bad ? 1 : 0;
