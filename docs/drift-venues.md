# The drift venues

Small real places drift cars run on, each a copy of the SHAPE of a real one under
a name of our own. They are one machine, the GT circuits' (`src/maps/gtring/`),
with `venue: true`: the same road, ink, light, woods, chunks and instruments,
and its own survey, ground, paint and dress. Nobody races there; drift cars run,
a pilot films them or takes one.

The rule for the names: the shape, the heights and the kind of thing that stands
there are the real place's. Its name, its corners' names, its sponsors, its
signs and its makers are ours. The real name is written in this file and in
`NOTICE`, never where a player reads.

## 1. Adding one, step by step

`dr<short>` is its id everywhere below. Kirigaoka (`drkiri`) is the one to copy
from: `git grep drkiri` shows every place an id has to stand, and this list is
that, in the order it is easiest done.

1. **Read about the real place first.** Which way it is driven, which part is
   judged, where the walls are, what the surface is like, what stands by it.
   Course maps, lap accounts, driver guides. Write its section in this file
   (part 4) as you go: what was measured, what was seen, what is a guess.

2. **Find it in OpenStreetMap.** A small area by its box, at most one call in
   fifteen seconds, with a plain agent string and nothing about us in it:
   `https://api.openstreetmap.org/api/0.6/map?bbox=W,S,E,N`. Ways tagged
   `highway=raceway` are what you want; a mountain road is an ordinary
   `highway`. Note the way ids in the order the lap is driven.

3. **Put it in `SITES` of `scripts/drift-venues.py`** and run

       python3 scripts/drift-venues.py /tmp/survey --only dr<short> --look /tmp/look

   `/tmp/survey` keeps what it fetched; run it again and nothing is fetched
   twice. It writes `src/maps/gtring/real/dr<short>.js` and prints the length,
   the widths, the climb, the tightest bend, and how far the road it found is
   from the way as drawn. What a site may say:

   | key | what it is |
   |---|---|
   | `says` | the first line of the file's header, no real name in it |
   | `origin` | latitude, longitude of 0, 0. x runs east and z south, metres |
   | `reach` | how far round it is fetched, m |
   | `japan` | True: the Geospatial Information Authority's laser heights and photograph. Left out: the Terrain Tiles on AWS and the Geological Survey's photograph (United States) |
   | `ways` | the way ids in the order driven, a minus for one driven against its nodes |
   | `start`, `lead` | a point near the start line, and how far into the data that is |
   | `open` | True for a road that ends somewhere else than it began |
   | `half` | the least and most its edge may be from its middle: the search looks between |
   | `verge` | how far past the edge the ground is the road's own mesh, m; one number or [left, right] |
   | `lam` | how much the middle is smoothed, m; 1 for hairpins, 3 for fast bends |
   | `trace` | False: do not look for the edges in the photograph (trees over the road, a road narrower than 5 m, a photograph too coarse). Then `width` is its width |
   | `hands` | [side, x, z] of points on the edge read off the photograph by eye, where the search lost it. side -1 left, 1 right |
   | `cover` | [letter, x, z, x, z, ...] outlines of ground named by hand over what the photograph was taken for: `.` grass, `w` wood, `t` tar, `d` dust or stones, `a` water, `g` dry grass |
   | `tones` | `dark`, `pale`, `dry`: where the photograph's brightness is wood, dust, straw |
   | `margin`, `apart` | how far past the road the fine heights go (190 m) and how far apart they are (4 m) |
   | `bumps` | how long a bump may be and still be smoothed out of the road, m |
   | `soft` | how many times the page eases the line; 4 left out, 2 for a lap with a hairpin under 12 m |
   | `fine` | True: the United States' laser heights, a metre a cell, and its photograph 0.4 m a pixel, from the services they are kept on. The photograph's fails about one time in two; what came is kept, so run it again |
   | `sharp` | 'line': the fine photograph for the line's edges only, and the tiled one for the ground |
   | `line`, `astray` | the road traced by hand, [x, z, half width], and where the map of the world goes another way |
   | `sea`, `tide`, `ponds`, `isles` | what is lower than `sea` is the sea's bed; how high the water is; still waters [height, x, z, ...] and what stands out of them |
   | `ground` | one letter for all of the ground the hand's `cover` does not name, with no photograph asked |

   LOOK at `/tmp/look/dr<short>-road.png`: red and green are the edges found,
   over the photograph, numbered in metres round. They must lie on the painted
   lines. Where they do not, add `hands` and run again. Then
   `dr<short>-cover.png`: what is wood, grass and tar. Fix it with `cover`.
   Tiles, xml and pictures are never committed.

