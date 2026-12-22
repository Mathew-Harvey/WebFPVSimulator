#!/usr/bin/env python3
"""
gt-circuits.py: the four circuits that lie on real ground, from open data to
src/maps/gtring/real/*.js. Run by hand, once, and its output committed: the
simulator never runs it and nothing in the build does.

  python3 scripts/gt-circuits.py SOURCES [--out DIR]

SOURCES is a folder with what it reads, none of which is in the repository:

  nord.xml       the long circuit's relation, 38566, with its ways and nodes,
                 from the OpenStreetMap API: .../api/0.6/relation/38566/full
                 (c) OpenStreetMap contributors, Open Database Licence
  Monza.csv, Spa.csv, Nuerburgring.csv
                 tracks/ of the TUM racetrack database: a middle line and the
                 width each side of it. LGPL-3.0, from OpenStreetMap too
  circuits.json  f1-circuits.geojson of bacinger/f1-circuits, MIT: only to
                 find where on the earth the three lines above lie, which
                 their own files do not say
  tiles/         filled by this: Terrain Tiles on AWS (EU-DEM, SRTM and
                 others), the heights

WHAT IT DOES. The line is laid through its points as one smooth loop, a place
every four metres, and so are its widths and its heights. The heights are of
the ground with its trees on, seen from the air every six metres or so, so
the road's own are held much smoother than the land's. The whole is then
turned to have the start straight run where the pits of ../layout.js stand,
which are Ryusei Ring's, and the road is brought level past them. What is
round it is a grid of heights sixty metres apart. All of it is written as
steps from the number before, in centimetres.

Needs numpy and Pillow.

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
import json
import math
import os
import urllib.request
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STEP = 4
ZOOM = 14
DEGREE = 111320
# where the middle of the start line is in the map: layout.js's pits are by it
START = np.array([3.0, 232.0])
RELATION = '38566'

LICENCE = """
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY, without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */
"""

FROM_OSM = """its line, its
 * heights, its widths and the hills it runs through. Made by
 * scripts/gt-circuits.py and not by hand. The line and widths are from
 * OpenStreetMap, (c) OpenStreetMap contributors, Open Database Licence; the
 * heights from the Terrain Tiles on AWS (EU-DEM, SRTM and others), as
 * NOTICE says."""
FROM_TUM = """its line, its
 * heights, its widths and the land it lies in. Made by
 * scripts/gt-circuits.py and not by hand. The line and widths are from the
 * TUM racetrack database (LGPL-3.0, itself from OpenStreetMap, (c)
 * OpenStreetMap contributors, Open Database Licence); the heights from the
 * Terrain Tiles on AWS (EU-DEM, SRTM and others), as NOTICE says."""

# file: what it is, its source, where along it the start is, and by how much
# the line is smoothed (lam), how far each side of the start is level (flat)
# and over how far it comes back to its own heights (ease), all in metres
WANT = {
    'eifel': dict(says='the long road through the Eifel forest', start=20620, lead=600, lam=15, flat=235, ease=260),
    'parco': dict(says='the fast circuit in the royal park', csv='Monza', where='it-1922', start=130, lead=300, lam=2, flat=235, ease=200),
    'ardennes': dict(says='the circuit in the hills of the Ardennes', csv='Spa', where='be-1925', start=30, lead=200, lam=2, flat=150, ease=190),
    'eifelgp': dict(says='the short modern circuit in the Eifel', csv='Nuerburgring', where='de-1927', start=5000, lead=300, lam=2, flat=200, ease=200),
}


class Heights:
    """Metres above the sea at a latitude and longitude, from the tiles."""

    def __init__(self, folder):
        self.folder = folder
        self.tiles = {}
        os.makedirs(folder, exist_ok=True)

    def tile(self, x, y):
        if (x, y) not in self.tiles:
            f = os.path.join(self.folder, f'{ZOOM}_{x}_{y}.png')
            if not os.path.exists(f):
                url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png'
                with urllib.request.urlopen(url, timeout=30) as r, open(f, 'wb') as out:
                    out.write(r.read())
            a = np.asarray(Image.open(f).convert('RGB')).astype(float)
            self.tiles[(x, y)] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        return self.tiles[(x, y)]

    def at(self, lat, lon):
        n = 2**ZOOM * 256
        px = (lon + 180) / 360 * n - 0.5
        s = math.sin(math.radians(lat))
        py = (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n - 0.5
        x, y = math.floor(px), math.floor(py)
        u, v = px - x, py - y

        def g(a, b):
            return self.tile(a // 256, b // 256)[b % 256, a % 256]

        return (g(x, y) * (1 - u) + g(x + 1, y) * u) * (1 - v) + (g(x, y + 1) * (1 - u) + g(x + 1, y + 1) * u) * v


# A line is points in metres, x east and z south of its first point, with
# `geo` = (latitude, longitude, metres to a degree east) of that point.


def along(points):
    """How far each point is along the loop, and the loop's length last."""
    return np.r_[0, np.cumsum(np.hypot(*np.diff(np.r_[points, points[:1]], axis=0).T))]


