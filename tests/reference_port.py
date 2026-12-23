"""python3 tests/reference_port.py
The rules of Sheen written again in another language, from docs/GAME_SPEC.md, and checked against data/golden.json.
Nothing here is used by the game. It is the shortest complete example of what a Kotlin or TypeScript port of the rules must do. No packages needed."""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
load = lambda f: json.load(open(os.path.join(HERE, '..', 'data', f), encoding='utf8'))
M32 = 0xFFFFFFFF


class Rng:
    """xorshift32. The seed is multiplied as a 64-bit float (it rounds above 2^53, and that rounding is part of the result)."""

    def __init__(self, seed):
        self.s = (int(float(seed) * 2654435761.0) & M32) or 1
        for _ in range(5):
            self.next()

    def next(self):
        s = self.s
        s = (s ^ (s << 13)) & M32
        s ^= s >> 17
        s = (s ^ (s << 5)) & M32
        self.s = s
        return s / 4294967296.0

    def int(self, a, b):
        return int(a + self.next() * (b - a) // 1)

    def shuffle(self, a):
        for i in range(len(a) - 1, 0, -1):
            j = int(self.next() * (i + 1))
            a[i], a[j] = a[j], a[i]
        return a


class Sim:
    """raft: from data/rafts.json, so the neighbour lists never depend on this language's sin and cos"""

    def __init__(self, s, raft):
        self.K, self.adj, self.gold = s['K'], raft['adj'], s.get('gold', [])
        self.g, self.v, self.note = list(range(s['n'])), list(s['v']), 0

    def barred(self, a, b):
        return any({self.g[x], self.g[y]} == {a, b} for x, y in self.gold)

    def fits(self, a, b):
        v, K = self.v, self.K
        return v[a] < K and v[b] < K and v[a] + v[b] <= K and not self.barred(a, b)

    def touch(self, a, b):
        return any(self.g[i] == a and self.g[j] == b for i in range(len(self.g)) for j in self.adj[i])

    def legal(self, m):
        a, b = self.g[m[0]], self.g[m[1]]
        return a != b and self.touch(a, b) and self.fits(a, b)

    def moves(self):
        out, seen = [], set()
        for i in range(len(self.g)):
            for j in self.adj[i]:
                a, b = self.g[i], self.g[j]
                if a < b and (a, b) not in seen:
                    seen.add((a, b))
                    if self.fits(a, b):
                        out.append([a, b])
        return out

    def apply(self, m):
        a, b = sorted((self.g[m[0]], self.g[m[1]]))
        self.g = [a if q == b else q for q in self.g]
        self.v[a] += self.v[b]
        self.v[b] = 0
        self.note = 5 if self.v[a] == self.K else min(4, self.v[a] - 1)

    def roots(self):
        return [i for i, q in enumerate(self.g) if q == i]

    def solved(self):
        return all(self.v[i] == self.K for i in self.roots())

    def stuck(self):
        return not self.solved() and not self.moves()

    def state(self):
        M = self.moves()
        lonely = [i for i in self.roots() if self.v[i] != self.K and not any(i in m for m in M)]
        return {'g': self.g[:], 'v': self.v[:], 'lonely': lonely}


def main():
    bad = n = 0

    def same(what, a, b):
        nonlocal bad, n
        n += 1
        if a != b:
            bad += 1
            print('DIFFERENT', what, 'want', b, 'got', a)

    gold, levels = load('golden.json'), load('levels.json')['levels']
    for t in gold['rng']:
        r, q = Rng(t['seed']), Rng(t['seed'])
        same('rng', [r.next() for _ in t['raw']], t['raw'])
        same('int', [q.int(0, 10) for _ in t['int0to10']], t['int0to10'])
        same('shuffle', Rng(t['seed']).shuffle(list(range(8))), t['shuffle0to7'])

    def look(what, s, want):
        got = s.state()
        got.update(note=s.note, moves=len(s.moves()), solved=s.solved(), stuck=s.stuck())
        for k, v in want.items():
            same(what + ' ' + k, got[k], v)

    for p in gold['paths']:
        s = Sim(levels[int(p['key'][1:])], load('rafts.json')['rafts'][p['key']])
        look(p['key'] + ' start', s, p['steps'][0])
        same(p['key'] + ' first moves', s.moves(), p['firstMoves'])
        for i, m in enumerate(p['sol']):
            assert s.legal(m)
            s.apply(m)
            look('%s after move %d' % (p['key'], i + 1), s, p['steps'][i + 1])
    for d in gold['deadEnds']:
        s = Sim(levels[int(d['key'][1:])], load('rafts.json')['rafts'][d['key']])
        for m in d['play']:
            s.apply(m)
        look(d['key'] + ' dead end', s, d['end'])
    print('%d of %d checks FAILED' % (bad, n) if bad else 'all %d checks pass' % n)
    raise SystemExit(1 if bad else 0)


main()
