#!/usr/bin/env python3
"""
drift-venues.py: the small tracks drift cars run on, measured where they lie,
from open data to src/maps/gtring/real/dr*.js. Run by hand, once a venue, and
its output committed: the simulator never runs it and nothing in the build
does. docs/drift-venues.md says which place each is and what was measured.

  python3 scripts/drift-venues.py SOURCES [--only drkiri,...] [--look DIR]

SOURCES is a folder it keeps what it fetches in, none of it in the repository:

  NAME.xml   the OpenStreetMap API's map of the place: the line, the buildings,
             the water and the roads round it. (c) OpenStreetMap contributors,
             Open Database Licence
  tiles/     the heights: in Japan the Geospatial Information Authority's laser
             survey, a metre or five a cell; elsewhere the United States'
             3DEP where it answers and the Terrain Tiles on AWS where not
             and the photograph from the air: in Japan the same authority's,
             in the United States the Geological Survey's

--look writes pictures to check it by: the traced edges over the photograph
and what the land was taken for.

WHAT IT DOES. The way in OpenStreetMap is drawn by hand from a photograph, a
node every twenty metres. The road's own edges are found again in the
photograph, a place every metre: the two lines, left and right of the way,
where dark tar meets a painted line or the ground, chosen so they run smooth.
The middle and the width are those two. Then the heights: a plane laid across
the road at every metre of it says how high it is and how far it leans. How
far the ground beside the road is the road's to shape (`el`, `er`) is kept too:
there the road's own mesh meets the measured ground and no step is left. What is round it is a grid of heights, a grid of
what covers it (wood, grass, tar, stones, water) and the buildings' own
outlines, turned to nothing: x is east and z is south, metres from ORIGIN.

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
import io
import math
import os
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEGREE = 111320
STEP = 2
AGENT = {'User-Agent': 'track-survey/1.0'}
GSI = 'https://cyberjapandata.gsi.go.jp/xyz'
USGS = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile'
LASER = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
NAIP = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage'
AWS = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium'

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

"""
THE PLACES. `origin` is latitude and longitude, `reach` how far round it is
fetched. `ways` are the OpenStreetMap ways the lap is, in the order they are
driven, a minus for one driven against its own nodes. `start` is a place near
where the lap is counted from, x and z in metres from the origin, and
`lead` how far into the line that is. `open` is a
road that ends somewhere else than where it began. `half` is the least and the
most the road's edge may be from its middle. `verge` is how far past its edge
the ground is the road's. `hands` are edges read off the photograph by eye
where the search lost them: [side -1 left or 1 right, x, z] of points on it;
for a bench wider than its road, [x, z] of points on the road's middle.
`trace` 'bench' finds the road in the heights and not in the photograph,
which is how one under trees is found. `part` is the metres of the way to keep,
where the road is longer than the place. `astray` are [x, z, r] of places where
the way as the open map has it is off the road, seen in the heights: they are
kept for scripts/venue-check.js, which says so and measures the rest.
`line` is [x, z, half the road] of the places a lap goes through, read off a
photograph by eye, where there is no way for it: a lap laid out over a speedway
with tar from wall to wall. `ways` is then only what it is measured against,
and there [way, first node, last node] is a part of one. `banks` are the banked
bends of such a place, whose heights no survey there is fine enough for: the
wall round it, how wide the lane under it is and how steep its thirds are, the
low one first; the ground between them is level, at the middle of what the
survey has there. `photo` is the zoom of the photograph.
`sunk` is how far the ground under water is laid below what the survey has
there, m, for water to lie in it: `a` pieces of `cover` are water then too.
`soft` is how many times the page eases the line, 4 left out: fewer where a
corner is under ten metres, which every pass draws in.
`fine` takes the United States' laser heights, a metre a cell, and its
photograph as it was taken, from the services those are kept on.
`sea` is how high the land has to be to be land: what is lower is the sea's
bed, and the water itself is a flat the dress lays (`tide`). `ponds` are
[how high the water is, x, z, ...], and `isles` what stands in them. `ground` is
what a place is that has no use for the colours of the photograph, and then
only `cover` is laid over it.
`cover` are pieces of ground named by hand, drawn over what the photograph
was taken for: [what, x, z, x, z, ...].
"""
SITES = {
    'drkiri': dict(
        says='a kilometre of short corners under a cut cliff', origin=(36.6625, 139.8622), reach=330, japan=True,
        ways=[187447521], start=(31, 11), lead=44, half=(4.2, 9.5), verge=6.5, lam=1.0,
        tones=dict(dark=112, pale=183, dry=1),
    ),
    # As it lay in the photograph of 2015: it was dug up for gravel in 2021.
    # OpenStreetMap's way there crosses itself, so the middle and the width
    # are read off that photograph by eye, a place every ten metres or so.
    'drhoshi': dict(
        says='half a kilometre of drops and short corners in the hills', origin=(37.6424, 140.3711), reach=330, japan=True,
        photo='nendophoto2015/png', trace=False, start=(2, 36), lead=44, verge=5.5, lam=1.0, bumps=3.2, margin=150, beyond=1300,
        ways=[
            (-2.5, 34, 9.4), (17.5, 45, 9.4), (37.5, 56.3, 9.8), (53.5, 64.6, 11), (64, 68, 12), (75, 69.3, 12), (88, 68.3, 12), (102, 65, 13), (115, 59, 13.4), (126, 50, 13.4), (133, 40, 13), (134.4, 31, 12), (131, 23.5, 10.6),
            (123, 18.2, 9.6), (114, 16.7, 10.6), (106, 20.4, 11), (100.6, 28.5, 10.4), (94.5, 37, 10.8), (87.5, 44.3, 11), (79, 48.2, 11), (68, 48.5, 11), (57, 46.2, 11), (45, 41.3, 10.8), (34, 34.6, 10.6), (25.5, 25, 10.4),
            (20.6, 15, 10.6), (18.5, 5, 10.8), (15.6, -5, 11), (9, -16, 11.4), (-3, -26.6, 11.4), (-14, -36, 11), (-25, -45.6, 11), (-34, -53, 11), (-43, -57.4, 11), (-52, -56.8, 11), (-59.6, -50.8, 11), (-62, -42, 11),
            (-57.8, -34.8, 9.4), (-49.5, -30.6, 8.8), (-38, -26.3, 10), (-29, -20, 11), (-22.6, -10.5, 11.6), (-20.6, -1, 11), (-21, 8, 9.2), (-19.4, 16.4, 9.2), (-13.6, 26, 9.2),
        ],
        tones=dict(dark=112, pale=190, dry=6),
        cover=[
            # the shelf it is all laid on, the paddock, the two islands, the lane behind the stands
            ('t', -175, -90, -165, -107, -158, -117, -140, -121, -115, -121, -100, -117, -80, -107, -65, -96, -50, -80, -38, -67, -25, -53, -15, -44, 7, -29, 26, -21, 50, -14, 60, -10, 80, -3, 100, 8, 110, 9.5, 127, 14, 139, 21, 145, 29, 144, 43, 136, 53, 127, 61, 113, 69, 100, 75, 89, 79, 75, 78, 58, 75, 52, 72,
             -19, 32, -27, 20, -27, 5, -31, -6, -42, -21, -55, -27, -68, -33, -76, -45, -80, -56, -88, -70, -97, -83, -103, -86, -112, -89, -124, -87, -126, -82, -122, -78, -112, -80, -106, -70, -100, -58, -98, -50, -104, -40, -118, -21, -125, -24, -135, -36, -150, -51, -170, -68),
            ('t', -118, -20, -98, -46, -88, -48, -76, -32, -64, -20, -52, -16, -50, -8, -58, 8, -72, 6, -60, 28, -44, 47, -30, 60, -10, 70, 20, 85, 52, 92, 52, 80, -22, 38, -28, 24, -40, 22, -57, 10, -62, -10, -85, -1, -105, -2),
            ('.', -53, -44, -50, -49, -43, -51, -36, -47, -16, -29, 1, -14.5, -5, 0, -10, 8, -16, 4, -14, -4, -15, -10, -20, -19, -28, -27, -40, -32, -50, -36),
            ('.', 99, 43, 108, 25, 113, 23, 119, 24.5, 126, 28, 127, 33, 125, 39, 116, 50, 100, 59.5, 90, 61, 94, 50),
            ('d', 56, 91, 90, 94, 118, 86, 140, 72, 155, 55, 160, 45, 152, 42, 146, 55, 130, 74, 110, 83, 90, 88, 58, 88),
        ],
    ),
    'drfuta': dict(
        says='two kilometres of the plain: two hairpins, a long straight and a longer last right', origin=(36.15, 139.9215), reach=620, japan=True,
        ways=[1577050071, 1577050075, 1577050074, 1577050082, 1577050081, (110390474, 1, 12), (110390472, 1, 8), (110390474, 30, 42), 1577050073, 1577050072, 1577050076], start=(-172, -40), lead=44, half=(3.8, 9.5), verge=6.5, lam=2.0,
        # the wood hides the left edge down the back straight
        hands=[(-1, 40, 57.5), (-1, 31, 70), (-1, 20.5, 82.5), (-1, 12, 96.5), (-1, 5, 105), (-1, -2, 115), (-1, -9, 124.5), (-1, -20, 140), (-1, -29, 151)],
        margin=170, beyond=2600, sunk=1.4,
        # the plain round it, in the week the rice is ripe: which field is
        # which is the photograph's, what grows in them is ours
        cover=[
            ('.', -380, -460, -250, -460, -246, -300, -236, -190, -232, -105, -262, 10, -262, 75, -262, 210, -262, 400, -380, 400),
            ('g', -380, -196, -300, -205, -240, -194, -228, -112, -246, -106, -330, -98, -380, -122),
            ('g', -318, -90, -250, -104, -268, 34, -290, 26, -330, -22), ('g', -345, 106, -264, 106, -264, 312, -350, 308), ('g', -380, 150, -354, 140, -354, 230, -380, 232),
            ('g', -350, 326, -266, 326, -266, 400, -350, 400), ('g', -340, -455, -256, -455, -254, -372, -340, -376), ('g', -380, -290, -330, -278, -318, -216, -380, -206),
            ('w', -380, -400, -350, -385, -345, -335, -305, -330, -300, -292, -345, -270, -380, -262), ('w', -300, -290, -238, -284, -236, -206, -262, -214, -270, -236, -300, -252),
            ('w', -380, 14, -330, 20, -272, 50, -266, 72, -300, 80, -345, 100, -380, 96), ('g', -258, 160, -206, 146, -194, 188, -256, 214),
            ('.', 112, -462, 440, -462, 440, 370, 300, 370, 292, 300, 306, 180, 338, 110, 362, -40, 366, -190, 330, -236, 262, -298, 212, -330, 160, -352, 120, -400),
            ('g', 262, -372, 322, -428, 356, -392, 300, -322), ('g', 322, -302, 366, -346, 400, -244, 374, -228), ('g', 372, -96, 440, -80, 440, 14, 366, 6),
            ('g', 362, 22, 440, 34, 440, 100, 344, 78), ('g', 336, 98, 440, 116, 440, 188, 322, 166), ('g', 312, 214, 440, 236, 440, 300, 298, 296), ('g', 150, -455, 230, -455, 258, -392, 196, -388),
            ('g', 144, 250, 206, 168, 258, 188, 184, 284), ('w', 356, -210, 370, -200, 372, -60, 364, 30, 336, 112, 316, 158, 310, 152, 330, 104, 350, 20, 358, -60),
            ('w', 126, -350, 150, -372, 214, -330, 206, -318, 160, -330), ('.', 60, 60, 100, 52, 180, 96, 232, 100, 230, 132, 180, 140, 120, 86, 76, 72),
            ('g', 40, -322, 78, -322, 118, -300, 132, -262, 40, -290), ('g', 6, -204, 92, -170, 76, -144, 46, -140, 12, -164),
            # the wide slope outside the last right is dust and dry grass
            ('d', -196, 140, -170, 172, -130, 188, -92, 190, -52, 168, -62, 184, -96, 200, -140, 198, -180, 182, -206, 150),
            # the water that lies along the inside of the last right
            ('a', -42, -28, -26, -36, -8, -44, 2, -40, 1, -34, -14, -33, -24, -27, -30, -10, -36, 20, -40, 38, -43, 46, -38, 56, -47, 84, -50, 56, -48, 20, -44, -10),
            ('a', 26, 11, 48, 4, 32, 26, 8, 58, -14, 88, -34, 116, -52, 134, -76, 150, -108, 158, -134, 154, -150, 142, -128, 146, -98, 150, -70, 142, -52, 126, -42, 108, -34, 84, -25, 63, -4, 57, 10, 40),
        ],
    ),
    'drmomi': dict(
        says='a kilometre and three quarters up and down a valley of maples', origin=(34.8056, 136.4960), reach=470, japan=True,
        # the straight first and downhill to the hairpin: against the way's nodes
        ways=[-1577092559, -1577092558, -384282896], start=(96, -52), lead=44, half=(3.8, 9.5), verge=6.5, lam=1.4,
        # the shade of the wood lies over the outside of the second hairpin
        hands=[(-1, -238, 124.5), (-1, -244, 119), (-1, -248.6, 111), (-1, -250.2, 101), (-1, -249, 94), (-1, -244, 88.6), (-1, -234, 85.4), (-1, -224, 86.6)],
        margin=170, beyond=1600, sunk=1.2, soft=2,
        cover=[
            # the pits and the paddock, half of them in the shade of the hill
            ('t', 118, -58, 112, -46, 60, 0, 0, 50, -60, 104, -84, 124, -60, 138, -36, 130, -4, 100, 22, 84, 38, 70, 66, 44, 100, 38, 140, 2, 166, -26, 200, -72, 250, -140, 232, -150, 180, -100, 140, -66),
            # the ground inside the lap, but for the two ponds in it
            ('g', 20, -8, 12, -30, 34, -66, 60, -64, 92, -62, 74, -44, 50, -20), ('g', -52, 14, -36, 24, -32, 40, -48, 66, -90, 98, -78, 60, -70, 30),
            ('g', -190, 116, -150, 114, -110, 110, -124, 128, -172, 176, -204, 190, -204, 172, -196, 156), ('d', -200, 192, -188, 196, -183, 230, -182, 256, -192, 262, -199, 256, -206, 206),
            ('g', -24, 14, -8, 4, 4, 14, -8, 24, -20, 30),
            ('a', 25, -27, 40, -41, 47, -35, 32, -21), ('a', -185, 153, -172, 131, -165, 131, -158, 140, -176, 158),
            # the slope outside the hairpin, dust and dry grass
            ('d', -168, 300, -150, 286, -152, 252, -160, 236, -164, 262, -172, 284, -196, 292, -220, 288, -234, 266, -238, 238, -246, 240, -236, 286, -210, 304),
            ('g', 100, -250, 112, -262, 128, -240, 190, -206, 214, -198, 226, -186, 200, -178, 150, -206, 116, -218),
        ],
    ),
    'drtoge': dict(
        says='the lower half of a mountain road, down to a hot spring town', origin=(36.49626, 138.90506), reach=900, japan=True, open=True,
        ways=[-691869703, -1574747382, -1576969851, -1576969852, -1574747381], part=(2430, 6260), astray=[(-296, 360, 30)], start=(0, 0), lead=14, half=(3.1, 4.7), verge=3.2, lam=1.0,
        trace='bench', hands=[(-302.5, 354.8), (-296, 356.2)], margin=130, beyond=3000, bumps=4, osmwood=False,
        # what is kept cut below the lookout, or there is nothing to look at
        cover=[('.', 84, 398, 96, 396, 116, 404, 124, 420, 116, 440, 96, 446, 86, 436, 93, 424, 92, 412)], tones=dict(dark=118, pale=196, dry=24),
    ),
    'drbowl': dict(
        says='two banked ovals, one inside the other, and a lap over both', origin=(34.10948, -117.98787), reach=620,
        ways=[(31969071, 23, 40), (34393094, 2, 21)], astray=[(86, -39, 40)], start=(27, 88), lead=6, verge=(3.0, 2.0), lam=1.0, bumps=6, margin=230,
        line=[(27.0, 88.0, 7.2), (49.0, 100.0, 8.2), (76.0, 101.2, 8.4), (94.8, 97.6, 8.4), (112.4, 88.0, 8.4), (126.6, 72.0, 8.4), (135.2, 53.0, 8.4), (138.2, 32.0, 8.4), (136.4, 10.0, 8.4), (129.2, -11.0, 8.4), (116.0, -29.0, 8.4), (98.0, -42.6, 8.4), (72.0, -50.0, 7.6), (42.4, -52.0, 7), (19.2, -56.0, 7), (-4.4, -64.0, 7.4), (-24.4, -69.8, 7.8), (-42.4, -70.2, 8), (-61.6, -67.6, 8), (-79.0, -56.8, 8), (-90.6, -42.4, 8), (-96.8, -25.0, 8), (-98.4, -9.0, 8), (-95.6, 6.0, 7.6), (-87.0, 16.0, 7), (-72.0, 17.0, 6.4), (-54.0, 10.0, 6), (-36.0, 2.0, 6), (-18.0, -1.0, 6), (-1.0, 4.4, 6), (10.6, 18.0, 6), (13.2, 34.0, 6), (10.0, 45.6, 6), (2.4, 55.6, 6), (-2.4, 65.6, 6), (0.4, 74.4, 6), (10.0, 80.0, 6.4)],
        banks=[
            dict(wide=18, lean=(6, 9, 12), fall=5, k=(0.004, 0.0115), wall=[(32.0, -80.0), (10.0, -89.0), (-20.0, -101.0), (-50.0, -110.0), (-78.0, -112.4), (-102.0, -111.0), (-124.0, -104.0), (-142.0, -91.0), (-155.0, -74.0), (-163.0, -54.0), (-165.6, -32.0), (-163.0, -12.0), (-156.0, 8.0), (-144.0, 28.0), (-128.0, 45.0), (-104.0, 58.0), (-70.0, 69.4), (-20.0, 92.0), (17.0, 107.0), (36.0, 111.0), (58.0, 111.6), (90.0, 109.0), (110.0, 100.0), (128.0, 84.0), (140.0, 64.0), (146.0, 42.0), (146.8, 22.0), (143.6, 2.0), (136.0, -18.0), (122.0, -36.0), (108.0, -48.0), (90.0, -58.0), (70.0, -66.0)]),
            dict(wide=17, lean=(4, 6, 7), fall=3, k=(0.006, 0.018), wall=[(30.0, -53.0), (-8.0, -68.4), (-26.0, -76.0), (-44.0, -80.0), (-62.0, -77.0), (-82.0, -66.0), (-96.0, -52.0), (-104.0, -34.0), (-107.6, -18.0), (-107.0, -2.0), (-102.0, 12.0), (-92.0, 28.0), (-70.0, 38.0), (-24.0, 55.0), (10.0, 67.6), (30.0, 75.0), (48.0, 79.0), (62.0, 74.0), (72.0, 66.0), (86.0, 46.0), (92.4, 24.0), (93.0, 6.0), (88.0, -14.0), (75.0, -32.0), (54.0, -43.0)]),
        ],
        cover=[
            # the site and its car parks, the gravel pits south of it, and what
            # is being dug up over the road
            ('t', -470, -420, 640, -420, 640, 520, -470, 520),
            ('d', -470, -70, -264, 14, -145, 61, -14, 121, 142, 183, 449, 305, 642, 361, 642, 555, -470, 555),
            ('d', -145, -432, -120, -320, 18, -261, 211, -170, 330, -123, 642, -14, 642, -432),
            ('g', 542, 18, 568, 30, 474, 305, 452, 299),
            ('g', -95, -192, -79, -201, -20, -148, 18, -126, 11, -119, -45, -139),
            ('t', 32, -84, -20, -104, -78, -116, -126, -108, -168, -62, -170, -12, -148, 30, -106, 62, -20, 96, 17, 111, 58, 116, 112, 104, 146, 68, 151, 22, 140, -20, 110, -52, 70, -70),
            ('.', -45, -82, -52, -86, -78, -89, -104, -84, -126, -68, -138, -42, -136, -22, -128, -2, -114, 14, -92, 30, -102, 12, -107, -2, -108, -18, -104, -35, -96, -53, -82, -67, -62, -78),
            ('.', 74, -32, 92, -22, 110, -6, 119, 16, 120, 40, 114, 60, 98, 76, 78, 82, 50, 82, 72, 67, 87, 46, 93, 24, 94, 6, 89, -14),
        ],
        tones=dict(dark=20, pale=250, dry=60),
    ),
    # Four kilometres of road in the red hills, the way round it is raced.
    'drclay': dict(
        says='four kilometres over the red hills, down into a dip and up under a bridge', origin=(34.1460, -83.8150), reach=1600, fine=True,
        ways=[-9292566, -1360423185, -1360423184], start=(75, -470), lead=40, sharp='line', half=(4.2, 7.4), verge=5, lam=1.5, bumps=9, margin=150, apart=7, beyond=2600, osmwood=False,
        tones=dict(dark=100, pale=196, dry=14),
    ),
    # The race lap, the way round it is raced, traced on the photograph along
    # the black that cars leave there, wall to wall. OpenStreetMap has it as a
    # chain of streets that meet in corners no car can turn (relation 18052024): `astray` are those.
    'drharbor': dict(
        says='three kilometres of city streets round a harbour', origin=(33.7655, -118.1905), reach=700, fine=True,
        ways=[397980021, 397980026, 607819368, 382627473, 382627475, 144928364, 1315971772, 659566229, -983179937, 1315971769, -561149115, -1315971767, -398031774, -398031781, -398031764, -561149114, -561149112, -561149111, -561149109, -398031747, -351202547, -398031742, -13352560, -398031755, -398031769, -398031751, -398031760, 398028509, 398028505, 398028512, 398028513, 398028511, -375502671, 607819369, 967780507, 397980017, 397980024, 397980025, -397977606, -125415817, -397977607, -551063704, -1054964329, -27248467, 1054964326, 1315971771, 27248456, 397980014], start=(303, 360), lead=30, verge=(2.6, 2.6), lam=1.0, bumps=9, margin=150, apart=5, beyond=2600, sea=0.8, tide=0.4, osmwood=False,
        astray=[(-378, 200, 14), (-564, 62, 14), (-199, 270, 14), (-173, -38, 14), (-513, 276, 34), (-628, 196, 14), (584, 138, 16)],
        line=[(-136, 326, 7), (-196, 296.6, 7), (-233, 276.4, 7), (-285, 248.6, 7), (-330, 224, 7), (-352, 211.8, 6.8), (-366, 204.8, 6.4), (-377.6, 204.4, 6.2), (-387, 209.8, 6), (-394.4, 219.6, 5.6), (-401.4, 231.6, 5.4), (-411, 243, 5.2), (-424, 251.4, 5.2), (-440, 258, 5.2), (-456, 263.2, 5.2), (-470, 266.4, 5.2), (-481, 269.8, 5.2), (-490.4, 276.6, 5.2), (-496, 285.4, 5.2), (-503, 293.2, 5.2), (-514.6, 296.6, 5.2), (-526.4, 293, 5.2), (-533.2, 285, 5.2), (-535.4, 275.6, 5.2), (-538.4, 266.8, 5.2), (-544.8, 259.2, 5.2), (-555, 252.6, 5.2), (-570, 245, 5.2), (-586, 235.4, 5.4), (-602, 224.6, 5.6), (-616, 214.4, 5.6), (-624.4, 206, 5.6), (-628.8, 196, 5.6), (-629, 184, 5.4), (-625.6, 167, 5.4), (-620.6, 151, 5.4), (-613.4, 134, 5.4), (-604.4, 117, 5.4), (-593.4, 100, 5.6), (-583.4, 84.4, 6), (-577, 74.6, 6.2), (-572.4, 69.2, 6.2), (-565.8, 66.2, 6.2), (-558.6, 66.4, 6.2), (-552.4, 69.2, 6.4), (-538, 78.4, 6.8), (-500, 102.6, 7), (-458, 127.4, 7), (-412, 154.6, 7), (-369, 180.4, 7), (-330, 203, 7), (-293, 224, 7), (-231, 256.6, 6.8), (-216, 264.6, 6.4), (-208.6, 266.8, 6.2), (-201.6, 265.8, 6.2), (-195.4, 262.2, 6.2), (-190.8, 256.4, 6.2), (-184.4, 243, 6.2), (-178.6, 226, 6.4), (-175.6, 208, 6.6), (-174.4, 186, 6.8), (-174, 150, 6.8), (-173.8, 110, 6.8), (-173.6, 55, 6.8), (-173.4, 0, 6.6), (-173, -20, 6.2), (-168, -32.4, 6.2), (-156, -37.2, 6.2), (-142, -38, 6.4), (-104, -38, 6.6), (-45, -38.4, 6.6), (25, -41.6, 6.6), (81, -43, 6.6), (124, -43, 6.6), (169, -41, 6.6), (216, -36.8, 6.6), (280, -31.8, 6.6), (343, -26.8, 6.6), (382, -23, 6.6), (410, -20, 6.6), (424, -17.4, 6.6), (436, -13.4, 6.4), (446, -7.4, 6.2), (453.4, 0, 6.2), (458.4, 9, 6.2), (460.8, 22, 6.2), (461.4, 40, 6.2), (460.2, 60, 6.2), (459, 80, 6.2), (459.4, 103, 6.2), (461.8, 118, 6.4), (467, 129.6, 6.6), (475, 139.6, 6.8), (484.5, 146.4, 6.8), (496, 151, 6.9), (513, 154.6, 6.9), (528, 156, 6.9), (541, 154, 6.9), (552, 149, 6.8), (563, 140.4, 6.6), (571.3, 132.1, 6.6), (579.1, 128.5, 6.6), (586.9, 131.7, 6.6), (590.4, 139.4, 6.6), (587.4, 147.2, 6.6), (581.6, 154.2, 6.6), (572, 163.8, 6.6), (556, 179, 6.8), (535, 197, 7), (505, 218.2, 7), (471, 242, 7), (435, 267.6, 7), (400, 292.4, 7), (339, 335, 7), (303, 360, 7), (269, 380, 7.2), (247, 390, 7.2), (218, 400, 7.2), (183, 408, 7.2), (151, 413, 7.2), (107, 415, 7.2), (73, 412, 7.2), (36, 404, 7), (0, 390, 7), (-60, 363.5, 7)],
        # a city is tar but for its lawns, the planting by the wide road, the
        # beach and the dunes over the harbour, read off the photograph
        ground='t', ponds=[(2.1, 14, 270, 22, 240, 45, 224, 71, 218, 98, 229, 120, 251, 150, 259, 188, 266, 214, 285, 216, 308, 202, 338, 180, 349, 135, 362, 90, 362, 45, 356, 22, 345, 0, 330, -38, 316, -75, 304, -104, 292, -101, 281, -75, 289, -30, 300, 8, 314, 34, 322, 51, 311, 45, 292, 22, 281), (2.1, -161, 255, -150, 248, -128, 259, -116, 281, -135, 283, -154, 272)],
        cover=[
            ('.', 124, 428, 180, 428, 248, 409, 322, 375, 405, 326, 480, 270, 501, 300, 442, 338, 360, 405, 292, 450, 218, 488, 128, 521, 120, 495, 129, 450),
            ('.', 491, 248, 570, 180, 630, 112, 679, 112, 675, 131, 630, 180, 570, 232, 518, 274, 499, 262),
            ('.', 112, 225, 255, 240, 278, 248, 300, 270, 315, 292, 300, 319, 248, 349, 180, 371, 135, 379, 45, 368, 0, 341, 0, 322, 30, 270),
            ('.', -22, 210, 38, 210, 75, 214, 30, 232, 8, 270, -19, 270),
            ('.', -341, 161, -300, 165, -225, 210, -195, 202, -195, 240, -210, 244, -270, 218, -345, 176),
            ('.', -682, -38, -600, -26, -581, -15, -589, 22, -615, 0, -668, -26),
            ('.', -604, 259, -562, 262, -570, 292, -600, 281),
            ('.', 180, -124, 248, -112, 244, -94, 188, -101),
            ('.', 270, -109, 360, -98, 356, -79, 274, -90),
            ('.', 405, -90, 480, -79, 480, -60, 405, -71),
            ('.', -90, 368, 0, 409, -8, 418, -90, 384),
            ('.', -98, 300, -30, 319, 8, 338, 30, 360, 75, 371, 68, 384, 0, 368, -52, 341, -99, 319),
            ('.', -172, 210, -120, 210, -114, 285, -142, 292, -169, 270),
            ('.', 180, -15, 360, -15, 360, -10, 180, -8),
            ('.', 195, 240, 300, 240, 300, 255, 195, 255),
            ('.', -435, 270, -398, 270, -390, 300, -428, 308),
            ('.', -345, 330, -270, 330, -285, 375, -330, 368),
            ('.', -525, 300, -465, 300, -472, 330, -525, 338),
            ('g', -705, 22, -638, 30, -604, 68, -608, 101, -638, 165, -668, 225, -682, 188, -675, 98),
            ('g', -720, 225, -660, 225, -705, 420, -750, 495, -750, 375),
            ('g', 750, -105, 675, -22, 600, 98, 638, 98, 690, 0, 750, -68),
            ('d', 660, 180, 742, 98, 825, 38, 825, 420, 742, 330, 675, 240, 650, 210),
            ('d', -532, 488, -450, 491, -360, 502, -285, 536, -255, 555, -225, 600, -525, 600, -540, 525),
        ],
        isles=[(101, 249, 112, 248, 126, 270, 124, 285, 105, 292, 94, 289, 105, 270), (75, 304, 86, 300, 90, 319, 112, 334, 116, 346, 101, 349, 82, 338, 72, 319)],
    ),
}


# ---------------------------------------------------------------------------
# Fetching
# ---------------------------------------------------------------------------

def fetch(url, file, wait=0):
    """The bytes at url, kept in file; empty where there is nothing."""
    if not os.path.exists(file):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60) as r:
                b = r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (404, 400):
                raise
            b = b''
        with open(file, 'wb') as f:
            f.write(b)
    with open(file, 'rb') as f:
        return f.read()


class Tiles:
    """One layer of square tiles, read at a latitude and longitude."""

    def __init__(self, folder, name, url, zoom):
        self.folder, self.name, self.url, self.zoom = folder, name, url, zoom
        self.kept = {}
        os.makedirs(folder, exist_ok=True)

    def pixel(self, lat, lon):
        n = 2 ** self.zoom * 256
        s = np.sin(np.radians(lat))
        return (np.asarray(lon) + 180) / 360 * n - 0.5, (0.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * n - 0.5

    def tile(self, q):
        if q not in self.kept:
            f = os.path.join(self.folder, f'{self.name}_{self.zoom}_{q[0]}_{q[1]}')
            b = fetch(self.url.format(z=self.zoom, x=q[0], y=q[1]), f)
            self.kept[q] = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.int32) if b else None
        return self.kept[q]

    def field(self, lat, lon):
        """Every pixel round the arrays lat, lon: a function of pixel places."""
        x, y = self.pixel(lat, lon)
        x0, x1 = int(np.floor(x.min() / 256)), int(np.floor((x.max() + 1) / 256))
        y0, y1 = int(np.floor(y.min() / 256)), int(np.floor((y.max() + 1) / 256))
        want = [(a, b) for a in range(x0, x1 + 1) for b in range(y0, y1 + 1)]
        with ThreadPoolExecutor(8) as ex:
            got = list(ex.map(self.tile, want))
        whole = np.full(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256, 3), -1, np.int32)
        for (a, b), t in zip(want, got):
            if t is not None:
                whole[(b - y0) * 256:(b - y0) * 256 + 256, (a - x0) * 256:(a - x0) * 256 + 256] = t
        return whole, x - x0 * 256, y - y0 * 256


class Sheets:
    """The Geological Survey's own picture services, asked for in squares of
    `side` metres as fine as `cell`: its laser heights, or its photograph."""

    def __init__(self, folder, name, url, cell, lat, side=600):
        self.k = round(math.cos(math.radians(lat)), 6)
        self.folder, self.name, self.url, self.cell, self.side = folder, name, url, cell, side
        self.kept = {}
        os.makedirs(folder, exist_ok=True)

    def sheet(self, q):
        if q not in self.kept:
            # squares of the web's own map, whose metre is 1 / k of a real one
            w = self.side / self.k
            n = int(round(self.side / self.cell))
            box = ','.join(f'{v:.3f}' for v in (q[0] * w, q[1] * w, q[0] * w + w, q[1] * w + w))
            tif = self.name == 'laser'
            f = os.path.join(self.folder, f'{self.name}_{self.side}_{self.cell:g}_{q[0]}_{q[1]}')
            url = f'{self.url}?bbox={box}&bboxSR=3857&imageSR=3857&size={n},{n}&f=image&' + ('format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation' if tif else 'format=png&bandIds=0,1,2')
            for again in range(8):
                # it answers late or not at all about one time in two
                try:
                    b = fetch(url, f, 0 if not again else 3)
                    break
                except OSError:
                    if again == 7:
                        raise
            a = Image.open(io.BytesIO(b))
            self.kept[q] = np.asarray(a if tif else a.convert('RGB')).astype(float)[::-1]
        return self.kept[q]

    def at(self, lat, lon):
        x = np.radians(lon) * 6378137 * self.k / self.side
        y = np.log(np.tan(np.pi / 4 + np.radians(lat) / 2)) * 6378137 * self.k / self.side
        n = int(round(self.side / self.cell))
        i, j = np.floor(x).astype(int), np.floor(y).astype(int)
        out = np.zeros(x.shape + (() if self.name == 'laser' else (3,)))
        want = sorted(set(zip(i.ravel().tolist(), j.ravel().tolist())))
        with ThreadPoolExecutor(4) as ex:
            list(ex.map(self.sheet, want))
        for q in want:
            a = self.sheet(q)
            m = (i == q[0]) & (j == q[1])
            out[m] = between(a, np.clip((x[m] - q[0]) * n - 0.5, 0, n - 1), np.clip((y[m] - q[1]) * n - 0.5, 0, n - 1))
        return out


def between(a, x, y):
    """a[y, x] blended between its four neighbours."""
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    i, j = np.clip(i, 0, a.shape[1] - 2), np.clip(j, 0, a.shape[0] - 2)
    u, v = x - i, y - j
    if a.ndim == 3:
        u, v = u[..., None], v[..., None]
    return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v


class Place:
    """The site's own metres, and what the tiles say at them."""

    def __init__(self, sources, name, o):
        self.o, self.name = o, name
        self.la, self.lo = o['origin']
        self.level = None
        self.k = math.cos(math.radians(self.la)) * DEGREE
        t = os.path.join(sources, 'tiles')
        if o.get('japan'):
            self.heights = [Tiles(t, 'dem1a', GSI + '/dem1a_png/{z}/{x}/{y}.png', 17), Tiles(t, 'dem5a', GSI + '/dem5a_png/{z}/{x}/{y}.png', 15), Tiles(t, 'dem', GSI + '/dem_png/{z}/{x}/{y}.png', 14)]
            kind, _, ext = o.get('photo', 'seamlessphoto/jpg').partition('/')
            self.photo = Tiles(t, 'photo' if kind == 'seamlessphoto' else kind, GSI + '/' + kind + '/{z}/{x}/{y}.' + ext, 18)
        else:
            self.heights = [Tiles(t, 'aws', AWS + '/{z}/{x}/{y}.png', 15)]
            self.photo = Tiles(t, 'usgs', USGS + '/{z}/{y}/{x}', o.get('photo', 16))
        # the United States' laser survey, a metre a cell, and the photograph
        # as it was taken, 0.3 m a pixel here
        self.laser = Sheets(t, 'laser', LASER, 1.0, self.la) if o.get('fine') else None
        self.sharp = Sheets(t, 'naip', NAIP, 0.4, self.la) if o.get('fine') and o.get('sharp', True) else None
        r = o['reach']
        dy, dx = r / DEGREE, r / self.k
        url = f'https://api.openstreetmap.org/api/0.6/map?bbox={self.lo - dx:.5f},{self.la - dy:.5f},{self.lo + dx:.5f},{self.la + dy:.5f}'
        root = ET.fromstring(fetch(url, os.path.join(sources, f'{name}.xml'), 15))
        nodes = {n.get('id'): self.metres(float(n.get('lat')), float(n.get('lon'))) for n in root.findall('node')}
        self.ways = {}
        for w in root.findall('way'):
            tags = {q.get('k'): q.get('v') for q in w.findall('tag')}
            pts = np.array([nodes[q.get('ref')] for q in w.findall('nd') if q.get('ref') in nodes])
            if len(pts) > 1:
                self.ways[int(w.get('id'))] = (tags, pts)

    def metres(self, lat, lon):
        return ((lon - self.lo) * self.k, -(lat - self.la) * DEGREE)

    def earth(self, x, z):
        return self.la - np.asarray(z) / DEGREE, self.lo + np.asarray(x) / self.k

    def high(self, x, z, coarse=False):
        """Metres above the sea, off the finest survey there is there."""
        lat, lon = self.earth(x, z)
        if self.laser and not coarse:
            out = self.laser.at(lat, lon)
            out[(out < -50) | (out > 9000)] = np.nan
            return out if self.o.get('sea') is None else np.where(np.isnan(out), 0, out)
        out = np.full(lat.shape, np.nan)
        for t in self.heights[-1:] if coarse else self.heights:
            left = np.isnan(out)
            if not left.any():
                break
            whole, px, py = t.field(lat, lon)
            if t.name == 'aws':
                v = whole[..., 0] * 256.0 + whole[..., 1] + whole[..., 2] / 256 - 32768
            else:
                n = whole[..., 0] * 65536 + whole[..., 1] * 256 + whole[..., 2]
                v = np.where(n >= 2 ** 23, n - 2 ** 24, n) * 0.01
                v[(whole[..., 0] == 128) & (whole[..., 1] == 0) & (whole[..., 2] == 0)] = np.nan
            v[whole[..., 0] < 0] = np.nan
            got = between(v, px, py)
            out[left] = got[left]
        if self.o.get('banks') and coarse and self.level is not None:
            # what is higher than the site there now was gravel, and is gone
            out = np.minimum(out, self.level + 4 + 0.02 * np.maximum(0, -np.asarray(z, float) - 200))
        if self.o.get('banks') and not coarse:
            if self.level is None:
                g = np.arange(-160, 161, 20.0)
                gx, gz = np.meshgrid(g, g)
                h = self.high(gx, gz, True)
                self.level = float(np.median(h[banked(self.o['banks'], gx, gz)[1] < 0]))
            out = np.minimum(out, self.level + 4 + 0.02 * np.maximum(0, -np.asarray(z, float) - 200))
            up, far = banked(self.o['banks'], np.asarray(x, float), np.asarray(z, float))
            t = np.clip((far - 80) / 80, 0, 1)
            t = t * t * (3 - 2 * t)
            out = out * t + (1 - t) * self.level + up
        return out

    def seen(self, x, z, line=False):
        """The photograph there, 0 to 255, red green blue; for the `line`, the
        fine one, which is not there for all of every site."""
        if self.sharp and (line or self.o.get('sharp') != 'line'):
            return self.sharp.at(*self.earth(x, z))
        whole, px, py = self.photo.field(*self.earth(x, z))
        return between(whole.astype(float), px, py)


