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
GEO = 'https://geoservices.wallonie.be/arcgis/rest/services'
LOM = 'https://www.cartografia.servizirl.it/arcgis2/rest/services/BaseMap'
SIX = 'https://maps.six.nsw.gov.au/arcgis/rest/services/public'
IMAGE = '/exportImage?bbox={box}&bboxSR=3857&imageSR=3857&size={px},{px}&f=image'
FLOATS = IMAGE + '&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation'
IGNF = 'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&CRS=EPSG:3857&BBOX={box}&WIDTH={px}&HEIGHT={px}'
# Each country's own photographs of itself from the air, and its heights.
GSI = dict(
    photo=dict(id='gsi-photo', z=18, url='https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg'),
    ground=dict(id='gsi-1m', z=17, kind='gsi', url='https://cyberjapandata.gsi.go.jp/xyz/dem1a_png/{z}/{x}/{y}.png'),
)
USGS = dict(
    photo=dict(id='usgs-photo', z=17, px=1024, at_once=2, url='https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer' + IMAGE + '&format=jpg'),
    ground=dict(id='usgs-1m', z=16, px=512, at_once=3, kind='float', url='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer' + FLOATS),
)
NSW = dict(
    photo=dict(id='nsw-photo', z=20, url=SIX + '/NSW_Imagery/MapServer/tile/{z}/{y}/{x}'),
    ground=dict(id='nsw-5m', z=15, kind='float', url=SIX + '/NSW_5M_Elevation/ImageServer' + FLOATS),
)
IGN = dict(
    photo=dict(id='ign-photo', z=18, px=512, url=IGNF + '&LAYERS=HR.ORTHOIMAGERY.ORTHOPHOTOS&STYLES=&FORMAT=image/jpeg'),
    ground=dict(id='ign-1m', z=16, px=512, kind='bil', url=IGNF + '&LAYERS=ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES&STYLES=normal&FORMAT=image/x-bil;bits=32'),
)
SPW = dict(
    photo=dict(id='spw-photo', z=18, px=512, url=GEO + '/IMAGERIE/ORTHO_LAST/MapServer/export?bbox={box}&bboxSR=3857&imageSR=3857&size={px},{px}&f=image&format=png24'),
    ground=dict(id='spw-50cm', kind='asked', apart=3, url=GEO + '/RELIEF/WALLONIE_MNT_2021_2022/MapServer/identify?geometry={lon:.7f},{lat:.7f}&geometryType=esriGeometryPoint&sr=4326&layers=all&tolerance=1&mapExtent={a:.6f},{b:.6f},{c:.6f},{d:.6f}&imageDisplay=400,400,96&returnGeometry=false&f=json'),
)
LOMBARDY = dict(
    photo=dict(id='lom-photo', z=18, px=512, url=LOM + '/Ortofoto2021/ImageServer' + IMAGE + '&format=png'),
    ground=dict(id='lom-5m', z=15, kind='float', url=LOM + '/DTM5_RL_img/ImageServer' + FLOATS),
)
RLP = dict(
    photo=dict(id='rlp-photo', z=18, px=512, url='https://geo4.service24.rlp.de/wms/rp_dop20.fcgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=rp_dop20&STYLES=&SRS=EPSG:3857&BBOX={box}&WIDTH={px}&HEIGHT={px}&FORMAT=image/jpeg'),
    ground=dict(id='rlp-1m', kind='sheets', url='https://geobasis-rlp.de/data/dgm1/current/tif/dgm1_32_{e}_{n}_1_rp_2025.tif'),
)
WANT = {
    'reiho': dict(says='the circuit under the sacred mountain', osm=['fuji.osm'], way='148622740', lat=35.37, even=8, start=4155, lead=300, lam=2, flat=330, ease=240, stiff=4e5, width=14, **GSI),
    'ridge': dict(says='the circuit in the dry golden hills', osm=['laguna.osm'], relation='21195763', lat=36.584, even=8, east=True, start=2522, lead=200, lam=2, flat=190, ease=170, stiff=3e3, width=12, **USGS),
    'mount': dict(says='the road over the mountain', osm=['bathurst.osm'], relation='6942508', lat=-33.448, even=8, east=True, start=244, lead=300, lam=3, flat=170, ease=170, stiff=2e4, width=10, **NSW),
    'nuit': dict(says='the long lap through the pines', osm=['lm1.osm', 'lm2.osm', 'lm3.osm', 'lm4.osm'], relation='2126739', lat=47.93, even=8, start=1422, lead=400, lam=3, flat=235, ease=240, stiff=3e6, width=11, **IGN),
    'ardennes': dict(says='the circuit in the hills of the Ardennes', osm=['spa1.osm', 'spa2.osm'], relation='284560', lat=50.436, even=8, start=6699, lead=200, lam=2, flat=150, ease=190, width=11, **SPW),
    'parco': dict(says='the fast circuit in the royal park', osm=['monza1.osm', 'monza2.osm'], relation='284565', lat=45.62, even=8, start=1929, lead=300, lam=2, flat=235, ease=200, width=11, **LOMBARDY),
    'eifelgp': dict(says='the short modern circuit in the Eifel', osm=['ngp.osm'], relation='38567', lat=50.33, even=8, start=3729, lead=300, lam=2, flat=200, ease=200, width=11, **RLP),
    'eifel': dict(says='the long road through the Eifel forest', osm=['nord.xml'], relation='38566', lat=50.35, even=8, start=20620, lead=600, lam=8, flat=235, ease=260, width=9, **RLP),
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


def long_circuit(sources, o):
    """A relation of OpenStreetMap's, or one closed way of it: its ways laid
    end to end the way they are driven, whichever way about they are listed."""
    nodes, ways, relations = {}, {}, {}
    for name in o['osm']:
        r = ET.parse(os.path.join(sources, name)).getroot()
        nodes.update({n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in r.findall('node')})
        ways.update({w.get('id'): w for w in r.findall('way')})
        relations.update({x.get('id'): x for x in r.findall('relation')})
    if 'way' in o:
        members = [o['way']]
    else:
        members = [m.get('ref') for m in relations[o['relation']].findall('member') if m.get('type') == 'way' and m.get('role') != 'pit_lane']
    runs = []
    for m in members:
        tags = {k.get('k'): k.get('v') for k in ways[m].findall('tag')}
        runs.append(([nd.get('ref') for nd in ways[m].findall('nd')], float(tags.get('width', o.get('width', 8))), tags.get('oneway') == 'yes'))
    # from the first of them, or the first that says which way it is driven,
    # on along whichever begins where the last one ended
    at = next((i for i, r in enumerate(runs) if r[2]), 0)
    if not any(r[2] for r in runs) and len(runs) > 1 and runs[0][0][-1] not in runs[1][0]:
        runs = [(r[0][::-1], r[1], r[2]) for r in runs[::-1]]
    home = runs[at][0][0]
    places, widths = [], []
    left = list(runs)
    run = left.pop(at)
    while True:
        for ref in run[0][:-1]:
            places.append(nodes[ref])
            widths.append(run[1])
        end = run[0][-1]
        if end == home:
            break
        on = [r for r in left if r[0][0] == end] or [r for r in left if r[0][-1] == end and not r[2]]
        assert on, f'a gap in the road at {end}'
        run = on[0]
        left.remove(run)
        if run[0][0] != end:
            run = (run[0][::-1], run[1], run[2])
    la0, lo0 = places[0]
    # metres to a degree east and to a degree north, on the earth as it is
    p = math.radians(o['lat'])
    k = 111412.84 * math.cos(p) - 93.5 * math.cos(3 * p) if 'photo' in o else math.cos(p) * DEGREE
    kz = 111132.92 - 559.82 * math.cos(2 * p) + 1.175 * math.cos(4 * p) if 'photo' in o else DEGREE
    line, widths = np.array([[(b - lo0) * k, -(a - la0) * kz] for a, b in places]), np.array(widths)
    if 'even' in o:
        # a straight is drawn with a point at each end of it and nothing
        # between, and a smooth curve through those bows out on the way
        full, wide = [], []
        for i, p in enumerate(line):
            q = line[(i + 1) % len(line)]
            m = max(1, int(math.ceil(np.hypot(*(q - p)) / o['even'])))
            full += [p + (q - p) * j / m for j in range(m)]
            wide += [widths[i]] * m
        line, widths = np.array(full), np.array(wide)
    return line, widths, (la0, lo0, k, kz)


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
    la0, lo0, k, kz = geo
    s = along(points)
    n = int(round(s[-1] / STEP))
    at = s[:-1] / s[-1] * n
    line = loop(points, at, n, o['lam'])
    high = loop(np.array([heights.at(la0 - p[1] / kz, lo0 + p[0] / k) for p in points])[:, None], at, n, o.get('stiff', 3e6))[:, 0]
    wide = loop(widths[:, None], at, n, 40, 2)[:, 0]

    # the start straight runs along -x
    i0 = int(round(o['start'] / STEP))
    a = line[(i0 + 20) % n] - line[(i0 - 20) % n]
    a /= np.hypot(*a)
    # (or along +x, `east`, where the lap is driven the other way round: the
    # pits are inside a circuit whichever way about it goes)
    turn = np.array([[-a[0], -a[1]], [a[1], -a[0]]]) * (-1 if o.get('east') else 1)
    origin = line[i0]
    lead = int(round(o['lead'] / STEP))
    line = np.roll((line - origin) @ turn.T + START, lead - i0, 0)
    high = np.roll(high, lead - i0)
    wide = np.roll(wide, lead - i0)

    # a map's idea of how wide a road is comes in whole metres or not at all:
    # what it is known to be, from so far past the line on
    if 'wide' in o:
        past = ((np.arange(n) - lead) % n) * float(STEP)
        at_, w_ = zip(*o['wide'])
        wide = loop(np.interp(past, list(at_) + [n * STEP], list(w_) + [w_[0]])[:, None], np.arange(n, dtype=float), n, 40, 2)[:, 0]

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
            land[j, i] = heights.at(la0 - q[1] / kz, lo0 + q[0] / k) - base + 6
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
    ap.add_argument('--only', help='these, by name, with commas')
    ap.add_argument('--out', default=os.path.join(ROOT, 'src', 'maps', 'gtring', 'real'))
    args = ap.parse_args()
    heights = Heights(os.path.join(args.sources, 'tiles'))
    os.makedirs(args.out, exist_ok=True)
    for name, o in WANT.items():
        if args.only and name not in args.only.split(','):
            continue
        points, widths, geo = short_circuit(args.sources, o['csv'], o['where']) if 'csv' in o else long_circuit(args.sources, o)
        text = lay(points, widths, geo, heights, o)
        told = FROM_TUM if 'csv' in o else FROM_OSM
        head = f"/*\n * {name}.js: {o['says']}, as it lies: {told}\n *\n * This file is part of WebFPVSimulator.\n *{LICENCE}"
        with open(os.path.join(args.out, f'{name}.js'), 'w', encoding='utf-8') as f:
            f.write(f'{head}\n{text}')
        print(name, len(text))


if __name__ == '__main__':
    main()
