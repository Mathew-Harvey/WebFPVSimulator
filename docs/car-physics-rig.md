# How the cars are measured

The cars are held to numbers that are not ours. Two scripts do it, for both car
games, and neither opens a page:

- `npm run check:carrig` takes a car's parts one at a time, as a workshop would:
  a tyre on a moving belt, the body pushed down on its springs, four posts under
  the wheels, the weight in a bend and on the brakes, a hill, a crest and a kerb.
- `npm run check:feel` (scripts/car-transient.js) does something to the whole car
  and watches what it does: a step of the wheel, a foot off the gas in a bend.

Each row has a band and says where the band is from. **M** is measured: a maker's
own sheet, a published test, or mechanics anybody can work out with a pencil.
**J** is judged: an estimate, because nobody prints that one. The sources are
named in full at the top of each script. A row outside its band fails the run.

## The race cars

Measured 2026-12-23, all four cars; where two numbers stand, they are the least
and the most of the four. "Before" is the day's own release (55c76531), run
through the same script.

| what | before | now | target | M or J | from |
|---|---|---|---|---|---|
| a tyre pressed with 3.3 kN holds, sideways, x load | 1.64 to 1.68 | 1.64 to 1.68 | 1.5 to 1.85 | M | padova, delft |
| its best is at, deg | 6 | 5.3 to 5.5 | 4 to 7 | M | padova: 1.5 x grip over slope |
| its slope from straight, /rad | 23.4 to 24 | 25.9 to 27 | 20 to 33 | M | padova |
| lost for each newton more, e-5 | 4.5 to 4.6 | 4.5 to 4.6 | 3 to 7 | M | tum |
| the same tyre holds, braked, x load | 1.36 to 1.39 | 1.34 to 1.42 | 1.3 to 2.2 | J | held down by the brief |
| its best is at, % slip | 10 | 9 | 5 to 10 | M | hpa |
| and driven, x load | 1.64 to 1.68 | 1.64 to 1.68 | 1.5 to 2.2 | M | padova, delft |
| turned and braked at once, of its round, x | 1 | 1 | 0.9 to 1.08 | M | friction circle |
| slid at 20 degrees, it still holds, % | 90 | 88 to 89 | 65 to 92 | J | no figure found |
| rolls this far before it holds, m | not modelled | 0.29 | 0.19 to 0.34 | M | pacejka, hankook |
| its own spring, N/mm | not modelled | 320 | 310 to 370 | M | pirelli, hankook |
| on its springs and tyres the nose would bob, a s | 2.94 to 3.44 **out** | 3.38 to 3.45 | 3 to 5 | M | optimum |
| and the tail, a s | 2.75 to 3 | 2.98 to 3.05 | 2.7 to 5 | M | optimum |
| and those are apart by, % | 3 to 25 **out** | 13 to 14 | 8 to 22 | M | optimum |
| damped, the nose, x dead | 0.67 to 0.74 | 0.66 to 0.7 | 0.6 to 0.8 | M | optimum |
| damped, the tail, x dead | 0.6 to 0.69 | 0.66 to 0.71 | 0.6 to 0.8 | M | optimum |
| shaken on four posts, its weight comes and goes most at, a s | not modelled | 4 | 3 to 9 | J | the car on its tyres |
| and by, over what the tyre alone would, x | not modelled | 1.31 to 1.42 | 0.8 to 2.5 | J | the car on its tyres |
| dropped 3 cm, still again in, s | 0.16 to 0.26 | 0.36 to 0.46 | 0.1 to 0.6 | J | its own frequency and damping |
| in a bend, weight moved across, over by hand, x | 1 | 1 | 0.98 to 1.02 | M | mechanics |
| side pull, over speed times turn rate, x | 1 | 1 | 0.98 to 1.03 | M | mechanics |
| the front takes more of it than of the weight, by, points | 6.5 to 15.4 **out** | 4.8 to 5.4 | 2 to 9 | M | optimum |
| it leans, deg/g | 0.53 to 0.57 | 0.68 to 0.69 | 0.2 to 0.7 | M | optimum |
| braked, weight on the front, over by hand, x | 1 | 0.998 to 0.999 | 0.97 to 1.03 | M | mechanics |
| all four, over the weight and the wings, x | 1 | 0.998 | 0.98 to 1.02 | M | mechanics |
| down a hill of 17 in 100 at 216, its weight, x | 1.117 to 1.118 **out** | 1.006 to 1.008 | 0.98 to 1.02 | M | mechanics |
| and the time its wheels are off it, s | 0.483 to 0.546 **out** | 0 | 0 to 0 | M | mechanics |
| up one of 12 in 100, its weight, x | 1.005 | 1.005 | 0.98 to 1.02 | M | mechanics |
| over a crest of 450 m at 162, its weight, x | 1.005 | 1 | 0.95 to 1.05 | M | mechanics |
| through a dip of 450 m at 162, its weight, x | 1.009 | 1.01 to 1.011 | 0.95 to 1.05 | M | mechanics |
| a tall kerb at 144, the most a wheel takes, x rest | 9.6 to 9.8 **out** | 5.1 to 5.4 | 2 to 8 | J | no figure found |
| and it is off the road for, ms | 198 to 202 **out** | 113 to 133 | 0 to 140 | J | no figure found |
| and the car is turned by, deg | 0.36 to 0.61 | 0.06 to 0.14 | 0 to 1.5 | J | no figure found |
| 200 to nothing, m | 87.5 to 90.3 | 86.6 to 92.6 | 70 to 92.8 | M | hpa |
| 100 to nothing, m | 25.7 to 26.6 | 25.7 to 27.3 | 22 to 32 | J | the same, by speed squared |
| at 250 it slows at, g | 2.39 to 2.42 | 2.46 to 2.48 | 2 to 2.5 | M | brief |
| at 100, g | 1.58 to 1.65 | 1.55 to 1.66 | 1.5 to 1.7 | M | brief |
| the ABS gets, of what the tyres have, % | 99.8 to 100.4 **out** | 98.8 to 99.6 | 90 to 100 | M | nhtsa |
| of the stop, the front brakes do, % | 61 to 67 | 60 to 66 | 55 to 78 | J | no figure found |
| without it, from 240 the front lets go first | 1 | 1 | 1 to 1 | M | road car rules |
| without it, from 100 the front lets go first | 1 | 1 | 1 to 1 | M | road car rules |
| the pads hold, of what the tyres can at 250, x | 0.85 to 0.87 | 0.95 to 1.03 | 0.8 to 1.5 | J | the foot is never short |
| what the wheels push with, of what the shaft gave, x | 0.974 to 0.977 | 0.975 to 0.978 | 0.9 to 1 | M | nothing for nothing |
| horsepower, hp | 529 to 564 | 529 to 564 | 500 to 570 | M | makers |
| 0 to 100, s | 2.9 to 2.96 | 2.9 to 2.96 | 2.8 to 4 | J | makers, by power and weight |
| 0 to 200, s | 8.53 to 8.77 | 8.55 to 8.75 | 8.4 to 10.4 | J | makers, by power and weight |
| flat out, km/h | 283 to 288 | 283 to 288 | 270 to 295 | M | makers |
| the wings hold it down at 250 with, kg | 1122 | 1032 to 1122 | 800 to 1300 | J | no figure found |
| and for each of drag there is, of that, x | 3.3 to 3.4 | 3 to 3.4 | 2.5 to 4 | J | no figure found |
| thrown sideways, speed out of nothing, /1000 | 0 | 0 | 0 to 0.5 | M | nothing for nothing |
| cold tyres are ready after, laps | 0.7 | 0.7 | 0.6 to 2.5 | J | what drivers say |
| and then the four treads are at, C | 85 to 86 | 82 to 83 | 75 to 100 | M | hankook |
| the hottest of them, nearly always under, C | 104 to 107 | 99 to 103 | 80 to 125 | M | hankook |

