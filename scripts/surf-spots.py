#!/usr/bin/env python3
"""
surf-spots.py: the ground, the reef and the houses of the eight real surf
spots, from open data to src/maps/surf/real/*.js. Run by hand, once, and its
output committed: the simulator never runs it and nothing in the build does.

  python3 scripts/surf-spots.py SOURCES [--out DIR] [--only NAME] [--look DIR]

SOURCES is a folder it fills with what it reads, none of it in the repository:

  osm/     the ways and nodes round each spot, from the OpenStreetMap API
           (c) OpenStreetMap contributors, Open Database Licence: coastlines,
           reefs, houses, roads, field walls
  cop/     Copernicus DEM GLO-30: the lie of the land, and what stands on the
           horizon. (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space
           GmbH 2014-2018, provided under COPERNICUS by the European Union
           and ESA; all rights reserved
  noaa/    the seabed and the shore of the four American spots, from the
           digital elevation models of NOAA's National Centers for
           Environmental Information: public domain
  usgs/    pictures from the air of three of those, from the USGS National
           Map: public domain. Read only for which field is which

WHAT IT DOES. Each spot has a FRAME: a place on the earth, and the way its
swell goes, which is +x in the map, with +z to the right of it. The place is
such that the line the wave breaks along, as ./wave.js works it out from the
spot's own numbers (LINES, printed by scripts/surf-lines.mjs), lies on the
real one, whose two ends are read off the surveys here (`a` and `b`). In that
frame it lays:

  fine, mid   two grids of heights, metres above the sea, and under it as far
              as the map has a floor. Where the source is a satellite's, whose
              cliffs are thirty metres wide, the shore is brought to the
              surveyed coastline and stood up as steep as it is (`shore`)
  far         a coarse one of everything out to the hills behind
  rim         how high the land beyond that stands all round, by its bearing
  bed         how deep the water is, for its colour
  cover       what the ground is, a class a cell (CLASSES)
  houses      a rectangle each, and how high; walls, a line each

Heights are written as steps from the plane through the three before, packed
small; ./shore.js reads them back.

Needs numpy, scipy and Pillow.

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
import math
import os
import subprocess
import urllib.request
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import ConvexHull, cKDTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEGREE = 111320.0
UA = {'User-Agent': 'surf-map-builder'}
FLOOR = -14.0
Image.MAX_IMAGE_PIXELS = None

CLASSES = ['none', 'wood', 'plough', 'pasture', 'road', 'sand', 'rock', 'paved']
NONE, WOOD, PLOUGH, PASTURE, ROAD, SAND, ROCK, PAVED = range(8)

# `a` where a heavy wave starts to break and `b` where it ends, latitude and
# longitude; `way` the swell's, degrees from north; the boxes in metres of the
# map: [x0, x1, z0, z1, step]; `shore` how the land meets the sea, [metres
# from the waterline, part of its height] by steps, for a satellite's heights
SPOTS = {
    'motu': dict(
        a=(-17.86868, -149.25165), b=(-17.86600, -149.25334), way=22,
        fine=[620, 980, -300, 420, 6], mid=[500, 1400, -900, 960, 20], far=[-1500, 9300, -5400, 5400, 90],
        shore=[(0, 0), (30, .55), (70, 1)], least=1.6, deep=[(0, .4), (60, 1.2), (160, 2.5)],
        reef=dict(flat=1.1, edge=[(0, 2.2), (35, 6), (90, 24), (200, 60)], lagoon=9.0)),
    'forte': dict(
        a=(39.612, -9.09042), b=(39.60669, -9.08748), way=120,
        fine=[-130, 830, -440, 400, 6], mid=[-330, 1410, -1000, 820, 20], far=[-2000, 8800, -5400, 5400, 90],
        shore=[(0, 0), (9, .3), (20, .8), (34, 1)], beach=[(0, 0), (60, .28), (110, .5), (170, 1)], least=1.2,
        deep=[(0, .3), (60, 2.5), (200, 7), (420, 12), (900, 20)]),
    'niho': dict(
        a=(20.94787, -156.29937), b=(20.94315, -156.30007), way=150,
        fine=[250, 730, -330, 530, 5], mid=[190, 1290, -950, 950, 20], far=[-1500, 11100, -6300, 6300, 100]),
    'fog': dict(
        a=(37.49199, -122.50534), b=(37.48902, -122.50084), way=90,
        fine=[170, 690, -800, -160, 5], mid=[90, 1290, -1300, 900, 20], far=[-1500, 11100, -6300, 6300, 100]),
    'stair': dict(
        a=(-43.21019, 147.75008), b=(-43.21005, 147.75438), way=45,
        fine=[-150, 450, -520, 80, 5], mid=[-250, 1290, -1160, 940, 20], far=[-2000, 8800, -5400, 5400, 90],
        shore=[(0, 0), (3, .02), (24, .055), (30, .3), (44, .82), (62, 1)], least=1.5,
        deep=[(0, .5), (25, 3), (60, 9), (160, 22), (400, 40)]),
    'cannon': dict(
        a=(21.66506, -158.05493), b=(21.66504, -158.05290), way=134,
        fine=[90, 470, -410, 410, 5], mid=[70, 1270, -1050, 1050, 20], far=[-1500, 11100, -6300, 6300, 100]),
    'banshee': dict(
        a=(54.46937, -8.47352), b=(54.47043, -8.46842), way=115,
        fine=[80, 620, -500, 440, 6], mid=[60, 1360, -1000, 1000, 20], far=[-3000, 13200, -8100, 8100, 135],
        shore=[(0, 0), (6, .12), (18, .3), (34, .72), (52, 1)], least=2.2,
        deep=[(0, .5), (30, 3), (80, 9), (200, 18), (600, 30)]),
    'bank': dict(a=(32.45329, -119.12811), b=(32.44869, -119.12239), way=105, sea=True),
}
BED = dict(x0=-520, z0=-960, size=1920, n=240)


def fetch(url, path):
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=240) as r:
            data = r.read()
        with open(path, 'wb') as out:
            out.write(data)
    return path


def sample(a, u, v):
    """`a` at column u and row v, smoothly."""
    return ndimage.map_coordinates(a, [np.asarray(v, float), np.asarray(u, float)], order=1, mode='nearest')


class Frame:
    """The map's metres, from latitude and longitude and back."""

    def __init__(self, name, line):
        w = SPOTS[name]
        self.way = w['way']
        self.mx = (line[0][0] + line[-1][0]) / 2
        self.mz = (line[0][1] + line[-1][1]) / 2
        self.lat = (w['a'][0] + w['b'][0]) / 2
        self.lon = (w['a'][1] + w['b'][1]) / 2
        self.kx = DEGREE * math.cos(math.radians(self.lat))
        h = math.radians(w['way'])
        self.s, self.c = math.sin(h), math.cos(h)

    def to(self, lat, lon):
        e = (np.asarray(lon) - self.lon) * self.kx
        n = (np.asarray(lat) - self.lat) * DEGREE
        return e * self.s + n * self.c + self.mx, e * self.c - n * self.s + self.mz

    def back(self, x, z):
        x = np.asarray(x, float) - self.mx
        z = np.asarray(z, float) - self.mz
        return self.lat + (x * self.c - z * self.s) / DEGREE, self.lon + (x * self.s + z * self.c) / self.kx


