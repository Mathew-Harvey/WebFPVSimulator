# world-towns.py: every town on the globe, in small squares (assets/towns/).
#
#   python3 scripts/world-towns.py towns-and-cities.csv
#
# The list is GeoNames' populated places (CC BY 4.0, credited in NOTICE and on
# the globe page) under a header of name, country, region, people, lat, lon.
# One file a ten degree square, named row_column, and big.json for the largest
# in the world and the names of the squares. src/world/towns.js reads them, and only once the globe is
# looked at from near or searched. The biggest come first in every file. A town
# is five values: its name, which `where` it is in, latitude and longitude in
# thousandths of a degree from the square's corner, and its size, 0 to 7.
#
# names/ has the same towns again by the first two letters of their names,
# with whole degrees, so typing three letters fetches one small file.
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
import csv, json, os, sys, unicodedata

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "towns")
SIZES = [1000, 5000, 15000, 50000, 200000, 1000000, 5000000]
BIG = 100000

rows = []
for r in csv.DictReader(open(sys.argv[1], encoding="utf-8")):
    where = ", ".join(w for w in (r["region"], r["country"]) if w and w != r["name"])
    rows.append((int(r["people"] or 0), r["name"], where, float(r["lat"]), float(r["lon"])))
rows.sort(key=lambda r: (-r[0], r[1]))

def write(name, some, lat0, lon0, **more):
    where, towns = {}, []
    for people, title, w, lat, lon in some:
        towns += [title, where.setdefault(w, len(where)), round((lat - lat0) * 1000), round((lon - lon0) * 1000), sum(people >= s for s in SIZES)]
    with open(os.path.join(OUT, name + ".json"), "w", encoding="utf-8") as f:
        json.dump({**more, "where": list(where), "towns": towns}, f, ensure_ascii=False, separators=(",", ":"))

os.makedirs(OUT, exist_ok=True)
squares = {}
for r in rows:
    squares.setdefault((min(17, int((r[3] + 90) // 10)), min(35, int((r[4] + 180) // 10))), []).append(r)
for (a, b), some in squares.items():
    write(f"{a}_{b}", some, a * 10 - 90, b * 10 - 180)
write("big", [r for r in rows if r[0] >= BIG], 0, 0, squares=sorted(f"{a}_{b}" for a, b in squares))

def first(name):
    """The first two letters, as src/world/towns.js reads them off a name."""
    flat = "".join(c for c in unicodedata.normalize("NFD", name) if not 0x300 <= ord(c) <= 0x36F).lower()
    return "".join(c if "a" <= c <= "z" else "_" for c in flat[:2].ljust(2))

os.makedirs(os.path.join(OUT, "names"), exist_ok=True)
letters = {}
for r in rows:
    letters.setdefault(first(r[1]), []).append(r)
for k, some in letters.items():
    write(f"names/{k}", some, 0, 0)
print(len(letters), "files of names")
print(len(rows), "towns in", len(squares), "squares")
