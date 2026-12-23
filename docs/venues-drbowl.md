### Palmera Speedway (`drbowl`)

**What it copies.** Irwindale Speedway in Los Angeles county, California, as the
drift championships used it for their last round: a half mile oval with a third
of a mile oval inside it, both banked, and a judged lap laid over the two. It
opened in 1999 and closed in December 2024. OpenStreetMap ways 31969071 (the big
oval) and 34393094 (the small one), driven against their nodes; origin
34.10948 N 117.98787 W.

The lap is the judged one. Round the big oval's far bank with the tail along
the outer wall, across the straight in front of the seats, flicked the other
way into the bank of the small oval, and then out over the flat of the infield
round a box of tyres. The judged run ended there. Here a last tight left, the
Button Hook, takes it back to where it began, so that it is a lap: that bend is
ours. 708 m, driven in the direction of the runs.

It is always evening with its own lights on (`hour: 'floodlit'`), because the
last round was a night event and because the light poles, the sunset and the
mountains are what everybody's pictures of it are of.

**Measured.**
- The line, the walls, the light poles, the palms, the seats, the halls and the
  green between the ovals: read off the photograph from the air (USGS NAIP, 0.2 m
  a pixel once enlarged, 0.6 m as it was taken). The lap itself was followed
  through the rubber on it. Against the two ways in OpenStreetMap the built
  middle is 4.6 m out at worst and 1.6 m on the whole, in a lane that is 12 to
  16.8 m wide. The place left out of that is the forty metres where the lap
  leaves the big oval for the small one, 8.3 m from the nearer way: neither way
  goes there. Against what was measured the built middle is 37 cm out at worst.
- The tightest bend is 12.5 m to its middle.

**From what is written and not measured.** The banks. No height data that can be
had for nothing shows them: the 10 m heights of the country are from before the
site was levelled. The published angles are 6, 9 and 12 degrees from the bottom
lane to the top one on the big oval, so that is what is built, over 18 m up to
the wall and running out to nothing on the straights. The small oval's 4, 6 and
7 degrees are a guess from pictures.

**Seen, in pictures and in what was written of the events.** White walls with
boards along them and a catch fence over the wall in front of the seats. Nine
tiers of seats in red, white and blue blocks with a row of suites along the top.
Floodlights on tall poles outside and short ones on the small oval's wall. The
pits on the end of the big oval that is not used, tents over the cars, lorries
outside the wall. Bendy boards for clipping points. Rows of palms by the
entrance. The San Gabriel mountains along the whole of the north.

**A guess.** That the site is dead level apart from the banks. How high every
building is. The score tower in the box on the infield, the arch over the
straight, which boards hang where, the shape of each mountain top. The names,
which are all ours.

**Not here.** The drag strip behind the seats is a strip of new tar and has no
lights or boards. The gravel pits south and north of the site are drawn as flat
bare ground.

**What the machine learned for it.** `banks` in `scripts/drift-venues.py` makes a
banked bend from a wall, a width and its angles. `line` there takes a lap by
hand, `[x, z, half its width]`. `B.peaks` in `venuenight.js` is a mountain range
further off than anything is drawn. `roam` in `venues.js` keeps a bot near the
middle of a lane that is as wide as an oval's.