class Sources:
    def __init__(self, folder):
        self.folder = folder
        self.cop = {}

    def land(self, lat, lon):
        """Copernicus GLO-30, metres above the sea."""
        lat, lon = np.broadcast_arrays(np.asarray(lat, float), np.asarray(lon, float))
        out = np.zeros(lat.shape)
        for la in np.unique(np.floor(lat)):
            for lo in np.unique(np.floor(lon)):
                here = (np.floor(lat) == la) & (np.floor(lon) == lo)
                if not here.any():
                    continue
                t = f"{'N' if la >= 0 else 'S'}{abs(int(la)):02d}_00_{'E' if lo >= 0 else 'W'}{abs(int(lo)):03d}_00"
                if t not in self.cop:
                    try:
                        name = f'Copernicus_DSM_COG_10_{t}_DEM'
                        f = fetch(f'https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif', os.path.join(self.folder, 'cop', f'{t}.tif'))
                        self.cop[t] = np.asarray(Image.open(f)).astype(np.float32)
                    except urllib.error.HTTPError:
                        # a square with no land in it has no file
                        self.cop[t] = None
                a = self.cop[t]
                if a is not None:
                    h, w = a.shape
                    out[here] = sample(a, (lon[here] - lo) * w - .5, (la + 1 - lat[here]) * h - .5)
        return out

    def survey(self, name, frame, x0, x1, z0, z1):
        """NOAA's own, the sea's floor and the shore, over a box of the map."""
        la, lo = frame.back(np.array([x0, x1, x0, x1]), np.array([z0, z0, z1, z1]))
        box = [lo.min(), la.min(), lo.max(), la.max()]
        n = 1900
        url = ('https://gis.ngdc.noaa.gov/arcgis/rest/services/DEM_mosaics/DEM_all/ImageServer/exportImage?bbox='
               + ','.join(f'{v:.6f}' for v in box)
               + f'&bboxSR=4326&imageSR=4326&size={n},{n}&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image')
        a = np.asarray(Image.open(fetch(url, os.path.join(self.folder, 'noaa', f'{name}.tif')))).astype(float)
        return lambda lat, lon: sample(a, (np.asarray(lon) - box[0]) / (box[2] - box[0]) * n - .5, (box[3] - np.asarray(lat)) / (box[3] - box[1]) * n - .5)

    def photo(self, lat, lon, zoom=16):
        """The ground from the air, red green blue."""
        n = 2**zoom * 256
        s = np.sin(np.radians(lat))
        px = (np.asarray(lon) + 180) / 360 * n
        py = (0.5 - np.log((1 + s) / (1 - s)) / (4 * math.pi)) * n
        tx0, tx1, ty0, ty1 = int(px.min() // 256), int(px.max() // 256), int(py.min() // 256), int(py.max() // 256)
        im = Image.new('RGB', ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256))
        for ty in range(ty0, ty1 + 1):
            for tx in range(tx0, tx1 + 1):
                f = fetch(f'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{zoom}/{ty}/{tx}', os.path.join(self.folder, 'usgs', f'{zoom}_{tx}_{ty}.jpg'))
                im.paste(Image.open(f).convert('RGB'), ((tx - tx0) * 256, (ty - ty0) * 256))
        a = np.asarray(im).astype(float)
        return np.stack([sample(a[..., k], px - tx0 * 256 - .5, py - ty0 * 256 - .5) for k in range(3)], -1)

    def streets(self, name, frame):
        """OpenStreetMap's ways in the map's metres: (tags, [[x, z], ...])."""
        la, lo = frame.back(np.array([-900, 1500, -900, 1500]), np.array([-1300, -1300, 1100, 1100]))
        f = fetch('https://api.openstreetmap.org/api/0.6/map?bbox=' + ','.join(f'{v:.5f}' for v in (lo.min(), la.min(), lo.max(), la.max())), os.path.join(self.folder, 'osm', f'{name}.xml'))
        r = ET.parse(f).getroot()
        nodes = {q.get('id'): (float(q.get('lat')), float(q.get('lon'))) for q in r.iter('node')}
        ways = []
        for w in r.iter('way'):
            tags = {t.get('k'): t.get('v') for t in w.iter('tag')}
            p = [nodes[q.get('ref')] for q in w.iter('nd') if q.get('ref') in nodes]
            if len(p) > 1:
                x, z = frame.to(np.array([q[0] for q in p]), np.array([q[1] for q in p]))
                ways.append((tags, np.stack([x, z], -1)))
        return ways


