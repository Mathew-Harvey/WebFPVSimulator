# How the cars are measured

What the driving cars do, measured, beside what a real one does. One heading a
game. Every row says where its band is from, and a row whose band is ours says
"estimate". The rigs drive the same model the games drive, in Node, with no
picture and no sound.

What no rig here can say is how it feels on a wheel. That is for a person.

## The drift cars

`npm run check:feel` (scripts/car-transient.js) is what the car does between one
thing and the next, and `npm run bench:drift` (scripts/car-bench.js) what it
settles to. Any car: `node scripts/car-transient.js --car=NAME`.

### Is the model right

Two research cars were driven in a steady slide with instruments on them and the
numbers printed. Their weights, lengths and grip were put into our model, which
was asked to hold the same angle on the same circle.

| Car | What | Measured | Ours |
| --- | --- | ---: | ---: |
| Stanford's MARTY, 40 degrees on 7 m | speed, km/h | 25 | 24.9 |
| Stanford's MARTY, 40 degrees on 20 m | speed, km/h | 45 | 42.7 |
| A rally school's car on dirt, 31.4 degrees on 13 m | speed, m/s | 8.1 | 8.4 |
| the same | turning, deg/s | 35.7 | 36.8 |
| the same | steered the other way, deg | 12.5 | 8.8 |

So the way the forces are put together is right within about seven in a hundred,
and steers four degrees less than the rally car did. What was wrong was our own
cars' numbers.

### What was wrong

- The front tyres were stiffer for what they carry than the back ones. The car
  took 0.9 s to answer a step of the wheel, would not hold a line by itself past
  about 110 km/h, ran wide when the foot came off, and all but spun on a little brake.
- It stopped from 100 in 30 m, which its tyres could not.
- With a stick or a key the steering help followed the wheels round, so a stick
  held still took 0.6 s to become a turn, and a car let go of went on turning.
- Between two pictures a real wheel was told that its pull changes twice as fast
  as it does, because a tyre has to roll before it holds.

### What was changed

The back tyres' best is at 5 degrees and not 9 (`peakR`). Tyres roll 0.38 m
before they hold, the axles have arms and roll centres, each wheel its own weight
on its own rubber, and dampers give to a kerb (the GT thread's work in
src/car/carmodel.js, the numbers in src/car/specs-drift.js). The brakes hold 0.88
of what the tyre does across, 76 to 24 front to back. The engine holds back half
as hard again with the foot off. The front tyres' own arm is longer and the
caster's shorter, so that the rim still goes light just before the front does.
Sticks and keys: `lead()` in src/game/drift/hold.js. The way it holds a slide is
where it was: that was right already.

### Before, after and target

Before is the Six on the morning of 2026-12-23.

