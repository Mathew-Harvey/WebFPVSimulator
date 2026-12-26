#!/usr/bin/env python3
"""
gt-truth.py: how true the surveyed circuits are. Lays the finished ring of
each, the very numbers the cars drive on, over what its survey measured, and
says how far the one is from the other. Run by hand; the simulator never runs
it and nothing in the build does.

  python3 scripts/gt-truth.py SOURCES [--only NAME,NAME] [--pictures DIR]

SOURCES is scripts/gt-circuits.py's. The ring comes out of
src/maps/gtring/course.js through node, so the whole way is looked at: the
file, its unpacking, the curve through its points and the easing of it. It is
turned back onto the earth by the best fit of its own middle to the survey's
(a turn and a shift and no stretching), not by what the maker of the file
knows about where it put things.

  edges    how far each of the road's white lines is from the measured edge of
           the tarmac, metres: half of them, nineteen in twenty, the furthest
  height   how far the road's middle is above or below the laser's, where it
           saw the road (not under a bridge), the same way
  camber   the lean of the road, in hundredths, where the survey has heights
           close enough together to measure one
  foot     how far the ground at the foot of the walls is from the laser's
  wall     how far the walls are from where they were found, metres
  map      how far the road's middle is from OpenStreetMap's line, which
           nobody here drew: a check on the measuring itself
  kerbs    of the metres where the survey or the ring has a kerb, how many the
           other has none at, in hundredths (its ends run out over a step of
           the ring, so those are not asked), and how far its width is off
  length   the lap as laid against the circuit's own figure, in hundredths

Pictures: the road's edges (cyan), its walls (magenta) and its kerbs (yellow)
drawn over the photographs at the corners, and the lap's height as laid over
the height as measured.

Needs numpy and Pillow, and node.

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
import importlib.util
import json
import os
import subprocess

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# what each circuit says its lap is, metres
LAPS = dict(reiho=4563, ridge=3602, mount=6213, nuit=13626, ardennes=7004, parco=5793, eifelgp=5137, eifel=20832)

RING = """
import { pick, ring, roadHeight } from '%(root)s/src/maps/gtring/course.js';
import { CIRCUITS } from '%(root)s/src/maps/gtring/circuits.js';
const id = 'gt%(name)s';
pick(id, (await CIRCUITS[id].real()).default);
const R = ring();
const list = (v) => Array.from(v);
const foot = [0, 1].map((side) => list(R.edge[side]).map((e, i) => roadHeight(R, i, i, 0, side ? e : -e)));
process.stdout.write(JSON.stringify({
  n: R.n, length: R.length, startS: R.startS, x: list(R.x), z: list(R.z), y: list(R.y), hx: list(R.hx), hz: list(R.hz), half: list(R.half), bank: list(R.bank), edge: R.edge.map(list), kerb: R.kerb.map(list), gap: R.kerbGap.map(list), came: R.came ? R.came.map(list) : [0, 1].map(() => list(R.half).fill(0)), open: R.open.map(list), foot, corners: R.corners, measured: R.measured, pads: R.pads,
}));
"""


def tool(name):
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), os.path.join(ROOT, 'scripts', f'{name}.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def ring(name):
    out = subprocess.run(['node', '--input-type=module', '-e', RING % dict(root=ROOT, name=name)], capture_output=True, text=True, check=True)
    r = json.loads(out.stdout)
    return {k: np.array(v) if isinstance(v, list) and k not in ('corners', 'pads') else v for k, v in r.items()}


def nearest(p, line, near=None, span=40):
    """How far each p is from a closed line, and where along it, in points.
    `near` is where to look, an index for each p."""
    n = len(line)
    if near is None:
        near = np.array([np.argmin(((line - q) ** 2).sum(1)) for q in p])
    best = np.full(len(p), np.inf)
    at = np.zeros(len(p))
    for o in range(-span, span):
        i = (near + o) % n
        a, b = line[i], line[(i + 1) % n]
        d = b - a
        t = np.clip(((p - a) * d).sum(1) / np.maximum((d * d).sum(1), 1e-9), 0, 1)
        e = np.hypot(*(a + d * t[:, None] - p).T)
        better = e < best
        best = np.where(better, e, best)
        at = np.where(better, (i + t) % n, at)
    return best, at


def fit(P, M, start):
    """The turn and the shift that lay the ring's middle P on the survey's M."""
    k = int(round(start / (len(P) and np.hypot(*(P[1] - P[0])))))
    a = P[(k + 8) % len(P)] - P[k - 8]
    b = M[16] - M[-16]
    w = np.arctan2(b[1], b[0]) - np.arctan2(a[1], a[0])
    T = np.array([[np.cos(w), np.sin(w)], [-np.sin(w), np.cos(w)]])
    shift = M[0] - P[k] @ T
    near = None
    for _ in range(12):
        q = P @ T + shift
        e, at = nearest(q, M, near, 40 if near is None else 12)
        near = np.round(at).astype(int) % len(M)
        i = np.floor(at).astype(int)
        f = (at - i)[:, None]
        to = M[i % len(M)] * (1 - f) + M[(i + 1) % len(M)] * f
        cp, ct = P.mean(0), to.mean(0)
        U, _, Vt = np.linalg.svd((P - cp).T @ (to - ct))
        T = U @ np.diag([1, np.sign(np.linalg.det(U @ Vt))]) @ Vt
        shift = ct - cp @ T
    return T, shift, at


def share(v, *of):
    v = np.abs(v[np.isfinite(v)])
    return [float(np.percentile(v, q)) for q in of] if len(v) else [float('nan')] * len(of)


def truth(sources, name, g, pictures):
    R = ring(name)
    L = g.Line(sources, name)
    S = g.survey_of(name)
    auto = np.load(os.path.join(sources, name, 'auto.npz'))
    m = L.n
    lo, hi = g.laid(L, auto['left'], S, 0), g.laid(L, auto['right'], S, 1)
    across = np.stack([-L.H[:, 1], L.H[:, 0]], 1)
    E = [L.P + across * lo[:, None], L.P + across * hi[:, None]]
    M = (E[0] + E[1]) / 2
    P = np.c_[R['x'], R['z']]
    N = np.c_[-R['hz'], R['hx']]
    T, shift, at = fit(P, M, R['startS'])
    lay = lambda p: p @ T + shift
    near = np.round(at).astype(int) % m
    edges = []
    for side in (0, 1):
        # (with what is still road where the outside of a hairpin is brought in)
        q = lay(P + N * ((R['half'] + R['came'][side]) * (side * 2 - 1))[:, None])
        edges.append(nearest(q, E[side], near, 14)[0])
    edge = np.r_[edges[0], edges[1]]

    # the heights, where the laser saw the road
    seen = np.isfinite(auto['y'])
    for a, b in S.get('bridged', []):
        seen[np.arange(int(a) - 4, int(b) + 5) % m] = False
    said = sorted(S.get('height', []))
    for (a, _), (b, _) in zip(said, said[1:]):
        if b - a <= 320:
            seen[np.arange(int(a) - 20, int(b) + 21) % m] = False
    y = np.where(seen, auto['y'], np.nan)
    i = np.floor(at).astype(int) % m
    f = at - np.floor(at)
    read = lambda v: v[i] * (1 - f) + v[(i + 1) % m] * f
    # the survey's height is the road's at its middle
    up = R['y'] - read(y)
    level = np.nanmedian(up)
    high = up - level
    fine = L.o.get('fine', True)
    lean = -R['bank'] - read(np.where(seen, auto['slope'], np.nan)) if fine else np.array([np.nan])

    # the ground at the foot of the walls
    ground = g.source(sources, L.o['ground'])
    feet = []
    pick = np.arange(0, R['n'], 3 if L.o['ground'].get('kind') != 'asked' else 9)
    for side in (0, 1):
        out = R['edge'][side] - R['half']
        p = lay(P + N * (R['edge'][side] * (side * 2 - 1))[:, None])[pick]
        h = ground.at(*L.earth(p[:, None, :]))[:, 0]
        d = R['foot'][side][pick] - h - level
        d[~seen[near[pick]] | (out[pick] < 2.5)] = np.nan
        feet.append(d)
    feet = np.r_[feet[0], feet[1]]
    # and the walls, but where two parts of the lap share the ground
    walls = []
    for side in (0, 1):
        w = np.full(m, float(g.places().WANT[name].get('wall', 4.0)))
        for r in S.get('wall', []):
            if r[0] == side:
                xs, ys = zip(*r[1])
                q = np.arange(int(np.ceil(xs[0])), int(np.floor(xs[-1])) + 1)
                w[q % m] = np.interp(q, xs, ys)
        line = E[side] + across * (w * (side * 2 - 1))[:, None]
        q = lay(P + N * (R['edge'][side] * (side * 2 - 1))[:, None])
        e = nearest(q, line, near, 40)[0]
        walls.append(e[R['open'][side] == 0])
    walls = np.r_[walls[0], walls[1]]
    # the kerbs, by how far round they are
    odd, had, wide = 0, 0, []
    for side in (0, 1):
        w = np.zeros(m)
        ends = np.zeros(m, bool)
        for r in S.get('kerb', []):
            if r[0] == side and 'high' not in r[5:]:
                q = np.arange(int(round(r[1])), int(round(r[2])) + 1) % m
                w[q] = np.maximum(w[q], r[3])
                for e in r[1:3]:
                    ends[np.arange(int(e) - 5, int(e) + 6) % m] = True
        a, b = w[near], R['kerb'][side]
        ask = ~ends[near] & ((a > 0) | (b > 0.2))
        had += ask.sum()
        odd += (ask & ((a > 0) != (b > 0.2))).sum()
        wide.append((a - b)[ask & (a > 0) & (b > 0.2)])
    kerbs = [100 * odd / max(1, had), *share(np.concatenate(wide), 95)]
    mapped = nearest(lay(P), L.P, near, 14)[0]
    long = R['length'] / LAPS[name] - 1
    row = [name, R['length'], long * 100, *share(edge, 50, 95, 100), *share(high, 50, 95, 100), *share(lean * 100, 50, 95), *share(feet, 50, 95), *share(walls, 50, 95), *share(mapped, 50, 95), *kerbs, len(R['corners'])]
    print(('{:<9}{:>8.0f} {:>+6.2f}' + ' {:>6.2f} {:>5.2f} {:>5.2f}' * 2 + ' {:>7.2f} {:>5.2f}' * 5 + '{:>6}').format(*row), flush=True)
    bad = np.argsort(-np.maximum(edges[0], edges[1]))
    seen_at = []
    for j in bad:
        s = float(at[j])
        if max(edges[0][j], edges[1][j]) < 0.8 or len(seen_at) >= 6:
            break
        if all(min(abs(s - u), m - abs(s - u)) > 60 for u in seen_at):
            seen_at.append(s)
            print(f'            edge {max(edges[0][j], edges[1][j]):.2f} m off at the survey\'s {s:.0f}, {"left" if edges[0][j] > edges[1][j] else "right"}')
    if pictures:
        draw(name, R, L, g, sources, P, N, lay, E, y, at, level, pictures)
    return row


def draw(name, R, L, g, sources, P, N, lay, E, y, at, level, folder):
    os.makedirs(folder, exist_ok=True)
    photo = g.source(sources, L.o['photo'])
    corners = R['corners']
    order = sorted(range(len(corners)), key=lambda c: -corners[c]['turn'])[:9]
    size, scale = 640, 0.3
    sheet = Image.new('RGB', (size * 3, size * 3))
    for c, q in enumerate(sorted(order)):
        j = int(round(corners[q]['apex'] / (R['length'] / R['n']))) % R['n']
        mid = lay(P[j:j + 1])[0]
        ax = (np.arange(size) - size / 2) * scale
        gx, gz = np.meshgrid(mid[0] + ax, mid[1] + ax)
        im = Image.fromarray(photo.at(*L.earth(np.stack([gx, gz], -1))).clip(0, 255).astype(np.uint8))
        pen = ImageDraw.Draw(im)
        px = lambda p: [tuple(v) for v in (p - mid) / scale + size / 2]
        close = np.arange(j - 110, j + 111) % R['n']
        for side in (0, 1):
            sg = side * 2 - 1
            edge = R['half'][close]
            kerb = R['kerb'][side][close]
            for i in range(len(close) - 1):
                if kerb[i] > 0.3 and kerb[i + 1] > 0.3:
                    o = edge[i:i + 2] + R['gap'][side][close[i:i + 2]] + kerb[i:i + 2]
                    pen.line(px(lay(P[close[i:i + 2]] + N[close[i:i + 2]] * (sg * o)[:, None])), fill=(255, 230, 0), width=2)
            pen.line(px(lay(P[close] + N[close] * (sg * edge)[:, None])), fill=(0, 255, 255), width=1)
            pen.line(px(lay(P[close] + N[close] * (sg * R['edge'][side][close])[:, None])), fill=(255, 0, 255), width=1)
        pen.text((8, 8), f"{corners[q]['no']} {corners[q]['name']}", fill=(255, 255, 255))
        sheet.paste(im, (size * (c % 3), size * (c // 3)))
    sheet.save(os.path.join(folder, f'{name}-corners.jpg'), quality=86)

    # the heights: measured in grey, laid in red
    w, h = 1900, 420
    im = Image.new('RGB', (w, h), (250, 248, 244))
    pen = ImageDraw.Draw(im)
    v = y + level
    a, b = np.nanmin(v), np.nanmax(v)
    e = max(4, (b - a) * 0.08)
    yy = lambda q: h - 30 - (q - a + e) / (b - a + 2 * e) * (h - 60)
    k = np.arange(len(v))
    ok = np.isfinite(v)
    for i in k[ok]:
        x = 20 + i / len(v) * (w - 40)
        pen.rectangle((x - 1, yy(v[i]) - 2, x + 1, yy(v[i]) + 2), fill=(150, 150, 150))
    o = np.argsort(at)
    pen.line([(20 + at[i] / len(v) * (w - 40), yy(R['y'][i])) for i in o], fill=(210, 30, 40), width=1)
    pen.text((24, 8), f'{name}: height from {a:.1f} to {b:.1f} m, once round from the start line. Grey measured, red as laid', fill=(20, 20, 20))
    im.save(os.path.join(folder, f'{name}-height.png'))


def main():
    ap = argparse.ArgumentParser(description='How true the surveyed circuits are.')
    ap.add_argument('sources')
    ap.add_argument('--only', help='these, by name, with commas')
    ap.add_argument('--pictures', help='a folder for the pictures')
    args = ap.parse_args()
    g = tool('gt-survey')
    print('            lap m  of its    edges m            height m           camber /100   foot m        wall m        map m    kerbs, %  95%  corners')
    print('                  own, %    half   95%   all    half   95%   all     half   95%    half   95%    half   95%    half   95%     off    m')
    for name in LAPS:
        if (args.only and name not in args.only.split(',')) or not os.path.exists(os.path.join(ROOT, 'src', 'maps', 'gtring', 'real', f'{name}.js')):
            continue
        truth(args.sources, name, g, args.pictures)


if __name__ == '__main__':
    main()
