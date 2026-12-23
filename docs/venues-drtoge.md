### Yamagiri Pass (`drtoge`)

**What it copies.** The lower half of Gunma prefecture road 33 in Japan, from
the car park below the pass of Mount Haruna down to the lodge above Ikaho: the
mountain road of the downhill runs that comics and games have made the best
known in the world, with the lookout over the hot spring town and the five
hairpins in a row. OpenStreetMap ways 691869703, 1574747382, 1576969851,
1576969852 and 1574747381, driven against their nodes; origin 36.49626 N
138.90506 E. The whole road from the lake to the town is some fifteen
kilometres; what is here is 3.8 of them, metres 2430 to 6260 of those ways, and
drops 232 m.

It is a road and not a lap: `open`, and driven down only. It is always night
(`hour: 'night'`), because that is when it was driven, and because a road
between dark trees with one lit bend after another is a better picture than the
same road at noon.

**Measured.**
- The line. The road lies under trees, so its edges cannot be found in a
  photograph for most of its length. It is a bench cut in the hill, and that is
  plain in the Authority's laser heights, a metre a cell: `trace: 'bench'` finds
  it there, both edges every metre. Against the way as OpenStreetMap has it the
  built middle is 3.2 m out at worst and 1.0 m on the whole, and there is one
  stretch of fifty metres, by the third bend, where the map's way is up to
  6.3 m off: there the way runs down the slope beside the bench and not on it.
  Against what was measured the built middle is 45 cm out at worst, in a
  hairpin.
- The widths: 6.2 to 9.4 m, wider round the hairpins, as they are. The tightest
  bend is 11.7 m to its middle.
- The heights: the bench as measured, its lean a plane every metre, up to 0.14.
  The hill for 130 m on either side is the laser's, every 4 m, and the mountains
  for 3 km round are the Authority's 10 m heights, the cone in the crater with
  them.
- Where the hill is held up beside the road and where it falls away: read off
  the same heights in a cross section every two metres. That is where the
  gutters, the walls and the guard rail are.
- The car park at the lookout, the lodge, the helicopter pad above the hairpins:
  outlines from the photograph from the air.

**Seen, in pictures from the ground and in what people who drove it wrote.** Two
lanes with a yellow line that nobody may cross and no shoulder. Concrete
gutters along the foot of the cut and round the inside of every hairpin, which
is where a wheel is hung. White guard rail with arrow boards behind it. Orange
posts with round mirrors. Cedar with larch, maple and other leaf trees among it.
The lookout's deck with a roof over half of it, its drinks machines, the lights
of the town below and of the cities on the plain beyond. Patches, cracks and
grit.

**A guess.** How high the buildings are. Where each lamp stands: the real road
has few, and here there is one at each hairpin so that a pilot sees what is
coming. How high the walls are. Which of the pull ins has a bus stop. The people
in the crook of the bends. The names, which are all ours.

**Not here.** The upper half of the road, the straight along the lake and the
lake itself. They lie two kilometres behind the start and behind the rim of the
crater, and nobody on this half can see them. The cone mountain can be seen from
the air. A second place could be made of them from the same survey: `part` is
the metres of the way that are kept.

**What the machine learned for it.** A road's two ends are cut square out of the
land (`venueground.js`, `course.js nearest`). `hour` in `venues.js` turns a place
to another hour for good, with `hours.js`. `venuenight.js` is what shines: `B.glow`
the street lamps `{ x, y, z, r, hex, k, cone }`, `B.town` everything from further
off than the sky is drawn `{ x, y, z, hex, k, wide }`, each in one draw. The bots have numbers of their
own for a road this narrow (`NARROW` in `src/game/drift/bot.js`): less angle, less
speed, and no slide in a bend that is not a hairpin.