def mesh(box):
    x0, x1, z0, z1, step = box
    return np.meshgrid(np.arange(x0, x1 + step / 2, step), np.arange(z0, z1 + step / 2, step))


def segments(ways, want):
    a, b = [], []
    for tags, p in ways:
        if want(tags):
            a.append(p[:-1])
            b.append(p[1:])
    return (np.concatenate(a), np.concatenate(b)) if a else (np.zeros((0, 2)), np.zeros((0, 2)))


def away(x, z, seg):
    """How far each place is from the nearest of some lines, and on which side
    of it, to the left of the way it was drawn being the land."""
    a, b = seg
    p = np.stack([x.ravel(), z.ravel()], -1)
    best = np.full(len(p), 1e9)
    side = np.zeros(len(p))
    d = b - a
    l2 = np.maximum(1e-9, (d * d).sum(-1))
    for i in range(0, len(p), 4000):
        q = p[i:i + 4000, None, :] - a[None]
        t = np.clip((q * d[None]).sum(-1) / l2, 0, 1)
        o = q - d[None] * t[..., None]
        r = np.sqrt((o * o).sum(-1))
        k = r.argmin(1)
        n = np.arange(len(k))
        best[i:i + 4000] = r[n, k]
        # a corner belongs to two of them: the one it is squarer to says
        near = r <= r[n, k][:, None] + 1e-6
        cr = (d[None, :, 0] * q[..., 1] - d[None, :, 1] * q[..., 0]) / np.sqrt(l2)[None]
        cr = np.where(near, cr, 0)
        side[i:i + 4000] = cr[n, np.abs(cr).argmax(1)]
    # +z is to the right of +x here, so the left of a line has a negative cross
    return (best * np.where(side < 0, 1, -1)).reshape(x.shape)


