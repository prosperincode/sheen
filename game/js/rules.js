'use strict';
/* Sheen. A raft of soap bubbles with small lights inside. Push a thumb through a film and two bubbles become one.
   Every bubble has to end up holding exactly a full ring of lights. */

/* ===================================================================== RULES (no drawing, no sound) */
const SheenRules = (() => {
  const R = 150,
    rafts = new Map();
  /* a raft: n equal cells grown inside an oval by Lloyd relaxation. Returns who touches whom and the films between them. Pure maths */
  function raft(seed, n) {
    const key = seed + ':' + n;
    if (rafts.has(key)) return rafts.get(key);
    let best = null;
    for (let t = 0; t < 14; t++) {
      const r = seeded(seed * 13 + t * 101 + 1);
      let P = [];
      for (let i = 0; i < n; i++) {
        const q = R * Math.sqrt((i + 0.5) / n),
          a = i * 2.39996 + r(-0.25, 0.25);
        P.push([Math.cos(a) * q * 0.93 + r(-9, 9), Math.sin(a) * q * 1.1 + r(-9, 9)]);
      }
      const clip = (C, mx, my, nx, ny, k) => {
        const o = [];
        for (let i = 0; i < C.length; i++) {
          const a = C[i],
            b = C[(i + 1) % C.length],
            da = (a[0] - mx) * nx + (a[1] - my) * ny,
            db = (b[0] - mx) * nx + (b[1] - my) * ny;
          if (da <= 0) o.push([a[0], a[1], a[2]]);
          if (da < 0 !== db < 0) {
            const u = da / (da - db);
            o.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, db > 0 ? k : a[2]]);
          }
        }
        return o;
      };
      let cells;
      for (let it = 0; it < 26; it++) {
        cells = P.map((p, i) => {
          let C = [];
          for (let k = 0; k < 40; k++) {
            const a = (k / 40) * TAU;
            C.push([Math.cos(a) * R * 1.04, Math.sin(a) * R * 1.23, -1]);
          }
          for (let j = 0; j < n; j++)
            if (j !== i) {
              const q = P[j];
              C = clip(C, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, q[0] - p[0], q[1] - p[1], j);
            }
          return C;
        });
        P = cells.map((C) => {
          let A = 0,
            X = 0,
            Y = 0;
          for (let i = 0; i < C.length; i++) {
            const a = C[i],
              b = C[(i + 1) % C.length],
              c = a[0] * b[1] - b[0] * a[1];
            A += c;
            X += (a[0] + b[0]) * c;
            Y += (a[1] + b[1]) * c;
          }
          return [X / 3 / A, Y / 3 / A];
        });
      }
      const len = new Map();
      cells.forEach((C, i) =>
        C.forEach((a, q) => {
          const b = C[(q + 1) % C.length],
            j = a[2];
          if (j > i) len.set(i + ',' + j, (len.get(i + ',' + j) || 0) + Math.hypot(a[0] - b[0], a[1] - b[1]));
        }),
      );
      let min = 1e9;
      for (const v of len.values()) if (v < min) min = v;
      min /= Math.sqrt((Math.PI * R * R) / n);
      if (!best || min > best.min) best = { min, cells, len, P };
      if (min > 0.3) break;
    }
    const adj = [...Array(n)].map(() => []);
    for (const k of best.len.keys()) {
      const [a, b] = k.split(',').map(Number);
      adj[a].push(b);
      adj[b].push(a);
    }
    const out = { n, R, cells: best.cells, P: best.P, adj, min: best.min };
    rafts.set(key, out);
    if (rafts.size > 12) rafts.delete(rafts.keys().next().value);
    return out;
  }
  /* spec: {n, seed, K, v: lights per bubble, gold: [[a, b]] films that never break} */
  class Sim {
    constructor(s) {
      this.s = s;
      this.K = s.K;
      this.raft = raft(s.seed, s.n);
      this.g = [...Array(s.n).keys()];
      this.v = s.v.slice();
      this.note = 0;
      this.gold = s.gold || [];
    }
    touch(a, b) {
      for (let i = 0; i < this.g.length; i++) if (this.g[i] === a) for (const j of this.raft.adj[i]) if (this.g[j] === b) return true;
      return false;
    }
    barred(a, b) {
      return this.gold.some(([x, y]) => (this.g[x] === a && this.g[y] === b) || (this.g[x] === b && this.g[y] === a));
    }
    can(a, b) {
      return (
        a !== b && this.v[a] < this.K && this.v[b] < this.K && this.v[a] + this.v[b] <= this.K && this.touch(a, b) && !this.barred(a, b)
      );
    }
    legal(m) {
      return this.can(this.g[m[0]], this.g[m[1]]);
    }
    moves() {
      const o = [],
        seen = new Set();
      for (let i = 0; i < this.g.length; i++)
        for (const j of this.raft.adj[i]) {
          const a = this.g[i],
            b = this.g[j];
          if (a >= b) continue;
          const k = a * 99 + b;
          if (seen.has(k)) continue;
          seen.add(k);
          if (this.v[a] + this.v[b] <= this.K && this.v[a] < this.K && this.v[b] < this.K && !this.barred(a, b)) o.push([a, b]);
        }
      return o;
    }
    apply(m) {
      let a = this.g[m[0]],
        b = this.g[m[1]];
      if (b < a) [a, b] = [b, a];
      for (let i = 0; i < this.g.length; i++) if (this.g[i] === b) this.g[i] = a;
      this.v[a] += this.v[b];
      this.v[b] = 0;
      this.last = a;
      this.gone = b;
      this.note = this.v[a] === this.K ? 5 : Math.min(4, this.v[a] - 1);
      return a;
    }
    roots() {
      return this.g.filter((g, i) => g === i);
    }
    solved() {
      return this.roots().every((i) => this.v[i] === this.K);
    }
    stuck() {
      return !this.solved() && !this.moves().length;
    }
    /* bubbles that can no longer join anything: the visible sign of a dead end */
    lonely() {
      const o = [],
        M = this.moves();
      for (const i of this.roots()) if (this.v[i] !== this.K && !M.some((m) => m[0] === i || m[1] === i)) o.push(i);
      return o;
    }
    gain(m) {
      return this.v[this.g[m[0]]] + this.v[this.g[m[1]]];
    }
    score() {
      let k = 0;
      for (const i of this.roots()) if (this.v[i] === this.K) k += this.K;
      return k;
    }
    way() {
      let h = 7;
      for (const q of this.g) h = (h * 31 + q + 1) % 2147483647;
      return h.toString(36);
    }
    key() {
      return this.g.join();
    }
    copy() {
      const t = Object.create(Sim.prototype);
      Object.assign(t, this);
      t.g = this.g.slice();
      t.v = this.v.slice();
      return t;
    }
  }
  /* how many different ways can this raft be divided? Counts up to cap */
  function ways(s, cap = 400) {
    const A = raft(s.seed, s.n).adj,
      n = s.n,
      used = new Array(n).fill(false),
      bad = new Set((s.gold || []).flatMap(([a, b]) => [a * 99 + b, b * 99 + a]));
    let count = 0,
      work = 0;
    (function next() {
      if (count >= cap || work > 4e5) return;
      let f = -1;
      for (let i = 0; i < n; i++)
        if (!used[i]) {
          f = i;
          break;
        }
      if (f < 0) {
        count++;
        return;
      }
      (function grow(set, sum, ban) {
        if (count >= cap || ++work > 4e5) return;
        if (sum === s.K) {
          set.forEach((i) => (used[i] = true));
          next();
          set.forEach((i) => (used[i] = false)); /* an empty bubble may still join a full set, so keep growing */
        }
        const fr = new Set();
        for (const i of set) for (const j of A[i]) if (!used[j] && !set.includes(j) && !ban.has(j)) fr.add(j);
        const b2 = new Set(ban);
        for (const j of fr) {
          if (sum + s.v[j] <= s.K && !set.some((i) => bad.has(i * 99 + j))) grow(set.concat([j]), sum + s.v[j], b2);
          b2.add(j);
        }
      })([f], s.v[f], new Set());
    })();
    return work > 4e5 ? -1 : count;
  }
  /* divide a raft into full bubbles first, then share the lights out: always solvable */
  function make(seed, o) {
    const r = seeded(seed * 7 + 3),
      n = o.n,
      K = o.K,
      T = raft(seed, n),
      A = T.adj;
    if (T.min < 0.16) return null;
    for (let t = 0; t < 300; t++) {
      const g = new Array(n).fill(-1),
        sol = [],
        G = [];
      let ok = true;
      for (const s of r.shuffle([...Array(n).keys()])) {
        if (g[s] >= 0) continue;
        const want = r.int(o.mn || 2, (o.mx || 4) + 1),
          mem = [s];
        g[s] = G.length;
        while (mem.length < want) {
          const fr = [];
          for (const a of mem) for (const b of A[a]) if (g[b] < 0) fr.push([a, b]);
          if (!fr.length) break;
          const e = r.pick(fr);
          g[e[1]] = G.length;
          mem.push(e[1]);
          sol.push(e);
        }
        if (mem.length < 2) {
          ok = false;
          break;
        }
        G.push(mem);
      }
      if (!ok) continue;
      const v = new Array(n).fill(0);
      for (const m of G) {
        const z = o.empty && m.length > 2 && r() < 0.6 ? 1 : 0,
          L = r.shuffle(m.slice());
        if (m.length - z > K) {
          ok = false;
          break;
        }
        for (let i = z; i < L.length; i++) v[L[i]] = 1;
        for (let e = K - (L.length - z); e > 0; e--) v[L[r.int(z, L.length)]]++;
      }
      if (!ok || v.some((q) => q >= K)) continue;
      const s = { n, seed, K, v, sol };
      if (o.gold) {
        const cut = [];
        for (let a = 0; a < n; a++) for (const b of A[a]) if (b > a && g[a] !== g[b] && v[a] + v[b] <= K) cut.push([a, b]);
        s.gold = r.shuffle(cut).slice(0, o.gold);
      }
      const q = new Sim(s);
      for (const m of sol) {
        if (!q.legal(m)) {
          ok = false;
          break;
        }
        q.apply(m);
      }
      if (ok && q.solved()) return s;
    }
    return null;
  }
  return { Sim, make, raft, ways, R };
})();
