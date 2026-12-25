# world-data.py: the globe's land, lakes, ice, deserts, ranges and city lights,
# small enough to fetch before a menu, from Natural Earth (public domain).
#
#   python3 scripts/world-data.py DIR   DIR holds the ne_50m_*.json files
#
# This file is part of WebFPVSimulator.
#
# WebFPVSimulator is free software: you can redistribute it and/or modify
# it under the terms of the GNU General Public License as published by
# the Free Software Foundation, either version 3 of the License, or (at
# your option) any later version.
#
# WebFPVSimulator is distributed in the hope that it will be useful, but
# WITHOUT ANY WARRANTY, without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
# General Public License for more details.
#
# You should have received a copy of the GNU General Public License
# along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
import json, sys, os
from shapely.geometry import shape, Point, Polygon
from shapely.ops import unary_union
import random

D = sys.argv[1]
load = lambda n: json.load(open(os.path.join(D, n + ".json")))["features"]

def rings(geoms, tol, least):
    """Polygons as flat lists of hundredths of a degree, holes after rings."""
    out = []
    for g in geoms:
        g = g.simplify(tol)
        for p in getattr(g, "geoms", [g]):
            if p.geom_type != "Polygon" or p.area < least:
                continue
            for r in [p.exterior] + [h for h in p.interiors if h.length > 3]:
                out.append([round(v * 100) for xy in list(r.coords)[:-1] for v in xy])
    return out

geo = lambda fs: [shape(f["geometry"]).buffer(0) for f in fs]
land = unary_union(geo(load("ne_50m_land")))
regions = load("ne_50m_geography_regions_polys")
kind = lambda *k: [f for f in regions if f["properties"]["FEATURECLA"] in k]
desert = unary_union(geo([f for f in kind("Desert") if f["properties"]["NAME"] not in ("PUNJAB", "CAATINGAS")])
    # Arabia between its named sands, which Natural Earth leaves blank
    + [Polygon([(35.5, 29), (38.5, 33.5), (43, 33), (47.5, 30), (51, 25), (56, 25), (59.5, 22.5), (57, 18.7), (52, 16.5), (46, 17), (43.5, 20), (40, 23), (37, 26.5)])]).intersection(land)
ice = unary_union(geo(load("ne_50m_glaciated_areas")) + geo(load("ne_50m_antarctic_ice_shelves_polys")))
ranges = kind("Range/mtn")

rnd = random.Random(6160)
def scatter(area, step, jitter=0.45):
    """Points in an area, even over the ground and not over the map."""
    import math
    x0, y0, x1, y1 = area.bounds
    out = []
    y = y0
    while y < y1:
        dx = step / max(0.15, math.cos(math.radians(y)))
        x = x0 + rnd.random() * dx
        while x < x1:
            p = (x + rnd.uniform(-jitter, jitter) * dx, y + rnd.uniform(-jitter, jitter) * step)
            if area.contains(Point(p)):
                out.append(p)
            x += dx
        y += step
    return out

peaks = []
for f in ranges:
    a = shape(f["geometry"]).buffer(0).intersection(land)
    size = 1.0 if f["properties"]["SCALERANK"] <= 2 else 0.75 if f["properties"]["SCALERANK"] <= 4 else 0.55
    for x, y in scatter(a, 1.9 if size == 1.0 else 1.6):
        peaks += [round(x * 100), round(y * 100), round(size * rnd.uniform(70, 125))]
high = unary_union(geo(ranges))
woods = []
free = land.difference(high.buffer(0.4)).difference(desert.buffer(1)).difference(ice.buffer(0.5))
for x, y in scatter(free, 1.45):
    # the wet belt round the middle and the long belt of the north
    wet = -14 < y < 10 or 48 < y < 66 or (22 < y < 45 and (x > 100 or -95 < x < -70))
    if rnd.random() < (0.85 if wet else 0.12):
        woods += [round(x * 100), round(y * 100), round(rnd.uniform(60, 110))]
cities = []
for f in load("ne_50m_populated_places_simple"):
    p = f["properties"]
    cities += [round(p["longitude"] * 100), round(p["latitude"] * 100), min(9, max(1, round((p["pop_max"] / 1e6) ** 0.5 * 2)))]
out = {
    "land": rings([land], 0.12, 0.05), "lakes": rings(geo(load("ne_110m_lakes")), 0.12, 0.3),
    "desert": rings([desert.buffer(0.6).buffer(-0.6)], 0.4, 2), "ice": rings([ice], 0.25, 0.4),
    "peaks": peaks, "woods": woods, "cities": cities,
}
json.dump(out, open("src/world/land.json", "w"), separators=(",", ":"))
print({k: len(v) for k, v in out.items()}, os.path.getsize("src/world/land.json"))
# The same edges with their small bays and islands, for the sheet that is drawn
# for the ground under a near eye. Fetched only when somebody goes near.
json.dump({"land": rings([land], 0.015, 0.0015), "lakes": rings(geo(load("ne_50m_lakes")), 0.02, 0.02)}, open("src/world/coast.json", "w"), separators=(",", ":"))
print(os.path.getsize("src/world/coast.json"))
