# Sheen: moving it to a phone

Written 23 December 2026. Versions move; check them again when you start.

## Which platform

**For the best performance: Kotlin Multiplatform with Compose Multiplatform.** Its Android side is ordinary Jetpack Compose, so an Android-only first release loses nothing.

**For the quickest real test: Capacitor.** It needs no port at all. Use it to find out whether people like the game before spending time on a native version.

**React Native is the poorest fit for this game,** even though its drawing library is excellent. The reason is the engine that runs the JavaScript. These games calculate their own water, foam and grass every frame. A web view compiles hot code while it runs. React Native's engine, Hermes, does not: a developer who built the exact version React Native 0.88 ships found that its run-time compiler is switched off.

I measured how much that matters by running this game's simulation in the same engine with run-time compiling on and off:

| Sheen, simulation only, per frame | Compiling on | Compiling off | Slower by |
|---|---|---|---|
| Desktop, Node | 5.4 ms | 16.6 ms | about 3× |

This is a stand-in. It is V8 with its compiler switched off, not Hermes, and a desktop, not a phone. It is probably kind to React Native: in that developer's two closest tests, Hermes was a further 13% and about 2 times slower than this stand-in. Trust the direction, not the exact number.

| | Capacitor | React Native with Skia | KMP with Compose |
|---|---|---|---|
| Work to get there | None, it is wrapped already | Rewrite drawing, rewrite the hot loops in C++ or Kotlin | Rewrite everything |
| Simulation speed | Good, compiled at run time | Weak in plain JavaScript | Best, compiled ahead |
| Drawing | The web view's canvas | Skia on Vulkan and Metal | Skia, native on Android |
| 120 Hz on Android | If a frame fits in 8.3 ms | If a frame fits in 8.3 ms | If a frame fits in 8.3 ms, which is likeliest here |
| 120 Hz on iPhone | Web views in apps have been held to 60 | Possible | Possible |
| Start-up and memory | Carries a web view | Middle | Lightest |

**What the web build measured:** drawing plus simulation took **9.3 / 17.5 ms** (mean / slowest 5%) while playing and 2.8 / 5.0 ms in the release, in desktop Chrome slowed four times. A 60 Hz frame is 16.7 ms and a 120 Hz frame is 8.3 ms. This leaves out the phone's graphics work, so only a real phone can settle it.

### The order I would do it in

1. Wrap it with Capacitor and put it on your own phone.
2. Run the five-person test in `EVIDENCE.md`.
3. If the game passes, look at the frame times. If the wrapped version is smooth on a cheap Android phone, ship that.
4. If it is not smooth, or the game has earned more care, port it to KMP.

Translating the code is quick now. Matching the feel is not, because someone has to hold the phone and notice. That is what the golden data and the reference film are for.

## Capacitor

`package.json` and `capacitor.config.json` are ready. The steps are in the README.

- Capacitor 9 needs Node 24 for its command-line tool, and its Android template starts at Android 8 (API 26).
- `native.js` is the only file that knows about Capacitor. It handles vibration and the back button. I tested it against a stand-in, not a phone.
- If a 120 Hz phone runs warm or uneven, set `maxFps: 60` in `game/js/app.js`.
- Lock it to portrait: `android:screenOrientation="portrait"` on the activity in `AndroidManifest.xml`, and the orientation list in Xcode.
- The application ID `com.prosperincode.sheen` is a placeholder. Change it before the first upload; Play does not let you change it later.

## Kotlin Multiplatform

- `foam.js` is already free of drawing. Port it to `commonMain` with `FloatArray`/`IntArray` for nodes and segments, not objects per node.
- Run the foam at a fixed 240 steps a second and carry the remainder. The web build ties it to the frame, so on a 120 Hz screen it does twice the work for the same motion.
- `look()` moves each bubble's centre 35% of the way **per call**, not per second, and refreshes a fifth of the bubbles each frame. Call it at a fixed 60 a second or the lights will move differently on a 120 Hz screen.
- Colour layer: the compiled bitmap version first. See the drawing notes.
- Films: build one `Path` per frame from `chains()`. It has far fewer strokes than drawing piece by piece.
- Draw in one `Canvas` that reads a frame counter from `withFrameNanos`. Keep game state out of Compose state, so a frame redraws and never recomposes.
- Create nothing inside the frame loop: no lists, no paths, no strings, no colours.
- Storage: `SharedPreferences` on Android and `NSUserDefaults` on iOS, or the Multiplatform Settings library.
- Sound: `SoundPool` on Android and `AVAudioEngine` on iOS, using the WAV files.
- Shaders are optional. Android's own runtime shaders need Android 13, so keep a version without them.

