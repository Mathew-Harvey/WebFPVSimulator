# What the drift cars' tyres are measured against

Nothing recorded is in the game. The tyres are made in `src/car/carsound.js` (`choirOf`), and these numbers are what they are held to, by `node scripts/minigames-check.js --only=drivesound`.

Measured on freesound.org's own previews, 2026-12-25: half second pieces of a car sliding, the loudest sixth of an octave between 420 and 1500 Hz as nought, and how far under it the others are, in dB.

| Recording | By | Licence | Loudest at | an octave under | half an octave under | half an octave over | an octave over | two octaves over |
|---|---|---|---|---|---|---|---|---|
| 827226 Two cars drifting on a large area, 35 to 48 s | newlocknew | CC BY-NC 4.0 | 785 Hz | 32 | 22 | 16 | 13 | 30 |
| the same, 8 to 15 s | | | 855 Hz | 29 | 15 | 11 | 12 | 26 |
| 593824 Drifting around a corner, pass 3 | tim.kahn | CC BY-NC 4.0 | 504 Hz | 18 | 17 | 13 | 6 | 17 |
| 454747 Ford Mustang pulling away on asphalt | YleArkisto | CC BY 4.0 | 995 Hz | 31 | 33 | 28 | 18 | 35 |
| 76804 Volvo 740 handbrake turn 01 | audible-edge | CC0 | 974 Hz | 35 | 34 | 25 | 10 | 28 |
| 614627 Screeching tyres | johnnydekk | CC0 | 1406 Hz | 37 | 20 | 22 | 9 | 22 |
| **Ours, before** | | | 1208 Hz | 3 | 7 | 2 | 3 | 9 |
| **Ours, now**, the six | | | 802 Hz | 27 | 23 | 15 | 9 | 29 |
| **Ours, now**, the eight | | | 828 Hz | 26 | 22 | 14 | 9 | 25 |

Also looked at, for how the pitch falls as a slide begins and how loud the engine is beside the tyres: 699840 Drift Car (nonameuser121, CC0), 628044 palenie_opon (monosfera, CC0), 568564 Doing donuts 04 (tim.kahn, CC BY-NC 4.0), 71738 Chrysler LHS tire squeal 03 (audible-edge, CC0), 235628 DRIFT-direct (Julien Nicolas, CC BY 4.0).

What they agree on:

- A sliding tyre is a narrow band of many notes that cross one another, a third of an octave wide, between 500 and 1400 Hz, with its octave over it 6 to 18 dB down, and hardly any hiss round it.
- It comes on high, a quarter over where it settles, and falls there in half a second.
- Beside the road, a car that slides past is its tyres: they are ten decibels and more over its engine.