What the whole car does, by `node scripts/car-transient.js --car=ID`:

| what | before | now | target | M or J |
|---|---|---|---|---|
| it runs wide of its own accord, deg for each g | 0.57 to 0.64 | 0.61 to 0.71 | 0.1 to 2 | M |
| a step of the wheel at 80: the yaw is there in, s | 0.135 to 0.156 | 0.115 to 0.135 | 0.05 to 0.2 | M |
| and the side force in, s | 0.244 to 0.269 | 0.192 to 0.227 | 0.1 to 0.3 | M |
| and the weight on the back pair in, s | 0.231 to 0.256 | 0.081 to 0.233 **out** for two | 0.1 to 0.32 | M |
| a sine of 2.5 a second: the yaw is late by, deg | 38 to 42 | 39 to 45 | 30 to 85 | M |
| the foot off in a bend: the nose comes in, % | 11 to 12 | 8 to 11 | 3 to 40 | M |
| a little brake in a bend: the nose comes in, % | 30 to 38 | 31 to 37 | 3 to 80 | J |

### What was wrong, and is not now

1. **A fast car was thrown up off a steep hill.** How fast the road may rise or
   fall under a wheel was held to 3 m/s, to keep a step in the ground from being
   a wall. Down 17 in 100 at 216 the road falls at 10. The dampers read that as
   the wheels being pushed up at 7: it carried an eighth too much and its wheels
   were off the road for half a second between them in three. It is held to 3 m/s about the hill's own slope now.
2. **A wheel weighed half as much again over a crest.** This one was in the
   night's own work, never released, and the script is what found it. Each wheel is solved for
   where it will be at the end of a step, and the body it hangs from was taken to
   stand still meanwhile. A car over a crest was 3.4 in 100 light. It is 1.000.
3. **A tyre held at once.** It has to roll about a third of a metre first.
   (Off a roof the car also bounced for ever: the drift half found that, and stops
   and rims give back a tenth of what goes into them now.)
4. **The springs were everybody's.** Four cars with their engines in three places
   had one set, so one bobbed 25 in 100 faster in front than behind and another
   3. Each has its own now.

### What still misses, or is not there

- Two of the cars, the ones with the engine in front, have the weight on the back
  pair 0.02 s sooner than the range printed for sports cars. A race car's springs
  are three times as stiff as those cars', so it is left.
- Braked, a tyre holds about 0.84 of what it does sideways, where both theses
  found it holds more, 1.1 to 1.2. With 0.92 the cars slowed at 2.7 g from 250,
  and a GT3 car is said to pull 2 to 2.5. The two do not agree, and the whole car
  was believed over the tyre.
- Not modelled: fuel burning off, a tyre wearing out, its pressure, brakes that
  fade, damage, rain. A lap at the end of a race is as quick as one at its start.
- The J rows are estimates, and nothing has been driven beside a real car.
- What only a person at a wheel can say: whether the rim tells you the front is
  about to go before it goes, whether a slide can be caught by feel, whether the
  kerbs are worth taking, and whether the brakes can be leaned on.
