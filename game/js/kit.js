'use strict';
/* What the three calm games share on top of core.js. From the Smash lab's kit: seeded(), the Show base class and its thumb.
   Rebuilt for calm: undo is free and endless, every move is saved, there is no losing, and finishing leaves a picture instead of a score card. */

/* seeded random, so a board is the same every time and a bot run can be repeated */
function seeded(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const f = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 5; i++) f();
  const r = (a = 1, b) => (b === undefined ? f() * a : a + f() * (b - a));
  r.int = (a, b) => Math.floor(r(a, b));
  r.pick = (arr) => arr[Math.floor(f() * arr.length)];
  r.shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(f() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  return r;
}

/* the four experiments. Each switch changes one thing in all three games */
const Prefs = Object.assign({ sign: true, early: false, snap: false, long: false }, Store.get('prefs', {}));
function setPref(k, v) {
  Prefs[k] = v;
  Store.set('prefs', Prefs);
  if (k === 'snap') Sfx.snap = v;
}
Sfx.snap = Prefs.snap;
/* can this position still be finished? true, false, or null when it would take too long to know */
function canFinish(sim, cap = 3000) {
  const seen = new Set();
  let n = 0;
  const go = (s) => {
    if (s.solved()) return true;
    if (++n > cap) return null;
    const k = s.key();
    if (seen.has(k)) return false;
    seen.add(k);
    let u = false;
    for (const m of s.moves()) {
      const t = s.copy();
      t.apply(m);
      const r = go(t);
      if (r) return true;
      if (r === null) {
        u = true;
        if (n > cap) return null;
      }
    }
    return u ? null : false;
  };
  return go(sim);
}
const Quiet = (() => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)');
  } catch (e) {
    return { matches: false };
  }
})();
const today = () => {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
};

/* hidden play log: one line per sitting with a board. Triple-tap a game's name to read and copy it */
const Log = {
  list: Store.get('log', []),
  cur: null,
  open(g, key, asked) {
    this.shut('left');
    this.cur = {
      g,
      b: key,
      at: new Date().toISOString().slice(0, 19),
      t0: performance.now(),
      first: null,
      solve: null,
      moves: 0,
      undos: 0,
      refused: 0,
      drag: 0,
      tap: 0,
      end: null,
      asked,
      sign: Prefs.sign,
      early: Prefs.early,
      snap: Prefs.snap,
      long: Prefs.long,
    };
  },
  move(how) {
    const c = this.cur;
    if (!c) return;
    c.moves++;
    if (c.first === null) c.first = Math.round(performance.now() - c.t0);
    if (how) c[how]++;
  },
  mark(k) {
    if (this.cur) this.cur[k]++;
  },
  solved() {
    const c = this.cur;
    if (c && c.solve === null) c.solve = Math.round(performance.now() - c.t0);
  },
  shut(how) {
    const c = this.cur;
    if (!c) return;
    this.cur = null;
    c.end = c.solve !== null ? 'solved' : how;
    c.secs = Math.round((performance.now() - c.t0) / 1000);
    delete c.t0;
    if (c.moves || c.secs > 3) {
      this.list.push(c);
      if (this.list.length > 400) this.list.shift();
      Store.set('log', this.list);
    }
  },
  text() {
    return JSON.stringify({
      lab: 'calm-1',
      screen: [innerWidth, innerHeight, window.devicePixelRatio],
      ua: navigator.userAgent,
      boards: this.list.concat(this.cur ? [Object.assign({}, this.cur, { t0: undefined, end: 'open' })] : []),
    });
  },
};

/* ---------- the base class every game view extends ----------
   A game supplies: sim (rules, no drawing), setup(), sync(), press/drag/release, paint(ctx), gesture(move), keepData(), releaseT, noteLine() */