def long_circuit(sources):
    r = ET.parse(os.path.join(sources, 'nord.xml')).getroot()
    nodes = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in r.findall('node')}
    ways = {w.get('id'): w for w in r.findall('way')}
    relation = [x for x in r.findall('relation') if x.get('id') == RELATION][0]
    places, widths = [], []
    for m in relation.findall('member'):
        if m.get('type') != 'way':
            continue
        way = ways[m.get('ref')]
        tags = {k.get('k'): k.get('v') for k in way.findall('tag')}
        for nd in way.findall('nd')[:-1]:
            places.append(nodes[nd.get('ref')])
            widths.append(float(tags.get('width', 8)))
    la0, lo0 = places[0]
    k = math.cos(math.radians(50.35)) * DEGREE
    return np.array([[(b - lo0) * k, -(a - la0) * DEGREE] for a, b in places]), np.array(widths), (la0, lo0, k)


def short_circuit(sources, csv, where):
    """The database's line, moved to the middle of the road by its widths and
    then turned and shifted onto the same circuit's outline on the earth."""
    with open(os.path.join(sources, 'circuits.json'), encoding='utf-8') as f:
        feature = [x for x in json.load(f)['features'] if x['properties']['id'] == where][0]
    c = feature['geometry']['coordinates']
    lo0, la0 = c[0][:2]
    k = math.cos(math.radians(la0)) * DEGREE
    outline = np.array([[(p[0] - lo0) * k, -(p[1] - la0) * DEGREE] for p in c])
    if np.allclose(outline[0], outline[-1]):
        outline = outline[:-1]
    a = np.loadtxt(os.path.join(sources, f'{csv}.csv'), delimiter=',')
    line = a[:, :2] * [1, -1]
    widths = a[:, 2] + a[:, 3]
    d = np.roll(line, -1, 0) - np.roll(line, 1, 0)
    d /= np.hypot(*d.T)[:, None]
    line = line + np.c_[-d[:, 1], d[:, 0]] * ((a[:, 2] - a[:, 3]) / 2)[:, None]

    n = 720

    def even(p):
        s = along(p)
        q = np.r_[p, p[:1]]
        u = np.arange(n) / n * s[-1]
        return np.c_[np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1])]

    one = np.array([1, 1j])
    want = even(outline)
    middle = want.mean(0)
    best = None
    for back in (0, 1):
        have = even(line[::-1] if back else line)
        for shift in range(n):
            t = np.roll(have, -shift, 0)
            p = (t - t.mean(0)) @ one
            q = (want - middle) @ one
            turn = np.conj(p) @ q
            turn /= abs(turn)
            e = np.sqrt(np.mean(abs(p * turn - q) ** 2))
            if best is None or e < best[0]:
                best = (e, back, turn, t.mean(0))
    _, back, turn, mean = best
    z = (line - mean) @ one * turn
    points = np.c_[z.real, z.imag] + middle
    if back:
        points, widths = points[::-1], widths[::-1]
    # a judgement and not a measurement: a little wider than the database has
    # it, and never under 9.4 m, so there is room for two abreast everywhere
    return points, np.maximum(widths * 1.08, 9.4), (la0, lo0, k)


def loop(values, at, n, lam, order=3):
    """n even places round a loop, `values` seen at places `at`, smooth."""
    a = np.zeros((n, n))
    b = np.zeros((n,) + values.shape[1:])
    for q, i in enumerate(at):
        f = i - math.floor(i)
        i0 = int(math.floor(i)) % n
        for p, u in ((i0, 1 - f), ((i0 + 1) % n, f)):
            for r, v in ((i0, 1 - f), ((i0 + 1) % n, f)):
                a[p, r] += u * v
            b[p] += u * values[q]
    co = {2: [1, -2, 1], 3: [-1, 3, -3, 1]}[order]
    k = np.convolve(co, co[::-1])
    for o, v in enumerate(k):
        a[np.arange(n), (np.arange(n) + o - len(co) + 1) % n] += lam * v
    return np.linalg.solve(a, b)


