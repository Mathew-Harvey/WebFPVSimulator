# One pattern for every mini game

The owner, 2026-12-22: "the uiux is consistent across all mini games". What a player learns in one game works in the next, on the web and on Steam. This is the pattern for the games a player rides, drives or surfs. Shared parts live in shared files, and a game uses them rather than drawing its own.

| Part | Shared file | What the game gives |
| --- | --- | --- |
| Card and first question | `src/ui/gatepages.js`, `src/ui/dogfightpages.js` | its words and its picture |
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

1. **First question.** Three choices, always in this order: play it yourself (the one picked when the page opens), play it with friends, film it from a quad.
2. **Set up page.** Red tag with the place, a title, rows turned with left and right, one yellow button with the verb on it, white buttons under it (Leave is the last, and `SetupSheet` puts it there), the controls at the foot for the hands this player has. The cursor starts on the yellow button, so Enter, A or a tap is away at once. It is shown on the way in and when the player asks for it, never between one go and the next.
3. **Results.** Red tag (place, and how it was set), the number that matters large with a mint slip beside it for a best or a win, up to four facts, the list with its tabs, the flag and Post, then the buttons, which are `resultActs` and never a game's own: the yellow one, then the white ones.
4. **Film.** The film page is the same page for every game.

## Words

| | Bikes | Surf | Drift | GT |
| --- | --- | --- | --- | --- |
| Yellow button, set up | Ride | Surf | Drive | Race |
| Yellow button, results | Ride again | Surf again | Drive again | Race again |

White buttons on the results, in this order: **Set up**, **Watch your film**, **Leaderboard**, **Leave**. Leaderboard is there when the game gives `resultActs` a `list`, or the shell gives `pageShell.list`. On the set up page: any other way to play (Practice), then **Film from a quad**, then **Leave**. The pause has **Resume**, **Start again**, **Set up** and **Leave** first, then what is set while playing, with **Film from a quad** and **Settings** last. The help row is **Help** with **Assisted** or **Manual** where there are two, and says what each does under it. Gears are **Gears**, **Automatic** or **Manual**.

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
| Film from a quad | get off and fly the camera | Spectate, Fly it |
| Leaderboard | the world's list and your own | Ranking, Board, Times |
| Your best beside you | the ghost | Ghost |

The places have their own names, and "the road" or "the wave" is right for the thing under the wheels or the board. A shout in the middle of a run is the game's own ("The drop!").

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

## With friends

- A room opened from a game's card has `game: 'drift'` whatever the game, and
  the board holds one round for all of them. A round is a race when the start
  says `kind: 'race'`, with `ms`, how long it may be at most: `roundOf` in
  `src/game/rideround.js` works it out from the map's `downhill` (`laps` and the
  length for a circuit, the heat for a break, the hill for the bikes). It ends
  when everybody in it is home, out or gone. Without `kind` it is a film take.
- A friend lands on the game's set up page, where Film from a quad is a button.
  A round counted in takes the page down by itself (`gate`).
- `stillOut(ride)` says whether this player has still to finish, and
  `reading(ride)` whether one of the game's pages is up. A game with a new state
  name says so there.
- A start over a race that is on is asked first. Whoever comes in during one is
  told about how long it has left.
- While this page is in a game, the room's banner stands on the room's own card
  at the top right, and only its headline shows over a page. The top middle is
  the game's.
