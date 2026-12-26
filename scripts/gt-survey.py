#!/usr/bin/env python3
"""
gt-survey.py: a famous circuit's road measured off public aerial photographs
and public laser height surveys, for scripts/gt-circuits.py to lay. Run by
hand on a machine with a network, never by the build or the simulator.

  python3 scripts/gt-survey.py SOURCES NAME look [FROM TO [WIDE]]
      the road unrolled, a picture every 250 m, in SOURCES/NAME/: along it
      runs left to right and across it top (left hand) to bottom (right hand),
      a tick every ten metres and a line every five. The photograph is above
      and the same with what has been measured drawn over it below.
  python3 scripts/gt-survey.py SOURCES NAME measure
      finds the two edges of the road and its height and camber, metre by
      metre, into SOURCES/NAME/auto.npz.
  python3 scripts/gt-survey.py SOURCES NAME ground
      the second half of that again, once somebody has said where the edges
      are that it got wrong.

WHERE THINGS ARE SAID. Everything is by `s`, metres round the lap from the
start line along OpenStreetMap's line, and `d`, metres right of that line.
What a machine cannot tell (which paint is a kerb, what a run off is made of,
where a wall stands) is written down by whoever looks at the pictures, in
scripts/gt-survey/NAME.json:

  left, right   [[s, d], ...] where the road's edge is, the outer side of its
                white line, laid over what was found: between two of them the
                edge is a line. A gap of more than 60 m between two leaves
                what was found alone
  kerb          [[side, s0, s1, wide, paint, 'high'?], ...] `paint` is its
                colours by letter in the order they come: r red, w white,
                g green, y yellow, b blue, k black, c bare concrete. 'high' is
                one that stands up, a sausage, behind or instead of a flat one
  kerbgap       [[side, s0, s1, metres], ...] where a kerb stands off the white
                line with tarmac between
  pave          [[side, s0, s1, wide], ...] tarmac past the edge, this wide
  gravel        [[side, s0, s1, from], ...] gravel from this far past the edge
                as far as the wall
  paint         [[side, s0, s1, from, to, colours], ...] the run off painted,
                between so far past the edge and so far, in stripes along it
  wall          [[side, [[s, out], ...]], ...] how far past the edge the first
                wall, rail or tyre stack is, all the way round, both sides
  tyres         [[side, s0, s1], ...] where that has tyres in front of it
  wood          [[side, [[s, out], ...]], ...] how far past the edge the trees
                begin, 200 where there are none to be seen
  thing         [[kind, s0, s1, d0, d1, high, note], ...] what stands by the
                road, d0 to d1 metres right of the LINE (left is minus): stand,
                roofed (a grandstand with a roof), pits, building, tower,
                bridge, gantry, screen, water, carpark, tents, tree (one worth
                having by itself), sign. `high` in metres is a judgement
  corner        [[s, name], ...] where each corner is tightest, and what WE
                call it
  bank          [[s0, s1, slope], ...] where the survey cannot see the camber
  height        [[s, metres], ...] the road's height where the ground survey
                is plainly wrong, a line between two of them
  old           [[east, south], ...] a piece of an older road that is seen and
                lies past the pictures, in metres of the line's own (Line.P)
  bridged       [[s0, s1], ...] where the road is on a bridge, and the ground
                survey sees what is under it

side is 0 for the left hand and 1 for the right.

WHAT IS USED, all of it published to be used, and credited in NOTICE:
  the photographs and heights are named in PLACES in scripts/gt-circuits.py.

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

import glob
import io
import json
import math
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
AGENT = 'Mozilla/5.0 (compatible; track-tool/1.0)'
WORLD = 20037508.342789244


def get(url, tries=12):
    for i in range(tries):
        try:
            q = urllib.request.Request(url, headers={'User-Agent': AGENT})
            with urllib.request.urlopen(q, timeout=90) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                return b''
            if i == tries - 1:
                raise
        except Exception:
            if i == tries - 1:
                raise
        time.sleep(1.5 * (i + 1) ** 1.5)
    return b''


def mercator(lat, lon):
    """Web Mercator metres."""
    return lon / 180 * WORLD, np.log(np.tan(np.radians(lat) / 2 + math.pi / 4)) / math.pi * WORLD


def utm32(lat, lon):
    """East and north in ETRS89 zone 32, good to a centimetre (Krueger)."""
    a, f = 6378137.0, 1 / 298.257222101
    n = f / (2 - f)
    A = a / (1 + n) * (1 + n**2 / 4 + n**4 / 64)
    al = [n / 2 - 2 * n**2 / 3 + 5 * n**3 / 16, 13 * n**2 / 48 - 3 * n**3 / 5, 61 * n**3 / 240]
    phi, lam = np.radians(lat), np.radians(np.asarray(lon) - 9)
    s = 2 * math.sqrt(n) / (1 + n)
    t = np.sinh(np.arctanh(np.sin(phi)) - s * np.arctanh(s * np.sin(phi)))
    xi, eta = np.arctan2(t, np.cos(lam)), np.arcsinh(np.sin(lam) / np.hypot(t, np.cos(lam)))
    e, no = eta, xi
    for j, k in enumerate(al, 1):
        e = e + k * np.cos(2 * j * xi) * np.sinh(2 * j * eta)
        no = no + k * np.sin(2 * j * xi) * np.cosh(2 * j * eta)
    return 500000 + 0.9996 * A * e, 0.9996 * A * no


class Tiles:
    """Squares of a public map, kept on disk and sampled between pixels."""

    def __init__(self, folder, o):
        self.o = o
        self.folder = folder
        self.kept = {}
        os.makedirs(folder, exist_ok=True)

    def url(self, x, y):
        z = self.o['z']
        w = 2 * WORLD / 2**z
        px = self.o.get('px', 256)
        box = (-WORLD + x * w, WORLD - (y + 1) * w, -WORLD + (x + 1) * w, WORLD - y * w)
        return self.o['url'].format(x=x, y=y, z=z, px=px, box=','.join(f'{v:.4f}' for v in box))

    def fetch(self, key):
        f = os.path.join(self.folder, f"{self.o['z']}_{key[0]}_{key[1]}")
        if not os.path.exists(f):
            raw = get(self.url(*key))
            with open(f + '.part', 'wb') as out:
                out.write(raw)
            os.replace(f + '.part', f)
        with open(f, 'rb') as g:
            return self.read(g.read())

    def read(self, raw):
        px = self.o.get('px', 256)
        kind = self.o.get('kind', 'photo')
        try:
            if kind == 'bil':
                a = np.frombuffer(raw, '<f4').reshape(px, px).astype(float)
                return np.where(a < -500, np.nan, a)[..., None]
            im = Image.open(io.BytesIO(raw))
            if kind == 'photo':
                return np.asarray(im.convert('RGB'))
            if kind == 'gsi':
                a = np.asarray(im.convert('RGB')).astype(np.int64)
                v = a[..., 0] * 65536 + a[..., 1] * 256 + a[..., 2]
                h = np.where(v < 2**23, v, v - 2**24) * 0.01
                return np.where(v == 2**23, np.nan, h)[..., None]
            a = np.asarray(im).astype(float)
            return np.where(a < -500, np.nan, a)[..., None]
        except Exception:
            return np.full((px, px, 3 if kind == 'photo' else 1), 0 if kind == 'photo' else np.nan)

    def at(self, lat, lon):
        px = self.o.get('px', 256)
        n = 2**self.o['z'] * px
        mx, my = mercator(np.asarray(lat), np.asarray(lon))
        u = (mx + WORLD) / (2 * WORLD) * n - 0.5
        v = (WORLD - my) / (2 * WORLD) * n - 0.5
        i, j = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
        fu, fv = (u - i)[..., None], (v - j)[..., None]
        need = set()
        for a in (0, 1):
            for b in (0, 1):
                tx, ty = (i + a) // px, (j + b) // px
                need |= set(map(tuple, np.unique(np.stack([tx.ravel(), ty.ravel()], 1), axis=0).tolist()))
        lack = [k for k in need if k not in self.kept]
        with ThreadPoolExecutor(self.o.get('at_once', 8)) as pool:
            for k, a in zip(lack, pool.map(self.fetch, lack)):
                self.kept[k] = a

        def g(a, b):
            tx, ty = (i + a) // px, (j + b) // px
            out = np.zeros(i.shape + (3 if self.o.get('kind', 'photo') == 'photo' else 1,))
            for k in need:
                m = (tx == k[0]) & (ty == k[1])
                if m.any():
                    out[m] = self.kept[k][(j + b)[m] % px, (i + a)[m] % px]
            return out

        r = (g(0, 0) * (1 - fu) + g(1, 0) * fu) * (1 - fv) + (g(0, 1) * (1 - fu) + g(1, 1) * fu) * fv
        return r if r.shape[-1] == 3 else r[..., 0]


class Sheets:
    """The Rhineland's heights: a file a kilometre square, a metre apart."""

    def __init__(self, folder, o):
        self.o, self.folder, self.kept = o, folder, {}
        os.makedirs(folder, exist_ok=True)

    def sheet(self, e, n):
        if (e, n) not in self.kept:
            f = os.path.join(self.folder, f'{e}_{n}.tif')
            if not os.path.exists(f):
                raw = get(self.o['url'].format(e=e, n=n))
                with open(f, 'wb') as out:
                    out.write(raw)
            Image.MAX_IMAGE_PIXELS = None
            self.kept[(e, n)] = np.asarray(Image.open(f)).astype(float)
        return self.kept[(e, n)]

    def at(self, lat, lon):
        e, n = utm32(lat, lon)
        out = np.full(np.shape(e), np.nan)
        for ke, kn in np.unique(np.stack([np.floor(e / 1000).ravel(), np.floor(n / 1000).ravel()], 1), axis=0).astype(int):
            m = (np.floor(e / 1000) == ke) & (np.floor(n / 1000) == kn)
            a = self.sheet(ke, kn)
            u = np.clip((e[m] - ke * 1000) - 0.5, 0, 998.999)
            v = np.clip((kn + 1) * 1000 - n[m] - 0.5, 0, 998.999)
            i, j = u.astype(int), v.astype(int)
            fu, fv = u - i, v - j
            out[m] = (a[j, i] * (1 - fu) + a[j, i + 1] * fu) * (1 - fv) + (a[j + 1, i] * (1 - fu) + a[j + 1, i + 1] * fu) * fv
        return np.where(out < -500, np.nan, out)


