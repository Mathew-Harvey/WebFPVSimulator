#!/usr/bin/env python3
"""
downhill-tracks.py: the downhill tracks that lie on real ground, from surveys
to src/maps/downhill/real/*.data.js. Run by hand, once a track, and its output
committed: the simulator never runs it and nothing in the build does.

  python3 scripts/downhill-tracks.py DOSSIER ID [--out DIR]

DOSSIER is a folder with what was measured of one track, none of which is in
the repository:

  line.json      the line down it, gate to finish, a point a metre or so
  profile.json   down that line: the height of what is ridden (`ride`, or `z`),
                 half its width
  dtm.npz        the bare ground from the air, 1 m
  dtm05.npz      the same at half a metre, where there is one
  dsm.npz        the tops of the trees and the roofs, 1 m
  wide.npz       the hills around, 20 m
  place.json     what stands there: roads, buildings, lifts, streams

WHAT IT DOES. The line is laid out again as places exactly a metre apart, held
as smooth as wheels leave a trail. Along it go the height ridden, twice a
metre, half its width, and a cut straight across it every metre, so a bank in
a corner is the bank that is there. Round it goes the ground at three finenesses:
a metre near the line, four metres over the rest of the plot, and eighty out to
the hills. Where the tops stand over the ground there is a tree, and each is
written down where it stands and how tall. All of it is steps from what the
last ones promised, packed, with the finish the zero of every height.

Needs numpy.

This file is part of WebFPVSimulator.

WebFPVSimulator is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or (at
your option) any later version.

WebFPVSimulator is distributed in the hope that it will be useful, but
WITHOUT ANY WARRANTY, without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
General Public License for more details.

You should have received a copy of the GNU General Public License
along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
"""

import argparse
import base64
import json
import os

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# The fine tiles: TILE metres square, a metre a step, wherever the line passes
# within FINE of one. The plot goes PLOT metres past the line.
TILE = 16
FINE = 11
PLOT = 150
MID = 4
FAR = 80
FAR_OUT = 4000
# The cut across the line: this many metres each way, a step of ACROSS.
CUT = 6
ACROSS = 0.75
BASE = 10.0


def gauss(v, sigma):
    if sigma <= 0:
        return np.asarray(v, float)
    r = max(1, int(round(sigma * 3)))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    p = np.pad(np.asarray(v, float), r, mode='reflect', reflect_type='odd')
    return np.convolve(p, k, 'valid')


def gauss2(a, sigma):
    r = max(1, int(round(sigma * 3)))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    p = np.pad(a, r, mode='edge')
    p = np.apply_along_axis(lambda m: np.convolve(m, k, 'valid'), 0, p)
    return np.apply_along_axis(lambda m: np.convolve(m, k, 'valid'), 1, p)


class Grid:
    """A survey's grid, read anywhere, in its own east and north."""

    def __init__(self, path):
        d = np.load(path)
        self.z = d['z'].astype(np.float64)
        self.e0 = float(d['e0'])
        self.n0 = float(d['n0'])
        self.step = float(d['step'])

    def at(self, e, n):
        u = (np.asarray(e, float) - self.e0) / self.step
        v = (self.n0 - np.asarray(n, float)) / self.step
        h, w = self.z.shape
        u = np.clip(u, 0, w - 1.001)
        v = np.clip(v, 0, h - 1.001)
        i = np.floor(u).astype(int)
        j = np.floor(v).astype(int)
        fu = u - i
        fv = v - j
        z = self.z
        return ((z[j, i] * (1 - fu) + z[j, i + 1] * fu) * (1 - fv)
                + (z[j + 1, i] * (1 - fu) + z[j + 1, i + 1] * fu) * fv)

    def holds(self, e, n):
        u = (np.asarray(e, float) - self.e0) / self.step
        v = (self.n0 - np.asarray(n, float)) / self.step
        h, w = self.z.shape
        return (u >= 0) & (v >= 0) & (u <= w - 1) & (v <= h - 1)


