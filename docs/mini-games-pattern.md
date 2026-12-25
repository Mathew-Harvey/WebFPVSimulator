# One pattern for every mini game

The owner, 2026-12-22: "the uiux is consistent across all mini games". What a player learns in one game works in the next, on the web and on Steam. This is the pattern for the games a player rides, drives or surfs. Shared parts live in shared files, and a game uses them rather than drawing its own.

| Part | Shared file | What the game gives |
| --- | --- | --- |
| Card | `src/ui/gatepages.js`, `GATE_GAMES` | its words and its picture |
| First question, and the track | `src/ui/trackpage.js` | its entry in `GAMES` |
| Loading screen | `src/ui/ridecover.js` | name, line, drawing, tips |
| Set up page | `src/ui/gamesheet.js`, `SetupSheet` | the rows and what the buttons do |
| Results | `gs` classes in `src/ui/gamesheet.js`, the list from `env.board` | the numbers and the words |
| The buttons under the results | `resultActs` in `src/ui/gamesheet.js` | the words on the yellow one, and what each does |
| Film | `src/ui/filmscreen.js` | the film |
| Pause | `groundItems` in `src/ui/ui.js` | `pauseValues()` |
| Keys and pad on a page | `src/ui/padkeys.js` | nothing |
| What a page asks of the shell | `pageShell` in `src/ui/padkeys.js` | nothing |

## The way through

Card, first question, set up page, play, results, film. Every game, in that order.