class Asked:
    """Wallonia's heights, half a metre apart, which are asked for a place at
    a time: so they are kept on a grid of their own, `apart` metres."""

    def __init__(self, folder, o):
        self.o, self.file, self.apart = o, os.path.join(folder, 'asked.json'), o.get('apart', 2)
        os.makedirs(folder, exist_ok=True)
        self.kept = {}
        if os.path.exists(self.file):
            with open(self.file, encoding='utf-8') as f:
                self.kept = json.load(f)

    def ask(self, key):
        i, j = map(int, key.split(','))
        lat, lon = j * self.apart / 111230.0, i * self.apart / 70900.0
        try:
            d = json.loads(get(self.o['url'].format(lat=lat, lon=lon, a=lon - 0.001, b=lat - 0.001, c=lon + 0.001, d=lat + 0.001)))
            return float(d['results'][0]['attributes']['Stretch.Pixel Value'])
        except Exception:
            return float('nan')

    def at(self, lat, lon):
        u, v = np.asarray(lon) * 70900.0 / self.apart, np.asarray(lat) * 111230.0 / self.apart
        i, j = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
        need = sorted({f'{a},{b}' for p in (0, 1) for q in (0, 1) for a, b in zip((i + p).ravel().tolist(), (j + q).ravel().tolist())} - set(self.kept))
        if need:
            with ThreadPoolExecutor(12) as pool:
                for k, h in zip(need, pool.map(self.ask, need)):
                    self.kept[k] = h
            with open(self.file, 'w', encoding='utf-8') as f:
                json.dump(self.kept, f)

        def g(p, q):
            return np.array([self.kept[f'{a},{b}'] for a, b in zip((i + p).ravel().tolist(), (j + q).ravel().tolist())]).reshape(i.shape)

        fu, fv = u - i, v - j
        return (g(0, 0) * (1 - fu) + g(1, 0) * fu) * (1 - fv) + (g(0, 1) * (1 - fu) + g(1, 1) * fu) * fv