def pack(values):
    """Whole numbers as bytes: one for a small one, four for the rest."""
    out = bytearray()
    for v in np.asarray(values, dtype=np.int64).ravel():
        v = int(v)
        if -127 <= v <= 126:
            out.append(v + 128)
        else:
            w = v + 8388608
            out += bytes((255, w >> 16, (w >> 8) & 255, w & 255))
    return base64.b64encode(bytes(out)).decode('ascii')


def steps(v):
    v = np.asarray(v, dtype=np.int64)
    return np.diff(v, prepend=0)


def bends(v):
    """Steps of the steps: what is left of a line that mostly goes on."""
    return steps(steps(v))


def plane(q):
    """A grid as what each node is over the plane through its neighbours."""
    q = np.asarray(q, dtype=np.int64)
    p = np.zeros_like(q)
    p[1:, 1:] = q[:-1, 1:] + q[1:, :-1] - q[:-1, :-1]
    p[0, 1:] = q[0, :-1]
    p[1:, 0] = q[:-1, 0]
    return q - p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('dossier')
    ap.add_argument('id')
    ap.add_argument('--out', default=os.path.join(ROOT, 'src/maps/downhill/real'))
    ap.add_argument('--smooth', type=float, default=1.6, help='how smooth the line is held, metres')
    a = ap.parse_args()
    here = lambda n: os.path.join(a.dossier, n)
    line = json.load(open(here('line.json')))
    prof = json.load(open(here('profile.json')))
    place = json.load(open(here('place.json')))
    dtm = Grid(here('dtm.npz'))
    fine = Grid(here('dtm05.npz')) if os.path.exists(here('dtm05.npz')) else dtm
    dsm = Grid(here('dsm.npz'))
    wide = Grid(here('wide.npz'))

    # THE LINE, a place a metre.
    P = np.array(line['points'], float)[:, :2]
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
    s_old = np.array(prof['s'], float)
    s_old = s_old * d[-1] / s_old[-1]
    fineS = np.arange(0, d[-1], 0.25)
    E = gauss(np.interp(fineS, d, P[:, 0]), a.smooth * 4)
    N = gauss(np.interp(fineS, d, P[:, 1]), a.smooth * 4)
    dd = np.concatenate([[0], np.cumsum(np.hypot(np.diff(E), np.diff(N)))])
    length = int(np.floor(dd[-1]))
    S = np.arange(0, length + 1)
    old = np.interp(S, dd, fineS)          # where each new metre was
    e = np.interp(S, dd, E)
    n = np.interp(S, dd, N)
    oe = round((e.min() + e.max()) / 2)
    on = round((n.min() + n.max()) / 2)
    x = e - oe
    z = -(n - on)
    head = np.stack([np.gradient(x), np.gradient(z)])
    head /= np.hypot(*head)
    left = np.stack([head[1], -head[0]])   # as ../course.js has it
    ride = np.array(prof.get('ride', prof['z']), float)
    ground = np.array(prof['z'], float)
    half = np.array(prof['half'], float)
    H2 = np.arange(0, length + 0.25, 0.5)
    o2 = np.interp(H2, S, old)
    e2 = np.interp(H2, S, e)
    n2 = np.interp(H2, S, n)
    lie = fine.at(e2, n2)
    # what is ridden is the ground, but on a deck, a bridge or a built jump,
    # where the survey's own profile says how high the wheels are
    over = np.interp(o2, s_old, ride) - np.interp(o2, s_old, ground)
    up = gauss(lie, 1.0) + np.where(np.abs(over) > 0.05, over, 0)
    zero = float(np.min(up)) - BASE
    up -= zero

    # THE CUT ACROSS IT, over the height in the middle.
    K = int(round(CUT / ACROSS))
    off = np.arange(-K, K + 1) * ACROSS
    cut = np.stack([fine.at(e + left[0] * o, n - left[1] * o) for o in off], 1)
    cut = gauss2(cut, 0.7) if cut.shape[0] > 4 else cut
    cut -= cut[:, K:K + 1]

    # THE GROUND, its nodes on whole multiples of the tile about the middle.
    x0 = int(np.floor((x.min() - PLOT) / TILE)) * TILE
    x1 = int(np.ceil((x.max() + PLOT) / TILE)) * TILE
    z0 = int(np.floor((z.min() - PLOT) / TILE)) * TILE
    z1 = int(np.ceil((z.max() + PLOT) / TILE)) * TILE
    soft = Grid.__new__(Grid)
    soft.z, soft.e0, soft.n0, soft.step = gauss2(dtm.z, 1.1), dtm.e0, dtm.n0, dtm.step

    def land(gx, gz, g):
        ge, gn = gx + oe, on - gz
        inside = g.holds(ge, gn)
        return np.where(inside, g.at(ge, gn), wide.at(ge, gn)) - zero

    mx = np.arange(x0, x1 + 1, MID)
    mz = np.arange(z0, z1 + 1, MID)
    GX, GZ = np.meshgrid(mx, mz)
    mid = np.round(land(GX, GZ, soft) * 20).astype(int)      # 5 cm
    tiles = []
    near = []
    for tz in range(z0, z1, TILE):
        for tx in range(x0, x1, TILE):
            dx = np.maximum(np.maximum(tx - x, x - (tx + TILE)), 0)
            dz = np.maximum(np.maximum(tz - z, z - (tz + TILE)), 0)
            if np.min(dx * dx + dz * dz) < FINE * FINE:
                FX, FZ = np.meshgrid(np.arange(tx, tx + TILE + 1), np.arange(tz, tz + TILE + 1))
                q = np.round(land(FX, FZ, dtm) * 20).astype(int)
                tiles.append((tx - x0) // TILE + (tz - z0) // TILE * ((x1 - x0) // TILE))
                near.append(plane(q).ravel())
    fx = np.arange(-FAR_OUT, FAR_OUT + 1, FAR)
    FX, FZ = np.meshgrid(fx, fx)
    far = np.round((wide.at(FX + oe, on - FZ) - zero)).astype(int)

    # THE TREES: each place the tops stand highest for as far as a crown that
    # tall goes, that is not a roof.
    crown = dsm.z - np.array(dtm.z if dtm.z.shape == dsm.z.shape else dtm.at(*np.meshgrid(
        dsm.e0 + np.arange(dsm.z.shape[1]), dsm.n0 - np.arange(dsm.z.shape[0]))))
    crown = np.clip(crown, 0, 60)
    top = gauss2(crown, 0.8)
    roofs = []
    for t in place['things']:
        f = t.get('footprint')
        if f:
            roofs.append(np.array(f, float)[:, :2])
    m = np.zeros_like(top, dtype=bool)
    m[4:-4, 4:-4] = True
    m &= top > 2.6
    peak = m.copy()
    for r, low in ((1, 0), (2, 9), (3, 22)):
        for i in range(-r, r + 1):
            for j in range(-r, r + 1):
                if (i or j) and i * i + j * j <= r * r + 1:
                    peak &= (top < low) | (top >= np.roll(np.roll(top, i, 0), j, 1))
    jj, ii = np.nonzero(peak)
    te = dsm.e0 + ii * dsm.step
    tn = dsm.n0 - jj * dsm.step
    th = crown[np.clip(jj, 0, None), ii]
    th = np.maximum(th, top[jj, ii])
    keep = np.ones(len(te), bool)
    for r in roofs:
        lo, hi = r.min(0) - 2, r.max(0) + 2
        keep &= ~((te > lo[0]) & (te < hi[0]) & (tn > lo[1]) & (tn < hi[1]))
    te, tn, th = te[keep], tn[keep], th[keep]
    tx, tz = te - oe, on - tn
    inbox = (tx > x0 + 2) & (tx < x1 - 2) & (tz > z0 + 2) & (tz < z1 - 2)
    tx, tz, th = tx[inbox], tz[inbox], th[inbox]
    dist = np.full(len(tx), 1e9)
    which = np.zeros(len(tx), int)
    for q in range(0, len(S), 1):
        dq = (tx - x[q]) ** 2 + (tz - z[q]) ** 2
        c = dq < dist
        dist[c] = dq[c]
        which[c] = q
    dist = np.sqrt(dist)
    # thinned as they go away: every one beside the line, one in three far off
    rng = np.random.default_rng(7)
    lucky = rng.random(len(tx))
    share = np.clip(1.15 - (dist - 40) / 110, 0.34, 1)
    sel = lucky < share
    order = np.argsort(which[sel] * 1000 + dist[sel])
    tx, tz, th, dist = tx[sel][order], tz[sel][order], th[sel][order], dist[sel][order]

    # WHAT STANDS THERE, in the same frame, in decimetres.
    def pts(q):
        q = np.array(q, float)[:, :2]
        return [[int(round((u - oe) * 10)), int(round((on - v) * 10))] for u, v in q]

    os.makedirs(a.out, exist_ok=True)
    data = {
        'length': length,
        'x': pack(bends(np.round(x * 100))),
        'z': pack(bends(np.round(z * 100))),
        'up': pack(bends(np.round(up * 100))),
        'half': pack(steps(np.round(np.interp(old, s_old, half) * 20))),
        'cut': pack(plane(np.round(cut * 50))),
        'cutN': 2 * K + 1,
        'cutStep': ACROSS,
        'grid': [x0, z0, len(mx), len(mz), MID],
        'mid': pack(plane(mid)),
        'tile': TILE,
        'tiles': pack(steps(tiles)),
        'near': pack(np.concatenate(near)),
        'far': pack(plane(far)),
        'farOut': FAR_OUT,
        'farStep': FAR,
        'trees': len(tx),
        'treeX': pack(steps(np.round(tx * 5))),
        'treeZ': pack(steps(np.round(tz * 5))),
        'treeH': pack(np.round(th * 5)),
    }
    head_ = open(os.path.join(ROOT, 'src/maps/downhill/course.js')).read()
    licence = head_[head_.index(' * This file is part of'):head_.index(' */') + 3]
    path = os.path.join(a.out, f'{a.id}.data.js')
    with open(path, 'w') as f:
        f.write(f"/*\n * The ground, the line and the trees of `{a.id}`, measured and packed by\n"
                " * scripts/downhill-tracks.py. Made, not written: run it again and do not\n"
                " * edit this. Where it comes from is in NOTICE.\n *\n")
        f.write(licence + '\n\nexport default {\n')
        for k, v in data.items():
            f.write(f"  {k}: {json.dumps(v) if not isinstance(v, str) else chr(39) + v + chr(39)},\n")
        f.write('};\n')
    # what stands there is written by hand into ID.js from this
    out = []
    for t in place['things']:
        q = {k: v for k, v in t.items() if k not in ('footprint', 'line', 'at', 'nearest', 'osm', 'towers', 'stations')}
        for k in ('footprint', 'line', 'towers'):
            if isinstance(t.get(k), list) and t[k] and isinstance(t[k][0], (list, tuple)):
                q[k] = pts(t[k])
        at = t.get('at')
        if isinstance(at, (list, tuple)) and at and isinstance(at[0], (list, tuple)):
            at = np.mean(np.array(at, float), 0).tolist()
        if isinstance(at, (list, tuple)):
            q['at'] = pts([at])[0]
            j = int(np.argmin((x - q['at'][0] / 10) ** 2 + (z - q['at'][1] / 10) ** 2))
            q['s'] = j
            q['off'] = round(float(np.hypot(x[j] - q['at'][0] / 10, z[j] - q['at'][1] / 10)), 1)
        out.append(q)
    json.dump({'things': out, 'boulders': pts([b.get('at', b) if isinstance(b, dict) else b for b in place.get('boulders', [])]) if place.get('boulders') else [],
               'olds': [round(float(v), 2) for v in old[::10]], 'zero': zero, 'oe': oe, 'on': on},
              open(here(f'{a.id}.things.json'), 'w'))
    k = np.hypot(np.gradient(head[0]), np.gradient(head[1]))
    print(f'{a.id}: {length} m, {up[0] - up[-1]:.0f} m down, tightest {1 / max(k.max(), 1e-6):.1f} m, moved {np.max(np.abs(np.interp(old, d, P[:, 0]) - e)):.2f} m at most;'
          f' plot {x1 - x0} by {z1 - z0} m, {len(tiles)} fine tiles, {len(tx)} trees; {os.path.getsize(path) / 1024:.0f} KB')
    print('  ', {k_: round(len(v) / 1024) for k_, v in data.items() if isinstance(v, str)})


main()
