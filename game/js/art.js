'use strict';
/* ===================================================================== PICTURE (no rules) */
const SheenArt = (() => {
  const LIGHTS = {
    night: {
      bg0: '#2a2440',
      bg1: '#14142a',
      bg2: '#191222',
      glow: '#ffcf8a',
      core: '#fff4dc',
      film: '#dfe9ff',
      pane: '#cfe0ff',
      t0: 330,
      ink: '#efe9f6',
    },
    morning: {
      bg0: '#3a2230',
      bg1: '#1d1420',
      bg2: '#2a1a16',
      glow: '#bfe4ff',
      core: '#f3fbff',
      film: '#fff0de',
      pane: '#ffe2c0',
      t0: 520,
      ink: '#fbeee2',
    },
  };
  /* colour of a soap film against its optical thickness: the real order of the bands (silver, straw, rose, violet, blue, aqua,
     then the same again, paler) with the hues pulled into one tight palette, because the physical colours look like petrol */
  const N = 1024,
    SPAN = 1500,
    lut = new Uint8ClampedArray(N * 3);
  {
    const stops = [
      [0, '#10121c'],
      [130, '#aab4d2'],
      [215, '#fff3e2'],
      [290, '#ffd9a6'],
      [360, '#ffa793'],
      [425, '#ea86b8'],
      [490, '#a88bec'],
      [560, '#7fb2f4'],
      [650, '#9be8e6'],
      [740, '#e6f6dc'],
      [820, '#ffe0b8'],
      [900, '#ffb7ad'],
      [980, '#eba4cf'],
      [1070, '#b4b0f4'],
      [1170, '#a5e0ee'],
      [1290, '#f1f3e2'],
      [1400, '#fbd0c4'],
      [1500, '#d9b8e8'],
    ];
    let k = 0;
    for (let i = 0; i < N; i++) {
      const d = (i / N) * SPAN;
      while (d > stops[k + 1][0]) k++;
      const t = (d - stops[k][0]) / (stops[k + 1][0] - stops[k][0]),
        p = hexRgb(stops[k][1]),
        q = hexRgb(stops[k + 1][1]);
      for (let c = 0; c < 3; c++) lut[i * 3 + c] = lerp(p[c], q[c], t);
    }
  }
  const swirl = (x, y, t) => {
    const a = Math.sin(x * 1.7 + t * 0.21 + Math.sin(y * 2.3 - t * 0.17) * 1.4),
      b = Math.sin(y * 2.9 - t * 0.13 + a * 1.1 + Math.sin(x * 1.1 + t * 0.09) * 1.7);
    return a * 0.5 + b * 0.5;
  };
  function back(ctx, W, H, L) {
    let g = ctx.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, L.bg0);
    g.addColorStop(0.5, L.bg1);
    g.addColorStop(1, L.bg2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    g = ctx.createRadialGradient(W * 0.1, H * 0.02, 0, W * 0.1, H * 0.02, H * 0.7);
    g.addColorStop(0, rgba(L.pane, 0.26));
    g.addColorStop(0.5, rgba(L.pane, 0.07));
    g.addColorStop(1, rgba(L.pane, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    g = ctx.createRadialGradient(W * 0.8, H * 0.95, 0, W * 0.8, H * 0.95, H * 0.5);
    g.addColorStop(0, rgba(L.glow, 0.12));
    g.addColorStop(1, rgba(L.glow, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  /* one tall window, bent round the bubble: bright at the upper left, and its faint upside-down twin */
  function panes(ctx, x, y, r, L, a = 1) {
    ctx.lineCap = 'round';
    for (const [s, k] of [
      [0, 1],
      [Math.PI, 0.3],
    ]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.72 + s);
      for (const [q, w, al] of [
        [0.13, 0.3, 0.1],
        [0.075, 0.27, 0.2],
        [0.035, 0.22, 0.62],
      ]) {
        ctx.strokeStyle = rgba(L.pane, al * a * k);
        ctx.lineWidth = r * q;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.8, -Math.PI / 2 - w, -Math.PI / 2 + w);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  let dot = {};
  function pearl(ctx, x, y, r, L, a = 1, kind = 0) {
    const k = L.glow + kind;
    if (!dot[k]) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d'),
        q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      q.addColorStop(0, rgba(L.glow, 0.95));
      q.addColorStop(0.16, rgba(L.glow, 0.55));
      q.addColorStop(0.45, rgba(L.glow, 0.13));
      q.addColorStop(1, rgba(L.glow, 0));
      g.fillStyle = q;
      g.fillRect(0, 0, 128, 128);
      dot[k] = c;
    }
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(dot[k], x - r * 4, y - r * 4, r * 8, r * 8);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = L.core;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  /* one free bubble, computed per pixel once and kept */
  const orbs = new Map();
  function orb(seed, L, size = 220) {
    const key = seed + L.film + size;
    if (orbs.has(key)) return orbs.get(key);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d'),
      im = g.createImageData(size, size),
      D = im.data,
      h = size / 2,
      off = (seed * 97) % 260;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5 - h) / (h - 1),
          v = (y + 0.5 - h) / (h - 1),
          rr2 = u * u + v * v;
        if (rr2 > 1.03) continue;
        const q = Math.min(1, rr2),
          cz = Math.sqrt(1 - q * 0.93),
          s = swirl(u * 1.5 + seed, v * 1.9, seed * 3),
          d = (L.t0 + off + v * 230 + s * 120) * (0.5 + 0.55 * cz),
          i = (Math.max(0, Math.min(N - 1, (d / SPAN) * N)) | 0) * 3;
        const edge = Math.pow(q, 3.2),
          I = 0.07 + 0.2 * q * q + 0.8 * edge,
          aa = Math.min(1, ((1.0 - Math.sqrt(rr2)) * (h - 1)) / 1.4 + 0.5),
          p = (y * size + x) * 4;
        D[p] = lut[i];
        D[p + 1] = lut[i + 1];
        D[p + 2] = lut[i + 2];
        D[p + 3] = 255 * Math.max(0, Math.min(1, I)) * Math.max(0, aa);
      }
    g.putImageData(im, 0, 0);
    orbs.set(key, c);
    if (orbs.size > 60) orbs.delete(orbs.keys().next().value);
    return c;
  }
  function bubble(ctx, x, y, r, seed, L, a = 1) {
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(orb(seed, L), x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = rgba(L.film, 0.55);
    ctx.lineWidth = Math.max(0.7, r * 0.012);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.992, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
    panes(ctx, x, y, r, L, a);
  }
  /* K lights standing in a ring: how a full bubble is told apart without colour */
  function crown(ctx, x, y, R, K, turn, L, a = 1, pr = 4.4) {
    ctx.strokeStyle = rgba(L.glow, 0.42 * a);
    ctx.lineWidth = Math.max(0.8, pr * 0.22);
    ctx.beginPath();
    ctx.arc(x, y, R, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < K; i++) {
      const t = turn + (i / K) * TAU;
      pearl(ctx, x + Math.cos(t) * R, y + Math.sin(t) * R, pr, L, a);
    }
  }
  /* the keepsake: this player's own set of bubbles, let go. b = [{x, y, r, s}] in units of the raft's half-width */
  function keep(ctx, W, H, d) {
    const L = LIGHTS[d.light || 'night'],
      k = Math.min(W * 0.47, H * 0.36);
    back(ctx, W, H, L);
    const r = seeded(d.b.length * 7 + 3);
    for (let i = 0; i < 46; i++) {
      const q = r() ** 3;
      ctx.globalAlpha = 0.05 + 0.2 * r();
      ctx.strokeStyle = L.film;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(r() * W, r() * H, W * (0.003 + q * 0.018), 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const b of d.b) {
      const x = W / 2 + b.x * k,
        y = H * 0.5 + b.y * k,
        R = b.r * k;
      bubble(ctx, x, y, R, b.s, L);
      crown(ctx, x, y, R * 0.42, d.K, b.s * 1.3 - Math.PI / 2, L, 1, Math.max(1.6, k * 0.026));
    }
    const g = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.35, W * 0.5, H * 0.5, H * 0.75);
    g.addColorStop(0, 'rgba(4,4,10,0)');
    g.addColorStop(1, 'rgba(4,4,10,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  return { LIGHTS, lut, N, SPAN, swirl, back, panes, pearl, orb, bubble, crown, keep };
})();
