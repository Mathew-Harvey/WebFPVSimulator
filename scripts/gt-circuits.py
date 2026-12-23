#!/usr/bin/env python3
"""
gt-circuits.py: the circuits that lie on real ground, from public surveys to
src/maps/gtring/real/*.js. Run by hand and its output committed: the
simulator never runs it and nothing in the build does.

  python3 scripts/gt-circuits.py SOURCES [--only NAME,NAME] [--out DIR]

SOURCES is a folder with what it reads, none of which is in the repository:

  *.osm, *.xml   pieces of the map of the world with the circuit's ways in
                 them, from the OpenStreetMap API: .../api/0.6/map?bbox=...
                 (c) OpenStreetMap contributors, Open Database Licence
  NAME/auto.npz  the road's edges, height and camber, metre by metre, as
                 scripts/gt-survey.py measured them
  cache/         the aerial photographs and laser height surveys it did that
                 on, kept as they are asked for: each country's own, named
                 below and in NOTICE

and scripts/gt-survey/NAME.json, what people looking at the photographs wrote
down: kerbs, run offs, walls, trees, buildings, the corners.

WHAT IT DOES. The middle of the road is half way between its two measured
edges, a place every four metres, with no more smoothing than the measuring
needs. Its height and its camber are the survey's own. Everything beside it
is carried over by how far round the lap it is and how far past the edge.
What stands there is put down on the ground in metres, turned the way it is
turned. The whole is then moved and turned so the start line is where the map
wants it with the road at six metres, and nothing about it is flattened. The
land round it is a grid of heights off the same survey, and where there is
forest is OpenStreetMap's. All of it is written as steps from the number
before.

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
import re
import warnings
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STEP = 4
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

TOLD = """its line,
 * its width, its heights and its camber, its kerbs, run offs and walls, and
 * what stands by it. Made by scripts/gt-circuits.py and not by hand, from
 * {from_}
 * and OpenStreetMap, (c) OpenStreetMap contributors, Open Database Licence:
 * NOTICE has all of it."""

GEO = 'https://geoservices.wallonie.be/arcgis/rest/services'
LOM = 'https://www.cartografia.servizirl.it/arcgis2/rest/services/BaseMap'
SIX = 'https://maps.six.nsw.gov.au/arcgis/rest/services/public'
IMAGE = '/exportImage?bbox={box}&bboxSR=3857&imageSR=3857&size={px},{px}&f=image'
FLOATS = IMAGE + '&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation'
IGNF = 'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&CRS=EPSG:3857&BBOX={box}&WIDTH={px}&HEIGHT={px}'
# Each country's own photographs of itself from the air, and its heights.
GSI = dict(
    from_='the photographs and the one metre laser survey of the\n * Geospatial Information Authority of Japan',
    photo=dict(id='gsi-photo', z=18, url='https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg'),
    ground=dict(id='gsi-1m', z=17, kind='gsi', url='https://cyberjapandata.gsi.go.jp/xyz/dem1a_png/{z}/{x}/{y}.png'),
)
USGS = dict(
    from_='the photographs (NAIP) and heights (3DEP) of the United\n * States Geological Survey, in the public domain',
    photo=dict(id='usgs-photo', z=17, px=1024, at_once=2, url='https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer' + IMAGE + '&format=jpg'),
    ground=dict(id='usgs-1m', z=16, px=512, at_once=3, kind='float', url='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer' + FLOATS),
)
NSW = dict(
    from_='the photographs and heights of Spatial Services, New\n * South Wales, (c) State of New South Wales, CC BY 4.0',
    photo=dict(id='nsw-photo', z=20, url=SIX + '/NSW_Imagery/MapServer/tile/{z}/{y}/{x}'),
    ground=dict(id='nsw-5m', z=15, kind='float', url=SIX + '/NSW_5M_Elevation/ImageServer' + FLOATS),
)
IGN = dict(
    from_='the photographs and heights (RGE ALTI) of IGN France,\n * Licence Ouverte 2.0',
    photo=dict(id='ign-photo', z=18, px=512, url=IGNF + '&LAYERS=HR.ORTHOIMAGERY.ORTHOPHOTOS&STYLES=&FORMAT=image/jpeg'),
    ground=dict(id='ign-1m', z=16, px=512, kind='bil', url=IGNF + '&LAYERS=ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES&STYLES=normal&FORMAT=image/x-bil;bits=32'),
)
SPW = dict(
    from_='the photographs and heights of the Service public de\n * Wallonie, CC BY 4.0',
    photo=dict(id='spw-photo', z=18, px=512, url=GEO + '/IMAGERIE/ORTHO_LAST/MapServer/export?bbox={box}&bboxSR=3857&imageSR=3857&size={px},{px}&f=image&format=png24'),
    ground=dict(id='spw-50cm', kind='asked', apart=3, url=GEO + '/RELIEF/WALLONIE_MNT_2021_2022/MapServer/identify?geometry={lon:.7f},{lat:.7f}&geometryType=esriGeometryPoint&sr=4326&layers=all&tolerance=1&mapExtent={a:.6f},{b:.6f},{c:.6f},{d:.6f}&imageDisplay=400,400,96&returnGeometry=false&f=json'),
)
LOMBARDY = dict(
    from_='the photographs (AGEA 2021) and heights of Regione Lombardia',
    photo=dict(id='lom-photo', z=18, px=512, url=LOM + '/Ortofoto2021/ImageServer' + IMAGE + '&format=png'),
    ground=dict(id='lom-5m', z=15, kind='float', url=LOM + '/DTM5_RL_img/ImageServer' + FLOATS),
)
RLP = dict(
    from_='the photographs and heights of (c) GeoBasis-DE / LVermGeoRP,\n * dl-de/by-2-0',
    photo=dict(id='rlp-photo', z=18, px=512, url='https://geo4.service24.rlp.de/wms/rp_dop20.fcgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=rp_dop20&STYLES=&SRS=EPSG:3857&BBOX={box}&WIDTH={px}&HEIGHT={px}&FORMAT=image/jpeg'),
    ground=dict(id='rlp-1m', kind='sheets', url='https://geobasis-rlp.de/data/dgm1/current/tif/dgm1_32_{e}_{n}_1_rp_2025.tif'),
)
# the land the two in the Eifel lie in, for its woods
NW = [f'eifelwoods{i}.osm' for i in range(1, 17)]
# what it is, where the map of the world has it, where along that the start
# is, how much of the lap goes before it, how far the map's own line is eased
# (the surveys are written against it: never change `lam` or `even`), whether
# the heights are close enough together to show camber (`fine`), how hard a
# hump may push a car that is flat out (`push`, m/s2: more on the two roads
# that are known for it), how short a rise or a dip is kept (`soft`, metres:
# less where the crests are what a place is known for), and how far off a wall
# is where nobody has said; `marks` are what is seen from the road and stands
# further off than the survey looks
WANT = {
    'reiho': dict(says='the circuit under the sacred mountain', osm=['reiho.osm'], way='148622740', lat=35.37, even=8, start=4155, lead=300, lam=2, width=14, marks=dict(peak=(35.36056, 138.72778)), **GSI),
    'ridge': dict(says='the circuit in the dry golden hills', osm=['ridge.osm'], relation='21195763', lat=36.584, even=8, east=True, start=2522, lead=200, lam=2, width=12, soft=30, **USGS),
    'mount': dict(says='the road over the mountain', osm=['mount.osm'], relation='6942508', lat=-33.448, even=8, east=True, start=244, lead=300, lam=3, width=10, fine=False, wall=2.0, push=13, **NSW),
    'nuit': dict(says='the long lap through the pines', osm=['nuit1.osm', 'nuit2.osm', 'nuit3.osm', 'nuit4.osm'], relation='2126739', lat=47.93, even=8, start=1422, lead=400, lam=3, width=11, apart=40, grain=24, **IGN),
    'ardennes': dict(says='the circuit in the hills of the Ardennes', osm=['ardennes1.osm', 'ardennes2.osm'], relation='284560', lat=50.436, even=8, start=6699, lead=200, lam=2, width=11, soft=30, **SPW),
    'parco': dict(says='the fast circuit in the royal park', osm=['parco1.osm', 'parco2.osm'], relation='284565', lat=45.62, even=8, start=1929, lead=300, lam=2, width=11, fine=False, **LOMBARDY),
    'eifelgp': dict(says='the short modern circuit in the Eifel', osm=['eifelgp.osm'], relation='38567', lat=50.33, even=8, start=3729, lead=300, lam=2, width=11, woods=NW, marks=dict(castle=(50.346741, 6.953517)), **RLP),
    'eifel': dict(says='the long road through the Eifel forest', osm=['eifel.xml'], relation='38566', lat=50.35, even=8, start=20620, lead=600, lam=8, width=9, apart=45, grain=24, wall=1.6, push=20, soft=30, woods=NW, marks=dict(castle=(50.346741, 6.953517)), **RLP),
}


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


def eased(values, cut, order=3):
    """Values at even places round a loop with what is shorter than `cut`
    places taken out, each place with a `cut` of its own if it is a list: the
    loop that lies nearest them and changes least."""
    n = len(values)
    co = {2: [1, -2, 1], 3: [-1, 3, -3, 1]}[order]
    lam = np.broadcast_to((np.asarray(cut, float) / (2 * math.pi)) ** (2 * order), (n,))
    a = np.eye(n)
    i = np.arange(n)
    for p, u in enumerate(co):
        for q, v in enumerate(co):
            a[(i + p) % n, (i + q) % n] += lam * u * v
    return np.linalg.solve(a, values)


def between(v, spans, n):
    """v, a value a metre, with each span of it made the line from what it is
    before to what it is after."""
    v = v.copy()
    for a, b in spans:
        a, b = int(math.floor(a)) - 1, int(math.ceil(b)) + 1
        for q in range(a, b + 1):
            v[q % n] = v[a % n] + (v[b % n] - v[a % n]) * (q - a) / (b - a)
    return v


def rounded(line, half, most=0.88):
    """The middle of the road laid no sharper than its inner edge can bear.

    A line `half` metres inside a bend of the middle that is less than that
    round folds over itself, and a car there is in two places at once. A real
    hairpin that is wider than it is sharp has a nose to it, whose radius is
    its own, and what goes round it as one road is a line nearer the nose: so
    where half the width is more than `most` of the middle's radius the
    middle is let in toward the inside, by as little and as smoothly as does.
    The inner edge, and its kerb, stay where they were measured. The outer
    one comes in by twice as much, over what is still tarmac (`came`).

    Gives the line and how far each place of it moved to its right."""
    n = len(line)
    soft = lambda v: 0.125 * np.roll(v, 1, 0) + 0.75 * v + 0.125 * np.roll(v, -1, 0)

    def bent(P):
        """The bend at each place as the ring will have it, and its right."""
        d = np.roll(P, -1, 0) - np.roll(P, 1, 0)
        long = np.hypot(*d.T)[:, None]
        N = np.stack([-d[:, 1], d[:, 0]], 1) / long
        return 8 * (((np.roll(P, -1, 0) + np.roll(P, 1, 0)) / 2 - P) * N).sum(1) / long[:, 0] ** 2, N

    N = bent(line)[1]
    k = bent(soft(line))[0]
    moved = np.zeros(n)
    sharp = [j for j in range(n) if half[j] * abs(k[j]) > most]
    while sharp:
        j = max(sharp, key=lambda q: half[q] * abs(k[q]))
        sg = np.sign(k[j])
        at = (j + np.arange(-16, 17)) % n
        see = (j + np.arange(-20, 21)) % n
        share = lambda v: ((half - v) * sg * bent(soft(line + N * (sg * v)[:, None]))[0])[see]
        v = np.zeros(n)
        D = np.diff(np.eye(len(at)), 2, axis=0) * 3
        for _ in range(60):
            f = share(v)
            J = np.array([(share(v + (np.arange(n) == q) * 0.01) - f) / 0.01 for q in at]).T
            over = f > most - 0.004
            if not over.any():
                break
            A, x = J[over], v[at]
            want = np.linalg.solve(0.002 * (np.eye(len(at)) * 0.1 + D.T @ D) + A.T @ A, A.T @ (most - 0.01 - f[over] + A @ x))
            v[at] = x + 0.4 * (np.maximum(0, want) - x)
        moved += sg * np.where(v < 0.01, 0, v)
        sharp = [q for q in sharp if q not in see]
    return line + N * moved[:, None], moved


COLOURS = dict(white=0xF1EEE6, cream=0xEFE3C4, grey=0xA9ABAD, silver=0xC6CACD, black=0x2B2A31, red=0xB8392F, orange=0xE07A2E, brown=0x7A5840, blue=0x2F66A8, green=0x55764C, yellow=0xE8BC34, sand=0xCDB48A, stone=0xA89F90, concrete=0xB6B0A6, turquoise=0x3FB3B8, tin=0xB4B8B8, slate=0x5B626C, glass=0x5E7F94, brick=0xA2553F, wood=0x8A6547, wooden=0x8A6547, steel=0x9AA0A6, terracotta=0xB5623F, tiled=0xA85E42)
OVER = ('roof', 'roofs', 'tiles', 'tiled', 'canopy', 'gable', 'gables', 'hip', 'top')


def shared(P, out, at):
    """How far out from each of a closed line's places another part of it is
    as near as the place itself is. `out` is which way, a unit each."""
    n = len(P)
    most = np.full(len(at), np.inf)
    for c, i in enumerate(at):
        D = P - P[i]
        to = D @ out[i]
        gap = np.abs(np.arange(n) - i)
        ok = (to > 0.02) & (np.minimum(gap, n - gap) >= 6)
        if ok.any():
            most[c] = ((D[ok] ** 2).sum(1) / (2 * to[ok])).min()
    return most


def colours(note):
    """What a note says a thing is painted: (its body, its roof), or None."""
    words = [w for w in re.findall(r"[a-z]+", note.lower())]
    body = roof = None
    for i, w in enumerate(words):
        if w not in COLOURS or (w == 'tin' and i and words[i - 1] in COLOURS) or (w == 'wood' and i and words[i - 1] in ('in', 'the')):
            continue
        c = np.array([COLOURS[w] >> 16, COLOURS[w] >> 8 & 255, COLOURS[w] & 255], float)
        if w == 'brick' and words[i + 1 : i + 2] == ['red']:
            continue
        near = words[max(0, i - 2) : i]
        if 'pale' in near or 'light' in near:
            c += (255 - c) * 0.42
        elif 'dark' in near:
            c *= 0.62
        v = int(c[0]) << 16 | int(c[1]) << 8 | int(c[2])
        after = words[i + 1 : i + 5]
        cut = next((k for k, q in enumerate(after) if q in COLOURS and q not in ('tin', 'tiled')), len(after))
        if w == 'tiled' or any(q in OVER for q in after[:cut]):
            roof = v if roof is None else roof
        else:
            body = v if body is None else body
    return body, roof


def forest(sources, o):
    """Where the map of the world says there are trees: rings of (lat, lon) in
    the order to draw them, big woods, the clearings in those, small woods."""
    big, open_, fill = [], [], []
    for name in o.get('woods', o['osm']):
        r = ET.parse(os.path.join(sources, name)).getroot()
        nodes = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in r.findall('node')}
        ways = {w.get('id'): [nd.get('ref') for nd in w.findall('nd')] for w in r.findall('way')}

        def wooded(x):
            t = {k.get('k'): k.get('v') for k in x.findall('tag')}
            return t.get('landuse') == 'forest' or t.get('natural') == 'wood'

        def ring(refs, to):
            p = [nodes[q] for q in refs if q in nodes]
            # one that runs off the piece of map there is says nothing
            if len(p) > 3 and refs[0] == refs[-1] and len(p) == len(refs):
                to.append(p)

        for w in r.findall('way'):
            if wooded(w) and ways[w.get('id')][0] == ways[w.get('id')][-1]:
                ring(ways[w.get('id')], fill)
        for x in r.findall('relation'):
            if not wooded(x):
                continue
            for role, to in (('outer', big), ('inner', open_)):
                left = [ways[m.get('ref')] for m in x.findall('member') if m.get('role') == role and m.get('ref') in ways]
                while left:
                    run = left.pop()
                    grown = True
                    while run[0] != run[-1] and grown:
                        grown = False
                        for q in left:
                            if run[-1] in (q[0], q[-1]):
                                run = run + (q if q[0] == run[-1] else q[::-1])[1:]
                                left.remove(q)
                                grown = True
                                break
                    ring(run, to)
    return big, open_, fill


def lay(sources, name, o, margin=420):
    """The whole of a circuit's file, off its survey."""
    g = survey_tool()
    L = g.Line(sources, name)
    S = g.survey_of(name)
    auto = np.load(os.path.join(sources, name, 'auto.npz'))
    m = L.n
    ground = g.source(sources, L.o['ground'])
    fine = o.get('fine', True)
    lo, hi = g.laid(L, auto['left'], S, 0), g.laid(L, auto['right'], S, 1)
    across = np.stack([-L.H[:, 1], L.H[:, 0]], 1)
    EL, ER = L.P + across * lo[:, None], L.P + across * hi[:, None]

    # THE MIDDLE: half way between, walked out evenly from the start line,
    # and eased by as much as the bend there can bear
    C = (EL + ER) / 2
    for _ in range(6):
        C = 0.25 * np.roll(C, 1, 0) + 0.5 * C + 0.25 * np.roll(C, -1, 0)
    t = along(C)
    n = int(round(t[-1] / STEP))
    u = np.arange(n) * t[-1] / n
    of = np.interp(u, t, np.arange(m + 1.0))  # the survey's metre at each place
    q = np.r_[C, C[:1]]
    line = np.c_[np.interp(u, t, q[:, 0]), np.interp(u, t, q[:, 1])]

    def bend(P):
        d = np.roll(P, -1, 0) - np.roll(P, 1, 0)
        h = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
        k = (np.roll(h, -2) - np.roll(h, 2) + math.pi) % (2 * math.pi) - math.pi
        return np.abs(k) / (4 * STEP)

    k = bend(eased(line, 9))
    k = np.max([np.roll(k, j) for j in range(-4, 5)], 0)
    cut = np.clip(2.6 * (1 / np.maximum(k, 1e-4)) ** 0.72, 18, 120)
    line = eased(line, eased(cut, 8, 2).clip(16, 120) / STEP)
    d = np.roll(line, -1, 0) - np.roll(line, 1, 0)
    H = d / np.hypot(*d.T)[:, None]
    N = np.stack([-H[:, 1], H[:, 0]], 1)

    # how far each edge is out from it, square on
    def reach(E, sign):
        out = np.zeros(n)
        for j in range(n):
            i = (int(of[j]) + np.arange(-14, 16)) % m
            a = (E[i] - line[j]) @ H[j]
            b = (E[i] - line[j]) @ N[j]
            x = np.nonzero((a[:-1] <= 0) & (a[1:] > 0))[0]
            best = min((b[c] + (b[c + 1] - b[c]) * -a[c] / (a[c + 1] - a[c]) for c in x), key=lambda v: abs(abs(v) - 5), default=b[np.abs(a).argmin()])
            out[j] = sign * best
        return out

    left, right = reach(EL, -1), reach(ER, 1)
    wide = eased(left + right, 26 / STEP, 2)

    # HOW HIGH, and how it leans: what the laser saw, but not off a bridge,
    # and not where somebody who looked says otherwise
    y, slope = auto['y'].copy(), auto['slope'].copy()
    bridged = [list(b) for b in S.get('bridged', [])]
    for v in (y, slope):
        bad = ~np.isfinite(v)
        v[bad] = np.interp(np.flatnonzero(bad), np.flatnonzero(~bad), v[~bad])
    spans = [[a - 3, b + 3] for a, b in bridged]
    y, slope = between(y, spans, m), between(slope, spans, m)
    said = sorted(S.get('height', []))
    for (a, p), (b, r) in zip(said, said[1:]):
        if b - a <= 320:
            i = np.arange(int(a), int(b) + 1)
            y[i % m] = p + (r - p) * (i - a) / (b - a)
    y = np.interp(of, np.arange(m), y)
    y = eased(y, o.get('soft', 46 if fine else 74) / STEP, 2)
    # the laser takes a kerb of a side road or the lip of a culvert for the
    # road, and at eighty metres a second that is a ramp: where a car would be
    # pushed harder than anybody has said it is there, a longer easing
    pace = np.minimum(78.0**2, 21 / np.maximum(bend(line), 1e-4))
    # and nobody is flat out where the road is straight for a car's length
    # between two bends: as fast as the last let it leave and the next let
    # it come
    for _ in range(2):
        for j in range(n):
            pace[j] = min(pace[j], pace[j - 1] + 2 * 7 * STEP)
        for j in range(n - 1, -1, -1):
            pace[j] = min(pace[j], pace[(j + 1) % n] + 2 * 13 * STEP)
    for _ in range(5):
        push = np.abs(np.roll(y, -2) - 2 * y + np.roll(y, 2)) / (2 * STEP) ** 2 * pace
        bad = push > o.get('push', 9.4)
        if not bad.any():
            break
        w = eased(np.max([np.roll(bad, j) for j in range(-6, 7)], 0).astype(float), 60 / STEP, 2).clip(0, 1)
        y = y * (1 - w) + eased(y, 100 / STEP, 2) * w
        print(f'  {name}: too steep a hump at', ', '.join(f'{of[j]:.0f}' for j in np.flatnonzero(bad)[::3]))
    lean = slope.copy()
    if not fine:
        # five metres between heights is wider than half the road: a hillside
        # shows through as camber. Half of it, and never much, and half what
        # a road builder lays a bend with
        lean = 0.05 * np.tanh(slope / 0.09)
    # nothing is laid steeper than this but by somebody's word
    lean = np.clip(lean, -0.16, 0.16)
    for a, b, v in S.get('bank', []):
        i = np.arange(int(a), int(b) + 1) % m
        lean[i] = v
    lean = np.interp(of, np.arange(m), lean)
    lean = eased(lean, (40 if fine else 60) / STEP, 2)
    if not fine:
        dh = np.unwrap(np.arctan2(H[:, 1], H[:, 0]))
        turn_ = ((np.roll(dh, -1) - np.roll(dh, 1) + math.pi) % (2 * math.pi) - math.pi) / (2 * STEP)
        laid_ = np.clip(-turn_ * 2.6, -0.06, 0.06)
        lean = lean + eased(laid_, 40 / STEP, 2) * 0.6
        lean = 0.09 * np.tanh(lean / 0.09)

    line, moved = rounded(line, wide / 2)
    d = np.roll(line, -1, 0) - np.roll(line, 1, 0)
    N = np.stack([-d[:, 1], d[:, 0]], 1) / np.hypot(*d.T)[:, None]
    wide = wide - 2 * np.abs(moved)
    # what each side's edge comes in by: the outside of it alone
    came = [2 * np.maximum(moved, 0), 2 * np.maximum(-moved, 0)]
    if moved.any():
        j = np.abs(moved).argmax()
        print(f'  {name}: laid rounder at {of[j]:.0f}, its middle {abs(moved[j]):.2f} m in, over {(np.abs(moved) > 0.05).sum() * STEP} m')

    # BESIDE IT. Everything is by the survey's metres: `new` says where each
    # of those is on the lap as laid
    s_new = np.arange(n + 1) * 1.0
    chord = along(line)
    at_ = np.interp(np.arange(m), np.r_[of, m], s_new)
    lead = int(round(o['lead'] / STEP))
    lapped = chord[-1]
    roll = np.r_[np.roll(line, lead, 0), np.roll(line, lead, 0)[:1]]
    first = np.r_[0, np.cumsum(np.hypot(*np.diff(roll, axis=0).T))]

    def new(s):
        """Metres round the file's lap of the survey's s, on past its end."""
        laps = math.floor(s / m)
        j = float(np.interp(s - laps * m, np.arange(m + 1), np.r_[at_, n])) + lead
        laps += int(j // n)
        j %= n
        return float(np.interp(j, np.arange(n + 1), first)) + laps * lapped

    def lines(what, least):
        out = []
        for side in (0, 1):
            v = np.full(m, least, float)
            for r in S.get(what, []):
                if r[0] == side:
                    xs, ys = zip(*r[1])
                    i = np.arange(int(math.ceil(xs[0])), int(math.floor(xs[-1])) + 1)
                    v[i % m] = np.interp(i, xs, ys)
            out.append(v)
        return out

    def runs(what):
        out = []
        for side in (0, 1):
            v = np.zeros(m)
            for r in S.get(what, []):
                if r[0] == side:
                    i = np.arange(int(round(r[1])), int(round(r[2])) + 1) % m
                    v[i] = np.maximum(v[i], max(0.1, r[3])) if what == 'pave' else np.where(v[i] > 0, np.minimum(v[i], max(0.1, r[3])), max(0.1, r[3]))
            out.append(v)
        return out

    def ringed(v, soft=1):
        w = np.interp(of, np.arange(m), v)
        for _ in range(soft):
            w = 0.25 * np.roll(w, 1) + 0.5 * w + 0.25 * np.roll(w, -1)
        return w

    def past(v, side, none=0):
        """Metres past the edge, where the edge has been brought in."""
        return v + np.where(v == none, 0, came[side])

    def paved(v, side):
        return np.where(came[side] > 0.2, v + came[side], v)

    walls = lines('wall', o.get('wall', 4.0))
    woods = lines('wood', 200)
    pave, trap = runs('pave'), runs('gravel')
    base_y = np.interp(np.arange(m), np.r_[of, m], np.r_[y, y[:1]])
    base_b = np.interp(np.arange(m), np.r_[of, m], np.r_[lean, lean[:1]])
    # (the road's plane is where it was: its middle is another line of it)
    y = y + lean * moved
    fall = []
    half = (hi - lo) / 2
    for side in (0, 1):
        sg = side * 2 - 1
        E = ER if side else EL
        jump = 6 if L.o['ground'].get('kind') == 'asked' else 2
        i = np.arange(0, m, jump)
        # behind a tight bend, and between two roads with nothing between
        # them, only as far as where the one road's ground is the other's
        # (`folded` in course.js): the same place from both, so no step in it
        out = np.minimum(walls[side][i], shared(C, across * sg, i) - half[i])
        p = E[i] + across[i] * (sg * np.maximum(out - 0.2, 0.3))[:, None]
        h = ground.at(*L.earth(p[:, None, :]))[:, 0]
        f = h - (base_y[i] + base_b[i] * sg * (half[i] + out))
        f = np.where(np.isfinite(f), f, 0)
        # a wall by the road has the road's own ground at its foot
        f = f * np.clip((out - 1.5) / 2.5, 0, 1)
        most = 0.32 * np.maximum(out - 1.5, 0)
        f = np.interp(np.arange(m), np.r_[i, m], np.r_[np.clip(f, -most, most), np.clip(f, -most, most)[:1]])
        f = between(f, [[a - 4, b + 4] for a, b in bridged], m)
        fall.append(f)

    # TURNED: the start straight along -x, or +x where it is driven the other
    # way round, the line at START with the road at six metres
    a = line[20] - line[-20]
    a /= np.hypot(*a)
    turn = np.array([[-a[0], -a[1]], [a[1], -a[0]]]) * (-1 if o.get('east') else 1)
    origin = line[0].copy()
    low = y[0] - 6

    def put(p):
        return (np.asarray(p) - origin) @ turn.T + START

    def back(p):
        return (np.asarray(p) - START) @ turn + origin

    F = lambda v: np.roll(v, lead, 0)
    laidline = F(put(line))

    # WHAT STANDS THERE
    things = []
    mid = (lo + hi) / 2
    for r in S.get('thing', []):
        kind, s0, s1, d0, d1, high = r[:6]
        note = r[6] if len(r) > 6 else ''
        d0, d1 = sorted((d0, d1))
        dm = (d0 + d1) / 2
        body, roof = colours(note)

        def spot(s, d):
            i = int(math.floor(s))
            f = s - i
            P = L.P[i % m] * (1 - f) + L.P[(i + 1) % m] * f
            return P + across[i % m] * d

        head = lambda s: L.H[int(round(s)) % m]
        parts = 1
        if kind in ('stand', 'roofed', 'building', 'pits', 'water', 'tents', 'carpark') and s1 - s0 > 16:
            deg = 0
            ss = np.linspace(s0, s1, 9)
            for p, q_ in zip(ss, ss[1:]):
                c = np.clip(head(p) @ head(q_), -1, 1)
                deg += math.degrees(math.acos(c))
            parts = min(int(math.ceil(deg / 9)), max(1, int((s1 - s0) // 9))) if deg > 9 and kind not in ('tents', 'carpark') else 1
        for c in range(parts):
            a0, a1 = s0 + (s1 - s0) * c / parts, s0 + (s1 - s0) * (c + 1) / parts
            p, q_ = spot(a0, dm), spot(a1, dm)
            v = q_ - p
            size = np.hypot(*v)
            h_ = v / size if size > 3 else head((a0 + a1) / 2)
            h_ = h_ if h_ @ head((a0 + a1) / 2) > 0 else head((a0 + a1) / 2)
            c0 = put((p + q_) / 2)
            hw = h_ @ turn.T
            s_ = (a0 + a1) / 2
            things.append([kind, *(round(float(x), 2) for x in c0), *(round(float(x), 4) for x in hw), round(float(size / 2), 2), round((d1 - d0) / 2, 2), high, round(new(s_), 1), round(float(dm - mid[int(round(s_)) % m]), 2), body, roof, note])

    # PAINT, two bands at the most past one place, each in the same one of
    # the two as the band it goes on from
    paint = []
    rows = sorted((list(r) for r in S.get('paint', [])), key=lambda r: (r[0], r[1], r[3]))
    merged = []
    for r in rows:
        w = next((q_ for q_ in merged if q_[0] == r[0] and abs(q_[1] - r[1]) < 8 and abs(q_[2] - r[2]) < 8 and abs(q_[4] - r[3]) < 0.35 and len(q_[5]) + len(r[5]) < 4), None)
        if w:
            w[4], w[5] = r[4], w[5] + r[5]
        else:
            merged.append(r)
    # a strip of carpet behind a kerb is the one to go without where there are
    # more: what is wide is seen
    for r in sorted(merged, key=lambda r: r[5] == 'g' and r[4] - r[3] < 2.7):
        over = [q_ for q_ in paint if q_[0] == r[0] and min(q_[2], r[2]) - max(q_[1], r[1]) > 0.5]
        before = [q_ for q_ in paint if q_[0] == r[0] and abs(q_[2] - r[1]) < 4 and q_[5] == r[5] and abs(q_[3] - r[3]) < 4]
        taken = {q_[6] for q_ in over}
        slot = before[-1][6] if before and before[-1][6] not in taken else next((q_ for q_ in (0, 1) if q_ not in taken), None)
        if slot is None:
            print(f'  {name}: a third band of paint left out at', r)
            continue
        paint.append(r + [slot])

    gaps = S.get('kerbgap', [])
    kerbs = []
    for r in S.get('kerb', []):
        side, a0, a1, w, ink = r[:5]
        gap = next((q_[3] for q_ in gaps if q_[0] == side and min(q_[2], a1) - max(q_[1], a0) > 0.5 * (a1 - a0)), 0)
        up = 1 if 'high' in r[5:] else 0
        if up:
            # one that stands behind a flat one: its width is what is left
            under = [q_ for q_ in S['kerb'] if q_ is not r and q_[0] == side and 'high' not in q_[5:] and min(q_[2], a1) - max(q_[1], a0) > 0.5 * (a1 - a0)]
            if under and w > under[0][3] + 0.3:
                gap, w = under[0][3], w - under[0][3]
        kerbs.append([side, round(new(a0), 1), round(new(a1), 1), round(w, 2), ink, round(gap, 2), up])

    # THE LAND, and where its trees are
    apart = o.get('apart', 30)
    x0, z0 = np.floor((laidline.min(0) - margin) / apart) * apart
    nx = int(math.ceil((laidline[:, 0].max() + margin - x0) / apart)) + 1
    nz = int(math.ceil((laidline[:, 1].max() + margin - z0) / apart)) + 1
    gx, gz = np.meshgrid(x0 + np.arange(nx) * apart, z0 + np.arange(nz) * apart)
    grid = np.stack([gx, gz], -1)
    if L.o['ground'].get('kind') == 'asked':
        coarse = g.Asked(ground.folder if hasattr(ground, 'folder') else os.path.join(sources, 'cache', 'spw-land'), {**L.o['ground'], 'apart': 24})
        land = coarse.at(*L.earth(back(grid)))
    else:
        dem = g.source(sources, L.o.get('land', L.o['ground']))
        near = [back(grid + np.array([p, q_])) for p in (-0.3 * apart, 0, 0.3 * apart) for q_ in (-0.3 * apart, 0, 0.3 * apart)]
        with np.errstate(all='ignore'), warnings.catch_warnings():
            warnings.simplefilter('ignore')
            land = np.nanmean([dem.at(*L.earth(p)) for p in near], 0)
    if np.isnan(land).any():
        bad = np.argwhere(np.isnan(land))
        ok = np.argwhere(~np.isnan(land))
        for r in bad:
            land[tuple(r)] = land[tuple(ok[np.abs(ok - r).sum(1).argmin()])]
    land -= low

    big, open_, small = forest(sources, o)
    cell = o.get('grain', 20)
    wx, wz = int(math.ceil((nx - 1) * apart / cell)), int(math.ceil((nz - 1) * apart / cell))
    up = 4
    im = Image.new('L', (wx * up, wz * up), 0)
    pen = ImageDraw.Draw(im)
    la0, lo0, kx, kz = L.geo
    for rings, v in ((big, 1), (open_, 0), (small, 1)):
        for r in rings:
            e = np.array(r)
            p = put(np.c_[(e[:, 1] - lo0) * kx, -(e[:, 0] - la0) * kz])
            pen.polygon([tuple(q_) for q_ in (p - [x0, z0]) / cell * up], fill=v)
    share = np.asarray(im).reshape(wz, up, wx, up).mean((1, 3))
    trees = (share > 0.5).astype(int).ravel()
    turns = np.flatnonzero(np.diff(np.r_[0, trees]))
    lengths = np.diff(np.r_[0, turns, len(trees)])

    marks = {k_: [round(float(v), 1) for v in put([(b - lo0) * kx, -(a - la0) * kz])] for k_, (a, b) in o.get('marks', {}).items()}
    if S.get('old'):
        marks['old'] = [[round(float(v), 1) for v in put(p)] for p in S['old']]
    names = [[round(new(s), 1), nm] for s, nm in S.get('corner', [])]
    js = lambda v: json.dumps(v, separators=(', ', ': '), ensure_ascii=True)

    def table(key, rows):
        return [f'  {key}: ['] + [f'    {js(r)},' for r in rows] + ['  ],']

    text = '\n'.join([
        'export default {',
        f'  lead: {np.interp(lead, np.arange(n + 1), first):.2f}, low: {min(land.min(), y.min() - low):.1f}, length: {lapped:.1f}, above: {low:.1f},',
        f"  x: '{steps(laidline[:, 0], 100)}',",
        f"  z: '{steps(laidline[:, 1], 100)}',",
        f"  y: '{steps(F(y - low), 100)}',",
        f"  w: '{steps(F(wide), 10)}',",
        f"  b: '{steps(F(-lean), 1000)}',",
        *(f"  {k_}{side}: '{steps(F(then(ringed(v[side], soft), side)), sc)}'," for k_, v, sc, soft, then in (('e', walls, 10, 0, past), ('f', fall, 100, 1, lambda v, side: v), ('p', pave, 10, 1, paved), ('g', trap, 10, 0, past), ('o', woods, 1, 0, lambda v, side: past(v, side, 200))) for side in (0, 1)),
        *(f"  i{side}: '{steps(F(came[side]), 10)}'," for side in (0, 1) if moved.any()),
        *table('kerb', kerbs),
        *table('paint', [[r[0], round(new(r[1]), 1), round(new(r[2]), 1), *r[3:]] for r in paint]),
        *table('tyres', [[r[0], round(new(r[1]), 1), round(new(r[2]), 1)] for r in S.get('tyres', [])]),
        *table('corner', names),
        *table('thing', things),
        f'  marks: {js(marks)},',
        f"  dem: {{ x0: {int(x0)}, z0: {int(z0)}, step: {apart}, nx: {nx}, nz: {nz}, h: '{steps(land.ravel(), 2)}' }},",
        f"  wood: {{ x0: {int(x0)}, z0: {int(z0)}, step: {cell}, nx: {wx}, nz: {wz}, runs: '{' '.join(map(str, lengths))}' }},",
        '};', '',
    ])
    print(f'{name}: {lapped:.1f} m, {n} places, y {y.min() - low:.1f} to {y.max() - low:.1f}, width {wide.min():.1f} to {wide.max():.1f}, camber {lean.min():.3f} to {lean.max():.3f}, land {nx} by {nz}, forest {share.mean() * 100:.0f}%, {len(things)} things, {len(kerbs)} kerbs, {len(text) // 1024} KB')
    return text


def survey_tool():
    """scripts/gt-survey.py, whose name an import cannot say."""
    import importlib.util

    spec = importlib.util.spec_from_file_location('gt_survey', os.path.join(ROOT, 'scripts', 'gt-survey.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def main():
    ap = argparse.ArgumentParser(description='Real circuits, from public surveys.')
    ap.add_argument('sources')
    ap.add_argument('--only', help='these, by name, with commas')
    ap.add_argument('--out', default=os.path.join(ROOT, 'src', 'maps', 'gtring', 'real'))
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    for name, o in WANT.items():
        if args.only and name not in args.only.split(','):
            continue
        text = lay(args.sources, name, o)
        head = f"/*\n * {name}.js: {o['says']}, as it lies: {TOLD.format(from_=o['from_'])}\n *\n * This file is part of WebFPVSimulator.\n *{LICENCE}"
        with open(os.path.join(args.out, f'{name}.js'), 'w', encoding='utf-8') as f:
            f.write(f'{head}\n{text}')


if __name__ == '__main__':
    main()
