'use strict';
/* ===================================================================== FOAM (physics of the films, no drawing)
   Films pull with constant tension, trapped air pushes back, so they settle at 120 degrees by themselves, as real soap does. */
class Foam {
  constructor(T, v) {
    this.T = T;
    this.nd = [];
    this.all = []; /* corners closer than this are the same corner, or a film would be left hanging */
    const node = (a, b) => {
      for (let i = 0; i < this.nd.length; i++) if (Math.abs(this.nd[i].x - a) < 1.3 && Math.abs(this.nd[i].y - b) < 1.3) return i;
      this.nd.push({ x: a, y: b, vx: 0, vy: 0, a: -1, b: -1, d: 0, X: a, Y: b });
      return this.nd.length - 1;
    };
    T.cells.forEach((C, i) =>
      C.forEach((a, q) => {
        const b = C[(q + 1) % C.length],
          j = a[2];
        if (j >= 0 && j < i) return;
        const L = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const m = Math.max(1, Math.round(L / 9));
        let p = node(a[0], a[1]);
        for (let k = 1; k <= m; k++) {
          const x = k === m ? node(b[0], b[1]) : node(a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m);
          if (x !== p) this.all.push({ a: p, b: x, L: i, R: j });
          p = x;
        }
      }),
    );
    const base = (Math.PI * T.R * T.R * 1.14) / T.n;
    this.a0 = v.map((q) => base * (0.86 + 0.07 * q));
    this.A = new Float64Array(T.n);
    this.want = new Float64Array(T.n);
    this.set(new Array(T.n).fill(0).map((_, i) => i));
    for (let i = 0; i < 260; i++) this.step(1 / 90, null, 1);
    for (const n of this.nd) {
      n.X = n.x;
      n.Y = n.y;
    }
  }
  /* which bubble each cell belongs to now. Films inside one bubble are gone; undo puts them back where they first stood */
  set(g) {
    const was = this.on;
    this.g = g.slice();
    this.sg = this.all.filter((s) => s.R < 0 || g[s.L] !== g[s.R]);
    const on = new Uint8Array(this.nd.length);
    for (const s of this.sg) on[s.a] = on[s.b] = 1;
    for (const n of this.nd) n.d = 0;
    for (const s of this.sg) {
      for (const [p, q] of [
        [s.a, s.b],
        [s.b, s.a],
      ]) {
        const n = this.nd[p];
        if (n.d === 0) n.a = q;
        else if (n.d === 1) n.b = q;
        n.d++;
      }
    }
    if (was)
      this.nd.forEach((n, i) => {
        if (on[i] && !was[i]) {
          n.x = n.X;
          n.y = n.Y;
          n.vx = n.vy = 0;
        }
      });
    this.on = on;
    this.want.fill(0);
    this.a0.forEach((a, i) => (this.want[g[i]] += a));
  }
  /* films as unbroken lines from corner to corner: far fewer strokes than piece by piece */
  chains() {
    if (this.chS === this.sg) return this.ch;
    const N = this.nd,
      used = new Uint8Array(this.sg.length),
      at = new Map(),
      out = [];
    this.sg.forEach((s, i) => {
      for (const n of [s.a, s.b]) {
        let l = at.get(n);
        if (!l) at.set(n, (l = []));
        l.push(i);
      }
    });
    const walk = (i, from) => {
      const C = [from];
      let n = from;
      while (i >= 0 && !used[i]) {
        used[i] = 1;
        const s = this.sg[i];
        n = s.a === n ? s.b : s.a;
        C.push(n);
        if (N[n].d !== 2) break;
        const l = at.get(n);
        i = used[l[0]] ? (l[1] === undefined || used[l[1]] ? -1 : l[1]) : l[0];
      }
      out.push(C);
    };
    this.sg.forEach((s, i) => {
      if (used[i]) return;
      if (N[s.a].d !== 2) walk(i, s.a);
      else if (N[s.b].d !== 2) walk(i, s.b);
    });
    this.sg.forEach((s, i) => {
      if (!used[i]) walk(i, s.a);
    });
    this.chS = this.sg;
    return (this.ch = out);
  }
  trace(g) {
    const N = this.nd;
    for (const C of this.chains()) {
      g.moveTo(N[C[0]].x, N[C[0]].y);
      for (let i = 1; i < C.length; i++) g.lineTo(N[C[i]].x, N[C[i]].y);
    }
  }
  areas() {
    this.A.fill(0);
    for (const s of this.sg) {
      const a = this.nd[s.a],
        b = this.nd[s.b],
        c = (a.x * b.y - b.x * a.y) / 2;
      this.A[this.g[s.L]] += c;
      if (s.R >= 0) this.A[this.g[s.R]] -= c;
    }
  }
  step(dt, fg, calm = 1) {
    this.areas();
    const N = this.nd,
      g = this.g,
      A = this.A,
      W = this.want;
    for (const n of N) n.fx = n.fy = 0;
    for (const s of this.sg) {
      const a = N[s.a],
        b = N[s.b],
        dx = b.x - a.x,
        dy = b.y - a.y,
        l = Math.hypot(dx, dy) || 1e-6,
        L = g[s.L],
        j = a.d > 2 && b.d > 2 ? -1 : 1,
        q = l < 3 && j < 0 ? -160 : 260 * Math.min(1, l / 2.5);
      a.fx += (dx / l) * q;
      a.fy += (dy / l) * q;
      b.fx -= (dx / l) * q;
      b.fy -= (dy / l) * q;
      const p = 88 * (W[L] / Math.max(60, A[L]) - 1 - (s.R >= 0 ? W[g[s.R]] / Math.max(60, A[g[s.R]]) - 1 : 0));
      a.fx += (dy * p) / 2;
      a.fy -= (dx * p) / 2;
      b.fx += (dy * p) / 2;
      b.fy -= (dx * p) / 2;
    }
    let cx = 0,
      cy = 0,
      c = 0;
    for (const n of N)
      if (n.d) {
        cx += n.x;
        cy += n.y;
        c++;
      }
    cx /= c;
    cy /= c;
    const damp = Prefs.long ? 6 : 12;
    for (const n of N) {
      if (!n.d) continue;
      if (n.d === 2) {
        const a = N[n.a],
          b = N[n.b],
          mx = (a.x + b.x) / 2 - n.x,
          my = (a.y + b.y) / 2 - n.y,
          tx = b.x - a.x,
          ty = b.y - a.y,
          k = (mx * tx + my * ty) / (tx * tx + ty * ty || 1);
        n.fx += tx * k * 120;
        n.fy += ty * k * 120;
      }
      n.fx -= cx * 6;
      n.fy -= cy * 6;
      if (fg) {
        const dx = n.x - fg.x,
          dy = n.y - fg.y,
          d = Math.hypot(dx, dy);
        if (d < fg.r) {
          const k = ((fg.r - d) * 260) / (d || 1);
          n.fx += dx * k;
          n.fy += dy * k;
        }
      }
      n.vx += (n.fx - n.vx * damp) * dt;
      n.vy += (n.fy - n.vy * damp) * dt;
      n.x += clamp(n.vx * dt, -4, 4);
      n.y += clamp(n.vy * dt, -4, 4);
    }
  }
  /* closed outlines, one or more per bubble */
  loops() {
    const M = new Map(),
      g = this.g,
      out = new Map(),
      put = (k, a, b) => {
        let m = M.get(k);
        if (!m) M.set(k, (m = new Map()));
        if (m.has(a)) m.get(a).push(b);
        else m.set(a, [b]);
      };
    for (const s of this.sg) {
      put(g[s.L], s.a, s.b);
      if (s.R >= 0) put(g[s.R], s.b, s.a);
    }
    for (const [k, m] of M) {
      const L = [];
      for (;;) {
        let s = null;
        for (const [a, b] of m)
          if (b.length) {
            s = a;
            break;
          }
        if (s === null) break;
        const P = [];
        let c = s,
          n = 0;
        do {
          P.push(c);
          const b = m.get(c);
          if (!b || !b.length) break;
          c = b.pop();
        } while (c !== s && ++n < 900);
        if (P.length > 2) L.push(P);
      }
      L.sort((a, b) => b.length - a.length);
      out.set(k, L);
    }
    return out;
  }
  hit(x, y) {
    const w = new Map();
    for (const s of this.sg) {
      const a = this.nd[s.a],
        b = this.nd[s.b],
        an = Math.atan2((a.x - x) * (b.y - y) - (b.x - x) * (a.y - y), (a.x - x) * (b.x - x) + (a.y - y) * (b.y - y));
      w.set(this.g[s.L], (w.get(this.g[s.L]) || 0) + an);
      if (s.R >= 0) w.set(this.g[s.R], (w.get(this.g[s.R]) || 0) - an);
    }
    for (const [k, v] of w) if (Math.abs(v) > 3) return k;
    return -1;
  }
  films() {
    const m = new Map();
    for (const s of this.sg) {
      if (s.R < 0) continue;
      const a = this.g[s.L],
        b = this.g[s.R],
        k = a < b ? a * 99 + b : b * 99 + a,
        p = this.nd[s.a],
        q = this.nd[s.b];
      m.set(k, (m.get(k) || 0) + Math.hypot(p.x - q.x, p.y - q.y));
    }
    return m;
  }
}
