### Copper Hollow (`drclay`)

**What it copies.** The road course of Road Atlanta, Braselton, Georgia, whole:
the straight past the pits, down into the creek and up through the four fast
bends, the two rights at the far end, the long back straight, and at the end of
that the dip, left and right, with the climb out of it under the bridge and over
the top down to the start. Origin 34.1460 N 83.8150 W. OpenStreetMap ways
9292566, 1360423185 and 1360423184. It is driven the way it is raced, clockwise.

4.09 km a lap (the course gives itself as 4.088), 37 m from its lowest to its
highest.

**The drift course there** starts at the top of the back straight, comes down
into the left at its end, is thrown over to the right, climbs toward the bridge
along the outside, turns right round through a loop of tar laid for it, and runs
back down through the two bends the other way. A lap that is driven one way cannot
go back down, so our first stretch (`Down to the Bridge`) is the first half of it
and then goes on where the road does: on up, under the bridge, over the top and
down. The loop is there, with people round it, and a car may turn in it.

**Measured.**
- The line and the widths: off the open map's way, then by the scanner on the
  Survey's photograph (NAIP, 0.4 m a pixel), edge to edge. The road is 8.4 to 14.0 m
  wide, 9.6 in the middle of the list. The built middle is 0.5 m from the open
  map's way on the whole and 2.5 m at worst, and 24 cm from the measured line at
  worst. Laid back over the photograph at six bends the edges sit on the white
  lines.
- The heights and the lean: the Survey's 3DEP laser heights, a metre a cell. The
  dip is 30 m over the lowest road, the top by the bridge 43 m, the start 18 m.
- What is wood, grass, dry grass and bare: the Survey's tiled photograph.
- The traps, stones and red clay, and the loop of tar: read off the fine
  photograph.
- 36 buildings and the lake from OpenStreetMap, on their own places, plain.

**Seen in the photographs and in what is written of the races.** Red clay
wherever the ground is cut or worn. Pines and broad trees right up to the rails.
Banks with people on the grass, their cars behind them. A road on the bridge and a
large board on its side. Red and white kerbs (theirs are blue and yellow).

**A guess, or ours.** The rails' distance from the road. The pit building, the
tower, the stands and all that is written. The two walks over the road are where
the real ones are and look like ours. How the paddock is parked. The bands of the
trees, and which is which: the survey says only that it is wood. The clipping
points. The names, which are all ours.

**Not here.** The short way through the infield, the skid pad's paint, the oval
next door.

**What the machine learned for it.**
- `sharp='line'` in `scripts/drift-venues.py`: the fine photograph for the line
  alone, and the tiled one for the ground, where the service has not all of it.
- `wide` in `src/maps/gtring/venues.js`: how many times bigger than a small
  place's the squares of a long one are. Fewer draws, and on Low what is small is
  left out a quarter of a kilometre off. `woods.reach` may give a `square` of the
  woods' own for each preset.
- `armco` on Low has two flats and not seven.

**Sources.** The maps and surveys are in `NOTICE`. How the drift course runs:
<https://www.drifted.com/event-road-atlantas-new-challenge-for-formula-d-2012/>
and
<https://www.drivingline.com/articles/top-32-play-by-play-formula-drift-rd-2-road-atlanta>.
