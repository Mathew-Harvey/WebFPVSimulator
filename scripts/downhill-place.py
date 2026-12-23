#!/usr/bin/env python3
"""
What stands round a real downhill track, out of its dossier and into
src/maps/downhill/real/ID.place.js: roads, streams, lakes, buildings, lifts
and their towers, as whole decimetres in the track's own frame.

    python3 -I scripts/downhill-place.py DOSSIER ID

Run scripts/downhill-tracks.py first: its ID.things.json says where the frame
is. Nothing's own name is carried over, only what kind of thing it is, because
the names are other people's and these files are served.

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

import json
import os
import re
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

KINDS = [
    ('skip', r'tunnel|snow gun|course tape|ski run|magic carpet|other bike|bike trail|bike park|trail\b|cross country|four cross|jump line|jump area|pump track|car park, flat|boulders|white stone|earth mounds|step up|table deck|timber ramp|bridge|finish (arena|arch|line|gantry|field|plaza|drop)|arena\b|start (gate|hut with|hut and)|viaduct|cable car, two'),
    ('lake', r'\blake,|retenue|\blake heid'),
    ('stream', r'stream|river|creek|brook|\bache\b'),
    ('tower', r'tower|mast|summit cross'),
    ('lift', r'gondola|chairlift|chair\b|chair with|quad chair|cable car|t-bar|t bar|\blift\b'),
    ('path', r'\bpath\b|steps|goat'),
    ('road', r'road|track|lane|route|chemin|montee|rue\b'),
]


def main():
    where, name = sys.argv[1], sys.argv[2]
    place = json.load(open(os.path.join(where, 'place.json')))
    frame = json.load(open(os.path.join(where, f'{name}.things.json')))
    oe, on = frame['oe'], frame['on']

    def pts(q):
        q = np.array([p[:2] for p in q], float)
        return [[int(round((u - oe) * 10)), int(round((on - v) * 10))] for u, v in q]

    def many(q):
        """One line or a list of them."""
        if not isinstance(q, list) or not q or not isinstance(q[0], (list, tuple)):
            return []
        if isinstance(q[0][0], (list, tuple)):
            return [pts(p) for p in q if len(p) > 1]
        return [pts(q)] if len(q) > 1 else []

    def at_of(q):
        return q if isinstance(q, list) else list(q['at'][:2]) + [q.get('height') or q.get('stands')]

    def thin(p):
        """Without the points a straight line through the rest would hold."""
        out = [p[0]]
        for i in range(1, len(p) - 1):
            a, b, c = np.array(out[-1], float), np.array(p[i], float), np.array(p[i + 1], float)
            l = np.hypot(*(c - a))
            off = abs((c - a)[0] * (b - a)[1] - (c - a)[1] * (b - a)[0]) / max(l, 1e-6)
            if off > 1.5 or np.hypot(*(b - a)) > 400:
                out.append(p[i])
        return out + [p[-1]]

    out = {k: [] for k in ('roads', 'streams', 'lakes', 'lifts', 'towers', 'buildings')}
    left = []
    for t in place['things']:
        what = t.get('what', '')
        low = what.lower()
        size = t.get('size') or {}
        foot = t.get('footprint')
        kind = next((k for k, r in KINDS if re.search(r, low)), None)
        if re.search(r'^(gravel|tarmac|service|mountain|main|forest|farm|lower forest|the)?.*\broad\b', low) and not re.search('junction|gap (take|land)', low):
            kind = 'road'
        if t.get('kind') == 'lift line' or ('bahn' in low and 'tower' not in low):
            kind = 'lift' if t.get('in_2009', True) else 'skip'
        if 'power line' in low:
            kind = 'power'
        if foot and kind != 'lake' and not re.search(r'terrace and yard|clearing', low):
            looks = t.get('looks', '') or ''
            m = re.search(r'#([0-9a-fA-F]{6})', looks)
            roof = int(m.group(1), 16) if m else 0x9a8f86
            for p in many(foot):
                if p[0] == p[-1]:
                    p = p[:-1]
                out['buildings'].append([int(round((size.get('height') or 6) * 10)), roof] + sum(thin(p + p[:1])[:-1], []))
            continue
        line = t.get('line') or t.get('polyline') or t.get('at')
        lines = many(line)
        if kind == 'lake':
            for p in many(foot) if foot else []:
                out['lakes'].append(sum(p, []))
        elif kind == 'road' and lines:
            tar = bool(re.search(r'asphalt|tarmac|lane|main road|street|route', low + ' ' + (t.get('surface') or '').lower()))
            for p in lines:
                out['roads'].append([1 if tar else 0, int(round((size.get('width') or 3.5) * 10))] + sum(thin(p), []))
        elif kind == 'path' and lines:
            for p in lines:
                out['roads'].append([2, int(round((size.get('width') or 1.2) * 10))] + sum(thin(p), []))
        elif kind == 'stream' and lines:
            for p in lines:
                out['streams'].append([int(round((size.get('width') or 1.6) * 10))] + sum(thin(p), []))
        elif kind == 'lift' and lines:
            sort = 0 if re.search('gondola|cable|bahn', low) else (1 if 'chair' in low else 2)
            for p in lines:
                out['lifts'].append([sort] + sum(p, []))
            for q in map(at_of, t.get('towers') or []):
                x, z = pts([q])[0]
                h = q[2] if len(q) > 2 and q[2] and q[2] > 6 else size.get('tower_height') or 13
                out['towers'].append([0, int(round(h * 10)), x, z])
        elif kind == 'power' and lines:
            for q in map(at_of, t.get('towers') or []):
                x, z = pts([q])[0]
                out['towers'].append([1, int(round((q[2] if len(q) > 2 and q[2] else size.get('tower_height') or 40) * 10)), x, z])
        elif kind == 'tower' and isinstance(t.get('at'), list) and not isinstance(t['at'][0], list):
            sort = 'power' if 'power' in low else ('light' if 'flood' in low else ('radio' if 'radio' in low else ('cross' if 'cross' in low else 'lift')))
            x, z = pts([t['at']])[0]
            out['towers'].append([['lift', 'power', 'light', 'radio', 'cross'].index(sort), int(round((size.get('height') or 14) * 10)), x, z])
        else:
            left.append(what[:70])
    stones = place.get('boulders') or []
    out['stones'] = []
    for b in stones:
        at = b.get('at', b) if isinstance(b, dict) else b
        if isinstance(at, (list, tuple)):
            x, z = pts([at])[0]
            h = (b.get('height') or b.get('stands') or b.get('size') or 1) if isinstance(b, dict) else 1
            if isinstance(h, dict):
                h = h.get('height') or 1
            elif isinstance(h, list):
                h = h[0] * 0.6
            out['stones'].append([x, z, int(round(h * 10))])

    src = open(os.path.join(ROOT, 'src/maps/downhill/course.js')).read()
    licence = src[src.index(' * This file is part of'):src.index(' */') + 3]
    path = os.path.join(ROOT, 'src/maps/downhill/real', f'{name}.place.js')
    with open(path, 'w') as f:
        f.write(f"""/*
 * What stands round `{name}`, in whole decimetres, made by
 * scripts/downhill-place.py from open maps and surveys (NOTICE). Made, not
 * written. A road is [0 gravel, 1 tar, 2 a path; its width; x, z, ...], a
 * stream [width; x, z, ...], a lift [0 cabins, 1 chairs, 2 a drag; x, z, ...],
 * a tower [0 lift, 1 power, 2 light, 3 radio, 4 a cross; its height; x, z], a
 * building [its height; its roof's colour; x, z, ...], a stone [x, z, height].
 *
""")
        f.write(licence + '\n\nexport default {\n')
        for k, v in out.items():
            f.write(f'  {k}: [\n' + ''.join('    ' + json.dumps(q) + ',\n' for q in v) + '  ],\n')
        f.write('};\n')
    print(name, {k: len(v) for k, v in out.items()}, f'{os.path.getsize(path) / 1024:.0f} KB')
    print('   left:', left)


main()