# ---------------------------------------------------------------------------
# The line
# ---------------------------------------------------------------------------

def smooth(v, m, closed=True):
    """v with the mean of a bell m places wide laid over it."""
    r = int(math.ceil(m * 3))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / max(m, 1e-6)) ** 2)
    k /= k.sum()
    p = np.pad(v, [(r, r)] + [(0, 0)] * (v.ndim - 1), mode='wrap' if closed else 'edge')
    if v.ndim == 1:
        return np.convolve(p, k, 'valid')
    return np.stack([np.convolve(p[:, q], k, 'valid') for q in range(v.shape[1])], 1)


def even(p, step, closed=True):
    """The line p walked out in equal steps."""
    q = np.r_[p, p[:1]] if closed else p
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    n = max(4, int(round(s[-1] / step)))
    u = np.arange(n) / n * s[-1] if closed else np.linspace(0, s[-1], n + 1)
    return np.c_[np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1])]


def curved(p, step, closed=True):
    """A curve through the nodes p, walked out in equal steps: each four
    nodes' own (centripetal, so a short side between two long does not loop)."""
    n = len(p)
    out = []
    for i in range(n if closed else n - 1):
        at = (lambda q: p[q % n]) if closed else (lambda q: p[min(max(q, 0), n - 1)])
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        t0 = 0
        t1 = t0 + max(np.hypot(*(b - a)), 1e-3) ** 0.5
        t2 = t1 + max(np.hypot(*(c - b)), 1e-3) ** 0.5
        t3 = t2 + max(np.hypot(*(d - c)), 1e-3) ** 0.5
        for t in np.linspace(t1, t2, 24, endpoint=False):
            a1 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b
            a2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c
            a3 = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    if not closed:
        out.append(p[-1])
    return even(np.array(out), step, closed)


