# One pattern for every mini game

The owner, 2026-12-22: "the uiux is consistent across all mini games". What a player learns in one game works in the next, on the web and on Steam. This is the pattern for the games a player rides, drives or surfs. Shared parts live in shared files, and a game uses them rather than drawing its own.

| Part | Shared file | What the game gives |
| --- | --- | --- |
| Card and first question | `src/ui/gatepages.js`, `src/ui/dogfightpages.js` | its words and its picture |
| Loading screen | `src/ui/ridecover.js` | name, line, drawing, tips |
| Set up page | `src/ui/gamesheet.js`, `SetupSheet` | the rows and what the buttons do |
| Results | `gs` classes in `src/ui/gamesheet.js`, the list from `env.board` | the numbers and the words |
| Film | `src/ui/filmscreen.js` | the film |
| Pause | `rideItems` in `src/ui/ui.js` | `pauseValues()` |
| Pad on a page | `src/ui/padkeys.js` | nothing |

## The way through

Card, first question, set up page, play, results, film. Every game, in that order.

1. **First question.** Three choices, always in this order: play it yourself (the one picked when the page opens), play it with friends, film it from a quad.
2. **Set up page.** Red tag with the place, a title, rows turned with left and right, one yellow button with the verb on it, white buttons under it, the controls at the foot for the hands this player has. The cursor starts on the yellow button, so Enter, A or a tap is away at once. It is shown on the way in and when the player asks for it, never between one go and the next.
3. **Results.** Red tag (place, and how it was set), the number that matters large with a mint slip beside it for a best or a win, up to four facts, the list with its tabs, the flag and Post, then the buttons: the yellow one, then the white ones.
4. **Film.** The film page is the same page for every game.

## Words

| | Bikes | Surf | Drift | GT |
| --- | --- | --- | --- | --- |
| Yellow button, set up | Ride | Surf | Drive | Race |
| Yellow button, results | Ride again | Surf again | Drive again | Race again |

White buttons on the results, in this order: **Watch your film**, **Set up**, **Film from a quad**. On the set up page: any other way to play (Practice), then **Film from a quad**. The help row is **Help** with **Assisted** or **Manual** where there are two, and says what each does under it. Gears are **Gears**, **Automatic** or **Manual**.

## On the screen while playing

- Top left, on the cream slip under the music chip: the number that matters (time, score, place) and one line under it.
- Bottom right: the speed, in the large cream italics with ink round it. Gear and revs sit against it.
- Bottom left: the map, if there is one.
- Upper middle: calls ("The drop!"), amber, with what they were worth under them in mint.
- Bottom middle: one tip on a cream slip, gone once the player is moving.
- Nothing over the middle of the road, the wave or the track.
- On a phone: steer by a drag on the left with one ring drawn there. On the right three ROUND buttons: the large one goes, the small one beside it slows, the one above it is the game's own trick. Restart, Camera and Pause in the top right as cream slips. The speed is bottom middle.

## Keys and pad

| | Keys | Pad |
| --- | --- | --- |
| Go, slow, steer | W, S, A and D, or the arrows | right trigger, left trigger, left stick |
| The game's own trick | Space | A |
| Start again | R | Y held off a page |
| Camera | V | right shoulder unless it is a gear |
| Help or gears | M | |
| Your best beside you | G | |
| On the results: again, film, set up | Enter or R, F, G | A on the button |
| Close a page | Escape | B |

A game keeps the pad buttons it has if changing them would hurt the feel. The keys above are the same in all of them.

## The look

Cream paper, ink border of 5, hard ink shadow of 10, one degree of tilt. Titles in 900 italic. Amber is the thing to press, mint is a best or a post, sakura is where the cursor is, red is the tag. No hatching. No grey glass panels over a game.

## Tracks, the Steam lock and the teasers

The owner, 2026-12-23: each game has at least eight tracks, all but one locked
behind Steam on the web; a locked one, picked, plays a teaser video and prompts
for the Steam game; the eight are accurate copies of real famous places under
our own names; and maps and tracks players made are never locked.

- `src/maps/tracks.js` lists every track of each game in the order its page
  shows them, and `FREE` names the web's one. A new track is a registry entry
  with `steamOnly: true` and one line here. It imports nothing.