def steps(d, table):
    return np.interp(d, [q[0] for q in table], [q[1] for q in table])


def smooth(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def heights(name, frame, src, ways, coast, x, z, step):
    """Metres above the sea, and under it."""
    w = SPOTS[name]
    lat, lon = frame.back(x, z)
    if 'shore' not in w:
        at = src.survey(name, frame, -760, 1460, -1360, 1160)
        return at(lat, lon)
    raw = src.land(lat, lon)
    d = away(x, z, coast)
    # what the satellite saw inland, carried out to the coastline and smoothed
    # of the trees and roofs it could not see through
    sure = ((d > 26) & (raw > 1)).astype(float)
    soft = 16 / step
    near = ndimage.gaussian_filter(raw * sure, soft) / np.maximum(1e-6, ndimage.gaussian_filter(sure, soft))
    wide = ndimage.gaussian_filter(raw * sure, soft * 3.4) / np.maximum(1e-6, ndimage.gaussian_filter(sure, soft * 3.4))
    have = smooth(ndimage.gaussian_filter(sure, soft), .02, .3)
    h = wide + (near - wide) * have
    shape = w['shore']
    up = steps(d, shape)
    if 'beach' in w:
        # sand north of the headland, rock round it: ../surf/spots.js FORTE
        sand = 1 - smooth(z + 0.12 * (x - 430), 60, 150)
        up = up * (1 - sand) + steps(d, w['beach']) * sand
    h = np.maximum(h, w['least']) * up
    return np.where(d > 0, h, -steps(-d, w['deep']))


def rects(ways, box, most):
    """Every house as the smallest rectangle round it: x, z, half of its two
    sides, its bearing, how high."""
    out = []
    for tags, p in ways:
        if 'building' not in tags or len(p) < 4:
            continue
        c = p.mean(0)
        if not (box[0] < c[0] < box[1] and box[2] < c[1] < box[3]):
            continue
        try:
            q = p[ConvexHull(p).vertices]
        except Exception:
            continue
        best = None
        for i in range(len(q)):
            e = q[(i + 1) % len(q)] - q[i]
            t = math.atan2(e[1], e[0])
            cs, sn = math.cos(t), math.sin(t)
            u = q[:, 0] * cs + q[:, 1] * sn
            v = -q[:, 0] * sn + q[:, 1] * cs
            area = np.ptp(u) * np.ptp(v)
            if best is None or area < best[0]:
                mu, mv = (u.min() + u.max()) / 2, (v.min() + v.max()) / 2
                best = (area, mu * cs - mv * sn, mu * sn + mv * cs, np.ptp(u) / 2, np.ptp(v) / 2, t)
        if best[0] < 18:
            continue
        try:
            lv = float(tags.get('building:levels', '0'))
        except ValueError:
            lv = 0
        out.append([best[1], best[2], best[3], best[4], best[5], lv])
    out.sort(key=lambda r: math.hypot(r[0], r[1]))
    return out[:most]


def paint(size, box, shapes):
    """A picture of the map's own metres, a class a cell."""
    x0, z0, m = box
    im = Image.new('L', size, 0)
    d = ImageDraw.Draw(im)
    for kind, p, wide in shapes:
        q = [((a - x0) / m, (b - z0) / m) for a, b in p]
        if wide:
            d.line(q, fill=kind, width=max(1, round(wide / m)))
        elif len(q) > 2:
            d.polygon(q, fill=kind)
    return np.asarray(im).copy()


ROADS = {'motorway': 9, 'trunk': 8, 'primary': 8, 'secondary': 7, 'tertiary': 6, 'residential': 5, 'unclassified': 5, 'service': 4, 'track': 3.4, 'path': 2.6, 'footway': 2.6, 'steps': 2.6, 'pedestrian': 5, 'living_street': 5}


# what is open ground, by the tag: a farm by the Atlantic is grass, and one
# under the trade winds is red earth
FIELD = {'banshee': PASTURE, 'fog': PASTURE, 'forte': PASTURE}


def cover(name, frame, src, ways, coast, box, m):
    x0, x1, z0, z1 = box
    nx, nz = int(round((x1 - x0) / m)), int(round((z1 - z0) / m))
    x, z = np.meshgrid(x0 + (np.arange(nx) + .5) * m, z0 + (np.arange(nz) + .5) * m)
    shapes = []
    for tags, p in ways:
        use = tags.get('landuse') or tags.get('natural') or tags.get('leisure') or ''
        shut = np.hypot(*(p[0] - p[-1])) < 1
        kind = {'forest': WOOD, 'wood': WOOD, 'scrub': WOOD, 'farmland': FIELD.get(name, PLOUGH), 'orchard': FIELD.get(name, PLOUGH), 'meadow': PASTURE, 'grass': PASTURE, 'grassland': PASTURE, 'park': PASTURE, 'beach': SAND, 'sand': SAND, 'bare_rock': ROCK, 'residential': NONE}.get(use)
        if kind and shut:
            shapes.append((kind, p, 0))
        elif tags.get('amenity') == 'parking' and shut:
            shapes.append((PAVED, p, 0))
        elif tags.get('man_made') in ('breakwater', 'pier', 'groyne'):
            shapes.append((ROCK, p, 0 if shut else 12))
    c = paint((nx, nz), (x0, z0, m), shapes)
    if name in ('niho', 'fog', 'cannon'):
        # from the air: green and dark is trees, green and bright is grass,
        # brown is ploughed
        lat, lon = frame.back(x, z)
        a = src.photo(lat, lon)
        a = np.stack([ndimage.gaussian_filter(a[..., k], 1.2) for k in range(3)], -1)
        r, g, b = a[..., 0], a[..., 1], a[..., 2]
        v = a.mean(-1)
        rough = np.sqrt(np.maximum(0, ndimage.gaussian_filter(v * v, 2) - ndimage.gaussian_filter(v, 2) ** 2))
        green = g - (r + b) / 2
        got = np.full(c.shape, PASTURE)
        got[(v < 62) & (green > 1)] = WOOD
        got[(rough > 9) & (v < 105) & (green > 2)] = WOOD
        got[(r - g > 3) & (v < 120)] = PLOUGH
        got[(r > 150) & (g > 140) & (b > 110)] = PAVED
        got = ndimage.median_filter(got, 9)
        keep = c == NONE
        c[keep] = got[keep]
        if name == 'fog':
            # the reef and the breakwater behind it are bare rock
            c[(z > -440) & (c != ROAD)] = ROCK
    if name in ('motu', 'stair', 'forte'):
        # nobody drew what grows here: woods to the shore on the island and
        # over the dark cliffs, sand and scrub round the fort
        d = away(x, z, coast)
        bare = c == NONE
        if name == 'motu':
            c[bare & (d > 14)] = WOOD
        elif name == 'stair':
            c[bare & (d > 74)] = WOOD
            c[bare & (d <= 74)] = ROCK
        else:
            wide = 175 * np.clip((95 - z) / 130, 0, 1)
            sand = (z < 90) & (x < 50 + 0.36 * (z + 1000) + wide)
            c[bare & sand] = SAND
            c[bare & ~sand & (d < 26)] = ROCK
            c[(c == NONE) & (d >= 26)] = PASTURE
    lines = [(ROAD, p, ROADS[tags['highway']]) for tags, p in ways if tags.get('highway') in ROADS]
    r = paint((nx, nz), (x0, z0, m), lines)
    c[r > 0] = r[r > 0]
    return c


# ---------------------------------------------------------------- packing


def varint(values):
    out = bytearray()
    for v in values:
        v = int(v)
        v = (v << 1) ^ (v >> 63)
        v &= (1 << 64) - 1
        while v > 127:
            out.append((v & 127) | 128)
            v >>= 7
        out.append(v)
    return base64.b64encode(bytes(out)).decode()


def packed(h, unit):
    q = np.round(h / unit).astype(np.int64)
    p = q.copy()
    p[1:, :] -= q[:-1, :]
    p[:, 1:] -= q[:, :-1]
    p[1:, 1:] += q[:-1, :-1]
    # the first of each row and column are steps from the one before alone
    p[0, 1:] = q[0, 1:] - q[0, :-1]
    p[1:, 0] = q[1:, 0] - q[:-1, 0]
    return varint(p.ravel())


def runs(c):
    f = c.ravel()
    cut = np.flatnonzero(np.diff(f)) + 1
    at = np.concatenate([[0], cut])
    n = np.diff(np.concatenate([at, [len(f)]]))
    out = []
    for a, k in zip(at, n):
        out += [int(f[a]), int(k)]
    # both are never negative, so half of what varint could hold goes unused
    return varint(out)


def grid(box, h, unit):
    x0, x1, z0, z1, step = box
    return dict(x0=x0, z0=z0, step=step, nx=h.shape[1], nz=h.shape[0], unit=unit, h=packed(h, unit))


HEAD = '''/*
 * {name}.js: the ground, the reef and the houses of {title}, as they
 * are. Made by scripts/surf-spots.py and not by hand. {what}
 * NOTICE has each in full.
 *
 * This file is part of WebFPVSimulator.
 *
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
'''


def rim(frame, src, eye=8.0):
    """How high the land stands past the far grid: for each bearing of the
    map, a part of a turn, the tangent of its angle, in three rings."""
    n = 720
    a = np.arange(n) / n * 2 * math.pi
    out = []
    for r0, r1 in ((7000, 13000), (13000, 26000), (26000, 60000)):
        top = np.zeros(n)
        for r in np.arange(r0, r1, 60 if r1 < 20000 else 150):
            lat, lon = frame.back(np.cos(a) * r, np.sin(a) * r)
            h = src.land(lat, lon) - r * r / 12742000 * .87 - eye
            top = np.maximum(top, np.where(h > 0, h / r, 0))
        out.append(top)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sources')
    ap.add_argument('--out', default=os.path.join(ROOT, 'src/maps/surf/real'))
    ap.add_argument('--only')
    ap.add_argument('--look')
    o = ap.parse_args()
    line = json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'scripts/surf-lines.mjs')]))
    src = Sources(o.sources)
    os.makedirs(o.out, exist_ok=True)
    for name, w in SPOTS.items():
        if o.only and name not in o.only.split(','):
            continue
        frame = Frame(name, line[f'surf{name}'])
        data = {}
        b = BED
        m = b['size'] / b['n']
        bx, bz = np.meshgrid(b['x0'] + (np.arange(b['n']) + .5) * m, b['z0'] + (np.arange(b['n']) + .5) * m)
        ways = [] if w.get('sea') else src.streets(name, frame)
        coast = segments(ways, lambda t: t.get('natural') == 'coastline')
        if w.get('sea'):
            at = src.survey(name, frame, -760, 1460, -1360, 1160)
            depth = -at(*frame.back(bx, bz))
            # the survey's cells are ninety metres; the rock's own top is not in it
            r = np.hypot(bx - 120, (bz + 30) * 1.3)
            depth = np.maximum(2, depth - 15 * np.exp(-(r / 90) ** 2) - 5 * np.exp(-(r / 260) ** 2))
        else:
            for k, unit in (('fine', .1), ('mid', .2)):
                x, z = mesh(w[k])
                h = np.maximum(FLOOR, heights(name, frame, src, ways, coast, x, z, w[k][4]))
                data[k] = (x, z, h, unit)
            # the fine one meets the middle one on its edge
            x, z, h, _ = data['fine']
            mx0, _, mz0, _, ms = w['mid']
            big = sample(data['mid'][2], (x - mx0) / ms, (z - mz0) / ms)
            fx0, fx1, fz0, fz1, fs = w['fine']
            edge = np.minimum.reduce([x - fx0, fx1 - x, z - fz0, fz1 - z])
            t = smooth(edge, 0, 4 * fs)
            data['fine'] = (x, z, big + (h - big) * t, .1)
            x, z = mesh(w['far'])
            lat, lon = frame.back(x, z)
            data['far'] = (x, z, np.maximum(-20, np.where(src.land(lat, lon) > .8, src.land(lat, lon), -20)), 1)
            depth = -heights(name, frame, src, ways, coast, bx, bz, m)
            if 'reef' in w:
                # the coral: a flat a man can stand on, a wall on the sea's
                # side of it, and the still lagoon behind
                q = w['reef']
                pic = paint((b['n'], b['n']), (b['x0'], b['z0'], m), [(1, p, 0) for t, p in ways if t.get('natural') == 'reef' and np.hypot(*(p[0] - p[-1])) < 1])
                inn = ndimage.distance_transform_edt(pic) * m
                out = ndimage.distance_transform_edt(1 - pic) * m
                shoal = np.where(pic > 0, q['flat'] + 3.2 * np.exp(-inn / 14), 0)
                sea = steps(out, q['edge'])
                calm = np.minimum(q['lagoon'], 1.5 + out * .12)
                behind = smooth(bx, 330, 520)
                depth = np.where(pic > 0, shoal, sea * (1 - behind) + np.minimum(calm + 6 * behind, sea) * behind)
                dry = away(bx, bz, coast)
                depth = np.where(dry > -70, np.minimum(depth, steps(-dry, w['deep']) + smooth(-dry, 40, 70) * 30), depth)
                depth = np.where(dry > 0, -2, depth)
        v = np.clip(np.sqrt(np.clip(depth, 0, 40) / 40) * 255, 0, 255).astype(np.uint8)
        js = [f"  bed: {{ x0: {b['x0']}, z0: {b['z0']}, size: {b['size']}, n: {b['n']}, d: '{packed(v.astype(float), 1)}' }},"]
        for k in data:
            x, z, h, unit = data[k]
            g = grid(w[k], h, unit)
            js.append(f"  {k}: {{ x0: {g['x0']}, z0: {g['z0']}, step: {g['step']}, nx: {g['nx']}, nz: {g['nz']}, unit: {g['unit']}, h: '{g['h']}' }},")
        if data:
            r = rim(frame, src)
            js.append('  rim: [' + ', '.join(f"'{varint(np.diff(np.concatenate([[0], np.round(q * 8000)])))}'" for q in r) + '],')
            cm = 3
            cx0, cx1, cz0, cz1, _ = w['mid']
            c = cover(name, frame, src, ways, coast, (cx0, cx1, cz0, cz1), cm)
            js.append(f"  cover: {{ x0: {cx0}, z0: {cz0}, step: {cm}, nx: {c.shape[1]}, nz: {c.shape[0]}, c: '{runs(c)}' }},")
            hs = rects(ways, w['mid'], 1400)
            js.append('  houses: \'' + varint(np.round(np.array([[q[0] * 10, q[1] * 10, q[2] * 10, q[3] * 10, q[4] * 1000, q[5]] for q in hs]).ravel() if hs else [])) + '\',')
            walls = [p for t, p in ways if t.get('barrier') in ('wall', 'fence', 'hedge', 'retaining_wall') and w['mid'][0] < p[:, 0].mean() < w['mid'][1] and w['mid'][2] < p[:, 1].mean() < w['mid'][3]]
            js.append('  walls: [' + ', '.join(f"'{varint(np.diff(np.concatenate([[[0, 0]], np.round(p * 10)]), axis=0).ravel())}'" for p in walls) + '],')
        what = ('From NOAA\'s surveys, the\n * Copernicus DEM and OpenStreetMap, (c) its contributors, Open Database\n * Licence.' if 'shore' not in w else 'From the Copernicus DEM\n * and OpenStreetMap, (c) its contributors, Open Database Licence.')
        out = os.path.join(o.out, f'{name}.js')
        with open(out, 'w') as f:
            f.write(HEAD.format(name=name, title={'motu': 'Motu Mana', 'forte': 'Forte Grande', 'niho': 'Niho Nui', 'fog': 'Foghorn Ledge', 'stair': 'Devil\'s Stair', 'bank': 'Hundred Mile Bank', 'cannon': 'Cannon Reef', 'banshee': 'Banshee Head'}[name], what=what))
            f.write('\nexport default {\n' + '\n'.join(js) + '\n};\n')
        print(name, os.path.getsize(out) // 1024, 'KB', {k: data[k][2].shape for k in data}, len(js))
        if o.look:
            look(o.look, name, w, data, depth, b, line[f'surf{name}'], c if data else None, hs if data else [])


def look(folder, name, w, data, depth, b, line, c, hs):
    """A picture of what was made, for eyes."""
    os.makedirs(folder, exist_ok=True)
    s = 2
    X0, Z0, X1, Z1 = -700, -1000, 1300, 1000
    nx, nz = (X1 - X0) // s, (Z1 - Z0) // s
    x, z = np.meshgrid(X0 + np.arange(nx) * s, Z0 + np.arange(nz) * s)
    m = b['size'] / b['n']
    d = sample(depth, (x - b['x0']) / m - .5, (z - b['z0']) / m - .5)
    q = np.sqrt(np.clip(d, 0, 40) / 40)
    im = np.stack([90 * (1 - q) ** 2, 60 + 170 * (1 - q), 110 + 110 * (1 - q)], -1)
    for k in ('far', 'mid', 'fine'):
        if k not in data:
            continue
        x0, x1, z0, z1, st = w[k]
        h = sample(data[k][2], (x - x0) / st, (z - z0) / st)
        inn = (x >= x0) & (x <= x1) & (z >= z0) & (z <= z1)
        gz, gx = np.gradient(h, s)
        lit = np.clip((-gx * -.6 - gz * -.6 + .7) / np.sqrt(gx * gx + gz * gz + 1), 0, 1.3)
        col = np.full(h.shape + (3,), 170.0)
        if k != 'far':
            cx = np.clip(((x - w['mid'][0]) / 3).astype(int), 0, c.shape[1] - 1)
            cz = np.clip(((z - w['mid'][2]) / 3).astype(int), 0, c.shape[0] - 1)
            pal = np.array([[170, 170, 150], [50, 110, 60], [150, 95, 60], [140, 180, 90], [230, 225, 210], [240, 220, 160], [120, 110, 110], [200, 200, 205]], float)
            col = pal[c[cz, cx]]
        up = inn & (h > 0)
        im[up] = (col * lit[..., None])[up]
    p = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))
    dr = ImageDraw.Draw(p)
    for r in hs:
        cs, sn = math.cos(r[4]), math.sin(r[4])
        dr.polygon([((r[0] + a * r[2] * cs - e * r[3] * sn - X0) / s, (r[1] + a * r[2] * sn + e * r[3] * cs - Z0) / s) for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))], fill=(220, 90, 50))
    dr.line([((a - X0) / s, (e - Z0) / s) for a, e, *_ in line], fill=(255, 0, 255), width=3)
    for g in range(-600, 1300, 200):
        dr.text(((g - X0) / s, 2), f'x{g}', fill=(255, 255, 255))
    for g in range(-1000, 1000, 200):
        dr.text((2, (g - Z0) / s), f'z{g}', fill=(255, 255, 255))
    p.save(os.path.join(folder, f'{name}.png'))


if __name__ == '__main__':
    main()