def rights(p, closed=True):
    """The right hand of the way p goes: x east and z south."""
    if closed:
        d = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    else:
        d = np.gradient(p, axis=0)
    d = d / np.hypot(*d.T)[:, None]
    return np.c_[-d[:, 1], d[:, 0]]


def joined(place, ways, closed, part=None):
    # a line of places read off a photograph, or the map's own ways
    if ways and not np.isscalar(ways[0]) and isinstance(ways[0][0], float):
        return np.array(ways, float)[:, :2]
    out = []
    for w in ways:
        if not np.isscalar(w):
            out.append(place.ways[w[0]][1][w[1]:w[2] + 1])
            continue
        p = place.ways[abs(w)][1]
        p = p[::-1] if w < 0 else p
        if len(out) and np.hypot(*(out[-1][-1] - p[0])) < 0.5:
            p = p[1:]
        out.append(p)
    p = np.concatenate(out)
    if part:
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
        p = p[(s >= part[0]) & (s <= part[1])]
    return p[:-1] if closed and np.hypot(*(p[0] - p[-1])) < 0.5 else p


def edges(place, line, o, closed):
    """How far to the left and to the right of `line` its road ends, a pair a
    metre: the way through the photograph, a quarter of a metre at a time,
    that has most dark road on its inside and most paint or pale ground on
    its outside, and turns least."""
    n = len(line)
    r = rights(line, closed)
    lo, hi = o['half']
    ds = np.arange(lo, hi, 0.25)
    out = []
    for side in (-1, 1):
        reach = np.arange(0, hi + 3, 0.25)
        x = line[:, None, 0] + side * r[:, None, 0] * reach
        z = line[:, None, 1] + side * r[:, None, 1] * reach
        c = place.seen(x, z, True)
        grey = c.mean(-1)
        grey = smooth(grey, 1.2, closed)
        at = np.round(ds / 0.25).astype(int)
        inside = np.stack([grey[:, a - 6:a - 1].mean(1) for a in at], 1)
        paint = np.stack([grey[:, a:a + 2].mean(1) for a in at], 1)
        outside = np.stack([grey[:, a + 2:a + 7].mean(1) for a in at], 1)
        score = 0.6 * (paint - inside) + 0.8 * (outside - inside)
        # the near white line of two is the road's, and not the far one
        score -= (ds - lo) * o.get('near', 0.9)
        for s, px, pz in o.get('hands', []):
            if s != side:
                continue
            d = np.hypot(line[:, 0] - px, line[:, 1] - pz)
            i = int(d.argmin())
            off = side * ((px - line[i, 0]) * r[i, 0] + (pz - line[i, 1]) * r[i, 1])
            for q in range(-4, 5):
                score[(i + q) % n if closed else min(max(i + q, 0), n - 1)] -= 60 * np.abs(ds - off)
        # the cheapest way along: a step sideways costs its square
        steps = np.arange(-2, 3)
        cost = np.array([26, 5, 0, 5, 26.0])
        laps = 2 if closed else 1
        best = np.zeros(len(ds))
        back = np.zeros((n * laps, len(ds)), int)
        for i in range(n * laps):
            grid = np.full((len(steps), len(ds)), -1e9)
            for q, k in enumerate(steps):
                a, b = max(0, k), min(len(ds), len(ds) + k)
                grid[q, a:b] = best[a - k:b - k] - cost[q]
            back[i] = grid.argmax(0)
            best = grid.max(0) + score[i % n]
        d = np.zeros(n * laps)
        j = int(best.argmax())
        for i in range(n * laps - 1, -1, -1):
            d[i] = ds[j]
            j -= steps[back[i, j]]
        out.append(smooth(d[-n:] if not closed else np.r_[d[n:n + n // 2], d[n // 2:n]], 2.5, closed))
    return out[0], out[1]


def bench(place, line, o, closed):
    """How far to the left and to the right of `line` its road ends where the
    trees hide it from the photograph and the laser went between them: a road
    on a hillside is a bench cut in it, and its edges are where the ground
    stops being a plane. A pair a metre, as edges() gives them."""
    n = len(line)
    r = rights(line, closed)
    reach = 13
    ds = np.arange(-reach, reach + 0.01, 0.5)
    x = line[:, None, 0] + r[:, None, 0] * ds
    z = line[:, None, 1] + r[:, None, 1] * ds
    h = smooth(place.high(x, z), 1.5, closed)
    lo, hi = o['half']
    k = int(round(lo / 0.5))
    mids = np.arange(k, len(ds) - k)
    u = ds[:2 * k + 1] - ds[k]
    cost = np.full((n, len(ds)), 1e6)
    for m in mids:
        w = h[:, m - k:m + k + 1]
        b = (w * u).sum(1) / (u * u).sum()
        a = w.mean(1)
        left = w - a[:, None] - b[:, None] * u
        # rough is not road, nor is what leans like a bank
        cost[:, m] = 60 * np.sqrt((left ** 2).mean(1)) + 30 * np.maximum(np.abs(b) - 0.09, 0) + o.get('pull', 0.15) * np.abs(ds[m])
    for px, pz in o.get('hands', []):
        d = np.hypot(line[:, 0] - px, line[:, 1] - pz)
        i = int(d.argmin())
        off = (px - line[i, 0]) * r[i, 0] + (pz - line[i, 1]) * r[i, 1]
        for q in range(-9, 10):
            cost[min(max(i + q, 0), n - 1)] += 3 * np.abs(ds - off)
    # the smoothest way along the middle of the bench
    best = np.zeros(len(ds))
    back = np.zeros((n, len(ds)), int)
    step = np.array([-1, 0, 1])
    pay = np.array([1.2, 0, 1.2])
    for i in range(n):
        grid = np.full((3, len(ds)), 1e9)
        for q, s in enumerate(step):
            a, b = max(0, s), min(len(ds), len(ds) + s)
            grid[q, a:b] = best[a - s:b - s] + pay[q]
        back[i] = grid.argmin(0)
        best = grid.min(0) + np.minimum(cost[i], 40)
    mid = np.zeros(n, int)
    j = int(best.argmin())
    for i in range(n - 1, -1, -1):
        mid[i] = j
        j -= step[back[i, j]]
    ends = []
    for side in (-1, 1):
        e = np.zeros(n)
        for i in range(n):
            m = mid[i]
            w = h[i, m - k:m + k + 1]
            b = (w * u).sum() / (u * u).sum()
            a = w.mean()
            q = k
            while 0 <= m + side * (q + 1) < len(ds) and q * 0.5 < hi + 1.5:
                if abs(h[i, m + side * (q + 1)] - a - b * side * (q + 1) * 0.5) > 0.16:
                    break
                q += 1
            e[i] = q * 0.5
        # what is flat past its edge is a gutter and half a metre of gravel
        e = np.clip(smooth(np.minimum(e, hi + 1.5), 6, closed) - o.get('shoulder', 0.9), lo, hi)
        ends.append(side * ds[mid] + e)
    return ends[0], ends[1]


def turned(p, closed):
    """The bend at each point, 1/m, right hand positive."""
    r = rights(p, closed)
    step = np.hypot(*(np.roll(p, -1, 0) - p)[:-1].T).mean()
    a, b = np.roll(r, 1, 0), np.roll(r, -1, 0)
    k = (a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / (2 * step)
    if not closed:
        k[0], k[-1] = k[1], k[-2]
    return smooth(k, 2, closed)


def banked(banks, x, z):
    """How far the banks stand over the level ground at each x, z, and how far
    outside the first one's wall it is."""
    up, far = np.zeros(x.shape), None
    for b in banks:
        wall = even(smooth(curved(np.array(b['wall'], float), 1), 4), 1)
        r = rights(wall)
        k = np.abs(smooth(turned(wall, True), 14))
        f = np.clip((k - b['k'][0]) / (b['k'][1] - b['k'][0]), 0, 1)
        f = b.get('least', 0.1) + (1 - b.get('least', 0.1)) * f * f * (3 - 2 * f)
        flat = np.c_[x.ravel(), z.ravel()]
        out, i = np.zeros(len(flat)), np.zeros(len(flat), int)
        for a in range(0, len(flat), 4000):
            q = flat[a:a + 4000]
            d2 = ((q[:, None] - wall[None]) ** 2).sum(-1)
            i[a:a + 4000] = d2.argmin(1)
        out = ((flat - wall[i]) * r[i]).sum(1)
        third = b['wide'] / 3
        t = np.clip(out + b['wide'], 0, b['wide'])
        rise = sum(np.clip(t - j * third, 0, third) * math.tan(math.radians(a)) for j, a in enumerate(b['lean']))
        rise = rise * f[i] * np.clip(1 - (out - 0.8) / b['fall'], 0, 1)
        up = np.maximum(up, rise.reshape(x.shape))
        far = out.reshape(x.shape) if far is None else far
    return up, far


def laid(place, o, closed):
    """The middle of the road and half its width, a place every STEP metres."""
    if o.get('line'):
        by = np.array(o['line'], float)
        was = joined(place, o['ways'], closed)
        line = even(smooth(curved(by[:, :2], 1, closed), 2 + o['lam'], closed), 1, closed)
        at = np.array([np.hypot(*(line - q[:2]).T).argmin() for q in by])
        i = np.argsort(at)
        half = smooth(np.interp(np.arange(len(line)), at[i], by[i, 2], period=len(line)), 5, closed)
        q = int(np.hypot(line[:, 0] - o['start'][0], line[:, 1] - o['start'][1]).argmin()) - o.get('lead', 40)
        line, half = np.roll(line, -q, 0), np.roll(half, -q)
        p = even(line, STEP, closed)
        h = np.interp(np.linspace(0, len(line), len(p), endpoint=False), np.arange(len(line)), half, period=len(line))
        return p, h, np.hypot(was[:, None, 0] - p[None, :, 0], was[:, None, 1] - p[None, :, 1]).min(1)
    line = curved(joined(place, o['ways'], closed), 1, closed)
    if o.get('part'):
        line = line[o['part'][0]:o['part'][1]]
    was = line.copy()
    if o.get('trace', True):
        find = bench if o.get('trace') == 'bench' else edges
        for _ in range(3):
            left, right = find(place, line, o, closed)
            line = line + rights(line, closed) * smooth((right - left) / 2, 5, closed)[:, None]
            line = even(smooth(line, 2 + o['lam'], closed), 1, closed)
        left, right = find(place, line, o, closed)
        half = (left + right) / 2
    else:
        line = even(smooth(line, 2 + o['lam'], closed), 1, closed)
        half = np.full(len(line), o.get('width', 0) / 2)
        if not np.isscalar(o['ways'][0]):
            # its width goes with each point of a hand's trace
            w = np.array(o['ways'], float)
            near = np.hypot(line[:, None, 0] - w[None, :, 0], line[:, None, 1] - w[None, :, 1]).argmin(0)
            half = np.interp(np.arange(len(line)), near[np.argsort(near)], w[np.argsort(near), 2] / 2, period=len(line) if closed else None)
    s = np.arange(len(line))
    if closed:
        i = int(np.hypot(line[:, 0] - o['start'][0], line[:, 1] - o['start'][1]).argmin()) - o.get('lead', 40)
        line, half = np.roll(line, -i, 0), np.roll(half, -i)
    p = even(line, STEP, closed)
    u = np.linspace(0, len(line), len(p), endpoint=False) if closed else np.linspace(0, len(line) - 1, len(p))
    h = np.interp(u, s, smooth(half, 4, closed), period=len(line) if closed else None)
    gap = np.hypot(was[:, None, 0] - p[None, :, 0], was[:, None, 1] - p[None, :, 1]).min(1)
    return p, h, gap


# ---------------------------------------------------------------------------
# The ground
# ---------------------------------------------------------------------------

def lain(place, p, half, o, closed):
    """How high the road is and how far it leans, how far out the ground is
    its own on each hand, and how high the land is there."""
    n = len(p)
    r = rights(p, closed)
    u = np.linspace(-0.92, 0.92, 9)
    d = half[:, None] * u
    h = place.high(p[:, None, 0] + r[:, None, 0] * d, p[:, None, 1] + r[:, None, 1] * d)
    lean = (h * d).sum(1) / (d * d).sum(1)
    y = smooth(np.median(h, 1), o.get('bumps', 5) / STEP, closed)
    bank = smooth(-lean, o.get('bumps', 5) / STEP, closed)
    k = turned(p, closed)
    ends = []
    along = np.arange(n) * STEP
    for side in (-1, 1):
        e = np.zeros(n)
        verge = o['verge']
        for i in range(n):
            a = half[i] + (verge if np.isscalar(verge) else verge[0 if side < 0 else 1])
            gap = np.abs(along - along[i])
            gap = np.minimum(gap, n * STEP - gap) if closed else gap
            far = gap > 36
            while a > half[i] + 1.2:
                q = p[i] + side * r[i] * a
                if (np.hypot(p[far, 0] - q[0], p[far, 1] - q[1]) < a - half[i] + half[far] + 0.6).any():
                    a -= 0.25
                    continue
                break
            e[i] = a
        # never past where the inside of a bend turns about
        for i in range(n):
            inward = side * k[i]
            if inward > 0.004:
                for q in range(-6, 7):
                    j = (i + q) % n if closed else min(max(i + q, 0), n - 1)
                    e[j] = min(e[j], max(half[j] + 1.2, 0.8 / inward + abs(q) * 0.5))
        e = smooth(e, 3, closed)
        e = np.maximum(e, half + 1.0)
        ends.append(e)
    return y, bank, ends


GROUND = '.wtdag'  # grass, wood, tar, dirt or stones, water, dry grass


def covered(place, o, x0, z0, nx, nz, step):
    """What covers each square of the land, a letter of GROUND, off the colours
    of the photograph, and then by hand."""
    fine = 3
    plain = o.get('ground')
    a = (np.arange(nx * fine) + 0.5) / fine * step - step / 2 + x0
    b = (np.arange(nz * fine) + 0.5) / fine * step - step / 2 + z0
    X, Z = np.meshgrid(a, b)
    c = np.zeros((nz * fine, nx * fine, 3)) if plain else place.seen(X, Z)
    c = c.reshape(nz, fine, nx, fine, 3).transpose(0, 2, 1, 3, 4).reshape(nz, nx, fine * fine, 3)
    m = c.mean(2)
    lum = m.mean(-1)
    red, green, blue = m[..., 0], m[..., 1], m[..., 2]
    warm = red - blue
    leaf = green - (red + blue) / 2
    out = np.full((nz, nx), '.', dtype='<U1')
    T = {'dark': 104, 'pale': 168, 'dry': 14, **o.get('tones', {})}
    out[(warm > T['dry']) & (lum >= T['dark'])] = 'g'
    out[(warm <= T['dry'] - 4) & (lum >= T['dark']) & (leaf < 5)] = 't'
    out[lum > T['pale']] = 'd'
    out[(lum < T['dark'])] = 'w'
    if plain:
        out[:] = plain
    # the commonest of the nine round it, three times over
    for _ in range(3):
        votes = []
        for q in GROUND:
            v = np.pad((out == q).astype(int), 1, mode='edge')
            votes.append(sum(v[1 + i:v.shape[0] - 1 + i, 1 + j:v.shape[1] - 1 + j] for i in (-1, 0, 1) for j in (-1, 0, 1)))
        out = np.array(list(GROUND))[np.argmax(votes, 0)]
    img = Image.new('L', (nx * fine, nz * fine), 255)
    draw = ImageDraw.Draw(img)

    def paint(what, pts):
        q = [((x - x0 + step / 2) / step * fine, (z - z0 + step / 2) / step * fine) for x, z in pts]
        draw.polygon(q, fill=GROUND.index(what))

    for tags, pts in place.ways.values():
        if o.get('sea') is None and (tags.get('natural') == 'water' or tags.get('landuse') == 'reservoir'):
            paint('a', pts)
        elif (tags.get('landuse') == 'forest' or tags.get('natural') == 'wood') and o.get('osmwood', True):
            paint('w', pts)
    for row in [*o.get('cover', []), *[('a', *q[1:]) for q in o.get('ponds', [])], *[('.', *q) for q in o.get('isles', [])]]:
        paint(row[0], list(zip(row[1::2], row[2::2])))
    g = np.asarray(img)[fine // 2::fine, fine // 2::fine]
    out = np.where(g < 255, np.array(list(GROUND))[np.minimum(g, len(GROUND) - 1)], out)
    return out


def steps(values, scale):
    """Whole numbers, each as its step from the one before."""
    v = [int(round(x * scale)) for x in values]
    return ' '.join(map(str, [v[0]] + [b - a for a, b in zip(v, v[1:])]))


def runs(rows):
    """The letters of a grid, row after row, each with how many follow."""
    flat = ''.join(''.join(r) for r in rows)
    out, i = [], 0
    while i < len(flat):
        j = i
        while j < len(flat) and flat[j] == flat[i]:
            j += 1
        out.append(f'{flat[i]}{j - i if j - i > 1 else ""}')
        i = j
    return ''.join(out)


def thin(p, by):
    """The outline with the points left out that are within `by` of the line
    between their neighbours."""
    p = [tuple(q) for q in p]
    if p[0] == p[-1]:
        p = p[:-1]
    go = True
    while go and len(p) > 4:
        go = False
        for i in range(len(p)):
            a, b, c = p[i - 1], p[i], p[(i + 1) % len(p)]
            lx, lz = c[0] - a[0], c[1] - a[1]
            if abs((b[0] - a[0]) * lz - (b[1] - a[1]) * lx) / max(math.hypot(lx, lz), 1e-6) < by:
                p.pop(i)
                go = True
                break
    return p


def survey(sources, name, o, look):
    place = Place(sources, name, o)
    closed = not o.get('open')
    p, half, gap = laid(place, o, closed)
    y, bank, (el, er) = lain(place, p, half, o, closed)
    base = y.min() - 6
    margin, apart = o.get('margin', 190), o.get('apart', 4)
    x0, z0 = np.floor((p.min(0) - margin) / apart) * apart
    # a whole number of blocks of four squares (`land.block`)
    nx = int(math.ceil((p[:, 0].max() + margin - x0) / apart / 4)) * 4 + 1
    nz = int(math.ceil((p[:, 1].max() + margin - z0) / apart / 4)) * 4 + 1
    X, Z = np.meshgrid(x0 + np.arange(nx) * apart, z0 + np.arange(nz) * apart)
    land = np.mean([place.high(X + a, Z + b) for a in (-1, 1) for b in (-1, 1)], 0)
    if np.isnan(land).any():
        land = np.where(np.isnan(land), np.nanmedian(land), land)
    cover = covered(place, o, x0, z0, (nx - 1) * 2 + 1, (nz - 1) * 2 + 1, apart / 2)
    # a laser gives water the height of its banks, or none: where the site says
    # `sunk` the ground under water is laid that much lower, for it to lie in
    dug = o.get('sunk', 0)
    if dug:
        land = np.where(cover[::2, ::2] == 'a', land - dug, land)
    if o.get('sea') is not None:
        land = np.where(land < o['sea'], -2.5, land)
        land = np.where(cover[::2, ::2] == 'a', land - 1.4, land)
    # and the hills beyond, as far as there is anything to see of them
    out, wide = o.get('beyond', 1400), 50
    fx = round((x0 + nx * apart / 2 - out) / wide) * wide
    fz = round((z0 + nz * apart / 2 - out) / wide) * wide
    fn = int(2 * out / wide) + 1
    X, Z = np.meshgrid(fx + np.arange(fn) * wide, fz + np.arange(fn) * wide)
    far = np.mean([place.high(X + a, Z + b, True) for a in (-14, 14) for b in (-14, 14)], 0)
    far = np.where(np.isnan(far), np.nanmedian(far), far)
    if o.get('sea') is not None:
        far = np.where(far < o['sea'] + 0.8, -16, far)

    houses, water, roads = [], [(q[0] - base, list(zip(q[1::2], q[2::2]))) for q in o.get('ponds', [])], []
    for wid, (tags, pts) in place.ways.items():
        inside = (np.abs(pts[:, 0] - (x0 + nx * apart / 2)) < nx * apart / 2) & (np.abs(pts[:, 1] - (z0 + nz * apart / 2)) < nz * apart / 2)
        if not inside.any():
            continue
        if 'building' in tags:
            kind = tags.get('building')
            tall = float(tags.get('height', '0').split()[0]) or 3.1 * float(tags.get('building:levels', 0))
            houses.append((wid, kind, tall, thin(pts, 0.35)))
        elif tags.get('natural') == 'water' and o.get('sea') is None:
            h = float(np.nanmin(place.high(pts[:, 0], pts[:, 1])))
            water.append((h - base - dug / 3, thin(pts, 0.8)))
        elif tags.get('highway') and tags['highway'] != 'raceway' and tags.get('tunnel') != 'yes':
            roads.append((tags['highway'], float((re.match(r'[\d.]+(?= *m?$)', tags.get('width', '')) or ['0'])[0]), thin(pts, 0.4) if len(pts) > 5 else [tuple(q) for q in pts]))
    for row in o.get('cover', []) if dug else []:
        if row[0] == 'a':
            pts = np.array(row[1:], float).reshape(-1, 2)
            h = float(np.percentile(place.high(pts[:, 0], pts[:, 1]), 25))
            water.append((h - base - dug / 3, thin(pts, 0.8)))
    flat = lambda pts: ', '.join(f'{a:.1f}, {b:.1f}' for a, b in pts)
    flat2 = lambda rows: ', '.join('[' + ', '.join(f'{v:g}' for v in r) + ']' for r in rows)
    low = min(np.nanmin(land), y.min()) - base

    print(f'{name}: {len(p) * STEP if closed else (len(p) - 1) * STEP} m, width {2 * half.min():.1f} to {2 * half.max():.1f}, climbs {y.max() - y.min():.1f} m, '
          f'leans up to {np.abs(bank).max():.3f}, tightest {1 / np.abs(turned(p, closed)).max():.1f} m, from the way as drawn {gap.max():.2f} m at most, {gap.mean():.2f} on the whole')
    print(f'  land {nx} by {nz}, {land.min():.0f} to {land.max():.0f} m above the sea; {len(houses)} buildings, {len(water)} waters, {len(roads)} roads')
    if look:
        pictured(place, look, name, p, half, el, er, cover, x0, z0, apart, closed)
    whence = ('the heights and\n * the photograph the edges were found in are the Geospatial Information\n * Authority of Japan\'s' if o.get('japan')
              else 'the heights are the\n * laser survey of the United States Geological Survey (3DEP), and the photograph\n * the line was traced on is its' if o.get('fine')
              else 'the heights are\n * from the Terrain Tiles on AWS and the photograph the edges were found in\n * is the United States Geological Survey\'s')
    head = (f'/*\n * {name}.js: {o["says"]}, as it lies: its line, its widths,\n * its heights and lean, and what is round it. Made by\n * scripts/drift-venues.py and not by hand. The line, the buildings, the water\n'
            f' * and the roads are from OpenStreetMap, (c) OpenStreetMap contributors, Open\n * Database Licence; {whence}, as NOTICE says.\n *\n * This file is part of WebFPVSimulator.\n *')
    body = [
        'export default {',
        f'  venue: true, open: {"true" if not closed else "false"}, lead: {o.get("lead", 40 if closed else 0)}, low: {low:.1f}, sea: {base:.1f},{f' tide: {o["tide"] - base:.2f},' if o.get('tide') else ''}',
        *([f'  soft: {o["soft"]},'] if o.get('soft') else []),
        f'  way: [{flat(joined(place, o["ways"], closed, o.get("part")))}],',
        *([f'  astray: [{flat2(o["astray"])}],'] if o.get('astray') else []),
        f"  x: '{steps(p[:, 0], 100)}',", f"  z: '{steps(p[:, 1], 100)}',", f"  y: '{steps(y - base, 100)}',", f"  w: '{steps(2 * half, 10)}',",
        f"  b: '{steps(bank, 1000)}',", f"  el: '{steps(el, 10)}',", f"  er: '{steps(er, 10)}',",
        f"  dem: {{ x0: {int(x0)}, z0: {int(z0)}, step: {apart}, nx: {nx}, nz: {nz}, scale: 10, h: '{steps((land - base).ravel(), 10)}' }},",
        f"  far: {{ x0: {fx}, z0: {fz}, step: {wide}, nx: {fn}, nz: {fn}, scale: 1, h: '{steps((far - base).ravel(), 1)}' }},",
        f"  cover: {{ x0: {int(x0)}, z0: {int(z0)}, step: {apart / 2:g}, nx: {cover.shape[1]}, nz: {cover.shape[0]}, of: '{runs(cover)}' }},",
        '  houses: [', *[f"    {{ id: {w}, kind: '{k}', tall: {t:.1f}, at: [{flat(q)}] }}," for w, k, t, q in houses], '  ],',
        '  water: [', *[f'    {{ y: {h:.2f}, at: [{flat(q)}] }},' for h, q in water], '  ],',
        '  roads: [', *[f"    {{ kind: '{k}', wide: {w:g}, at: [{flat(q)}] }}," for k, w, q in roads], '  ],',
        '};', '',
    ]
    return head + LICENCE + '\n'.join(body)


def pictured(place, folder, name, p, half, el, er, cover, x0, z0, apart, closed):
    os.makedirs(folder, exist_ok=True)
    r = max(np.abs(p).max() + 40, 60)
    n = 2000
    a = np.linspace(-r, r, n)
    X, Z = np.meshgrid(a, a)
    im = Image.fromarray(np.clip(place.seen(X, Z), 0, 255).astype('uint8'))
    d = ImageDraw.Draw(im)
    at = lambda q: [tuple((v + r) / (2 * r) * n) for v in q]
    h = rights(p, closed)
    for off, c in ((0 * half, (255, 230, 0)), (-half, (255, 40, 40)), (half, (60, 255, 90)), (-el, (255, 150, 220)), (er, (120, 200, 255))):
        d.line(at(p + h * off[:, None]), fill=c, width=2)
    for i in range(0, len(p), 25):
        q = at(p[i:i + 1])[0]
        d.text((q[0] + 6, q[1] - 6), str(i * STEP), fill=(255, 255, 255))
    im.save(os.path.join(folder, f'{name}-road.png'))
    tone = {'.': (120, 170, 80), 'w': (30, 80, 50), 't': (110, 110, 120), 'd': (225, 205, 160), 'a': (70, 130, 190), 'g': (200, 180, 90)}
    c = np.array([[tone[q] for q in row] for row in cover], 'uint8')
    Image.fromarray(c).resize((cover.shape[1] * 3, cover.shape[0] * 3), 0).save(os.path.join(folder, f'{name}-cover.png'))


def main():
    ap = argparse.ArgumentParser(description='Drift venues, from open data.')
    ap.add_argument('sources')
    ap.add_argument('--only', default='')
    ap.add_argument('--look', default='')
    ap.add_argument('--out', default=os.path.join(ROOT, 'src', 'maps', 'gtring', 'real'))
    args = ap.parse_args()
    for name, o in SITES.items():
        if args.only and name not in args.only.split(','):
            continue
        text = survey(args.sources, name, o, args.look)
        with open(os.path.join(args.out, f'{name}.js'), 'w', encoding='utf-8') as f:
            f.write(text)
        print(f'  {len(text)} bytes')


if __name__ == '__main__':
    main()
