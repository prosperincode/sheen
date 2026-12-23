# Sheen

Push a thumb through a soap film and two bubbles become one. Every bubble must end up holding exactly a full ring of lights.

**Status:** a complete, playable web prototype. The one I recommended taking forward, if it passes the five-person test in `EVIDENCE.md`. I have only run it by script in a desktop browser. It has had no test on a real phone and no play test with people. Sheen is a working title; store and trademark clashes are not checked.

## Play it now

Open `game/index.html` in a browser. No install, no server, no network.

- Add `#film` to the address and it plays itself with a clean screen. `#clean` hides the interface while you play.
- Tap the game's name three times for the play log.

## Turn it into an Android app

You need Node 24 or newer and Android Studio.

```
npm install
npx cap add android
npm run icons
npx cap sync
npx cap open android
```

I ran every step but the last here, and the project was created with the game inside it. I could not compile it or run it on a device. Read the "Before you ship" list in `docs/PORTING.md` first.

## What is in this folder

| Path | What it is |
|---|---|
| `game/` | The whole game. Also the folder Capacitor puts in the app |
| `game/js/` | `app.js` (settings), `native.js` (phone bridge), `core.js` (sound, storage, helpers), `kit.js` (undo, saving, boards, the end of a board), `rules.js` (rules only, no drawing), `art.js` (pictures only), `foam.js` (film physics), `view.js` (touch, motion, drawing), `levels.js`, `game.js` (this game's settings and text), `shell.js` (page, bar, boards sheet) |
| `data/levels.json` | The 16 path boards |
| `data/boards.json` | 31 daily, 60 endless and 12 bonus boards, already made |
| `data/rafts.json` | The shape and neighbours of every raft |
| `data/golden.json` | Every step of every board, for checking a port |
| `docs/GAME_SPEC.md` | Rules, boards, touch, saving, every line of text |
| `docs/LOOK_MOTION_SOUND.md` | Colours, layout, timings, drawing order, sound and vibration |
| `docs/PORTING.md` | Which platform, how, what goes wrong, and how to know it is done |
| `docs/EVIDENCE.md` | What was tested, what was not, and the five-person script |
| `CLAUDE.md` | Short brief for an AI working in this folder |
| `sounds/` | Every sound as a WAV, with `sounds.json` saying what plays when. The web game does not use these; it makes its sound in code |
| `reference/` | Eleven stills and a film of one board, to compare a port against. The film has no sound |
| `fonts/` | Josefin Sans and Instrument Sans as TTF, with their licences |
| `assets/` | Placeholder icon and splash, drawn by the game |
| `tests/` | `node tests/run.js` checks the rules. `reference_port.py` is the rules in a second language |
| `tools/` | `make_levels.js` remakes the 16 boards from scratch |

## Licences

The code and pictures were made for you in this project and use no third-party code. The fonts are under the SIL Open Font License; keep the licence files with them. The TTFs were converted from Fontsource's Latin subset, and Josefin Sans reserves its name for unmodified versions, so take the original files from Google Fonts for a release.