| What | Before | Six | Coupe | Eight | Target | From |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| it runs wide of its own accord, for each g | -1.10 (out) | 1.23 | 1.22 | 1.31 | 0.2 to 3 deg | ISO 7401 |
| a step of the wheel at 80: the yaw is there in | 0.896 (out) | 0.171 | 0.158 | 0.162 | 0.08 to 0.28 s | ISO 7401 |
| and the side force in | 1.123 (out) | 0.329 | 0.313 | 0.315 | 0.14 to 0.38 s | ISO 7401 |
| after the yaw, by | 0.227 (out) | 0.158 | 0.154 | 0.152 | 0.03 to 0.2 s | ISO 7401 |
| the weight on the back pair in | 1.106 (out) | 0.342 | 0.327 | 0.335 | 0.14 to 0.42 s | ISO 7401 |
| the yaw goes past what it settles to by | 1 | 3 | 3 | 3 | 0 to 25 % | ISO 7401 |
| and the body leans, for each g | 1.62 | 1.94 | 1.82 | 2.01 | 1.2 to 3 deg | ISO 7401 |
| a sine on the rim, one a second: the yaw is late by | 46 | 30 | 28 | 29 | 5 to 50 deg | ISO 7401 |
| and the side force by | 57 | 39 | 37 | 36 | 15 to 75 deg | ISO 7401 |
| two and a half a second: the yaw is late by | 62 | 72 | 68 | 70 | 30 to 100 deg | ISO 7401 |
| and is this much of what a slow one gives | 39 | 67 | 72 | 71 | 25 to 130 % | ISO 7401 |
| the foot off in a bend near the limit: the nose comes in | -1 (out) | 13 | 6 | 8 | 3 to 60 % | ISO 7401 |
| and the back steps out by | 6.2 | 0.6 | 0.8 | 0.7 | 0.5 to 35 deg | estimate |
| a little brake in a bend: the nose comes in | 137 (out) | 44 | 33 | 34 | 3 to 80 % | estimate |
| a quarter of a stick at 80: the yaw is there in | 0.66 (out) | 0.20 | 0.18 | 0.19 | 0.08 to 0.32 s | estimate |
| let go of: still turning half a second later at | 7.4 (out) | 0.4 | 0.3 | 0.3 | 0 to 2 deg/s | estimate |
| a quarter of a stick at 110: the yaw is there in | 0.64 (out) | 0.30 | 0.29 | 0.26 | 0.08 to 0.32 s | estimate |
| let go of: still turning half a second later at | 4.2 (out) | 0.1 | 0.1 | 0.0 | 0 to 2 deg/s | estimate |
| the back tyre is at its best at | 9.3 | 5.3 | 5.3 | 5.3 | 4 to 11 deg | estimate |
| and the front at | 7.5 | 7.8 | 7.8 | 7.8 | 5 to 13 deg | estimate |
| stiffer behind than in front, for what each carries, by | 0.73 (out) | 1.33 | 1.32 | 1.36 | 1.1 to 2.6 times | MARTY |
| at 35 degrees, rolling, it still holds this much of its best | 94 | 90 | 90 | 90 | 75 to 100 % | TRB 1976 |
| and right across the road | 80 | 80 | 80 | 80 | 72 to 95 % | TRB 1976 |
| at 35 degrees and spinning 1.6 times the road: sideways | 55 | 55 | 55 | 55 | 35 to 80 % | estimate |
| and pushing | 74 | 75 | 75 | 75 | 35 to 85 % | estimate |
| the front on its springs, times a second | 2.19 | 2.32 | 2.41 | 2.26 | 1.7 to 3  | estimate |
| damped, of what would stop it dead | 0.52 | 0.55 | 0.57 | 0.55 | 0.4 to 0.95  | estimate |
| the back on its springs, times a second | 2.00 | 2.16 | 2.19 | 2.17 | 1.7 to 3  | estimate |
| damped, of what would stop it dead | 0.53 | 0.58 | 0.58 | 0.59 | 0.4 to 0.95  | estimate |
| the front wheels turn as far as | 60 | 60 | 60 | 60 | 52 to 68 deg | estimate |
| the foot brake from 100, the pedal flat: stopped in | 30.5 (out) | 34.6 | 34.5 | 34.5 | 33 to 42 m | estimate |
| at its hardest | 1.32 | 1.16 | 1.16 | 1.16 | 0.9 to 1.35 g | estimate |
| without help the front pair stops turning first (1) and not the back | 1 | 1 | 1 | 1 | 1 to 1  | estimate |
| with the pedal, pressed in a second and a half, this far down | 86 | 90 | 86 | 89 | 60 to 95 % | estimate |
| the front pair gains, of what the arithmetic says it must | 96 | 96 | 96 | 98 | 90 to 112 % | arithmetic |
| a bend held at 0.7 g: weight across, of what the arithmetic says | 100 | 100 | 100 | 100 | 94 to 106 % | arithmetic |
| the lever alone, straight on at 60, slows it at | 0.43 | 0.39 | 0.40 | 0.39 | 0.3 to 0.6 g | estimate |
| thrown from side to side at 75, 35 degrees: times it did | 3 | 3 | 3 | 3 | 3 to 9  | estimate |
| from one side to the other | 1.05 | 1.00 | 0.96 | 0.98 | 0.65 to 1.4 s | estimate |
| the body turning at up to | 123 | 120 | 113 | 117 | 70 to 160 deg/s | estimate |
| the rim running at up to | 1455 | 1483 | 1644 | 1505 | 500 to 1800 deg/s | estimate |
| past the angle asked for by | -2 | 2 | 2 | -0 | -2 to 18 deg | estimate |
| and the body leaning up to | 1.9 | 2.8 | 2.6 | 3.0 | 1.5 to 5 deg | estimate |
| a clutch kick in third at 70: ten degrees out in | 0.35 | 0.34 | 0.32 | 0.31 | 0.15 to 0.7 s | estimate |
| sooner than with the foot alone by | 0.18 | 0.18 | 0.15 | 0.10 | 0.02 to 1.2 s | estimate |
| the lever at 90, turning in: thirty degrees out in | 0.47 | 0.49 | 0.47 | 0.50 | 0.35 to 1.1 s | estimate |
| the back pair stopped in | 0.15 | 0.15 | 0.15 | 0.15 | 0.04 to 0.3 s | estimate |
| for this much speed | 11 | 11 | 11 | 11 | 4 to 25 km/h | estimate |
| the body turning at up to | 126 | 128 | 132 | 127 | 45 to 160 deg/s | estimate |
| a fifth more gas in a slide, hands still: after half a second | 3.6 | 3.3 | 3.2 | 3.2 | 1 to 14 deg | estimate |
| and after one | 26.7 | 24.9 | 24.9 | 23.7 | 3 to 40 deg | estimate |
| a quarter less: after half a second | -3.9 | -3.4 | -3.5 | -3.7 | -14 to -1 deg | estimate |
| and after one | -30.3 | -28.4 | -30.3 | -30.2 | -45 to -3 deg | estimate |

### Where the targets are from

- ISO 7401: step and sine steer, the range printed for sports cars.
- MARTY: Goh and Gerdes, AVEC 2018, table 1; its tyres' stiffness as fitted by
  Righetti and others, 2024. The rally car: Velenis and others, Control
  Engineering Practice, 2011, tables 1 and 2.
- TRB 1976: tyres on a belt to 90 degrees, Transportation Research Board.
- Arithmetic: what the weights, lengths and forces must come to.
- Estimate: ours, from film of competition drifting, set ups on sale and what
  drivers say. No printed number was found for how fast a rim runs in a change
  of sides, how long a hand brake takes to bring a car round, or a clutch kick.

### What only a person can judge

How heavy the pull is and whether it reads as a car, on a real wheel. Whether a
slide is as easy to start and to hold as it should be. The sound. The delay from
hand to screen on a real graphics card.
