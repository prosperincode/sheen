# Sheen: game specification

Push a thumb through a soap film and two bubbles become one. Every bubble must end up holding exactly a full ring of lights.

This describes what the game does. The code in `game/js` is the final word wherever the two differ.

## Boards

| Field | Meaning |
|---|---|
| `n` | Number of cells in the raft |
| `seed` | Seed for the raft's shape. Same seed and `n`, same raft |
| `K` | Lights in a full ring |
| `v` | Lights in each cell at the start. 0 is allowed |
| `gold` | Pairs of cells whose shared film never breaks |
| `sol` | One stored answer, as moves |
| `ways` | How many ways the raft can be divided. Missing or -1 means not known |

The raft's neighbours and outlines are in `data/rafts.json` for every board in this folder. **Use that file in a port.** The raft is grown with `sin` and `cos`, and another language can round the last digit differently and get another raft.

Cells are numbered from 0. Boards have a key: `p0` to `p15` are the path, `d20270104` is the daily for that date, `e1` upwards are endless, `b1` upwards are bonus boards.

## Rules

A **move** is `[cellA, cellB]`: break the film between the bubble holding cell A and the bubble holding cell B.

`g[i]` says which bubble cell *i* belongs to. A bubble is named after its lowest cell. `v[bubble]` is its number of lights.

1. The two bubbles must touch: some cell of one is a neighbour of some cell of the other.
2. Neither may already be full (`v == K`).
3. Together they may hold at most `K` lights.
4. They may not have a gold film between them. This is checked for every gold pair, using the bubbles those cells belong to now.
5. The joined bubble takes the lower name and the sum of the lights. The other name's count becomes 0.

Which cells touch never changes. The foam moves, but a plan holds.

**Solved:** every bubble holds exactly `K`.
**Stuck:** not solved and no legal move. `lonely()` lists the bubbles that can no longer join anything; their lights dim to 45%.
**`note`:** 5 when the bubble fills, otherwise `min(4, lights - 1)`.
**`way()`:** a hash of `g`, so two orders that give the same division count as one way.

`tests/reference_port.py` is these rules in about 60 lines.

## Touch

- **Drag:** the thumb is a soft disc of 15 px. It pushes films away. A film breaks when the thumb has stretched it to 1.17 times its length, or when the thumb goes right through it. One drag may break several films.
- **Tap:** a press that moves less than 9 raft units breaks the nearest film within 15 px of it.
- While the thumb is inside a bubble, a small ring above it shows how many lights that bubble holds and how many places are left.
- A film that may not break wobbles, both bubbles' lights shiver, and a soft low tone plays.

## One board from start to finish

| State | What happens | Leaves when |
|---|---|---|
| `play` | The player moves. Undo is under the thumb | The last move solves the board and everything has come to rest |
| `hush` | Everything holds still, 0.45 s (0.3 s with reduced motion) | Time is up |
| `release` | The big moment. A tap after 1.2 s skips to the end of it | Its own length, see `LOOK_MOTION_SOUND.md` |
| `keep` | The finished picture, one line of text, and Again, Next, Picture | The player chooses |

- **Next** goes to the following path board, then to endless. After a daily it returns to the first unfinished path board.
- **Undo** removes the last move and replays the rest from the start of the board, so what is on screen always matches the rules.
- **Restart** (the round arrow in the bar) takes back every move.
- **No move left:** the undo button warms and slowly pulses. Nothing else happens.
- **First two boards:** a ghost thumb shows the next stored move after 1.1 s without a touch, or 3.2 s once the player has started. It stops for good if the player leaves the stored answer.

### The end line

| When | Text |
|---|---|
| `ways` is 1 | There was only one way |
| All found | Every way found: *N* |
| Some found | Ways found: *n* of *N* |
| Not known, first time | It divides more than one way |
| Not known, later | Divided *n* different ways |

## The boards sheet

Today's board, the 16 path boards, endless boards, two lights (colour sets) and a bonus board. Finished boards show their picture, so the sheet is also the album. Nothing is locked: any path board can be opened at any time.

The daily uses the phone's own date. The sheet says "The same board for everyone. A day you miss is only a day you missed."

Buttons marked **AD** are placeholders and give the reward at once.

## The picture

A finished board can be saved as a 1080 × 1350 picture, redrawn from a few saved numbers.

## What is saved

`localStorage`, each value as JSON. Everything is wrapped so the game still runs if storage is blocked.

| Key | Value |
|---|---|
| `calm.sheen.now` | `{key, hist, over}`: the open board and its moves. Written after every move |
| `calm.sheen.done` | For each finished board: `ways` (every different finish found), `keep` (the numbers that redraw its picture), `best`, `fresh` |
| `calm.sheen.far` | Highest endless board finished |
| `calm.sheen.light`, `calm.sheen.own.<light>` | Light in use, and lights owned |
| `calm.sheen.bonus` | Bonus boards given so far |
| `calm.muted`, `calm.prefs`, `calm.log` | Sound, the four switches, the play log |
| `sheen.q` (with the `calm.` prefix) | Drawing detail this phone settled on |

## Switches

These are experiments, shown only when `APP.dev` is true. The defaults are what I recommend.

| Switch | Default | On |
|---|---|---|
| `sign` | on | Undo warms when no move is left |
| `early` | off | Undo warms as soon as the board is lost, even if moves remain |
| `snap` | off | Notes wait for the next sixteenth at 84 beats a minute |
| `long` | off | Things take longer to settle |

## Random numbers and new boards

`seeded(seed)` in `kit.js` is a 32-bit xorshift. `game.make(kind, n)` in `game.js` builds a daily, endless or bonus board: it makes boards that are solvable by construction, lets a greedy bot try each one, and keeps the first where always taking the biggest gain fails. Making one takes about 0.2 s on a desktop, so expect a pause on a phone. Make the next one ahead of time, or use `data/boards.json`.
