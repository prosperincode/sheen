# Sheen: look, motion and sound

Compare against `reference/`. All sizes are in CSS pixels, which equal Android dp and iOS points. The board area on the reference phone is 390 × 794.

## Layout

The canvas is as wide as the screen up to 520 and as tall as what is left under a 50-high bar. Drawing is done at up to twice that resolution.

The raft is drawn in its own units, about 150 from centre to side and 180 to the top. Scale `S = min(W * 0.468 / 150, H * 0.36 / 180)`, centre at `(W / 2, H * 0.49)`. The target ring sits at `(W / 2, 54)`, radius 24.

The undo button is a circle of radius 25, centred 46 above the bottom edge in the middle. Its touch area is 60 × 60. The three end buttons are 52 high, starting 98 above the bottom edge.

Fonts: Josefin Sans for the title, end line and numbers. Instrument Sans for the sheets.

## Colours

| Name in code | Candle (`night`) | Morning (`morning`) |
|---|---|---|
| `bg0` | `#2a2440` | `#3a2230` |
| `bg1` | `#14142a` | `#1d1420` |
| `bg2` | `#191222` | `#2a1a16` |
| `glow` | `#ffcf8a` | `#bfe4ff` |
| `core` | `#fff4dc` | `#f3fbff` |
| `film` | `#dfe9ff` | `#fff0de` |
| `pane` | `#cfe0ff` | `#ffe2c0` |
| `t0` | `330` | `520` |
| `ink` | `#efe9f6` | `#fbeee2` |

Interface: panel `#1a1830`, text `#f4effa`, accent `#ffd9a6` with `#1d1830` on it. The numbers without a # are thickness offsets, not colours.

## Motion

| Thing | Values |
|---|---|
| Foam step | 4 steps a frame, each `dt / 4`, with `dt` capped at 0.034 s |
| Film tension | 260 along each segment, less when shorter than 2.5 units |
| Pressure | `88 · (wanted area / area - 1)` on each side of a film |
| Damping | 12 (6 with the long-settle switch) |
| Even spacing along a film | 120 along its tangent |
| Pull to centre | 6 |
| Thumb | Pushes nodes inside its radius with `260 · depth` |
| Largest step | 4 units per step, for safety |
| Wanted area of a cell | `π·R²·1.14 / n · (0.86 + 0.07 · lights)` |
| Broken film | Opens outward from the thumb over 0.16 s, droplets gone by 0.45 s |
| Bubble fills | Glow over 0.55 s, lights slide into a ring that turns at 0.12 rad/s |
| Release | 4.4 s (2.4 s reduced motion). Bubbles let go 0.1 s apart, from the bottom up, and take 1.9 s to round off and drift |

Films meet at 120° by themselves. Nothing sets the angle.

The simulation caps one frame at 0.05 s, so a stall never makes things jump.

## Drawing order

1. Background, as one still picture
2. Target ring
3. Colour layer, added to what is behind it and clipped to the raft
4. Films as unbroken lines, wide and faint first, then thin and bright; a dot at each corner; gold films on top
5. For each bubble: glow if full, then the window's reflection
6. Lights
7. The counting ring over the thumb, then the undo button

## What costs time to draw

**The colour layer is where the time goes.** It fills a small bitmap (103 × 135 on a 390-wide phone) pixel by pixel, every second frame, and stretches it over the raft: `Sheen.film()` in `view.js`. The rest of the simulation is light.

Two ways to do it natively:
- **Same method, compiled.** 14,000 pixels is little work for Kotlin or C++. Keep the small bitmap and the lookup table. This runs on every Android version, so start here.
- **As a shader.** Colour = lookup(thickness), thickness from height in the bubble, a noise tile read twice at different speeds, and distance to the nearest film. Sharper, but Android's own runtime shaders need Android 13, so you would still need the bitmap version for older phones.

The free bubbles in the release (`SheenArt.orb`) are painted once per seed at 220 px and kept.

## Sound and vibration

| Event | Sound | Buzz (ms) |
|---|---|---|
| Touch | air, high, very quiet | 4 |
| Film breaks | click, lower for bigger bubbles, plus air with `note` as pitch | 7 |
| Bubble fills | three glass notes 0.1 s apart | 12, after 0.11 s |
| Refused | refuse | 3 |
| Undo | air, soft | 6 |
| Release | glass 98 Hz, one glass note per bubble 0.14 s apart, breath, then the player's own notes very quietly 0.13 s apart | 12, 60 off, 18 |

Under everything is a very quiet drone during play, and a slightly fuller one in the release.

- Pitches come from a five-note scale, so any run of notes sounds right: steps 0, 2, 4, 7, 9 semitones, then up an octave. `Sfx.note(step, base)` in `core.js` has the formula.
- `sounds/` has 32 files covering every pitch and length the 16 boards use. All are at the same peak level; `playAtGain` in `sounds.json` is the level to play each one at. The reverb is already in them.
- For a pitch that has no file, play the nearest one a little faster or slower.
- I have checked these files by measurement, not by ear. Listen before you commit to them.