1. **First question.** One page picks the track and how to play it. Every track is a card; the one the cursor is on is shown large with its outline, how long it is, what it is like and this player's best. Under it, always in this order: play it yourself (the yellow button, and what Enter or A on a card does), play it with friends, film it from a quad, then a box for a friend's code and Back. A game with one track has the page too, without the cards.
2. **Set up page.** Red tag with the place, a title, rows turned with left and right, one yellow button with the verb on it, white buttons under it (Leave is the last, and `SetupSheet` puts it there), the controls at the foot for the hands this player has. The cursor starts on the yellow button, so Enter, A or a tap is away at once. It is shown on the way in and when the player asks for it, never between one go and the next. **How to play** is a row of it that is never folded away (`howto` in the page's read): behind it is every button there is, for what is in the hands, and **Show me how**, which is the lesson again.
3. **Results.** Red tag (place, and how it was set), the number that matters large with a mint slip beside it for a best or a win, up to four facts, the list with its tabs, the flag and Post, then the buttons, which are `resultActs` and never a game's own: the yellow one, then the white ones.
4. **Film.** The film page is the same page for every game.

## Words

| | Bikes | Surf | Drift | GT |
| --- | --- | --- | --- | --- |
| Yellow button, set up | Ride | Surf | Drive | Race |
| Yellow button, results | Ride again | Surf again | Drive again | Race again |

**Film it** is beside the yellow button on the results, a third of its width. White buttons under them, in this order: **Set up**, **Watch your film**, **Change track**, **Leave**; the **Leaderboard** is beside the lists (`src/share/rides.js`). On the set up page: any other way to play (Practice), then **Leaderboard** (`lists` in the page's read; `src/ui/gamesheet.js` puts it there), then **Film it**, then **Leave**. The pause has **Resume**, **Start again**, **Set up**, **Film it**, **Change track** and **Leave** first, then what is set while playing, with **Settings** last. The help row is **Help** with **Assisted** or **Manual** where there are two, and says what each does under it. Gears are **Gears**, **Automatic** or **Manual**.

One word for one thing, on every page:

| We say | For | And never |
| --- | --- | --- |
| Ride, Surf, Drive, Race | begin: the one word that is each game's own | Go, Start, Run it, Drop in |
| Ride again, and the others | another go, from the results | Retry, Restart, Go again |
| Start again | the run from its beginning, on the pause and in the keys | Restart, Reset, Top of the hill |
| Resume | carry on from the pause | Continue, Back to the game |
| Leave | out of the game, to the Mini games page, and out of its room | Quit, Exit, Back to title |
| Back | one page back, and only that | Cancel, Return |
| Close | put a film or a list away | Done, Exit |
| Set up | the page of rows | Garage, Options, Change car |
| track | the place, in all four games | course, hill, spot, circuit, road |
| Watch your film | the film of the run just made | Replay, The edit |
| Film it | get off and fly the camera | Film from a quad, Spectate, Fly it |
| Leaderboard | the world's list and your own | Ranking, Board, Times |
| Your best beside you | the ghost | Ghost |

The places have their own names, and "the road" or "the wave" is right for the thing under the wheels or the board. A shout in the middle of a run is the game's own ("The drop!").

## On the screen while playing

- Top left, on the cream slip under the music chip: the number that matters (time, score, place) and one line under it.
- Bottom right: the speed, in the large cream italics with ink round it. Gear and revs sit against it.
- Bottom left: the map, if there is one.
- Upper middle: calls ("The drop!"), amber, with what they were worth under them in mint.
- Bottom middle: one tip on a cream slip, gone once the player is moving.
- Top middle, on a first run: the lesson (`src/game/surflesson.js`, and `src/game/lesson.js` for the cars and the bikes), one move at a time and in place of the tip. A move is ticked when the game's own state says it was done, never by its button. It is never in a room, it is not given to anybody with a time of their own, and Skip is the end of it.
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
| Pause, and carry on | Escape | Start |
| Move the light on a page | arrows, or W, A, S and D, or Tab | D-pad or left stick |
| Press what is lit | Enter or Space | A |
| On the results: again, set up, film, leaderboard | R, G, F, L | A on the button |
| Back from a page | Escape | B |

**What is lit is what is pressed.** One button on a page is lit, in sakura, and Enter, Space and A press that one and no other. It moves the way the arrow points, and stays where it is when there is nothing that way. A key or a button still held from the run counts once it has been let go. Back from a set up page is the results it was opened from, or Leave; in a room it is the pause. Back from the results puts the light on Leave, and a second press leaves: the first is often the end of a run still being ridden, and the film goes with the page. In a room G is the host's Start, so there it is not Set up.

A radio is not a game pad: `src/steam/pad.js` tells them apart, and everything that reads Start or the D-pad asks it.

A game keeps the pad buttons it has if changing them would hurt the feel. The keys above are the same in all of them. `npm run check:minigames -- --only=hands` walks every page of all four by a pad alone and by the keys alone.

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
- `src/ui/trackpage.js` is the page that shows them. See below.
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

## With friends

- A room opened from a game's card has `game: 'drift'` whatever the game, and
  the board holds one round for all of them. A round is a race when the start
  says `kind: 'race'`, with `ms`, how long it may be at most: `roundOf` in
  `src/game/rideround.js` works it out from the map's `downhill` (`laps` and the
  length for a circuit, the heat for a break, the hill for the bikes). It ends
  when everybody in it is home, out or gone. Without `kind` it is a film take.
- A friend lands on the game's set up page, where Film it is a button.
  A round counted in takes the page down by itself (`gate`).
- `stillOut(ride)` says whether this player has still to finish, and
  `reading(ride)` whether one of the game's pages is up. A game with a new state
  name says so there.
- A start over a race that is on is asked first. Whoever comes in during one is
  told about how long it has left.
- While this page is in a game, the room's banner stands on the room's own card
  at the top right, and only its headline shows over a page. The top middle is
  the game's.

## How a game gets its track page

One entry in `GAMES` in `src/ui/trackpage.js`, by the name the game has in
`src/maps/tracks.js`. Everything else on the page comes from there, from the map
registry and from `steamlock.js`.

| | What it is |
| --- | --- |
| `name` | the game's name, on the page's kicker |
| `title` | two short pieces, drawn as the title: `['Pick your', 'track']` |
| `doors` | the three buttons' words: `{ self, friends, film }`, with the game's verb |
| `best(t, i, parts)` | what this player has done on track `t`: `{ text, medal }`, or null. `i` and `parts` are the stretch picked and all of them |
| `plan(t)` | the outline, as `src/game/gt/plans.js` has it: `{ d, w, h, from, km or m, turns, drop }`, or null for a plain panel |
| `stretches(t)` | optional: a promise of `[{ name, from, to }]`, for a game that uses part of a track. The page grows a Stretch row |
| `last()` | optional: the track last played, when the garage keeps it. Without it the page keeps its own |
| `made` | optional: `{ wheels, line }` puts the card "Your maps and tracks" last. It opens the map picker on what players made, and is never locked |

- The card in `GATE_GAMES` says `tracks: '<game>'` and `ui.trackDoor` does the
  rest. A card that stands for one track of a game says `track: '<id>'` as well.
- Outlines come from the tracks themselves: `node scripts/gt-plans.js` for the
  circuits, `node scripts/track-plans.js` for the roads and the waves.
  Run it when a track is added or its line moves.
- A garage's Track row is `{ name: 'Track', value, turn, open }`. `turn` steps
  through the tracks, `open` is `env.pickTrack(game, ...)`: the same page over
  the garage, which wants a track back and nothing else.
- A locked track keeps its card. Its yellow button is `LOCKED_GO` and opens
  `offer`; the other ways to play are hidden. Only its picture is fetched.
- `npm run check:surfsolids` flies the plant at what is drawn at the eight big
  wave spots, through what looks open, and into the sea, a boat and a surfer. A
  `B.cyl`, a `B.ball` and a face are drawn and never solid: give each a
  `B.hidden` or a `cap` with `draw: false`.
- `node scripts/rounds-check.js --games=surfmotu,surfbank --who=1` goes from one
  track to another and says what of the last is still on the graphics card.
- `node scripts/minigames-check.js --only=tracks` presses all of it: the keys, a
  pad, a finger, a locked track, a code and a map a player made. Add the new
  game's card to the list at its top.
