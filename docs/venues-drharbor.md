### Port Calista (`drharbor`)

**What it copies.** The street course of the Grand Prix of Long Beach,
California, whole: the wide road along the harbour, the round of the fountain,
the street to the pier, the back street behind the halls, and the hairpin by the
beach. The drift championship opens its season on the last part of it, turns 9
to 11: off the back street sideways to the right, over to the left along the
wall, and round the hairpin to the right. That is the first stretch here (`The
Arena Run`). Origin 33.7655 N 118.1905 W. OpenStreetMap relation 18052024 is the
lap as a chain of streets; its two raceway parts are ways 561149115 and
983179937. It is driven the way round it is raced, clockwise.

3.2 km a lap (the course gives itself as 3.17), flat but for 3.4 m.

**Measured.**
- The line and the widths. Traced by eye on the Geological Survey's photograph
  (NAIP, 0.3 to 0.6 m a pixel) along the black that cars leave there, wall to
  wall, a place every ten to forty metres and every five in the bends: `line`.
  The open map's streets meet in corners no car can turn, so its way is what the
  trace is measured AGAINST. The built middle is 0.7 m from it on the whole and
  6.3 m at worst, on a road 10.4 to 14.4 m wide; where the map cuts across a
  corner of two streets (`astray`, seven places) it is up to 8 m. Against our own
  trace the built middle is 47 cm out at worst, in the hairpin. The tightest bend
  is 10.8 m to its middle.
- The heights: the Survey's 3DEP laser heights, a metre a cell (`fine`). The sea
  is what they have flat at 0.4 m; the lagoon is flat at 2.1 m there.
- The hotels, offices, halls and shops: 105 outlines from OpenStreetMap, stood up
  on their own shape and not on a box round it, with its own heights where it has
  them (nearly all: they are the county's).
- The quays, the lagoon and its two islands, the lawns, the beach, the piers of
  the marina, the arena, the three walks over the road, the two terraces the back
  street runs under, the fountain: read off the photograph.

**Seen, in the photograph and in what is written of the races.** Concrete walls
with a fence on them on both sides of nearly all of it, a road of concrete and
patched tar with its lane lines, crossings and manholes left where they are.
Palms down both sides. Stands over the hairpin and along the start. A round hall
with whales painted on it. A liner that is a hotel over the harbour and the
port's cranes behind it. A white light on the point.

**A guess, or ours.** Which wall is painted and what hangs on it. Where each
palm, lamp and boat is: only their rows are measured. The heights of six
buildings (`TALL`), four of them because the survey's was the mast's. What
the towers' fronts look like and their colours. The city further up the hill:
blocks of ours, 330 m and more from the road. The whales are ours, not a copy of
the real wall. The clipping points: the zones are where the event has them, their
metres are ours. The names, which are all ours.

**Not here.** The big wheel by the shops. The bridge with the road to the west.
The escape roads: a wall stands across each. Pit lane.

**What the machine learned for it.**
- `sea`, `tide`, `ponds`, `isles` and `ground` in `scripts/drift-venues.py`: what
  is lower than `sea` is the sea's bed, and `tideMesh` lays the big circuits' sea
  (`paint.js` SEA) under all of the place at the height of the tide.
- `fine` there: the United States' laser heights and photograph from the services
  they are kept on. The photograph's answers late or not at all one time in two;
  what it gave is kept, so run it again.
- `K.palm` in `venuekit.js`, from Palmera's. `step` and `every` of `K.line`: how
  far apart the solid bars of a fence are, and how long its lengths.
- `tops: false` in a dress: no row of trees on the skyline.
- A dress may fill its own `lines` and `trees` in `build`.
