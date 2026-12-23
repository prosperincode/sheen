'use strict';
/* Shared toolkit, carried over from the Smash lab: maths, synth audio, storage, canvas buttons.
   Changed for calm games: the save prefix, a reverb bus, bell() and breath(), a beat clock for the snap experiment.
   Removed: screen shake, flashes, confetti and the dark end panel. */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const rndi = (a, b) => Math.floor(rnd(a, b));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const Ease = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outBack: (t) => {
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  },
};

let FONT = 'system-ui, sans-serif'; /* each game sets its own bundled face */
const font = (px, w = 400) => `${w} ${Math.round(px)}px ${FONT}`;

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(hex, a) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
/* f > 0 lightens toward white, f < 0 darkens toward black */
function tint(hex, f) {
  const [r, g, b] = hexRgb(hex);
  const t = f > 0 ? 255 : 0;
  const k = Math.abs(f);
  return `rgb(${Math.round(lerp(r, t, k))},${Math.round(lerp(g, t, k))},${Math.round(lerp(b, t, k))})`;
}

const Store = {
  get(k, d) {
    try {
      const v = localStorage.getItem('calm.' + k);
      return v === null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('calm.' + k, JSON.stringify(v));
    } catch (e) {
      /* storage unavailable */
    }
  },
};

/* ---------- audio: everything is synthesised, no files ---------- */
const Sfx = (() => {
  let ac = null,
    master = null,
    wet = null,
    noiseBuf = null,
    muted = Store.get('muted', false);
  function ensure() {
    if (muted) return false;
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ac = new AC();
        master = ac.createGain();
        master.gain.value = 0.5;
        master.connect(ac.destination);
        const len = Math.round(ac.sampleRate * 2.4),
          ir = ac.createBuffer(2, len, ac.sampleRate);
        for (let c = 0; c < 2; c++) {
          const q = ir.getChannelData(c);
          for (let i = 0; i < len; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
        }
        const conv = ac.createConvolver();
        conv.buffer = ir;
        wet = ac.createGain();
        wet.gain.value = 0.5;
        wet.connect(conv);
        conv.connect(master);
        noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
      return true;
    } catch (e) {
      return false;
    }
  }
  function tone(freq, dur = 0.12, type = 'sine', vol = 0.25, slide = 0, delay = 0) {
    if (!ensure()) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }
  function noise(dur = 0.1, vol = 0.15, freq = 1500, q = 1, delay = 0) {
    if (!ensure()) return;
    const t = ac.currentTime + delay;
    const s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = noiseBuf;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(master);
    s.start(t, Math.random() * 0.3, dur + 0.02);
  }
  const SCALE = [0, 2, 4, 7, 9];
  /* pentatonic step -> frequency, so any run of notes sounds musical */
  function note(step, base = 262) {
    const oct = Math.floor(step / 5),
      i = ((step % 5) + 5) % 5;
    return base * Math.pow(2, oct + SCALE[i] / 12);
  }
  function chord(steps, base = 262, dur = 0.5, vol = 0.14, gap = 0.07) {
    steps.forEach((s, i) => tone(note(s, base), dur, 'triangle', vol, 0, i * gap));
  }
  /* a struck thing: sine partials that die away faster the higher they are. parts = [[ratio, level, life], ...] */
  function bell(
    freq,
    vol = 0.2,
    dur = 1,
    parts = [
      [1, 1, 1],
      [2.76, 0.3, 0.4],
    ],
    delay = 0,
  ) {
    if (!ensure()) return;
    const t = ac.currentTime + delay + (snap ? toBeat(delay) : 0);
    for (const [m, l, k] of parts) {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.frequency.value = freq * m;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * l), t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * k);
      o.connect(g);
      g.connect(master);
      g.connect(wet);
      o.start(t);
      o.stop(t + dur * k + 0.05);
    }
    Sfx.last = t - ac.currentTime;
  }
  /* moving air: filtered noise that swells and fades */
  function breath(dur, vol, f0, f1, delay = 0) {
    if (!ensure()) return;
    const t = ac.currentTime + delay,
      s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    f.type = 'bandpass';
    f.Q.value = 0.7;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.4);
    f.frequency.exponentialRampToValueAtTime(f0, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(master);
    g.connect(wet);
    s.start(t);
    s.stop(t + dur + 0.05);
  }
  /* a very quiet drone under everything: three sines that swell slowly, as in Dye */
  let bed = null;
  function drone(freqs, vol = 0.03) {
    if (!ensure()) return;
    hushDrone();
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(1, ac.currentTime + 4);
    g.connect(master);
    g.connect(wet);
    const n = [];
    freqs.forEach((f, i) => {
      const o = ac.createOscillator(),
        a = ac.createGain(),
        l = ac.createOscillator(),
        la = ac.createGain(),
        v = vol / (1 + i * 0.8);
      o.frequency.value = f;
      a.gain.value = v;
      l.frequency.value = 0.07 + i * 0.03;
      la.gain.value = v * 0.5;
      l.connect(la);
      la.connect(a.gain);
      o.connect(a);
      a.connect(g);
      o.start();
      l.start();
      n.push(o, l);
    });
    bed = { g, n };
  }
  function hushDrone(t = 0.6) {
    if (!bed) return;
    const b = bed;
    bed = null;
    try {
      b.g.gain.cancelScheduledValues(ac.currentTime);
      b.g.gain.setTargetAtTime(0.0001, ac.currentTime, t / 3);
      b.n.forEach((o) => o.stop(ac.currentTime + t * 2));
    } catch (e) {
      /* already stopped */
    }
  }
  /* experiment: notes can wait for the next sixteenth at 84 bpm */
  let snap = false;
  const STEP = 60 / 84 / 4;
  const toBeat = (d) => {
    const n = ac.currentTime + d;
    return Math.ceil(n / STEP - 1e-6) * STEP - n;
  };
  return {
    tone,
    noise,
    note,
    chord,
    unlock: ensure,
    bell,
    breath,
    drone,
    hushDrone,
    last: 0,
    get snap() {
      return snap;
    },
    set snap(v) {
      snap = !!v;
    },
    sleep(on) {
      try {
        if (ac) on ? ac.suspend() : ac.resume();
      } catch (e) {
        /* no audio */
      }
    },
    get muted() {
      return muted;
    },
    set muted(v) {
      muted = v;
      Store.set('muted', v);
      if (master) master.gain.value = v ? 0 : 0.5;
    },
  };
})();
/* one place for every vibration: the phone's haptics when wrapped as an app (see native.js), the browser's when not */
const buzz = (ms) => {
  try {
    if (window.NativeApp && window.NativeApp.buzz(ms)) return;
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch (e) {
    /* no haptics */
  }
};

/* ---------- canvas buttons ---------- */
const UI = {
  button(ctx, list, id, label, x, y, w, h, o = {}) {
    const bg = o.bg || '#ffffff',
      fg = o.fg || '#111';
    ctx.save();
    ctx.fillStyle = bg;
    rr(ctx, x, y, w, h, h / 2);
    ctx.fill();
    if (o.border) {
      ctx.strokeStyle = o.border;
      ctx.lineWidth = 2;
      rr(ctx, x + 1, y + 1, w - 2, h - 2, h / 2);
      ctx.stroke();
    }
    ctx.fillStyle = fg;
    ctx.font = font(o.size || 17, 600);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
    list.push({ id, x, y, w, h });
  },
  hit(list, x, y) {
    for (const b of list) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    return null;
  },
};

/* game.js calls registerGame({...}) */
const Games = [];
function registerGame(def) {
  Games.push(def);
}