4. **`src/maps/gtring/venues.js`**: its entry. The head of that file says what
   each word is. `room` is how near the edge the middle of a car goes, `yard`
   the middle of where most things stand (the squares meshes are filed under
   are counted from it), `sky` one of `../downhill/light.js` SKIES, `woods.kinds`
   a list of [kind, share up to] from `./trees.js`: `sugi`, `round`, `sakura`,
   `momiji` (red), `icho` (yellow).

5. **`src/maps/gtring/venues/dr<short>.js`**: its dress, part 2 below.

6. **`src/maps/gtring/dr<short>.js`**: six lines, copied from `drkiri.js` with
   the id changed. Keep the two bare imports at its head: the preload list is
   made from them.

7. **The lists that must know the id:**
   - `src/maps/registry.js`: a card in `MAPS` beside `drkiri` (`steamOnly: true`
     unless it is the web's one free drift track), its date in the added list,
     its document id in `VENUE_DOCS` (a new `trk-` and eight hex digits: check
     no other has it).
   - `src/maps/build-cost.js`: how long it takes to build, ms.
   - `src/main.js`: `MAP_MODULE_COUNT` (the loop with `drkiri`),
     `MAP_MODULE_PREFIX`, `COVERED`.
   - `src/ui/ridecover.js` `COVERS`: name, one line, `tag: 'Sideways'`,
     `car: 'drift'`. Its picture is `assets/cover/dr<short>.jpg`.
   - `src/game/drift/stretches.js` `STRETCHES`: [name, from, to] in metres round;
     the first is where one begins. `to` may run past the lap's length. Give a
     stretch a run up of 60 m or more before its first bend, and one that a
     newcomer can do.
   - `src/maps/tracks.js`: its line in `drift`, with level, length and corners.
   - `edge/preview.js`, `scripts/gen-preload.js`, `scripts/boardcards.js`.
   - Then `node scripts/gen-preload.js`, which writes `src/maps/preload.js` and
     `src/fresh.js`.
   - `NOTICE`: one line for what the lines, heights and photograph are from.

8. **Its outline for the garage**: `node scripts/gt-plans.js` writes
   `src/game/gt/plans.js` from the circuits. A drift place's outline is drawn off
   the road when it is loaded (`src/game/anywhere/circuit.js`), so it needs none
   unless the track page wants one before that.

9. **Its pictures**, once it is worth looking at: `node scripts/boardcards.js
   dr<short>` takes `assets/thumbs/dr<short>.jpg` from the map's own `lens`
   (640 by 360). The cover and the teaser are described in
   docs/mini-games-pattern.md.

10. **Prove it**: part 3.

## 2. Dressing one

`src/maps/gtring/venues/dr<short>.js` exports one object. Everything in it is in
the survey's metres: x east, z south. Where it says "round" it is metres round
the lap, as numbered in the `--look` picture and by `lapcam`.

### Data

| key | what |
|---|---|
| `kerbs` | [side, from, to, wide, high]. side 0 left, 1 right. 0.9 by 0.09 is a usual one; past 0.13 high it unsettles a car. A kerb wider than the inside of a hairpin leaves room for is narrowed by the machine |
| `noline` | `true`, or [side, from, to]: where the edge of the tar has no white line |
| `slides` | where cars go sideways, for the black on the road: { from, to, dir, clip, angle, deep, wide, n }. dir -1 a left hander, 1 a right; `clip` the metre its inside clip is at; `n` how many slides are drawn |
| `start` | 'white' one white line, `false` none, left out: a chequer |
| `patches` | [from, to, left, right] of newer, darker tar on the road, metres across from its middle |
| `areas` | [kind, x, z, ...] outlines painted over what covers the ground: `tar`, `new`, `dust`, `dry`, `green`, and `swept` or `dirty` for a little or much dust over what is there |
| `lines` | [ink, width, x, z, ...] paint on the ground: 'white', 'yellow', 'red', 'blue' or a colour; a width below nought is dashed |
| `trees` | [kind, x, z, height] of what stands alone: `sugi`, `round`, `sakura`, whatever ./trees.js has |
| `clear` | [x, z, r] where the woods' own trees may not stand |
| `picture` | pixels along the longer side of the ground's picture, 1024 unless said |

### `build(K)`

Called once with the kit (`venuekit.js`). It returns where a quad starts:
`{ x, z, deg }`, deg 0 looking along x and turning left. Leave 1.5 m clear round
it and nothing in front.

**Frames.** A frame F has u along, v to the right of that, y up from the ground:
- `K.at(x, z, tx, tz)` one at x, z looking at tx, tz.
- `K.lap(s, d)` one on the road, s round and d right of its middle.
- `K.house(id)` -> `{ F, L, W, y, tall }`, laid on a building of the survey's:
  u along its longest side. A building you take this way is yours to draw; every
  other one is drawn plainly by the machine.
- `F.sub(u, v, turn)` one inside another, turned by quarters.

**What a frame draws**, in the materials of the downhill maps (`dhWhite`,
`dhMetal`, `dhConcrete`, `dhTimber`, `dhRed`, ... `src/maps/downhill/`):
`box`, `face`, `sheet`, `bar`, `post`, `truss`, `roof('gable'|'hip'|'shed')`,
`window`, `door`, `inset`, `folds`, `print`. Pass `{ solid: false }` to what
nobody can hit, and `{ fine: true }` to what is only worth drawing near by and
never on Low, `'far'` to what is drawn at any distance and not on Low, `'mid'` to
what Low draws a quarter of a kilometre off and no further. `print` puts one of the page of prints on a wall: `tengu`,
`shiden`, `raiko`, `okami`, `fly`, `petal`, `bolt`, `wave`, `check`, `chevL`,
`chevR`, `stripe` (two to a row, 4 by 1) and `ring`, `one`, `two`, `ringS`, whose
words are the place's own `words`.

**Along a line**: `K.line({ kind, at: [x, z, ...], high, ... })`, cut to the
ground every four metres, and solid. Kinds: `armco`, `concrete`, `tyres`,
`fence`, `sheet`, `boards`. `prints` with `each` and `band` puts boards on it;
`face` 1 or -1 says which side of the way it runs; `up` lifts it (a fence on a
wall).

**The rest**: `K.row(...)` and `K.car(...)` for parked cars, `K.person(x, y, z,
cheering)`, `K.string` and `K.poles` for wires, `K.flat(material, outline, y)`
for water or a slab, `K.gap(F, u, v, w, h0, h1, name)` for a gap a quad flies,
`K.free(x, z, r)` whether a place is clear and off the road, `K.take(x0, z0, x1,
z1)` to keep a place clear. `K.R` is the map's own dice: use it and never
`Math.random`, or two players stand in two places. No `Math.sin` or `Math.cos`
in anything solid.

### What makes it look like a place

- What a driver sees every lap is within thirty metres of the road, a metre off
  the ground. Spend the triangles there: walls, kerbs, what stands at the
  corners. The middle distance needs one readable thing every thirty to fifty
  metres. Past that the hills and the light do it.
- Big plain shapes with one clear edge each. Draw nothing smaller than a hand
  that is not `fine`.
- Never lay two flats nearly level over one another: the pen draws a line where
  they meet. Ground is painted, by `areas` and `lines`, not stacked.
- People stand on banks, on stands or behind a fence, never on open tar.
- Everything solid keeps 0.6 m or more off the edge of the tar.

## 3. Proving it

- `npm run check:venues -- dr<short>`: the road against the OpenStreetMap way and
  the survey, the ground whole (no crack, no land over tar), nothing solid and
  nobody on the road, room to take off, gaps open.
- `npm run check:drive`: the bots of all three skills drive every stretch, in
  drift and with grip, and the lap is one that can be finished.
- `node scripts/gen-preload.js --check` (part of `lint:preload`), `npm run
  check:steamlock`, `npm run lint:catalog`.
- Counts against `gtring` on High, Medium and Low, eight places round the lap at
  the driver's height: draws and triangles both below it. That is the budget.
- Then LOOK: the driver's eye, the chase camera and a drone at 12 and 60 m, every
  hundred metres round, on High and on Low, and once facing the sun.

## 4. The places

### Kirigaoka Circuit (`drkiri`)

**What it copies.** Nikko Circuit, Tochigi, Japan: a kilometre of narrow old
tar in a bowl under a cut rock face, best known for its long left first corner
and the two car drifts round it. OpenStreetMap way 187447521, origin 36.6625 N
139.8622 E.

**Measured.**
- The line: 1019 m a lap (the circuit gives itself as about 1.1 km, which counts
  the outer line). Built against the way as OpenStreetMap has it: 2.3 m out at
  worst and 0.8 m on the whole. The way is drawn by hand, a node every twenty
  metres, so most of that is the way's; against the edges found in the
  photograph the built middle is 0.42 m out at worst, in the hairpin.
- The widths: 8.6 to 16.4 m, both edges found in the photograph a place a metre.
- The heights: the Authority's laser survey, a metre a cell where there is one
  and five where not. The road's own lean is a plane laid across it every metre.
- The buildings' outlines, the pond, the roads round it: OpenStreetMap's.

**Seen, in the photograph from the air and in pictures from the ground.** The
start gantry with a sheet over it, race control on two floors, the long roof of
the paddock, the white wall with boards between the pit lane and the straight and
the red one after it, the row of boards on the bank over the back straight, the
yellow office, the drinks machines, the blue sheet outside the long right, the
line of pylons over the valley.

**A guess.** How high the buildings are (OpenStreetMap does not say), how high
and wide each kerb is, what stands inside the bends but for the tyres, the
colours of what the pictures did not show, where people stand. The judged
stretch is the one drift events there use, from the last bends over the line and
round the first long left; its exact metres are ours.

### Hoshizaka Drift Park (`drhoshi`)

**What it copies.** The south course of Ebisu Circuit, Fukushima, Japan: a small
track on a shelf cut in the hills, best known for the drop off the hilltop on
to the straight and the wall round the outside of what follows. Origin 37.6424 N
140.3711 E.

**Measured.**
- The line: 540 m a lap, traced by eye on the Authority's 2015 photograph
  (`photo: 'nendophoto2015/png'`), not taken from OpenStreetMap: way 119769647
  crosses itself, and the newest photograph shows the tar dug up. So
  `check:venues` compares it with our own trace (0.9 m at worst, 0.1 on the
  whole), which proves the build and not the trace. The trace lies on the
  painted edges in the photograph.
- The widths: 9.1 to 13.4 m. The heights: 14 m from the hilltop to the bowl, off
  the same laser survey as Kirigaoka.
- The buildings' outlines and the stands': OpenStreetMap's.

**Seen in the photograph.** The wall and how near it stands (about a metre at its
nearest), the low wall between the straight and the climb, the stands, the red
and white kerbs, the green strips, the two islands, the long pit roofs, the
flat inside the climb.

**A guess, or ours.** How high every building is and what its walls look like,
the kerbs' height, where people and cars stand. The cherry trees, the red gate on
the upper island, the start gantry, the cone circle and every board are ours. The
line of sea on the horizon is the sky's: the real place is inland.

**Driven.** The three rivals and somebody new get round all three of its
stretches without touching the wall (`check:drive`).

### The others

Each has a file of its own: `docs/venues-drfuta.md` (Futamine Circuit),
`docs/venues-drmomi.md` (Momijisawa Circuit), `docs/venues-drtoge.md` (Yamagiri
Pass) and `docs/venues-drbowl.md` (Palmera Speedway).

## 5. What the machine takes besides

- `ways` in `scripts/drift-venues.py` may be a trace by hand, rows of
  (x, z, width) with `trace=False`, where no way is good enough; `photo` is the
  layer to read when the newest one is too new.
- `K.stand`, `K.tent`, `K.lorry`, `K.marshal`, `K.flag`, `K.count` and `K.cones`
  are in `venuekit.js`. A stand has the road on the LEFT of the way it is given.
  Only its front row are people: the rest are strips (`fans.js`), so it is full at
  any distance and on Low.
- Marshals, count down boards and cones are put round every corner by themselves.
  `dress.furnish: false` stops it; `K.take(x0, z0, x1, z1)` keeps them off a place.
- `woods.reach` is how near a tree has all its leaves (`close`) and its own shape
  (`near`), by preset. A small place is all near: without it Hoshizaka cost
  nearly twice the full circuit's triangles on High.
- A new kind of tree needs a line in `PLAIN` of `woods.js`, or the map does not
  open. `check:venues` looks.