class Show {
  constructor(def, opts) {
    this.def = def;
    this.id = def.id;
    this.auto = !!opts.auto;
    this.clean = !!opts.clean || this.auto;
    this.light = Store.get(this.id + '.light', def.lights[0]);
    this.done = Store.get(this.id + '.done', {});
    this.W = 360;
    this.H = 640;
    this.btns = [];
    this.time = 0;
    this.state = 'play';
    this.stateT = 0;
    this.idle = 0;
    this.hist = [];
    this.phrase = [];
    this.glowU = 0;
    this.kept = null;
    this.taps = 0;
  }
  resize(W, H) {
    this.W = W;
    this.H = H;
    this.kept = null;
    if (this.spec) this.layout();
  }
  /* boards: p0..pN are the path, d20261222 is a day, e5 is the fifth endless board, b7 a bonus board */
  specOf(key) {
    const k = key[0],
      n = +key.slice(1);
    if (k === 'p') return this.def.levels[n % this.def.levels.length];
    return this.def.make(k, n);
  }
  start(key, asked = 'menu') {
    const now = Store.get(this.id + '.now', null);
    let hist = [];
    if (!key) {
      if (this.auto) key = 'p' + this.def.hero;
      else if (now && !now.over) {
        key = now.key;
        hist = now.hist;
        asked = 'resume';
      } else key = now ? this.after(now.key) : 'p0';
    }
    this.q2 = [];
    this.key = key;
    this.spec = this.specOf(key);
    this.sim = new this.def.Sim(this.spec);
    this.hist = [];
    this.phrase = [];
    this.state = 'play';
    this.stateT = 0;
    this.idle = 0;
    this.kept = null;
    this.stuck = false;
    this.gest = null;
    this.wait = 0.9;
    this.asked = asked;
    this.layout();
    this.setup();
    for (const m of hist) {
      if (!this.sim.legal(m)) break;
      this.sim.apply(m);
      this.hist.push(m);
      this.phrase.push(this.sim.note);
    }
    this.sync(true);
    this.stuck = this.hist.length > 0 && this.sim.stuck();
    if (!this.auto) {
      Log.open(this.id, key, asked);
      this.save();
    }
  }
  after(key) {
    const k = key[0],
      n = +key.slice(1);
    if (k === 'p') return n + 1 < this.def.levels.length ? 'p' + (n + 1) : 'e1';
    if (k === 'd') return this.nextPath();
    return k + (n + 1);
  }
  nextPath() {
    for (let i = 0; i < this.def.levels.length; i++) if (!this.done['p' + i]) return 'p' + i;
    return 'e' + (Store.get(this.id + '.far', 0) + 1);
  }
  save(over = false) {
    if (!this.auto) Store.set(this.id + '.now', { key: this.key, hist: this.hist, over });
  }
  restart() {
    if (this.state === 'play' && this.hist.length) {
      while (this.hist.length) {
        this.hist.pop();
        this.phrase.pop();
      }
      this.rebuild();
    } else if (this.state !== 'play') this.start(this.key, 'again');
  }
  rebuild() {
    this.sim = new this.def.Sim(this.spec);
    for (const m of this.hist) this.sim.apply(m);
    this.stuck = false;
    this.sync(false);
    this.save();
  }
  undo() {
    if (this.state !== 'play' || !this.hist.length) return;
    this.hist.pop();
    this.phrase.pop();
    Log.mark('undos');
    this.idle = 0;
    this.rebuild();
    this.def.tick(0.5);
    buzz(6);
  }
  /* every game calls this once per move, the moment the thumb lets go */
  commit(m, how) {
    this.sim.apply(m);
    this.hist.push(m);
    this.phrase.push(this.sim.note);
    this.idle = 0;
    if (!this.auto) Log.move(how);
    this.save();
    if (this.sim.solved()) {
      this.over = true;
      if (!this.auto) {
        Log.solved();
        this.record();
      }
    } else {
      this.stuck = this.sim.stuck();
      if (!this.stuck && Prefs.early && !this.auto)
        this.later(0.4, () => {
          if (canFinish(this.sim) === false) this.stuck = true;
        });
    }
  }
  record() {
    const d = this.done[this.key] || { ways: [] },
      w = this.sim.way();
    d.fresh = !d.ways.includes(w);
    if (d.fresh) d.ways.push(w);
    d.keep = this.keepData();
    d.best = this.sim.merit ? Math.max(d.best || 0, this.sim.merit()) : 0;
    this.done[this.key] = d;
    Store.set(this.id + '.done', this.done);
    if (this.key[0] === 'e') Store.set(this.id + '.far', Math.max(Store.get(this.id + '.far', 0), +this.key.slice(1)));
    this.save(true);
  }
  /* the board is finished and has come to rest: hold still, then let go */
  hush() {
    if (this.state !== 'play') return;
    this.state = 'hush';
    this.stateT = 0;
    Sfx.hushDrone(0.5);
  }
  /* delayed events run on the game's clock, so they pause with it */
  later(t, fn) {
    (this.q2 = this.q2 || []).push([this.time + t, fn, this.key + this.asked]);
  }
  update(dt) {
    this.time += dt;
    if (this.q2 && this.q2.length) {
      const now = this.q2.filter((e) => e[0] <= this.time);
      if (now.length) {
        this.q2 = this.q2.filter((e) => e[0] > this.time);
        for (const e of now) e[1]();
      }
    }
    this.stateT += dt;
    this.idle += dt;
    if (this.state === 'hush' && this.stateT > (Quiet.matches ? 0.3 : 0.45)) {
      this.state = 'release';
      this.stateT = 0;
      this.over = false;
      this.letGo();
      buzz([12, 60, 18]);
    }
    if (this.state === 'release' && this.stateT > this.releaseT) {
      this.state = 'keep';
      this.stateT = 0;
    }
    this.glowU += ((this.stuck && Prefs.sign ? 1 : 0) - this.glowU) * Math.min(1, dt * 2.5);
    if (this.auto) this.bot(dt);
    this.tick(dt);
    if (this.state === 'play' && this.over && this.settled()) this.hush();
  }
  /* film mode: play the stored answer through the same press, drag and release a thumb would use */
  bot(dt) {
    if (this.state === 'keep' && this.stateT > 2.4) {
      this.start(this.key[0] === 'p' ? 'p' + ((+this.key.slice(1) + 1) % this.def.levels.length) : this.after(this.key));
      return;
    }
    if (this.state !== 'play' || this.over) {
      if (this.gest) {
        this.gest = null;
        this.release();
      }
      return;
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    if (!this.gest) {
      const m = this.spec.sol[this.hist.length];
      if (!m) return;
      this.gest = { p: this.gesture(m), t: 0, on: false };
    }
    const g = this.gest,
      P = g.p;
    g.t += dt;
    const end = P[P.length - 1][2];
    let i = 0;
    while (i < P.length - 2 && P[i + 1][2] < g.t) i++;
    const a = P[i],
      b = P[i + 1],
      q = Ease.inOut(clamp((g.t - a[2]) / Math.max(0.01, b[2] - a[2]), 0, 1)),
      x = lerp(a[0], b[0], q),
      y = lerp(a[1], b[1], q);
    g.x = x;
    g.y = y;
    if (!g.on) {
      g.on = true;
      this.press(P[0][0], P[0][1]);
    } else this.drag(x, y);
    if (g.t >= end) {
      const n = this.hist.length;
      this.release();
      this.gest = null;
      this.wait = this.hist.length > n ? this.pace || 0.75 : 0.4;
    }
  }
  /* first boards show the next stroke with a ghost thumb after a short wait, and never insist */
  hint(ctx) {
    if (
      this.clean ||
      this.state !== 'play' ||
      this.over ||
      this.key[0] !== 'p' ||
      +this.key.slice(1) > 1 ||
      this.idle < (this.hist.length ? 3.2 : 1.1) ||
      this.holding
    )
      return;
    const s = this.spec.sol,
      n = this.hist.length;
    if (this.hist.some((m, i) => String(m) !== String(s[i])) || !s[n]) return;
    const P = this.gesture(s[n]),
      end = P[P.length - 1][2],
      t = (this.idle * 0.8) % (end + 1.1),
      k = Math.min(1, t * 4) * (1 - clamp((t - end) / 0.5, 0, 1));
    if (t > end + 0.5) return;
    let i = 0;
    while (i < P.length - 2 && P[i + 1][2] < t) i++;
    const a = P[i],
      b = P[i + 1],
      q = Ease.inOut(clamp((t - a[2]) / Math.max(0.01, b[2] - a[2]), 0, 1));
    this.hand(ctx, lerp(a[0], b[0], q), lerp(a[1], b[1], q), t < end, 0.85 * k);
  }
  down(x, y) {
    const id = UI.hit(this.btns, x, y);
    if (id) {
      this.button(id);
      return;
    }
    if (this.auto) return;
    this.idle = 0;
    if (this.state === 'keep') return;
    if (this.state === 'release') {
      if (this.stateT > 1.2 && this.hist.length) this.stateT = Math.max(this.stateT, this.releaseT);
      return;
    }
    if (this.state === 'play' && !this.over) {
      this.holding = true;
      this.press(x, y);
    }
  }
  move(x, y) {
    if (this.auto || !this.holding) return;
    this.idle = 0;
    this.drag(x, y);
  }
  up() {
    if (this.auto || !this.holding) return;
    this.holding = false;
    this.idle = 0;
    this.release();
  }
  button(id) {
    Sfx.unlock();
    if (id === 'undo') this.undo();
    else if (id === 'next') this.start(this.after(this.key), 'next');
    else if (id === 'again') this.start(this.key, 'again');
    else if (id === 'pic' && this.onPicture) this.onPicture(this.done[this.key] ? this.done[this.key].keep : this.keepData());
  }
  press() {}
  drag() {}
  release() {}
  settled() {
    return true;
  }
  letGo() {}
  dispose() {
    this.save(this.state !== 'play');
    Log.shut('left');
    Sfx.hushDrone(0.4);
  }
  draw(ctx) {
    this.btns.length = 0;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this.paint(ctx);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this.hint(ctx);
    if (this.auto && this.gest) this.hand(ctx, this.gest.x, this.gest.y, true, 0.9);
    if (this.clean) return;
    this.bottom(ctx);
  }
  /* one quiet control while playing: undo, under the thumb. It warms when no move is left */
  bottom(ctx) {
    const W = this.W,
      H = this.H,
      A = this.def.art.LIGHTS[this.light],
      ink = A.ui || A.ink;
    if (this.state === 'play') {
      const x = this.def.undoX ? this.def.undoX(this) : W / 2,
        y = H - 46,
        r = 25,
        n = this.hist.length,
        a = n ? 0.82 : 0.24,
        g = this.glowU * (0.7 + 0.3 * Math.sin(this.time * 2.2));
      if (g > 0.02) {
        const q = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.6);
        q.addColorStop(0, rgba(ink, 0.5 * g));
        q.addColorStop(1, rgba(ink, 0));
        ctx.fillStyle = q;
        ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
      }
      ctx.fillStyle = rgba(this.def.plate, 0.34);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = a;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.arc(x + 0.5, y + 1.5, 8.5, -Math.PI * 0.86, Math.PI * 0.62);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 8.6, y - 9.5);
      ctx.lineTo(x - 8, y - 2.6);
      ctx.lineTo(x - 1.2, y - 3.4);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (n) this.btns.push({ id: 'undo', x: x - 30, y: y - 30, w: 60, h: 60 });
    } else if (this.state === 'keep') {
      const t = Ease.outCubic(clamp((this.stateT - 0.35) / 0.8, 0, 1));
      if (t <= 0) return;
      ctx.globalAlpha = t;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ink;
      ctx.font = font(19, 400);
      ctx.fillText(this.line(), W / 2, H - 128);
      const w = Math.min(W - 44, 330),
        x = (W - w) / 2,
        y = H - 98,
        o = { bg: rgba(ink, 0.94), fg: this.def.plate, size: 19 },
        q = { bg: rgba(this.def.plate, 0.45), fg: ink, size: 17 },
        s = (w - 16) / 3;
      UI.button(ctx, this.btns, 'again', 'Again', x, y, s, 52, q);
      UI.button(ctx, this.btns, 'next', 'Next', x + s + 8, y, s, 52, o);
      UI.button(ctx, this.btns, 'pic', 'Picture', x + (s + 8) * 2, y, s, 52, q);
      ctx.globalAlpha = 1;
    }
  }
  line() {
    return '';
  }
  /* a thumb, for the wordless hint and for self-play recordings */
  hand(ctx, x, y, down, a = 1) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    const s = down ? 0.92 : 1.06;
    ctx.scale(s, s);
    if (down) {
      ctx.fillStyle = 'rgba(255,255,255,0.26)';
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, TAU);
      ctx.fill();
    }
    ctx.rotate(-0.35);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    rr(ctx, -9, -8, 25, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    rr(ctx, -12, -12, 24, 62, 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    rr(ctx, -7, -8, 14, 15, 7);
    ctx.fill();
    ctx.restore();
  }
}
