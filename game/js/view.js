'use strict';
/* ===================================================================== VIEW */
class Sheen extends Show {
  constructor(def, o) {
    super(def, o);
    this.releaseT = Quiet.matches ? 2.4 : 4.4;
    this.pace = 0.3;
  }
  layout() {
    const W = this.W,
      H = this.H;
    this.S = Math.min((W * 0.468) / 150, (H * 0.36) / 180);
    this.cx = W / 2;
    this.cy = H * 0.49;
    this.q = Store.get('sheen.q', 3.8);
    this.mw = Math.ceil(W / this.q);
    this.mh = Math.ceil(Math.min(H, 420 * this.S) / this.q);
    this.my = this.cy - (this.mh * this.q) / 2;
    const mk = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    };
    this.mc = mk(this.mw, this.mh);
    this.mx = this.mc.getContext('2d', { willReadFrequently: true });
    this.oc = mk(this.mw, this.mh);
    this.ox = this.oc.getContext('2d');
    this.im = this.ox.createImageData(this.mw, this.mh);
    this.bg = null;
  }
  setup() {
    this.over = false;
    this.fg = null;
    this.dead = [];
    this.fin = null;
    this.foam = new Foam(this.sim.raft, this.spec.v);
    this.drawn = false;
    this.off = this.spec.v.map((_, i) => (i * 97) % 210);
    this.info = new Map();
    this.fresh = 0;
    this.dim = 0;
    const r = seeded(this.spec.seed + 5);
    this.mo = [];
    this.spec.v.forEach((v, i) => {
      const P = this.center(i);
      for (let k = 0; k < v; k++) this.mo.push({ c: i, x: P[0] + r(-8, 8), y: P[1] + r(-8, 8), vx: 0, vy: 0, p: r(TAU), s: 0 });
    });
    this.goldS = new Set((this.spec.gold || []).flatMap(([a, b]) => [a * 99 + b, b * 99 + a]));
    if (this.state === 'play') Sfx.drone([98, 146.83, 220], 0.02);
  }
  /* on a slow phone the colour layer gets coarser; films and lights stay sharp */
  pacing(dt) {
    if (dt > 0.024) {
      if ((this.slow = (this.slow || 0) + 1) > 45 && this.q < 6) {
        Store.set('sheen.q', Math.min(6, this.q * 1.25));
        this.slow = 0;
        this.layout();
      }
    } else this.slow = Math.max(0, (this.slow || 0) - 0.5);
  }
  center(i) {
    const P = this.sim.raft.P[i];
    return [P[0], P[1]];
  }
  sync(now) {
    this.foam.set(this.sim.g);
    this.info.clear();
    this.dead = [];
    if (now) for (let i = 0; i < 160; i++) this.foam.step(1 / 90, null);
    this.look(true);
    if (now)
      for (const m of this.mo) {
        const f = this.info.get(this.sim.g[m.c]);
        if (f && this.hist.length) {
          m.x = f.x + rnd(-6, 6);
          m.y = f.y + rnd(-6, 6);
        }
      }
  }
  world(x, y) {
    return [(x - this.cx) / this.S, (y - this.cy) / this.S];
  }
  /* where the middle of each bubble is, and how much room there is */
  look(all) {
    this.lp = this.foam.loops();
    const N = this.foam.nd;
    for (const [g, L] of this.lp) {
      const o = L[0];
      let f = this.info.get(g);
      if (!f) {
        f = { x: 0, y: 0, r: 10, full: this.sim.v[g] === this.sim.K ? 0 : -1, turn: g, born: this.time };
        this.info.set(g, f);
        f.new = true;
      }
      if (!all && !f.new && (this.fresh + g) % 5) continue;
      let A = 0,
        X = 0,
        Y = 0;
      for (let i = 0; i < o.length; i++) {
        const a = N[o[i]],
          b = N[o[(i + 1) % o.length]],
          c = a.x * b.y - b.x * a.y;
        A += c;
        X += (a.x + b.x) * c;
        Y += (a.y + b.y) * c;
      }
      X /= 3 * A;
      Y /= 3 * A;
      const room = (x, y) => {
        let m = 1e9;
        for (const P of L)
          for (const i of P) {
            const d = (N[i].x - x) ** 2 + (N[i].y - y) ** 2;
            if (d < m) m = d;
          }
        return Math.sqrt(m);
      };
      const inside = (x, y) => {
        let c = false;
        for (const P of L)
          for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
            const a = N[P[i]],
              b = N[P[j]];
            if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
          }
        return c;
      };
      let bx = X,
        by = Y,
        br = inside(X, Y) ? room(X, Y) : 0;
      for (let i = 0; i < o.length; i += Math.max(1, Math.round(o.length / 12)))
        for (const t of [0.35, 0.6, 0.8]) {
          const x = lerp(N[o[i]].x, X, t),
            y = lerp(N[o[i]].y, Y, t);
          const q = room(x, y);
          if (q > br * 1.03 && inside(x, y)) {
            br = q;
            bx = x;
            by = y;
          }
        }
      const k = f.new ? 1 : 0.35;
      f.x = lerp(f.x, bx, k);
      f.y = lerp(f.y, by, k);
      f.r = lerp(f.r, br, k);
      f.A = Math.abs(A / 2);
      f.new = false;
    }
    for (const g of [...this.info.keys()]) if (!this.lp.has(g)) this.info.delete(g);
    this.fresh++;
  }
  press(x, y) {
    const p = this.world(x, y);
    this.fg = { x: p[0], y: p[1], r: 15 / this.S, x0: p[0], y0: p[1], moved: 0, L: this.foam.films() };
    this.fg.in = this.foam.hit(p[0], p[1]);
    this.fg.start = this.fg.in;
    Sfx.bell(Sfx.note(9, 330), 0.02, 0.2, AIR);
    buzz(4);
  }
  drag(x, y) {
    const f = this.fg;
    if (!f) return;
    const p = this.world(x, y),
      n = Math.max(1, Math.ceil(Math.hypot(p[0] - f.x, p[1] - f.y) / 9)),
      ax = f.x,
      ay = f.y;
    f.moved += Math.hypot(p[0] - f.x, p[1] - f.y);
    for (let i = 1; i <= n; i++) {
      f.x = lerp(ax, p[0], i / n);
      f.y = lerp(ay, p[1], i / n);
      this.cross();
    }
  }
  /* the thumb has gone right through a film */
  cross() {
    const f = this.fg,
      h = this.foam.hit(f.x, f.y);
    if (h === f.in) return;
    if (h >= 0 && f.in >= 0) {
      if (this.sim.can(this.sim.g[f.in], this.sim.g[h])) {
        this.pop(f.in, h, 'drag');
        f.in = this.sim.last;
      } else {
        this.no(f.in, h);
        f.in = h;
      }
    } else f.in = h;
    f.L = this.foam.films();
  }
  no(a, b) {
    Log.mark('refused');
    for (const q of [a, b]) {
      const i = this.info.get(q);
      if (i) i.shy = 1;
    }
    Sfx.tone(165, 0.22, 'sine', 0.07, 0.85);
    buzz(3);
    for (const s of this.foam.sg)
      if (s.R >= 0 && ((this.foam.g[s.L] === a && this.foam.g[s.R] === b) || (this.foam.g[s.L] === b && this.foam.g[s.R] === a)))
        for (const i of [s.a, s.b]) {
          this.foam.nd[i].vx += rnd(-40, 40);
          this.foam.nd[i].vy += rnd(-40, 40);
        }
  }
  release() {
    const f = this.fg;
    this.fg = null;
    if (!f) return;
    if (f.moved > 9 || this.over) return;
    let best = null,
      bd = 15 / this.S;
    for (const s of this.foam.sg) {
      if (s.R < 0) continue;
      const a = this.foam.nd[s.a],
        b = this.foam.nd[s.b],
        d = Math.hypot((a.x + b.x) / 2 - f.x0, (a.y + b.y) / 2 - f.y0);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (!best) return;
    const a = this.foam.g[best.L],
      b = this.foam.g[best.R];
    if (this.sim.can(a, b)) this.pop(a, b, 'tap');
    else this.no(a, b);
  }
  pop(a, b, how) {
    const F = this.foam,
      f = this.fg,
      px = f ? f.x : 0,
      py = f ? f.y : 0,
      go = F.sg.filter((s) => s.R >= 0 && ((F.g[s.L] === a && F.g[s.R] === b) || (F.g[s.L] === b && F.g[s.R] === a)));
    let mx = px,
      my = py,
      md = 1e9;
    for (const s of go) {
      const n = F.nd[s.a],
        d = Math.hypot(n.x - px, n.y - py);
      if (d < md) {
        md = d;
        mx = n.x;
        my = n.y;
      }
    }
    this.dead.push({ t: 0, x: mx, y: my, s: go.map((s) => [F.nd[s.a].x, F.nd[s.a].y, F.nd[s.b].x, F.nd[s.b].y]) });
    const ia = this.info.get(a),
      ib = this.info.get(b),
      A = (ia ? ia.A : 1500) + (ib ? ib.A : 1500);
    this.commit([a, b], how);
    F.set(this.sim.g);
    const root = this.sim.last,
      keep = this.info.get(root);
    this.info.delete(this.sim.gone);
    if (keep) keep.new = false;
    this.look(false);
    /* small bubbles pop high, large ones low, as measured on real ones; the note says how full it is now */
    const v = this.sim.v[root],
      n = this.sim.note;
    Sfx.noise(0.03, 0.05, 5200 - Math.min(3000, A * 0.4), 2);
    Sfx.bell(Sfx.note(n + 3, 262), 0.13, 1.0, AIR);
    buzz(7);
    if (v === this.sim.K) {
      const i = this.info.get(root);
      if (i) i.full = 0;
      [5, 7, 9].forEach((s, k) => Sfx.bell(Sfx.note(s + 2, 262), 0.085, 2.4, GLASS, 0.09 + k * 0.1));
      this.later(0.11, () => buzz(12));
      if (f && how === 'drag') f.in = root;
    }
    this.rest = 0;
    if (this.over) this.fin = this.shape();
  }
  settled() {
    let v = 0;
    for (const n of this.foam.nd) if (n.d) v = Math.max(v, Math.abs(n.vx) + Math.abs(n.vy));
    let ok = true;
    for (const i of this.info.values()) if (i.full >= 0 && i.full < 1) ok = false;
    return (v < 16 && ok) || this.rest > 2.4;
  }
  tick(dt) {
    const h = Math.min(dt, 0.034),
      n = 4;
    this.rest = (this.rest || 0) + dt;
    if (this.state !== 'release' && this.state !== 'keep') {
      for (let i = 0; i < n; i++) this.foam.step(h / n, this.fg && !this.over ? this.fg : null);
      this.look(false);
      if (this.fg && !this.over) this.press2();
    }
    for (const d of this.dead) d.t += dt;
    this.dead = this.dead.filter((d) => d.t < 0.45);
    for (const i of this.info.values()) {
      if (i.full >= 0 && i.full < 1) i.full = Math.min(1, i.full + dt / 0.55);
      i.turn += dt * 0.12;
      i.shy = (i.shy || 0) * Math.exp(-dt * 5);
    }
    this.motes(dt);
    if (this.state === 'release') this.rel(dt);
  }
  /* a film breaks when the thumb has stretched it far enough: about a sixth longer than it was */
  press2() {
    const f = this.fg;
    if (f.in < 0) {
      f.in = this.foam.hit(f.x, f.y);
      f.L = this.foam.films();
      return;
    }
    if (f.moved < 6) return;
    const now = this.foam.films();
    let near = null,
      nd = f.r + 3;
    for (const s of this.foam.sg) {
      if (s.R < 0) continue;
      const a = this.foam.g[s.L],
        b = this.foam.g[s.R];
      if (a !== f.in && b !== f.in) continue;
      const p = this.foam.nd[s.a],
        d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < nd) {
        nd = d;
        near = a === f.in ? b : a;
      }
    }
    f.near = near;
    if (near === null) return;
    const k = f.in < near ? f.in * 99 + near : near * 99 + f.in,
      l0 = f.L.get(k),
      l = now.get(k);
    f.pull = l0 ? l / l0 : 1;
    if (l0 && l > l0 * 1.17 && this.sim.can(this.sim.g[f.in], this.sim.g[near])) {
      this.pop(f.in, near, 'drag');
      f.in = this.sim.last;
      f.L = this.foam.films();
    }
  }
  motes(dt) {
    const S = this.foam.sg,
      N = this.foam.nd,
      g = this.sim.g,
      by = new Map();
    for (const m of this.mo) {
      const k = g[m.c];
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(m);
    }
    for (const [k, L] of by) {
      const f = this.info.get(k);
      if (!f) continue;
      if (f.full >= 0) {
        const R = Math.min(f.r * 0.56, 22),
          slots = L.map((m) => Math.atan2(m.y - f.y, m.x - f.x));
        if (!f.slot) {
          const o = L.map((_, i) => i).sort((a, b) => slots[a] - slots[b]);
          f.turn = slots[o[0]];
          o.forEach((q, i) => (L[q].s = i));
          f.slot = true;
        }
        for (const m of L) {
          const a = f.turn + (m.s / L.length) * TAU,
            X = f.x + Math.cos(a) * R,
            Y = f.y + Math.sin(a) * R,
            q = 1 - Math.exp(-dt * (3 + 6 * f.full));
          m.x = lerp(m.x, X, q);
          m.y = lerp(m.y, Y, q);
          m.vx = m.vy = 0;
        }
        continue;
      }
      f.slot = false;
      const nL = L.length,
        R0 = nL < 2 ? 0 : Math.min(5.5 + nL * 1.5, f.r * 0.62),
        t0 = f.turn * 0.5;
      if (f.nL !== nL) {
        f.nL = nL;
        const o = L.slice().sort((a, b) => Math.atan2(a.y - f.y, a.x - f.x) - Math.atan2(b.y - f.y, b.x - f.x));
        o.forEach((m, i) => (m.s = i));
        f.a0 = Math.atan2(o[0].y - f.y, o[0].x - f.x) - t0;
      }
      for (const m of L) {
        m.p += dt * 0.9;
        const q = f.a0 + t0 + (m.s / nL) * TAU;
        let ax = Math.cos(m.p + m.c) * 9 + (f.x + Math.cos(q) * R0 - m.x) * 26,
          ay = Math.sin(m.p * 1.3 + m.c * 2) * 9 + (f.y + Math.sin(q) * R0 - m.y) * 26;
        for (const o of L)
          if (o !== m) {
            const dx = m.x - o.x,
              dy = m.y - o.y,
              d = dx * dx + dy * dy + 4;
            if (d < 80) {
              ax += (dx / d) * 500;
              ay += (dy / d) * 500;
            }
          }
        if (f.shy > 0.05) {
          ax += rnd(-1, 1) * 700 * f.shy;
          ay += rnd(-1, 1) * 700 * f.shy;
        }
        m.vx += (ax - m.vx * 7.5) * dt;
        m.vy += (ay - m.vy * 7.5) * dt;
      }
    }
    for (const s of S) {
      const p = N[s.a],
        a = g[s.L],
        b = s.R < 0 ? -1 : g[s.R];
      for (const q of [a, b]) {
        const L = by.get(q);
        if (!L) continue;
        for (const m of L) {
          const dx = m.x - p.x,
            dy = m.y - p.y,
            d = dx * dx + dy * dy;
          if (d < 121) {
            const e = Math.sqrt(d) || 1,
              w = (11 - e) * 60 * dt;
            m.vx += (dx / e) * w;
            m.vy += (dy / e) * w;
          }
        }
      }
    }
    for (const m of this.mo) {
      m.x += clamp(m.vx * dt, -4, 4);
      m.y += clamp(m.vy * dt, -4, 4);
    }
  }
  /* the bubbles as they will float: round, apart, in the arrangement this player made */
  shape() {
    const F = this.foam,
      B = [];
    F.areas();
    const N = F.nd;
    for (const g of this.sim.roots()) {
      let X = 0,
        Y = 0,
        c = 0;
      for (const s of F.sg)
        if (F.g[s.L] === g || (s.R >= 0 && F.g[s.R] === g)) {
          X += N[s.a].x;
          Y += N[s.a].y;
          c++;
        }
      B.push({
        g,
        x: X / c / 150,
        y: Y / c / 150,
        r: Math.sqrt(F.want[g] / Math.PI) / 150,
        s: 1 + ((g * 7 + this.sim.g.filter((q) => q === g).length * 3 + this.spec.seed) % 23),
      });
    }
    for (let t = 0; t < 260; t++)
      for (let i = 0; i < B.length; i++)
        for (let j = i + 1; j < B.length; j++) {
          const a = B[i],
            b = B[j],
            dx = b.x - a.x || 0.01,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy),
            m = (a.r + b.r) * 1.09 - d;
          if (m > 0) {
            const k = (m / d) * 0.25;
            a.x -= dx * k;
            a.y -= dy * k * 1.25;
            b.x += dx * k;
            b.y += dy * k * 1.25;
          }
        }
    const x0 = Math.min(...B.map((b) => b.x - b.r)),
      x1 = Math.max(...B.map((b) => b.x + b.r)),
      y0 = Math.min(...B.map((b) => b.y - b.r)),
      y1 = Math.max(...B.map((b) => b.y + b.r)),
      k = Math.min(1.98 / (x1 - x0), 2.6 / (y1 - y0), 1.3);
    for (const b of B) {
      b.x = (b.x - (x0 + x1) / 2) * k;
      b.y = (b.y - (y0 + y1) / 2) * k;
      b.r *= k;
    }
    return B;
  }
  keepData() {
    const B = this.fin || this.shape();
    return { light: this.light, K: this.sim.K, b: B.map((b) => ({ x: +b.x.toFixed(3), y: +b.y.toFixed(3), r: +b.r.toFixed(3), s: b.s })) };
  }
  /* ---------- the release: every film lets go of its neighbour, and each bubble rounds off and floats free */
  letGo() {
    this.fin = this.fin || this.shape();
    const N = this.foam.nd,
      M = 72;
    this.orbs = this.fin.map((b, i) => {
      const f = this.info.get(b.g) || { x: 0, y: 0, turn: 0 },
        o = (this.lp.get(b.g) || [[]])[0],
        P = [],
        pts = o.map((q) => [N[q].x, N[q].y]);
      for (let k = 0; k < M; k++) {
        const a = (k / M) * TAU,
          C = Math.cos(a),
          S = Math.sin(a);
        let far = 6;
        for (let q = 0; q < pts.length; q++) {
          const A = pts[q],
            B = pts[(q + 1) % pts.length],
            ex = B[0] - A[0],
            ey = B[1] - A[1],
            den = C * ey - S * ex;
          if (Math.abs(den) < 1e-6) continue;
          const t = ((A[0] - f.x) * ey - (A[1] - f.y) * ex) / den,
            u = ((A[0] - f.x) * S - (A[1] - f.y) * C) / den;
          if (u >= 0 && u <= 1 && t > far) far = t;
        }
        P.push(far);
      }
      return { b, f, P, x: f.x, y: f.y, t: -(0.12 + i * 0.12) };
    });
    this.orbs.sort((a, b) => b.y - a.y).forEach((o, i) => (o.t = -(0.02 + i * 0.1)));
    Sfx.bell(Sfx.note(0, 98), 0.2, 4.5, GLASS);
    Sfx.drone([98, 146.83, 220, 293.66], 0.022);
    Sfx.breath(3.4, 0.035, 700, 2400, 0.1);
    this.orbs.forEach((o, i) => {
      Sfx.bell(Sfx.note(5 + (i % 6), 262), 0.09, 2.6, GLASS, 0.12 + i * 0.14);
    });
    this.phrase.forEach((n, i) => Sfx.bell(Sfx.note(n + 8, 262), 0.03, 0.9, AIR, 1.4 + i * 0.13));
  }
  rel(dt) {
    for (const o of this.orbs) o.t += dt;
  }
  line() {
    const d = this.done[this.key],
      n = d ? d.ways.length : 1,
      t = this.spec.ways;
    if (!t || t < 0) return n > 1 ? `Divided ${n} different ways` : 'It divides more than one way';
    return t === 1 ? 'There was only one way' : n >= t ? `Every way found: ${t}` : `Ways found: ${n} of ${t}`;
  }
  /* straight through the film at the point where both bubbles have the most room */
  gesture(m) {
    const g = this.sim.g,
      a = g[m[0]],
      b = g[m[1]],
      N = this.foam.nd,
      sc = (x, y, t) => [this.cx + x * this.S, this.cy + y * this.S, t];
    let best = null,
      bv = -1;
    for (const s of this.foam.sg) {
      if (s.R < 0) continue;
      const l = g[s.L],
        r = g[s.R];
      if (!((l === a && r === b) || (l === b && r === a))) continue;
      const p = N[s.a],
        q = N[s.b],
        x = (p.x + q.x) / 2,
        y = (p.y + q.y) / 2,
        L = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      let nx = (q.y - p.y) / L,
        ny = -(q.x - p.x) / L;
      if (this.foam.hit(x + nx * 3, y + ny * 3) !== b) {
        nx = -nx;
        ny = -ny;
      }
      let i = 6,
        o = 6;
      while (i < 32 && this.foam.hit(x + nx * (i + 5), y + ny * (i + 5)) === b) i += 3;
      while (o < 32 && this.foam.hit(x - nx * (o + 5), y - ny * (o + 5)) === a) o += 3;
      const v = Math.min(i, o);
      if (v > bv) {
        bv = v;
        best = [x, y, nx, ny, i, o];
      }
    }
    if (!best)
      return [
        [0, 0, 0],
        [0, 0, 0.1],
      ];
    const [x, y, nx, ny, i, o] = best;
    return [
      sc(x - nx * o, y - ny * o, 0),
      sc(x - nx * o, y - ny * o, 0.12),
      sc(x + nx * i, y + ny * i, 0.66),
      sc(x + nx * i, y + ny * i, 0.78),
    ];
  }
  paint(ctx) {
    const W = this.W,
      H = this.H,
      A = SheenArt,
      L = A.LIGHTS[this.light],
      T = this.time;
    if (!this.bg || this.bgL !== this.light) {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      A.back(c.getContext('2d'), W, H, L);
      this.bg = c;
      this.bgL = this.light;
    }
    ctx.drawImage(this.bg, 0, 0, W, H);
    if (this.state === 'keep' || this.state === 'release') {
      this.float(ctx, L);
      return;
    }
    this.goal(ctx, L);
    this.odd = !this.odd;
    if (this.odd || !this.drawn) {
      this.film(L, T);
      this.drawn = true;
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.beginPath();
    for (const P of this.lp.values())
      for (const o of P) {
        o.forEach((q, i) => {
          const n = this.foam.nd[q],
            x = this.cx + n.x * this.S,
            y = this.cy + n.y * this.S;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.closePath();
      }
    ctx.clip();
    ctx.drawImage(this.oc, 0, this.my, this.mw * this.q, this.mh * this.q);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.scale(this.S, this.S);
    this.lines(ctx, L);
    for (const [g, f] of this.info) {
      const a = Math.sqrt((f.A || 900) / Math.PI);
      if (f.full >= 0) this.lit(ctx, g, f, L);
      this.window(ctx, g, L, a);
    }
    const lone = this.stuck ? new Set(this.sim.lonely()) : null;
    for (const m of this.mo) {
      const f = this.info.get(this.sim.g[m.c]),
        b = f && f.full >= 0 ? 1 : 0.86 + 0.14 * Math.sin(T * 2 + m.p * 3);
      SheenArt.pearl(ctx, m.x, m.y, f && f.full >= 0 ? 5.4 : 4.9, L, lone && lone.has(this.sim.g[m.c]) ? 0.45 : b);
    }
    if (this.fg && this.fg.in >= 0) {
      const g = this.sim.g[this.fg.in],
        f = this.info.get(g);
      if (f && f.full < 0) {
        this.slots(ctx, this.fg.x, this.fg.y - 50 / this.S, 15, this.sim.K, this.sim.v[g], L, 0.95, 2.7);
      }
    }
    if (this.fg) {
      const f = this.fg;
      ctx.strokeStyle = rgba(L.film, 0.3);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * 0.9, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
  /* the only instruction: an empty ring with as many places as a bubble must hold. It never changes, so it cannot be mistaken for progress */
  goal(ctx, L) {
    this.slots(ctx, this.W / 2, 54, 24, this.sim.K, 0, L, 1);
  }
  slots(ctx, x, y, R, K, n, L, a, pr = 5) {
    ctx.strokeStyle = rgba(L.glow, 0.45 * a);
    ctx.lineWidth = pr * 0.24;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < K; i++) {
      const t = -Math.PI / 2 + (i / K) * TAU,
        X = x + Math.cos(t) * R,
        Y = y + Math.sin(t) * R;
      ctx.fillStyle = i < n ? rgba(L.core, a) : rgba(L.bg1, 0.9 * a);
      ctx.beginPath();
      ctx.arc(X, Y, pr, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(L.glow, 0.95 * a);
      ctx.lineWidth = pr * 0.3;
      ctx.stroke();
    }
  }
  film(L, T) {
    const g = this.mx,
      w = this.mw,
      h = this.mh,
      s = this.S / this.q,
      N = this.foam.nd,
      ox = this.cx / this.q,
      oy = (this.cy - this.my) / this.q;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.setTransform(s, 0, 0, s, ox, oy);
    const ids = [];
    let id = 1;
    for (const [k, P] of this.lp) {
      ids[id] = k;
      g.fillStyle = `rgb(${id * 8 + 4},0,0)`;
      g.beginPath();
      for (const o of P) {
        o.forEach((q, i) => (i ? g.lineTo(N[q].x, N[q].y) : g.moveTo(N[q].x, N[q].y)));
        g.closePath();
      }
      g.fill('evenodd');
      g.strokeStyle = g.fillStyle;
      g.lineWidth = 3;
      g.lineJoin = 'bevel';
      g.stroke();
      id++;
    }
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'butt';
    g.lineJoin = 'bevel';
    g.beginPath();
    this.foam.trace(g);
    for (const [lw, a] of [
      [32, 34],
      [18, 62],
      [7, 100],
    ]) {
      g.lineWidth = lw;
      g.strokeStyle = `rgb(0,0,${a})`;
      g.stroke();
    }
    const I = g.getImageData(0, 0, w, h).data,
      D = this.im.data,
      U = A3.lut,
      F = [];
    for (let i = 1; i < id; i++) {
      const f = this.info.get(ids[i]) || { x: 0, y: 0, A: 900, full: -1 };
      F[i] = [f.y * s + oy, 1 / (Math.sqrt((f.A || 900) / Math.PI) * s), this.off[ids[i]] || 0, f.full >= 0 ? f.full : 0, ids[i] * 23];
    }
    const Z = SWIRL,
      ox1 = (T * 1.6) | 0,
      oy1 = (T * 2.3) | 0,
      ox2 = (1e4 - T * 2.1) | 0,
      oy2 = (T * 1.2) | 0,
      t0 = L.t0;
    let was = F[1];
    for (let y = 0, p = 0; y < h; y++)
      for (let x = 0; x < w; x++, p += 4) {
        const r = I[p],
          b = I[p + 2];
        if (r < 3 && b < 6) {
          D[p + 3] = 0;
          continue;
        }
        const f = ((r & 7) === 4 && (I[p - 4] === r || I[p + 4] === r) && F[r >> 3]) || was;
        was = f;
        const e = b / 196,
          v = Math.max(-1.2, Math.min(1.2, (y - f[0]) * f[1])),
          sw = Z[(((y + oy1) & 127) << 7) | ((x + ox1 + f[4]) & 127)] + Z[(((y * 2 + oy2) & 127) << 7) | ((x + ox2 - f[4]) & 127)],
          d = (t0 + f[2] + v * 150 + sw * 130) * (1.08 - 0.5 * e),
          i = (Math.max(0, Math.min(1023, (d / 1500) * 1024)) | 0) * 3,
          a = r < 12 ? 0.94 * e * e : 0.1 + 0.08 * f[3] + (0.78 + 0.16 * f[3]) * e * e;
        D[p] = U[i];
        D[p + 1] = U[i + 1];
        D[p + 2] = U[i + 2];
        D[p + 3] = 255 * Math.min(1, a);
      }
    this.ox.putImageData(this.im, 0, 0);
  }
  lines(ctx, L) {
    const N = this.foam.nd,
      g = this.sim.g;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    this.foam.trace(ctx);
    ctx.strokeStyle = rgba(L.film, 0.13);
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.strokeStyle = rgba(L.film, 0.9);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = rgba(L.film, 0.8);
    for (const n of N)
      if (n.d > 2) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, 2, 0, TAU);
        ctx.fill();
      }
    /* gold films never break: thick, twisted, unmistakable without colour */
    if (this.goldS.size) {
      ctx.beginPath();
      const dots = [];
      for (const s of this.foam.sg)
        if (s.R >= 0 && this.goldS.has(s.L * 99 + s.R)) {
          ctx.moveTo(N[s.a].x, N[s.a].y);
          ctx.lineTo(N[s.b].x, N[s.b].y);
          dots.push([(N[s.a].x + N[s.b].x) / 2, (N[s.a].y + N[s.b].y) / 2]);
        }
      ctx.strokeStyle = '#7d5a26';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = '#f0c67a';
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.fillStyle = '#fff3d4';
      for (const d of dots) {
        ctx.beginPath();
        ctx.arc(d[0], d[1], 1.7, 0, TAU);
        ctx.fill();
      }
    }
    /* the film under the thumb brightens as it stretches */
    const f = this.fg;
    if (f && f.near !== null && f.near !== undefined && f.in >= 0 && this.sim.can(g[f.in], g[f.near])) {
      ctx.beginPath();
      for (const s of this.foam.sg)
        if (
          s.R >= 0 &&
          ((this.foam.g[s.L] === f.in && this.foam.g[s.R] === f.near) || (this.foam.g[s.L] === f.near && this.foam.g[s.R] === f.in))
        ) {
          ctx.moveTo(N[s.a].x, N[s.a].y);
          ctx.lineTo(N[s.b].x, N[s.b].y);
        }
      ctx.strokeStyle = rgba(L.core, clamp(0.3 + (f.pull - 1) * 4, 0, 1));
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (const d of this.dead) {
      const k = d.t / 0.16,
        q = k * 100;
      if (k < 1) {
        ctx.beginPath();
        for (const s of d.s)
          if (Math.hypot(s[0] - d.x, s[1] - d.y) > q) {
            ctx.moveTo(s[0], s[1]);
            ctx.lineTo(s[2], s[3]);
          }
        ctx.strokeStyle = rgba(L.film, 0.9 * (1 - k));
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      const z = d.t / 0.45,
        r = seeded(Math.round(d.x * 10) + 3);
      ctx.fillStyle = rgba(L.film, 0.8 * (1 - z));
      for (let i = 0; i < 9; i++) {
        const s = d.s[r.int(0, d.s.length)],
          a = r(TAU),
          e = Ease.outQuad(z) * r(5, 17);
        ctx.beginPath();
        ctx.arc(s[0] + Math.cos(a) * e, s[1] + Math.sin(a) * e + z * z * 9, r(0.5, 1.3), 0, TAU);
        ctx.fill();
      }
    }
  }
  lit(ctx, g, f, L) {
    const P = this.lp.get(g),
      N = this.foam.nd,
      R = Math.min(f.r * 0.56, 22),
      k = f.full;
    if (P) {
      ctx.beginPath();
      for (const o of P) {
        o.forEach((q, i) => (i ? ctx.lineTo(N[q].x, N[q].y) : ctx.moveTo(N[q].x, N[q].y)));
        ctx.closePath();
      }
      const q = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 2.1);
      q.addColorStop(0, rgba(L.glow, 0.34 * k));
      q.addColorStop(0.5, rgba(L.glow, 0.15 * k));
      q.addColorStop(1, rgba(L.glow, 0.07 * k));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = q;
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.strokeStyle = rgba(L.glow, 0.85 * k);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(f.x, f.y, R, 0, TAU);
    ctx.stroke();
  }
  /* the window's reflection: one soft bar near the upper left wall, always inside the bubble */
  window(ctx, g, L, a) {
    const f = this.info.get(g);
    if (!f) return;
    const r = Math.max(8, f.r * 0.8),
      c = -2.3;
    ctx.lineCap = 'round';
    for (const [w, e, al] of [
      [0.2, 0.42, 0.08],
      [0.11, 0.38, 0.16],
      [0.05, 0.3, 0.5],
    ]) {
      ctx.strokeStyle = rgba(L.pane, al);
      ctx.lineWidth = Math.max(0.8, r * w);
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, c - e, c + e);
      ctx.stroke();
    }
  }
  float(ctx, L) {
    const W = this.W,
      H = this.H,
      k = Math.min(W * 0.47, H * 0.36),
      T = this.time,
      end = this.state === 'keep';
    if (!this.orbs) this.letGo2();
    const r = seeded(this.fin.length * 7 + 3),
      sh = end ? 1 : clamp(this.stateT / 2.5, 0, 1);
    for (let i = 0; i < 46; i++) {
      const q = r() ** 3;
      ctx.globalAlpha = (0.05 + 0.2 * r()) * sh;
      ctx.strokeStyle = L.film;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(r() * W, (((r() * H - T * (3 + q * 9)) % H) + H) % H, W * (0.003 + q * 0.018), 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const o of this.orbs) {
      const D = Quiet.matches ? 0.9 : 1.9,
        q = end ? 1 : clamp(o.t / D, 0, 1),
        e = q < 1 ? 1 - Math.pow(1 - q, 3) : 1,
        b = o.b,
        X = lerp(this.cx + o.x * this.S, W / 2 + b.x * k, e),
        bob = Quiet.matches ? 0 : Math.sin(T * 0.8 + b.s) * 3 * Math.max(0, Math.min(1, (o.t - 1) / 2) || (end ? 1 : 0)),
        Y = lerp(this.cy + o.y * this.S, H * 0.5 + b.y * k, e) + bob,
        R = b.r * k,
        M = o.P.length,
        wob = end ? 0 : Math.sin(o.t * 11) * Math.exp(-Math.max(0, o.t) * 2.6) * 0.07;
      ctx.beginPath();
      for (let i = 0; i <= M; i++) {
        const a = ((i % M) / M) * TAU,
          z = lerp(o.P[i % M] * this.S * (o.t > 0 || end ? 0.99 : 1), R * (1 + wob * Math.cos(2 * a + b.s)), e);
        i ? ctx.lineTo(X + Math.cos(a) * z, Y + Math.sin(a) * z) : ctx.moveTo(X + Math.cos(a) * z, Y + Math.sin(a) * z);
      }
      ctx.closePath();
      const m = clamp((e - 0.25) / 0.6, 0, 1);
      if (m < 1) {
        ctx.fillStyle = rgba(L.film, 0.06 * (1 - m));
        ctx.fill();
        ctx.strokeStyle = rgba(L.film, 0.75 * (1 - m) + 0.1);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      if (m > 0) {
        ctx.save();
        ctx.translate(X, Y);
        ctx.scale(1 + wob, 1 - wob);
        SheenArt.bubble(ctx, 0, 0, R, b.s, L, m);
        ctx.restore();
      }
      SheenArt.crown(
        ctx,
        X,
        Y,
        lerp(Math.min(o.f.r * 0.56, 22) * this.S, R * 0.42, e),
        this.sim.K,
        o.f.turn + (this.stateT + (end ? this.releaseT : 0)) * 0.12,
        L,
        1,
        lerp(5.4 * this.S, Math.max(3, k * 0.026), e),
      );
    }
  }
  letGo2() {
    this.fin = this.shape();
    this.orbs = this.fin.map((b) => ({ b, f: { r: 20, turn: 0 }, P: new Array(72).fill(20), x: 0, y: 0, t: 9 }));
  }
  relight() {
    this.bg = null;
  }
}
/* slow colour drift: one seamless noise tile, read twice at different speeds */
const SWIRL = (() => {
  const Z = new Float32Array(16384),
    q = TAU / 128;
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const a = Math.sin(x * q * 2 + 1.4 * Math.sin(y * q * 2 + 0.6));
      Z[(y << 7) | x] = 0.5 * Math.sin(y * q * 3 + a * 1.3 + 1.1 * Math.sin(x * q + 2));
    }
  return Z;
})();
const A3 = SheenArt,
  A2 = (ctx, x, y, L) => SheenArt.pearl(ctx, x, y, 4, L, 1),
  AIR = [
    [1, 1, 1],
    [2, 0.12, 0.5],
  ],
  GLASS = [
    [1, 1, 1],
    [2.32, 0.16, 0.6],
    [4.25, 0.06, 0.35],
  ];