KINDS = {'sheets': Sheets, 'asked': Asked}


def source(sources, o):
    return KINDS.get(o.get('kind'), Tiles)(os.path.join(sources, 'cache', o['id']), o)


# ----------------------------------------------------------------------------
# The line, a place a metre, from the start


def places():
    """scripts/gt-circuits.py, whose name an import cannot say."""
    import importlib.util

    spec = importlib.util.spec_from_file_location('gt_circuits', os.path.join(HERE, 'gt-circuits.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def survey_of(name):
    """NAME.json, and NAME.2.json and so on where two people shared a long
    one, laid end to end."""
    out = {}
    for f in sorted(glob.glob(os.path.join(HERE, 'gt-survey', f'{name}.json')) + glob.glob(os.path.join(HERE, 'gt-survey', f'{name}.[0-9].json'))):
        with open(f, encoding='utf-8') as g:
            for k, v in json.load(g).items():
                out[k] = out.get(k, []) + v if isinstance(v, list) else v
    return out


class Line:
    """OpenStreetMap's line for a circuit, smooth, a metre apart from the
    start line: P (east, south in metres), H (heading), and back to the earth."""

    def __init__(self, sources, name):
        g = places()
        o = g.WANT[name]
        self.o = o
        points, self.widths, self.geo = g.long_circuit(sources, o)
        s = g.along(points)
        n = int(round(s[-1] / 4))
        smooth = g.loop(points, s[:-1] / s[-1] * n, n, o['lam'])
        t = g.along(smooth)
        self.length = t[-1]
        self.n = int(round(self.length))
        u = (np.arange(self.n) * self.length / self.n + o['start']) % self.length
        q = np.r_[smooth, smooth[:2]]
        tt = np.r_[t, t[-1] + t[1]]
        self.P = np.c_[np.interp(u, tt, q[:, 0]), np.interp(u, tt, q[:, 1])]
        for _ in range(3):
            self.P = 0.25 * np.roll(self.P, 1, 0) + 0.5 * self.P + 0.25 * np.roll(self.P, -1, 0)
        d = np.roll(self.P, -1, 0) - np.roll(self.P, 1, 0)
        self.H = d / np.hypot(*d.T)[:, None]

    def earth(self, p):
        la, lo, kx, kz = self.geo
        return la - p[..., 1] / kz, lo + p[..., 0] / kx

    def across(self, i, d):
        """Places d metres right of the line at the i-ths."""
        i = np.asarray(i) % self.n
        return self.P[i][:, None, :] + np.stack([-self.H[i, 1], self.H[i, 0]], 1)[:, None, :] * np.asarray(d)[None, :, None]


def laid(L, auto, S, side):
    """The road's edge on one hand, a place a metre: what was found, and over
    it what somebody has said."""
    out = auto.copy()
    pts = sorted((p[0] % L.n, p[1]) for p in S.get(('left', 'right')[side], []))
    for a, b in zip(pts, pts[1:] + pts[:1]):
        gap = (b[0] - a[0]) % L.n
        if gap == 0 or gap > 60:
            out[int(round(a[0])) % L.n] = a[1]
            continue
        for q in range(int(gap) + 1):
            out[int(round(a[0] + q)) % L.n] = a[1] + (b[1] - a[1]) * q / gap
    return out


# ----------------------------------------------------------------------------
# Finding the edges


def edges(L, photo, half):
    """The two sides of the road: the way along the strip that keeps road on
    one side of it and something else on the other, by the best path."""
    d = np.arange(-22, 22.01, 0.2)
    A = np.zeros((L.n, len(d), 3), np.float32)
    for a in range(0, L.n, 500):
        i = np.arange(a, min(L.n, a + 500))
        A[i] = photo.at(*L.earth(L.across(i, d)))
    light = A.mean(2) + 1
    # colour without how light it is, and how light, against the road's own,
    # which is the middle of the strip's over sixty metres of it
    hue = A / light[..., None]
    own = np.abs(d) < 2.4
    m = np.stack([np.median(hue[:, own, c], 1) for c in range(3)], 1)
    ml = np.median(light[:, own], 1)

    def soft(v, w):
        k = np.ones(w) / w
        e = np.concatenate([v[-w:], v, v[:w]])
        return np.apply_along_axis(lambda q: np.convolve(q, k, 'same'), 0, e)[w:-w]

    m, ml = soft(m, 61), soft(ml[:, None], 31)[:, 0]
    off = np.abs(hue - m[:, None, :]).sum(2) * 4 + np.abs(np.log(light / ml[:, None])) * 0.9
    off = np.minimum(off, 1.2)
    k = np.ones(5) / 5
    off = np.apply_along_axis(lambda q: np.convolve(np.r_[q[-2:], q, q[:2]], k, 'valid'), 0, off)
    bright = np.apply_along_axis(lambda q: np.convolve(np.r_[q[-2:], q, q[:2]], k, 'valid'), 0, light)
    # a painted line: lighter than what is a little way either side of it
    ridge = np.clip((bright - 0.5 * (np.roll(bright, 4, 1) + np.roll(bright, -4, 1))) / ml[:, None], 0, 0.5)
    cum = np.cumsum(np.c_[np.zeros(L.n), off], 1)
    out = []
    w = 7
    for side in (0, 1):
        sg = side * 2 - 1
        cost = np.full((L.n, len(d)), 9.0)
        for c in range(w, len(d) - w):
            if not 2.6 < sg * d[c] < 13:
                continue
            lo = (cum[:, c] - cum[:, c - w]) / w
            hi = (cum[:, c + w] - cum[:, c]) / w
            inside, outside = (lo, hi) if side else (hi, lo)
            cost[:, c] = 1 + inside - outside - 1.3 * ridge[:, c] + 0.012 * np.abs(sg * d[c] - half)
        best = np.zeros((2 * L.n, len(d)), np.int16)
        run = cost[0].copy()
        for i in range(1, 2 * L.n):
            step = np.stack([np.r_[9e9, run[:-1]] + 0.06, run, np.r_[run[1:], 9e9] + 0.06])
            b = step.argmin(0)
            best[i] = b - 1
            run = step.min(0) + cost[i % L.n]
            run -= run.min()
        c = int(run.argmin())
        path = np.zeros(2 * L.n, int)
        for i in range(2 * L.n - 1, -1, -1):
            path[i] = c
            c += best[i, c]
        mid = np.r_[path[L.n : L.n + L.n // 2], path[L.n // 2 : L.n]]
        e = np.r_[path[L.n : L.n + L.n // 2], path[L.n // 2 : L.n]] if False else d[mid]
        out.append(soft(np.asarray(e, float)[:, None], 5)[:, 0])
    return out


def measure(sources, name, again=False):
    L = Line(sources, name)
    folder = os.path.join(sources, name)
    os.makedirs(folder, exist_ok=True)
    if again:
        kept = np.load(os.path.join(folder, 'auto.npz'))
        left, right = kept['left'], kept['right']
    else:
        left, right = edges(L, source(sources, L.o['photo']), L.o.get('width', 10) / 2)
    ground = source(sources, L.o['ground'])
    S = survey_of(name)
    lo, hi = laid(L, left, S, 0), laid(L, right, S, 1)
    # the road's own surface: a plane through what lies between its edges
    k = np.linspace(-0.42, 0.42, 7)
    mid, half = (lo + hi) / 2, (hi - lo) / 2
    across = np.stack([-L.H[:, 1], L.H[:, 0]], 1)
    p = L.P[:, None, :] + across[:, None, :] * (mid[:, None] + 2 * half[:, None] * k[None, :])[..., None]
    h = ground.at(*L.earth(p))
    x = 2 * half[:, None] * k[None, :]
    good = np.isfinite(h)
    hh = np.where(good, h, 0)
    c = good.sum(1).clip(1)
    mx = (x * good).sum(1) / c
    my = hh.sum(1) / c
    slope = ((x - mx[:, None]) * (hh - my[:, None]) * good).sum(1) / (((x - mx[:, None]) ** 2 * good).sum(1) + 1e-6)
    y = my - slope * mx
    y[good.sum(1) < 4] = np.nan
    slope[good.sum(1) < 4] = np.nan
    np.savez(os.path.join(folder, 'auto.npz'), left=left, right=right, y=y, slope=slope)
    w = right - left
    print(name, f'{L.length:.1f} m, width {np.percentile(w, 5):.1f} {np.median(w):.1f} {np.percentile(w, 95):.1f}, heights {np.nanmin(y):.1f} to {np.nanmax(y):.1f}, missing {np.isnan(y).sum()}, camber {np.nanpercentile(slope, 2):.3f} to {np.nanpercentile(slope, 98):.3f}')


# ----------------------------------------------------------------------------
# Looking


def look(sources, name, a=0, b=None, wide=0):
    """`wide` is how far either side to see, for more than the road itself:
    then the pictures are of half a kilometre each, called wide-*.png."""
    WIDE, RES, long = (wide, 0.4, 500) if wide else (36, 0.2, 250)
    L = Line(sources, name)
    photo = source(sources, L.o['photo'])
    folder = os.path.join(sources, name)
    os.makedirs(folder, exist_ok=True)
    f = os.path.join(folder, 'auto.npz')
    auto = np.load(f) if os.path.exists(f) else None
    S = survey_of(name)
    b = L.n if b is None else b
    d = np.arange(-WIDE, WIDE, RES)
    for s0 in range(int(a), int(b), long):
        s = s0 + np.arange(0, long + 10, RES)
        i = np.floor(s).astype(int)
        t = (s - i)[:, None]
        P = L.P[i % L.n] * (1 - t) + L.P[(i + 1) % L.n] * t
        H = L.H[i % L.n]
        p = P[:, None, :] + np.stack([-H[:, 1], H[:, 0]], 1)[:, None, :] * d[None, :, None]
        im = Image.fromarray(np.clip(photo.at(*L.earth(p)), 0, 255).astype(np.uint8).transpose(1, 0, 2))
        w, h = im.size
        out = Image.new('RGB', (w + 40, h * 2 + 44), 'white')
        g = ImageDraw.Draw(out)
        for k in (0, 1):
            y0 = 14 + k * (h + 16)
            out.paste(im, (40, y0))
            for q in range(-(WIDE // 5) * 5, WIDE, 10 if wide else 5):
                y = y0 + (q + WIDE) / RES
                g.line([(34, y), (40, y)], fill='black')
                g.text((4, y - 5), f'{q}', fill='black')
            for q in range(0, long + 11, 20 if wide else 10):
                x = 40 + q / RES
                g.line([(x, y0 - 4), (x, y0)], fill='black')
                if q % (40 if wide else 20) == 0:
                    g.text((x - 10, y0 - 15), str((s0 + q) % L.n), fill='black')
        y0 = 14 + h + 16

        def put(side, fn, colour, wide=1, s_from=s0, s_to=s0 + 10**6):
            pts = [(40 + (q - s0) / RES, y0 + (fn(q) + WIDE) / RES) for q in range(int(max(s_from, s0)), int(min(s_to, s0 + long + 10)) + 1, 2)]
            pts = [p for p in pts if y0 <= p[1] <= y0 + h]
            if len(pts) > 1:
                g.line(pts, fill=colour, width=wide)

        if auto is not None:
            E = [laid(L, auto['left'], S, 0), laid(L, auto['right'], S, 1)]
            for side in (0, 1):
                sg = side * 2 - 1
                put(side, lambda q, side=side: E[side][q % L.n], (255, 40, 40), 1)
                for what, colour in (('kerb', (255, 0, 255)), ('pave', (0, 220, 255)), ('gravel', (255, 230, 0))):
                    for r in S.get(what, []):
                        if r[0] == side:
                            for lap in (0, L.n):
                                put(side, lambda q, side=side, r=r: E[side][q % L.n] + sg * r[3], colour, 2, r[1] + lap, r[2] + lap)
                for what, colour in (('wall', (90, 255, 90)), ('wood', (0, 110, 40))):
                    for r in S.get(what, []):
                        if r[0] == side:
                            xs, ys = zip(*r[1])
                            for lap in (0, L.n):
                                put(side, lambda q, side=side, xs=xs, ys=ys, lap=lap: E[side][q % L.n] + sg * np.interp(q - lap, xs, ys), colour, 2, xs[0] + lap, xs[-1] + lap)
                for r in S.get('paint', []):
                    if r[0] == side:
                        for lap in (0, L.n):
                            for o in (r[3], r[4]):
                                put(side, lambda q, side=side, o=o: E[side][q % L.n] + sg * o, (255, 140, 0), 1, r[1] + lap, r[2] + lap)
            for r in S.get('thing', []):
                for lap in (0, L.n):
                    x0, x1 = (40 + (r[1] + lap - s0) / RES, 40 + (r[2] + lap - s0) / RES)
                    if x1 > 40 and x0 < w + 40:
                        ya, yb = (max(y0, min(y0 + h, y0 + (v + WIDE) / RES)) for v in sorted(r[3:5]))
                        g.rectangle([max(40, x0), ya, min(w + 40, x1), yb], outline=(255, 255, 255), width=2)
                        g.text((max(42, x0 + 3), ya + 2), r[0], fill=(255, 255, 255))
            for r in S.get('corner', []):
                for lap in (0, L.n):
                    x = 40 + (r[0] + lap - s0) / RES
                    if 40 <= x <= w + 40:
                        g.line([(x, y0), (x, y0 + h)], fill=(255, 255, 255))
                        g.text((x + 3, y0 + h - 12), r[1], fill=(255, 255, 255))
        out.save(os.path.join(folder, f"{'wide' if wide else 'strip'}-{s0:05d}.png"))
    print('drawn', name, a, b)


if __name__ == '__main__':
    src, who, what = sys.argv[1:4]
    if what in ('measure', 'ground'):
        measure(src, who, what == 'ground')
    else:
        look(src, who, *map(int, sys.argv[4:7]))
