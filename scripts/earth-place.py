#!/usr/bin/env python3
"""earth-place.py: one real place, from open map data to the file the earth
map builds from (src/maps/earth/places/<id>.json).

  python3 scripts/earth-place.py ID "NAME" LAT LON TURN_DEG RADIUS_M

Reads the building footprints from Overture Maps (the `overturemaps` tool)
and the streets, trees and lamps from the OpenStreetMap API, both ODbL, and
writes them in metres round LAT LON, turned TURN_DEG clockwise so the place's
main street lies on the x axis (a box on the axes is the cheapest solid the
plant has). Needs: pip install overturemaps shapely.

This file is part of WebFPVSimulator.

WebFPVSimulator is free software: you can redistribute it and/or modify it
under the terms of the GNU General Public License as published by the Free
Software Foundation, either version 3 of the License, or (at your option) any
later version.

WebFPVSimulator is distributed in the hope that it will be useful, but WITHOUT
ANY WARRANTY, without even the implied warranty of MERCHANTABILITY or FITNESS
FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

You should have received a copy of the GNU General Public License along with
WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
"""
import json
import math
import subprocess
import sys
import tempfile
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon, shape
from shapely.ops import unary_union

pid, name = sys.argv[1], sys.argv[2]
LAT, LON, TURN, R = (float(a) for a in sys.argv[3:7])
KX = 111320 * math.cos(math.radians(LAT))
KY = 110574
C, S = math.cos(math.radians(TURN)), math.sin(math.radians(TURN))
WIDTH = {'primary': 11, 'secondary': 10, 'tertiary': 9, 'residential': 8.4,
         'unclassified': 7, 'service': 4, 'tertiary_link': 5}


def site(lon, lat):
    e, n = (lon - LON) * KX, (lat - LAT) * KY
    return (e * C + n * S, -e * S + n * C)


def tidy(ring):
    pts = [(round(x, 2), round(y, 2)) for x, y in ring]
    return pts[:-1] if pts[0] == pts[-1] else pts


dlat, dlon = R * 1.05 / KY, R * 1.05 / KX
box = f'{LON - dlon},{LAT - dlat},{LON + dlon},{LAT + dlat}'
with tempfile.TemporaryDirectory() as tmp:
    out = Path(tmp) / 'b.json'
    subprocess.run(['overturemaps', 'download', f'--bbox={box}', '-f', 'geojson',
                    '--type=building', '-o', str(out)], check=True)
    feats = json.loads(out.read_text())['features']
req = urllib.request.Request(f'https://api.openstreetmap.org/api/0.6/map?bbox={box}',
                             headers={'User-Agent': 'earth-place/0.1'})
osm = ET.fromstring(urllib.request.urlopen(req, timeout=90).read())

buildings, solid = [], []
for f in feats:
    g = shape(f['geometry'])
    for part in (g.geoms if g.geom_type == 'MultiPolygon' else [g]):
        ring = Polygon([site(x, y) for x, y in part.exterior.coords]).simplify(0.25)
        if ring.is_empty or ring.area < 12 or ring.centroid.distance(Point(0, 0)) > R:
            continue
        if ring.exterior.is_ccw is False:
            ring = Polygon(list(ring.exterior.coords)[::-1])
        p = f['properties']
        src = (p.get('sources') or [{}])[0].get('record_id') or p['id']
        b = {'id': src.split('@')[0], 'p': tidy(ring.exterior.coords)}
        if (p.get('names') or {}).get('primary'):
            b['n'] = p['names']['primary']
        for k, s in (('num_floors', 'f'), ('height', 'h'), ('class', 'c'), ('roof_shape', 'r')):
            if p.get(k) is not None:
                b[s] = round(p[k], 1) if k == 'height' else p[k]
        buildings.append(b)
        solid.append(ring)

nodes = {n.get('id'): site(float(n.get('lon')), float(n.get('lat'))) for n in osm.iter('node')}
roads, names, trees, lamps = [], [], [], []
for n in osm.iter('node'):
    t = {k.get('k'): k.get('v') for k in n.findall('tag')}
    x, y = nodes[n.get('id')]
    if math.hypot(x, y) > R:
        continue
    if t.get('natural') == 'tree':
        trees.append([round(x, 1), round(y, 1)])
    if t.get('highway') == 'street_lamp':
        lamps.append([round(x, 1), round(y, 1)])
green = []
for w in osm.iter('way'):
    t = {k.get('k'): k.get('v') for k in w.findall('tag')}
    pts = [nodes[r.get('ref')] for r in w.findall('nd') if r.get('ref') in nodes]
    if t.get('highway') in WIDTH and len(pts) > 1 and t.get('tunnel') != 'yes':
        line = LineString(pts)
        roads.append(line.buffer(WIDTH[t['highway']] / 2, cap_style='round', join_style='round', quad_segs=4))
        if t.get('name'):
            names.append({'n': t['name'], 'p': [[round(x, 1), round(y, 1)] for x, y in line.simplify(0.5).coords]})
    if (t.get('leisure') in ('park', 'garden') or t.get('landuse') == 'grass') and len(pts) > 3:
        green.append(Polygon(pts).buffer(0))

near = Point(0, 0).buffer(R)
walls = unary_union([b.buffer(1.2, join_style='mitre') for b in solid])
road = unary_union(roads).intersection(near).difference(walls).simplify(0.12)
grass = unary_union(green).intersection(near).difference(walls).difference(road).simplify(0.2)


def areas(g):
    polys = [] if g.is_empty else (g.geoms if hasattr(g, 'geoms') else [g])
    return [[tidy(p.exterior.coords)] + [tidy(h.coords) for h in p.interiors if Polygon(h).area > 3]
            for p in polys if p.geom_type == 'Polygon' and p.area > 8]


doc = {'id': pid, 'name': name, 'at': [LAT, LON], 'turn': TURN, 'radius': R,
       'credit': 'Map data from OpenStreetMap and Overture Maps, ODbL',
       'buildings': buildings, 'road': areas(road), 'grass': areas(grass),
       'streets': names, 'trees': trees, 'lamps': lamps}
path = Path(__file__).resolve().parent.parent / 'src/maps/earth/places' / f'{pid}.json'
path.write_text(json.dumps(doc, separators=(',', ':')) + '\n')
print(path, path.stat().st_size, 'bytes', len(buildings), 'buildings', len(trees), 'trees', len(lamps), 'lamps')