## React Native, if you choose it anyway

- Use React Native Skia's picture recorder inside a worklet on the UI thread. Do not build a component per object.
- Version 3 is published as `react-native-skia` and draws through Vulkan and Metal. Expo's SDK 58 page still names `@shopify/react-native-skia`. Check which one your Expo version supports.
- Put the simulation in a small C++ or Kotlin/Swift module. Do not run it as plain JavaScript each frame.

## Things that go wrong in a port

1. **The seed.** `seed * 2654435761` is done in 64-bit floating point and then cut to 32 bits. Above 2^53 it rounds, and that rounding is part of the answer. Kotlin: `(seed.toDouble() * 2654435761.0).toLong().toInt()`, use 1 if that is 0, and use `ushr` for the right shift. Read the state as unsigned before dividing by 4294967296, for example `(s.toLong() and 0xFFFFFFFFL) / 4294967296.0`.
2. **Range.** `r.int(a, b)` never returns `b`. The shuffle runs from the last item down.
3. **Rounding.** `| 0` cuts towards zero. `Math.floor` does not.
4. **Time.** Springs use the real time step. Anything that says "per call" must run 60 times a second whatever the screen does.
5. **Sorting.** The code relies on equal items keeping their order.
6. **Raft shapes.** Take them from `data/rafts.json`. Do not trust another language to grow the same raft, or two platforms may show different dailies.

## How to know the port is done

- [ ] The random numbers, all 16 path boards and all dead ends in `golden.json` match. `tests/reference_port.py` shows how to read the file.
- [ ] Every daily, endless and bonus board in `boards.json` is solved by its `sol`. If you ported the generator, it makes the same boards.
- [ ] Side by side with `reference/film_one_board_30fps.mp4`, the moves, the pause and the release take the same time.
- [ ] The stills match in both lights, on a small phone (320 wide) and a tall one.
- [ ] Undo after every kind of move, 50 times in a row, leaves the board as it was.
- [ ] Killing the app in the middle of a board brings back the same position.
- [ ] Drag and tap both work. Reduced motion shortens the release.
- [ ] No frame over 16.7 ms in a minute of play on the cheapest phone you own.

`golden.json`: `rng` has the first numbers for six seeds. `paths` has, for each board, the state before the first move and after each one, with the number of legal moves. `deadEnds` has random games that ended with no move left.

## Before you ship

- [ ] Play it on real phones, including a cheap one. It has only been tested by script.
- [ ] Listen to it, on a phone speaker and on headphones. The sound was written and timed, never checked by ear.
- [ ] Run the five-person test.
- [ ] Set `dev: false` in `app.js`.
- [ ] Replace or remove the **AD** buttons. Today they give their reward for nothing.
- [ ] Give "Picture" a real share button. Pressing and holding the picture is a browser feature and probably will not work inside an app. Capacitor's Share and Filesystem plugins do this.
- [ ] Check the name, make a real icon, and swap in the original font files.
- [ ] Check the sheets with the phone's text size turned up.
- [ ] On iPhone, move saves from `localStorage` to Capacitor's Preferences plugin, because the system may clear web storage when space is low.

## A prompt to start a port with

> This folder is Sheen, a finished web prototype. Read CLAUDE.md, then docs/GAME_SPEC.md, docs/LOOK_MOTION_SOUND.md and docs/PORTING.md. Port it to Kotlin Multiplatform with Compose Multiplatform, Android first. Work in this order and stop for me after each step: (1) the random numbers and rules in commonMain, with a test that reads data/golden.json and data/boards.json; (2) a plain board I can play, with undo and saving; (3) the motion; (4) the drawing, compared with reference/; (5) sound and vibration; (6) the release, the picture and the boards sheet. Do not change any rule, timing or colour without asking.

## Sources

- [Tests of the Hermes version in React Native 0.88](https://dev.to/remdore/what-hermes-is-fast-at-and-what-it-isnt-39gn), and [React Native 0.82 on what Hermes V1 did not include](https://reactnative.dev/blog/2025/10/08/react-native-0.82)
- [React Native Skia versions](https://bestofjs.org/projects/react-native-skia) and [Expo's Skia page](https://docs.expo.dev/versions/v58.0.0/sdk/skia.md)
- [Compose for iOS declared stable, May 2025](https://blog.jetbrains.com/kotlin/2025/05/compose-multiplatform-1-8-0-released-compose-multiplatform-for-ios-is-stable-and-production-ready/)
- [Android runtime shaders need Android 13](https://developer.android.com/develop/ui/views/graphics/agsl)
- [WebKit request for 120 Hz in app web views](https://bugs.webkit.org/show_bug.cgi?id=294338)
