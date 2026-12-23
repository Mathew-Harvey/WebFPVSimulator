# Real downhill tracks: how one is made

Eight of the bikes' tracks are copies of real ones. Each is three made files
and one written one, all in `src/maps/downhill/real/`:

| file | what it is | made by |
|---|---|---|
| `ID.data.js` | the line, its heights, the cut across it, the hill, the valley, every tree | `scripts/downhill-tracks.py` from the survey |
| `ID.place.js` | roads, streams, lakes, buildings, lifts, towers, stones | `scripts/downhill-place.py` from open maps |
| `ID.run.js` | the flights a good rider makes of it | `scripts/downhill-run.js ID --write` |
| `ID.js` | everything a person has to say about it, exported as `SPEC` | written |

`src/maps/downhill/ID.js` is the map's entry and only hands `SPEC` on.
`dhstein.js` is the pattern: read it first.

**The places are real and the names are ours.** No real place, event, sponsor,
rider or trail name goes in a name, a zone, a board, a comment a player can
reach, a file name or an address. Sources are credited in `NOTICE`.

## The frame

Metres, x east, z south, y up, 0 at the finish's own ground or near it. `s` is
metres down the line. A place beside the line is `s` and `d`, plus to the LEFT
of the way down. `side` is 1 for left and -1 for right, and `out` is metres
past the trail's own edge.

## What SPEC says

Only `id, name, doc, card, data, place, flights, seed, finish` have to be there.
Later stretches of a list win over earlier ones.

- `card: { eye, at }`: the camera of the map's card, in the world.
- `finish`: s of the finish arch. Leave 12 m or more after it to stop in.
- `ground: [{ s0, s1, kind, hold, rough }]`: `kind` is `dirt` (what it is where
  nothing is said), `hard` (built, smooth), `grass`, `rock`, `wood` (boards) or
  `loam` (dark, roots). `hold` is grip, 1 as it comes, 0.85 is wet rock. `rough`
  shakes and slows: 0.05 boards, 0.3 dirt, 0.8 roots, 0.95 a rock garden.
- `decks: [{ s0, s1, flat, open, rail }]`: a timber deck. `flat` 0 is dead level
  across, 1 keeps the measured bank. `open` is a bridge: nothing under it but
  its legs; without it the sides are boarded down to the ground.
- `gaps: [{ s0, s1, lip, ramp, deep, up, land, name }]`: a kicker `lip` metres
  high over `ramp` metres of run up, nothing under the wheels from s0 to s1.
  Only for what the survey missed: most jumps are in the measured heights.
  A gap has to clear with W held and nothing else, on Assisted.
- `lifts: [{ s0, s1, up, t0, t1 }]`: ground added: a table, a roller.
- `wide: [{ s0, s1, half }]`: half the trail's width, 1.55 to 3.4.
- `berms: [{ s0, s1, side, up }]`: a bank `up` metres high packed along the
  outside of a corner, side 1 on the left and -1 on the right. For a corner a
  careful rider still leaves by hand (`npm run check:ride -- --only=ID`).
- `zones: [{ name, s0, s1 }]`: 6 to 10 of the best bits, two words each, in our
  own words. They are the splits and what the film calls them.
- `woods(t, roll)`: what a tree is, from `t.h`, `t.y` and a roll from 0 to 1:
  `spruce fir larch beech maple birch oak`, or null for none.
- `sky`: laid over `SKY` in `index.js`. `sun.at` is where the sun stands from
  the middle: pick it so the light comes ACROSS the line. `look`: laid over
  `LOOK` in `paint.js` (grass, rock, dirt, loam, leaf colours; `line`, `bare`,
  `snow` heights; `pebbles` for the loose stones).
- `houses: { wall, base, roof, flat, trim, shutter, pitch }` for all of them and
  `house: { 3: { ... , none, level } }` for one, by its place in the list.
- `start: { hut: false }`, `dressed: { ... }` its colours, `tower: [s, d]` where
  the camera tower and the pilot stand, `tape: [[s0, s1]]` where there is none,
  `stripes: [a, b]` its colours, `cabins: [m, m]`, `pads` the colour of the
  mattresses on trees close to the line.
- `vinyl: [[s0, s1, side, print, out]]`: printed barriers, side 0 for both.
- `crowd: [[s0, s1, side, share, rows]]`: people. `share` 0.3 is a scatter, 0.8
  is packed. Thick at what is worth seeing, thin between.
- `boulders: [[s, d, r, h]]`: solid rocks by hand. `stony`: loose ones, 1 is as
  it comes.
- `yards: [[kind, x, z, x, z, ...]]`: a ring of ground, 0 gravel, 1 tar.
  `roads: [[kind, width, x, z, ...]]`, `streams: [[width, x, z, ...]]`,
  `lakes: [[x, z, ...]]`: what the map does not have.
- `dress(B, K, F)`: whatever only this place has. `F` is `furniture.js`: tents, a
  stand, a camera mast, a screen, walls, fences, boards, a bridge over the
  track, a tunnel, a shed. `B` is `hill.js` over the North Pole's builder: `box`,
  `slab` (a box at an angle), `post`, `bar`, `cap`, `cyl`, `prism`, `ring`, `raw`.
  `K.at(s, d)` is a place beside the line, `K.ground.land(x, z)` the ground there.

## Rules that are easy to break

- Everything seen is solid and everything solid is seen. `B.dress(() => ...)` is
  for what is too thin to hit.
- Nothing over the trail lower than 2.6 m, nothing solid nearer than 0.4 m past
  its edge, or a rider meets it.
- No `Math.sin`, `Math.cos`, `Math.pow`, `Math.atan` or `**` in where a solid
  goes: they differ between engines. `Math.sqrt` is fine.
- Materials are the `dh...` names in `src/props/downhill.js`.
- Player text says track, never course, and no figures in metres.
- GPLv3 header, no em or en dashes.

## Is it right

    node scripts/downhill-run.js ID --write

prints the times it can be ridden in, every fall, and any flight too tall to be
true, and is run again after any change to `gaps`, `lifts`, `ground` or `wide`.
A good run is between a minute and a half and three and a half.