- On the web a `steamOnly` map is not in `MAPS` at all, so no card, link, room
  or saved setting can load one. `ALL_MAPS` has the lot, `lockedMap(id)` says
  whether an id is one. On a checkout `?unlock=1` or `?edition=steam` opens
  them, for the checks. Neither does anything on a public address.
- `src/share/steamlock.js`: `locked(game, track)`, `tracksOf(game)`, `artOf(t)`,
  `slip()` (the "On Steam" mark), `LOCKED_GO` (the yellow button's words) and
  `offer({ game, track, free })`, which resolves 'free' when the player asks for
  the free track and '' for Back. The games are 'car', 'drift', 'bike', 'surf'.
- `src/ui/trackpage.js` is the one picker, for all four games.
- The world lists on the web are the free track's only. Steam has two for each
  track, Assisted and Manual.
- A teaser is `assets/teasers/<track id>.mp4`: 8 seconds, silent, 960 by 540, 30
  frames a second, H.264, no larger than 1.6 MB, best under 1 MB. It is the game
  itself, on High, with nothing written on it and no instruments: three or four
  cuts, the place's most famous corner, wave or drop among them, and the first
  and last frames both good stills. It is fetched when its track is picked and
  never before. The Steam edition does not carry them.
- `npm run check:steamlock` holds all of that, and `-- --teasers` the videos.

### A teaser's file, and how it is made

`npm run teaser -- <track id>` films it, with nobody at the controls, into
`assets/teasers/<track id>.mp4`. `--game=surf` does every track of a game and
`--all` every one there is. About four minutes a track on a machine with no
graphics card. What it cuts between is `scripts/teasers/<track id>.json`, one
file a track, so no two people edit the same one:

```json
{
  "set": { "rivals": 4, "seed": 1 },
  "moments": [
    { "at": 0.012, "cam": "trackside", "seconds": 2 },
    { "at": 0.31, "cam": "heli", "seconds": 2.2, "side": "left" },
    { "at": 0.55, "cam": "seat", "seconds": 1.6 },
    { "at": 0.86, "cam": "trackside", "seconds": 2.2, "high": 1.4 }
  ]
}
```

- `at` is where the cut opens, as a fraction of the lap, run or wave: 0 is the
  start line, the gate or the rope let go. A race of two laps goes on to 2.
- `cam` is one of four, the same in every game: `heli` (above, going with it),
  `trackside` (stood beside the road ahead of it with a long lens; on a wave, out
  in the channel), `chase` (the game's own, behind), `seat` (the driver's, the
  helmet, the board). A wave has five more: `tube` and `mouth` (in the barrel, and
  in front of the way out), `lip`, `ahead` and `side`.
- `seconds` is how long. The cuts are stretched to 8 seconds together, so three or
  four of about 2 each is right. None under 0.8.
- What may be added to a moment, and none of it is needed: `side` ("left" or
  "right" of the way it goes), `far` and `high` (1 is usual, 2 twice as far off or
  as high), `fov` in degrees, and `speed` (0.5 is half speed: one a teaser at
  most, on the jump or the barrel).
- `set` is how it is played, and may be left out. All: `seed`, `pace` (0.6 to 1).
  Cars: `car`, `livery` (0 to 2), `rivals` (0 to 4 for 3 to 11 cars), `level` (0 to
  3), `laps`. Drift: `car`, `livery`, `level` (0 to 2), `seed`. Bikes: `flips`
  (false for none). Surf: `size` ("clean", "heavy", "giant"), `kit`, `wave` and
  `seed` (which wave and whose hands; left out, every one is tried and the best
  barrel that is come out of is used, and its numbers are printed).
- With no file it picks its own: the start and the tightest bends, the biggest
  slides, the longest jumps, the drop and the barrel. Look at those first.

To try moments out, `npm run teaser -- <track id> --stills --frames=/tmp/somewhere`
takes three stills of each cut and makes no film: a minute and a half. Then film
it, LOOK at the frames, and commit the json and the mp4 together. The first frame
stands in the offer before it moves and the last before it comes round again, so
both have to be good stills with the car, bike or surfer large in them. It asks
for under 1 MB and makes the picture coarser until it is; over 1.6 MB it fails.
`node scripts/steamlock-check.js --teasers --only=teasers` says which are missing
and whether each is within its limits.
