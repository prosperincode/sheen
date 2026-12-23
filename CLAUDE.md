# Sheen: brief for an AI working in this folder

Push a thumb through a soap film and two bubbles become one. Every bubble must end up holding exactly a full ring of lights.

Read `docs/GAME_SPEC.md` before touching rules, `docs/LOOK_MOTION_SOUND.md` before touching anything visible or audible, and `docs/PORTING.md` before starting a port.

## Rules that always hold

- Calm: no clocks, lives, streaks, lost progress or punishment. Nothing flashes or shakes.
- Undo is free and endless. Every move is saved.
- One thumb, portrait. Drag and tap must both work.
- Colour is never the only difference between two things.
- Reduced motion is respected.
- Rules stay separate from drawing. `rules.js` must run with no screen.
- No network calls. Fonts are bundled.
- Ads, if any, are optional and sit between boards. They may give a palette or a bonus board, never a hint, a move or a way past a board.
- Do not choose the final name, theme, price or launch order. Those are the owner's.

## How to work

- `node tests/run.js` must pass after any change to `rules.js`, `kit.js`, `levels.js` or `game.js`.
- In the browser, `window.__lab` drives the open game: `__lab.game.start('p5')`, `__lab.step(60)` to move time on by 60 frames, `__lab.paint()` to draw. Set `window.__hold = 1` before loading to stop the normal clock.
- `__lab.game.gesture(move)` returns the thumb path for a move, so a script can play with real touches.
- The files in `game/js` are plain scripts loaded in order by `index.html`. There is no build step.