def steps(values, scale):
    """Whole numbers, each as its step from the one before."""
    v = [int(round(x * scale)) for x in values]
    return ' '.join(map(str, [v[0]] + [b - a for a, b in zip(v, v[1:])]))


def lay(points, widths, geo, heights, o, margin=420, apart=60):
    la0, lo0, k = geo
    s = along(points)
    n = int(round(s[-1] / STEP))
    at = s[:-1] / s[-1] * n
    line = loop(points, at, n, o['lam'])
    high = loop(np.array([heights.at(la0 - p[1] / DEGREE, lo0 + p[0] / k) for p in points])[:, None], at, n, 3e6)[:, 0]
    wide = loop(widths[:, None], at, n, 40, 2)[:, 0]

    # the start straight runs along -x
    i0 = int(round(o['start'] / STEP))
    a = line[(i0 + 20) % n] - line[(i0 - 20) % n]
    a /= np.hypot(*a)
    turn = np.array([[-a[0], -a[1]], [a[1], -a[0]]])
    origin = line[i0]
    lead = int(round(o['lead'] / STEP))
    line = np.roll((line - origin) @ turn.T + START, lead - i0, 0)
    high = np.roll(high, lead - i0)
    wide = np.roll(wide, lead - i0)

    # six metres over nothing at the line, and level past the pits
    base = high[lead]
    off = np.abs(((np.arange(n) - lead + n // 2) % n) - n // 2) * float(STEP)
    t = np.clip((off - o['flat']) / o['ease'], 0, 1)
    high = 6 + (high - base) * t * t * (3 - 2 * t)

    # the land, its tree tops softened once
    x0, z0 = np.floor((line.min(0) - margin) / apart) * apart
    nx = int(math.ceil((line[:, 0].max() + margin - x0) / apart)) + 1
    nz = int(math.ceil((line[:, 1].max() + margin - z0) / apart)) + 1
    land = np.zeros((nz, nx))
    for j in range(nz):
        for i in range(nx):
            q = (np.array([x0 + i * apart, z0 + j * apart]) - START) @ turn + origin
            land[j, i] = heights.at(la0 - q[1] / DEGREE, lo0 + q[0] / k) - base + 6
    e = np.pad(land, 1, mode='edge')
    land = (4 * e[1:-1, 1:-1] + 2 * (e[:-2, 1:-1] + e[2:, 1:-1] + e[1:-1, :-2] + e[1:-1, 2:]) + e[:-2, :-2] + e[2:, 2:] + e[:-2, 2:] + e[2:, :-2]) / 16

    low = min(land.min(), high.min())
    return '\n'.join([
        'export default {',
        f'  lead: {lead * STEP}, low: {low:.1f},',
        f"  x: '{steps(line[:, 0], 100)}',",
        f"  z: '{steps(line[:, 1], 100)}',",
        f"  y: '{steps(high, 100)}',",
        f"  w: '{steps(wide, 10)}',",
        f"  dem: {{ x0: {int(x0)}, z0: {int(z0)}, step: {apart}, nx: {nx}, nz: {nz}, h: '{steps(land.ravel(), 2)}' }},",
        '};', '',
    ])


def main():
    ap = argparse.ArgumentParser(description='Real circuits, from open data.')
    ap.add_argument('sources')
    ap.add_argument('--out', default=os.path.join(ROOT, 'src', 'maps', 'gtring', 'real'))
    args = ap.parse_args()
    heights = Heights(os.path.join(args.sources, 'tiles'))
    os.makedirs(args.out, exist_ok=True)
    for name, o in WANT.items():
        points, widths, geo = short_circuit(args.sources, o['csv'], o['where']) if 'csv' in o else long_circuit(args.sources)
        text = lay(points, widths, geo, heights, o)
        told = FROM_TUM if 'csv' in o else FROM_OSM
        head = f"/*\n * {name}.js: {o['says']}, as it lies: {told}\n *\n * This file is part of WebFPVSimulator.\n *{LICENCE}"
        with open(os.path.join(args.out, f'{name}.js'), 'w', encoding='utf-8') as f:
            f.write(f'{head}\n{text}')
        print(name, len(text))


if __name__ == '__main__':
    main()
