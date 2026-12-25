/*
 * ridecover.js: the Downhill maps' own loading screen. The owner, 2026-12-22:
 * "introduce a loading screen".
 *
 * It is the page's loading screen (./loading.js) in other clothes, not a
 * second one: the stages, the bar that only ever tells the truth and the way
 * out of a failure are all still that file's. What this adds is a full page
 * picture of the hill being built, what is being done to it in words, how to
 * ride it while there is time to read, and the bar as a slope with a rider
 * going down it.
 *
 * EVERYTHING THAT MOVES IS A TRANSFORM. Building a course is seconds of
 * solid work on the main thread, and only the compositor draws through that,
 * so the rider goes by the bar's own transition (Loading.follow), and the
 * wheels, the picture's drift and the speed lines are transform animations.
 *
 * Fetched only for somebody on the way into one of the games, with one
 * picture each, so nobody else pays for it: a pilot who picked the same place
 * to fly a quad in has the page's own screen (coverSide in src/main.js).
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY, without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

const COVERS = {
  dhridge: { name: 'Raijin Ridge', line: 'Off the ridge, over the canyon and through the pines' },
  dhsteps: { name: 'Sakamichi Steps', line: 'Down the stairs, over the roofs and out through the market' },
  dhstein: { name: 'Steinbock', line: 'Over the road, through the rock garden and into the noise' },
  dhedel: { name: 'Edelweiss Park', line: 'Big tables in the sun, then down into the dark wood' },
  dhrenard: { name: 'Mont Renard', line: 'Past the lake, over the gully and down to the roar' },
  dhours: { name: "Pic de l'Ours", line: 'Under the railway, down the white rock and off the roof' },
  dhhollow: { name: 'Timber Hollow', line: 'Over the road, down the ledges and hold on through the stones' },
  dhboreal: { name: 'Mont Boréal', line: 'Granite, a ski run and a very long way down' },
  dhkaiser: { name: 'Kaiserhang', line: 'Through the roots, under the cables and into the lights' },
  dhloup: { name: 'Plan du Loup', line: 'Steep, wet and full of roots. Stay off the brakes' },
  surf: {
    name: 'Ryujin Point', line: 'In off the rope, down the face and into the green room', tag: 'Big wave', look: 'is-surf',
  },
  surfcannon: { name: 'Cannon Reef', line: 'A beach full of people, and a barrel right in front of them', tag: 'Big wave', look: 'is-surf' },
  surfbank: { name: 'Hundred Mile Bank', line: 'No land, no crowd, nothing but the swell', tag: 'Big wave', look: 'is-surf' },
  surfforte: { name: 'Forte Grande', line: 'The tallest wave there is, under the old fort', tag: 'Big wave', look: 'is-surf' },
  surffog: { name: 'Foghorn Ledge', line: 'Cold water, a long way down, and rocks at the end', tag: 'Big wave', look: 'is-surf' },
  surfniho: { name: 'Niho Nui', line: 'Fast and blue, with the wind up its face', tag: 'Big wave', look: 'is-surf' },
  surfbanshee: { name: 'Banshee Head', line: 'A storm, a slab, and green fields to the edge', tag: 'Big wave', look: 'is-surf' },
  surfmotu: { name: 'Motu Mana', line: 'Glass, coral, and green mountains behind', tag: 'Big wave', look: 'is-surf' },
  surfstair: { name: 'Devil\u2019s Stair', line: 'The wave has stairs in it. Land them', tag: 'Big wave', look: 'is-surf' },
  gtring: { name: 'Ryusei Ring', line: 'Fourteen corners between the harbour and the mountain', tag: 'GT racing', car: 'gt' },
  gteifel: { name: 'Eifelwald', line: 'Twenty kilometres of forest and not one of them straight', tag: 'GT racing', car: 'gt' },
  gtparco: { name: 'Parco Veloce', line: 'Flat out under the old trees, then brake later than that', tag: 'GT racing', car: 'gt' },
  gtardennes: { name: 'Ardennes', line: 'Down the hill, through the dip and up over the blind crest', tag: 'GT racing', car: 'gt' },
  gteifelgp: { name: 'Eifelwald Short', line: 'Wheel to wheel from the hairpin to the last chicane', tag: 'GT racing', car: 'gt' },
  drhoshi: { name: 'Hoshizaka Drift Park', line: 'Off the drop sideways, and do not look at the wall', tag: 'Sideways', car: 'drift' },
  gtreiho: { name: 'Reiho Speedway', line: 'A mile flat out under the white mountain, and then the brakes', tag: 'GT racing', car: 'gt' },
  gtmount: { name: 'Mount Banksia', line: 'Up one side of the mountain, down the other, walls all the way', tag: 'GT racing', car: 'gt' },
  gtridge: { name: 'Golden Ridge', line: 'Over the blind crest and down the drop in the golden hills', tag: 'GT racing', car: 'gt' },
  gtnuit: { name: 'Grande Nuit', line: 'Lights on, flat through the pines, and the sun nearly gone', tag: 'GT racing', car: 'gt' },
  drkiri: { name: 'Kirigaoka Circuit', line: 'One long left, then throw it the other way', tag: 'Sideways', car: 'drift' },
  drtoge: { name: 'Yamagiri Pass', line: 'Five hairpins in the dark, one after the other', tag: 'Sideways', car: 'drift' },
  drfuta: { name: 'Futamine Circuit', line: 'Flat out across the plain, then hold the slide all the way round', tag: 'Sideways', car: 'drift' },
  drmomi: { name: 'Momijisawa Circuit', line: 'Down the straight, flick it in and dance back up the valley', tag: 'Sideways', car: 'drift' },
  drharbor: { name: 'Port Calista', line: 'City streets by the sea, and a wall on both sides of them', tag: 'Sideways', car: 'drift' },
  drclay: { name: 'Copper Hollow', line: 'Red hills and tall pines, down into the dip and up under the bridge', tag: 'Sideways', car: 'drift' },
  drbowl: { name: 'Palmera Speedway', line: 'Back bumper on the wall, all the way round the bank', tag: 'Sideways', car: 'drift' },
  drift: { name: 'Drift Matsuri', line: 'Flat out under the cherry trees', tag: 'Sideways', car: 'drift' },
  dock: { name: 'Kamome Wharf', line: 'Sideways between the containers at sundown', tag: 'Sideways', car: 'drift' },
  ekimae: { name: 'Ekimae Drift', line: 'City streets, walls both sides, no room to be shy', tag: 'Sideways', car: 'drift' },
};
export const hasCover = (id) => Boolean(COVERS[id]);

/*
 * THE TIPS. Whoever reads one has answered the first question already, so a
 * list is for a player on the way to the bars, the board or the wheel, and
 * FILM has the ones for a pilot on the way to film it. What a tip calls a key,
 * a button or a row has to be there: npm run check:tips reads every one of
 * them against the game's own keys and the words on its pages.
 */
const TIPS_KEYS = [
  'W pedals, S brakes, A and D steer. On a pad the triggers pedal and brake. On a radio it is all on the right stick.',
  'Hold Space on the way up a ramp and let go at the lip. A good pop buys you more air.',
  'The inside of a corner is shorter, and holding it throws you out faster.',
  'Tricks, drifts and tight corners in a row build flow. Each one is worth more than the last.',
  'Turn hard just before a lip and the back of the bike comes round in the air. That is a whip: have it straight again to land.',
  'Pull back with S on a big jump for a backflip. Q and E whip the bike. Land straight.',
  'Press Space again in the air and hold it: hands off the bars, or a foot off if the bike is sideways. Let go before you land.',
  'Tap the brake with the bars over and the back wheel comes round. Drifts, flips and whips all pay.',
  'Every trick you land gives you a push. The stylish line is the fast one.',
  'One rider, one hill, one clock. Every split is against the next medal, green when you are up on it.',
  'Brake before the corner and not in it. Look where you want to go and let it run.',
  'Land on the slope and not on the flat. The bike keeps its speed and so do you.',
  'V changes the camera. G puts your own best run on the track beside you.',
  'Rather film it? Pause and pick Film it.',
];
const TIPS_TOUCH = [
  'Drag on the left to steer. Hold Pedal to go and Brake before the corners.',
  'Hold Hop on the way up a ramp and let go at the lip. Brake in the air is a backflip.',
  'Press Hop again in the air and hold it: hands off the bars, or a foot off if the bike is sideways. Let go before you land.',
  'Turn hard just before a lip and the back of the bike comes round in the air. That is a whip: have it straight again to land.',
  'The inside of a corner is shorter, and holding it throws you out faster.',
  'Tricks, drifts and tight corners in a row build flow. Each one is worth more than the last.',
  'Every trick you land gives you a push. The stylish line is the fast one.',
  'Rather film it? Pause and pick Film it.',
];
const FILM_BIKE = [
  'Stay close, stay low, and hold the rider in the frame through the jump.',
  'One rider comes down at a time. Be at the gate before they drop in, and hold them in frame over a gap for the money shot.',
  'Want a go on the bike? Pause and pick Ride it yourself.',
];

const SURF_KEYS = [
  'Let go of the rope with W when the wave stands up. Early and you miss it, late and it takes you with it.',
  'Turn hard at the bottom and harder at the top. The closer to the lip, the more the judges give.',
  'The bar at the bottom is how near the curl is. The green part is where the power is.',
  'S slows you down. Out on the shoulder with a barrel coming, that is how you get inside it.',
  'In the barrel, W runs from the foam and S waits for it. Come out dry and the crowd goes off.',
  'Hold Space on the way up, let go at the lip, and it throws you. A and D spin the board.',
  'Down the face in a crouch and let go of Space at the bottom: that is a pump, and it is free speed.',
  'S in a turn off the top lets the tail slide. S in the air is a backflip.',
  'Hold Space again in the air for a hand on the board. Let go before you land.',
  'Go from one move straight into the next. While the flow bar is up, everything is worth more.',
  'Three waves a heat and your best two count, so the third one is for showing off.',
  'V changes the camera. See the barrel from your own eyes at least once.',
  'Rather film it? Pause and pick Film it.',
];
const SURF_TOUCH = [
  'Drag on the left to turn. Let go of the rope when the wave stands up.',
  'Turn hard at the bottom and harder at the top. The closer to the lip, the more the judges give.',
  'Slow down on the shoulder and the barrel comes to you.',
  'Hold Pop down the face and let go at the bottom to pump up some speed. Stall in the air is a backflip.',
  'Hold Pop on the way up and let go at the lip to fly. Hold it again up there for a hand on the board.',
  'Go from one move straight into the next. While the flow bar is up, everything is worth more.',
  'Rather film it? Pause and pick Film it.',
];
const FILM_SURF = [
  'Low and in front of them is the shot. Inside the barrel is the other one.',
  'Stay close and stay smooth, and keep the surfer in the middle of the picture.',
  'Want a go on the board? Pause and pick Surf it yourself.',
];
const TIPS_GT = [
  'W to go, S to brake, A and D to steer. On a pad it is the triggers and the stick, on a radio the right stick.',
  'The arrows on the road are the racing line. Green is go, amber is get ready, red is brake.',
  'Slow in, fast out. Brake while the car is straight and be back on the power early.',
  'Tuck in behind the car in front on a straight. The air is thinner there and you will catch it.',
  'All four wheels past the kerb is off the track. Three warnings and it costs you seconds.',
  'Four cars, four tempers. The Shiden turns in now. The Tengu forgives. Try them all.',
  'V changes the camera. Try the cockpit once you know the corners.',
  'Spun it? Press R and a marshal puts you back on the road.',
  'Practice on your own first. Your best lap drives round with you as a ghost.',
  'When the race is done, watch the film. The circuit has a camera at every corner.',
  'Rather film it? Pause and pick Film it.',
];
const TIPS_GT_TOUCH = [
  'Drag on the left to steer. Hold Go, and with Full help it brakes for the corners.',
  'The arrows on the road are the racing line. Green is go, amber is get ready, red is brake.',
  'Tuck in behind the car in front on a straight. The air is thinner there and you will catch it.',
  'When the race is done, watch the film. The circuit has a camera at every corner.',
];
const FILM_GT = [
  'Stay close and stay smooth, and keep the car in the middle of the picture.',
  'Cut across the inside of a corner and be waiting for them at the way out.',
  'Want a go in the car? Pause and pick Race it yourself.',
];

/* The roads with drift cars on them (src/game/drift/drive.js). */
const TIPS_CAR = [
  'Going in: off the gas, turn, and pull the hand brake. When the tail comes round, get back on the gas.',
  'Then steer the way you are sliding. The gas holds the slide, not the wheel.',
  'Too far round? Ease off the gas. Straightening up? Give it more.',
  'Nose by the posts inside the bend, tail over the pink paint outside it. That is the line the judges want.',
  'Swing it from one bend to the next without straightening up and the multiplier climbs.',
  'Tail close to a wall lifts the multiplier. Tail in the wall drops the lot.',
  'Chasing in a battle? Match their angle and stay on their door.',
  'V changes the camera. The film of your run is cut from all of them.',
  'The dark rubber on the road is where the good line goes. Follow it.',
  'Rather film it? Pause and pick Film it.',
];
const TIPS_CAR_TOUCH = [
  'Drag on the left to steer. Hold Gas on the right, and Hand to throw the tail out.',
  ...TIPS_CAR.slice(0, 7),
];
const FILM_CAR = [
  'Stay close and stay smooth, and keep the car in the middle of the picture.',
  'Both cars of a battle in one picture is the shot, door to door and full of smoke.',
  'Want a go in the car? Pause and pick Drive it yourself.',
];

/* Every list by game, for the screen and for the check: the player's with
 * keys, the player's on glass, and the filmer's. */
export const TIPS = {
  bike: [TIPS_KEYS, TIPS_TOUCH, FILM_BIKE],
  surf: [SURF_KEYS, SURF_TOUCH, FILM_SURF],
  gt: [TIPS_GT, TIPS_GT_TOUCH, FILM_GT],
  drift: [TIPS_CAR, TIPS_CAR_TOUCH, FILM_CAR],
};

const CSS = `
#loading.is-ride:not([hidden]) { display: block; }
#loading.is-ride { background: #1c2f4a; overflow: hidden; }
#loading.is-ride .loading-mark, #loading.is-ride .loading-powered { display: none; }
.rc-pic { position: absolute; inset: -4%; background-size: cover; background-position: 50% 40%; opacity: 0; transition: opacity .35s ease; animation: rc-drift 16s ease-out both; will-change: transform; }
.rc-pic.is-in { opacity: 1; }
@keyframes rc-drift { from { transform: scale(1.09) translate(1.4%, 1%); } to { transform: scale(1) translate(-.6%, -.8%); } }
.rc-dots { position: absolute; inset: 0; background: radial-gradient(circle, rgba(11,17,22,.55) 0 1.3px, transparent 1.9px) 0 0 / 7px 7px; -webkit-mask-image: linear-gradient(115deg, #000 0, transparent 46%); mask-image: linear-gradient(115deg, #000 0, transparent 46%); }
.rc-name { position: absolute; left: clamp(20px, 5vw, 84px); top: clamp(22px, 8vh, 92px); right: 20px; color: var(--cream); font-family: var(--ui-font); }
.rc-name i { display: inline-block; padding: 5px 14px 6px; background: #e2443c; border: 3px solid var(--ink-line); color: #fffaf0; font: italic 900 clamp(13px, 1.5vw, 20px)/1 var(--ui-font); letter-spacing: .16em; text-transform: uppercase; transform: skewX(-9deg); box-shadow: 4px 4px 0 var(--ink-line); }
.rc-name b { display: block; margin-top: 12px; font: italic 900 clamp(38px, 8.2vw, 124px)/.92 var(--ui-font); letter-spacing: -.02em; text-transform: uppercase; -webkit-text-stroke: clamp(6px, .9vw, 14px) var(--ink-line); paint-order: stroke fill; text-shadow: 7px 8px 0 rgba(11,17,22,.85); max-width: 9.5em; }
.rc-name span { display: inline-block; margin-top: 14px; padding: 4px 12px; background: var(--ink-line); font: italic 800 clamp(13px, 1.35vw, 19px)/1.3 var(--ui-font); transform: skewX(-6deg); }
#loading.is-ride .loading-panel { position: absolute; left: 0; right: 0; bottom: 0; width: auto; margin: 0; padding: clamp(52px, 9vh, 92px) clamp(20px, 5vw, 84px) clamp(18px, 3.4vh, 38px); align-items: stretch; }
#loading.is-ride .loading-panel::before { transform: none; border: 0; box-shadow: none; clip-path: polygon(0 0, 100% clamp(24px, 5.4vh, 58px), 100% 100%, 0 100%); }
#loading.is-ride .loading-panel::after { content: ""; position: absolute; z-index: -1; left: 0; right: 0; top: 0; height: clamp(24px, 5.4vh, 58px); background: var(--ink-line); clip-path: polygon(0 0, 100% calc(100% - 1px), 100% 100%, 0 7px); }
.rc-hill { position: relative; transform: rotate(1.5deg); transform-origin: 0 0; margin: 0 0 clamp(22px, 4.6vh, 46px); }
#loading.is-ride .loading-track { width: 100%; height: 16px; margin: 0; background: #d9c7a0; }
#loading.is-ride .loading-fill { background: radial-gradient(circle, rgba(11,17,22,.3) 0 1px, transparent 1.6px) 0 0 / 5px 5px, #ef7d3c; }
.rc-go { position: absolute; left: 0; right: 0; bottom: 13px; height: 0; will-change: transform; }
.rc-bike { position: absolute; left: -52px; bottom: 0; width: 104px; height: 88px; }
.rc-bob { position: absolute; inset: 0; animation: rc-bob .34s ease-in-out infinite alternate; will-change: transform; }
@keyframes rc-bob { from { transform: translateY(0); } to { transform: translateY(-2.5px) rotate(-1.2deg); } }
.rc-bike svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.rc-bike.is-gt { left: -84px; width: 168px; height: 60px; } .is-gt .rc-w { z-index: 1; width: 31px; height: 31px; border-width: 6px; animation-duration: .24s; background: conic-gradient(#ffc83d 0 6%, #2a2733 6% 20%, #ffc83d 20% 26%, #2a2733 26% 40%, #ffc83d 40% 46%, #2a2733 46% 60%, #ffc83d 60% 66%, #2a2733 66% 80%, #ffc83d 80% 86%, #2a2733 86%); } .is-gt .rc-w.a { left: 22px; } .is-gt .rc-w.b { right: 22px; } .is-gt .rc-dust { right: 150px; } .is-gt .rc-bob { animation-duration: .13s; }
.rc-w { position: absolute; bottom: 0; width: 34px; height: 34px; box-sizing: border-box; border: 5px solid #15151b; border-radius: 50%; background: conic-gradient(#15151b 0 3%, #e9e2d0 3% 25%, #15151b 25% 28%, #e9e2d0 28% 50%, #15151b 50% 53%, #e9e2d0 53% 75%, #15151b 75% 78%, #e9e2d0 78%); animation: rc-roll .42s linear infinite; will-change: transform; }
.rc-w.a { left: 6px; } .rc-w.b { right: 2px; }
@keyframes rc-roll { to { transform: rotate(360deg); } }
/* The car stands on its own wheels, and what comes off them is smoke. */
.rc-bike.is-drift { left: -75px; width: 150px; height: 62px; } .is-drift .rc-w { width: 30px; height: 30px; z-index: 1; } .is-drift .rc-w.a { left: 18px; } .is-drift .rc-w.b { right: 23px; }
.is-drift .rc-dust { right: 118px; } .is-drift .rc-dust u { width: 26px; height: 26px; background: #f3ede2; }
.rc-dust { position: absolute; right: 96px; bottom: 2px; width: 70px; height: 26px; }
.rc-dust u { position: absolute; bottom: 0; right: 0; width: 18px; height: 18px; border-radius: 50%; background: #ecd9b0; border: 3px solid var(--ink-line); animation: rc-puff .7s linear infinite; will-change: transform, opacity; }
.rc-dust u:nth-child(2) { animation-delay: -.23s; } .rc-dust u:nth-child(3) { animation-delay: -.46s; }
@keyframes rc-puff { from { transform: translate(0, 2px) scale(.35); opacity: 1; } to { transform: translate(-58px, -9px) scale(1.1); opacity: 0; } }
#loading.is-ride .loading-stage { margin: 0; text-align: left; font-size: clamp(19px, 2.3vw, 32px); order: 1; }
#loading.is-ride .rc-hill { order: 0; }
#loading.is-ride .loading-joke { order: 2; margin: 8px 0 0; padding: 0; min-height: 2.9em; max-width: 46em; border: 0; background: none; text-align: left; font-size: clamp(14px, 1.3vw, 19px); }
#loading.is-ride .loading-joke::before, #loading.is-ride .loading-joke::after { display: none; }
#loading.is-ride .loading-meta { position: absolute; right: clamp(20px, 5vw, 84px); bottom: clamp(18px, 3.4vh, 38px); margin: 0; }
/* on a phone the step of how many goes on a line of its own under the tip,
 * which on two lines ran into it in the corner */
@media (max-width: 820px) { #loading.is-ride .loading-meta { position: static; order: 3; justify-content: flex-end; min-height: 1.2em; margin: 4px 0 0; } }
#loading.is-surf { background: #14507c; }
#loading.is-surf .rc-name i { background: #f1b53a; color: var(--ink-line); }
#loading.is-surf .loading-fill { background: radial-gradient(circle, rgba(11,17,22,.25) 0 1px, transparent 1.6px) 0 0 / 5px 5px, linear-gradient(90deg, #1f6fb0, #2bc3a4); }
#loading.is-surf .rc-dust u { background: #fff3dc; }
#loading.is-surf .rc-dust { right: 84px; }
#loading.is-surf .rc-bob { animation-duration: .8s; }
@media (max-height: 480px) { .rc-name b { font-size: 44px; } .rc-name span { display: none; } .rc-name { top: 14px; } #loading.is-ride .loading-panel { padding-top: 46px; padding-bottom: 12px; } }
@media (prefers-reduced-motion: reduce) { .rc-pic, .rc-bob, .rc-w, .rc-dust u { animation: none; } .rc-dust { display: none; } }
`;

/* The rider, side on, going right: a bike of a few strokes under somebody
 * low over the bars. */
const BIKE = `<svg viewBox="0 0 104 88" fill="none" stroke-linecap="round" stroke-linejoin="round">
<g stroke="#0b1116" stroke-width="9"><path d="M23 71 44 52 78 48 52 70 23 71M44 52 52 70M78 48 85 71M74 38 80 51"/><path d="M40 47 52 66 M40 47 60 27 M60 27 77 39"/></g>
<path d="M23 71 44 52 78 48 52 70 23 71M44 52 52 70" stroke="#f0b62c" stroke-width="4.5"/>
<path d="M79 47 85 71" stroke="#c9ccd6" stroke-width="4.5"/>
<path d="M74 38 79 48" stroke="#2a2a34" stroke-width="4"/>
<path d="M40 46 57 55 53 69" stroke="#0b1116" stroke-width="12"/><path d="M40 46 57 55 53 69" stroke="#27407c" stroke-width="7"/>
<path d="M49 71h12" stroke="#0b1116" stroke-width="6"/>
<path d="M39 46C40 33 50 24 63 25" stroke="#0b1116" stroke-width="18"/><path d="M39 46C40 33 50 24 63 25" stroke="#f29db4" stroke-width="12.5"/>
<path d="M61 27 64 40 76 38" stroke="#0b1116" stroke-width="10"/><path d="M61 27 64 40 76 38" stroke="#fbf6e8" stroke-width="5.5"/>
<path d="M63 16a12 12 0 0 1 23-4l4 1-3 5 1 8-9 3-9-2z" fill="#7fe0b8" stroke="#0b1116" stroke-width="4"/>
<path d="M75 14h11v7H76z" fill="#20222c" stroke="#0b1116" stroke-width="2"/><path d="M80 7 95 9" stroke="#0b1116" stroke-width="5"/></svg>`;

/* The surfer, side on, going right, crouched with the arms out. */
const BOARD = `<svg viewBox="0 0 104 88" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M4 76C30 84 74 84 101 70 78 71 30 71 4 76Z" fill="#ffc53d" stroke="#0b1116" stroke-width="4"/>
<path d="M22 79 17 87" stroke="#0b1116" stroke-width="5"/><path d="M40 75.500 72 75" stroke="#e8432e" stroke-width="3"/>
<g stroke="#0b1116" stroke-width="13"><path d="M34 72 31 56 46 49"/><path d="M68 71 66 55 49 48"/></g>
<g stroke="#e04a30" stroke-width="8"><path d="M34 71 31 56 46 49"/><path d="M68 70 66 55 49 48"/></g>
<path d="M47 48C48 39 53 33 60 29" stroke="#0b1116" stroke-width="19"/><path d="M47 48C48 39 53 33 60 29" stroke="#fff0d2" stroke-width="13"/>
<g stroke="#0b1116" stroke-width="10"><path d="M57 32 40 30 27 36"/><path d="M60 32 76 34 88 26"/></g>
<g stroke="#e04a30" stroke-width="5.5"><path d="M57 32 40 30 27 36"/><path d="M60 32 76 34 88 26"/></g>
<circle cx="68" cy="17" r="8.5" fill="#f0b98c" stroke="#0b1116" stroke-width="4"/>
<path d="M75 10C66 2 55 6 49 14 54 13 57 16 60 22 63 17 68 13 75 10Z" fill="#ffe08a" stroke="#0b1116" stroke-width="3.5"/></svg>`;
/* A race car, side on, going right. */
const GTCAR = `<svg viewBox="0 0 168 60" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M8 17H30M16 17 20 30" stroke="#0b1116" stroke-width="7"/><path d="M8 17H30" stroke="#27407c" stroke-width="3"/>
<path d="M9 44C8 33 13 28 26 27L52 25C60 15 72 10 88 10 101 10 110 17 119 26 138 28 152 32 160 41L161 47 9 48Z" fill="#ffc83d" stroke="#0b1116" stroke-width="5"/>
<path d="M60 25C66 18 76 15 88 15V26ZM93 15C101 16 107 20 112 27L93 26Z" fill="#26324f" stroke="#0b1116" stroke-width="3"/>
<path d="M12 38 58 33 76 39 159 41" stroke="#27407c" stroke-width="5"/><circle cx="86" cy="35" r="8" fill="#fffaf0" stroke="#0b1116" stroke-width="2.5"/><path d="M83 32h6l-3 7" stroke="#0b1116" stroke-width="2.5"/>
<path d="M147 34 157 39" stroke="#fffaf0" stroke-width="4"/><path d="M10 34 12 40" stroke="#e2443c" stroke-width="4"/>
<path d="M20 48a18 18 0 0 1 36 0M112 48a18 18 0 0 1 36 0" fill="#15151b" stroke="#0b1116" stroke-width="3"/></svg>`;
/* And a drift car, side on, nose down and on full lock. */
const CAR = `<svg viewBox="0 0 150 62" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M9 40 11 26 34 22 53 9 88 9 106 23 133 28 141 34 141 46 9 47Z" fill="#fbf6e8" stroke="#0b1116" stroke-width="5"/>
<path d="M10 36 40 33 74 36 141 37 141 46 9 47Z" fill="#ec6d97"/>
<path d="M42 22 55 13 69 13 69 23ZM75 13 87 13 99 23 75 23Z" fill="#35405e" stroke="#0b1116" stroke-width="3"/>
<path d="M4 17 24 17M12 17 13 25M20 17 21 24" stroke="#0b1116" stroke-width="5"/>
<path d="M72 13 71 45" stroke="#0b1116" stroke-width="2.5"/>
<path d="M131 31 139 33" stroke="#ffd25e" stroke-width="5"/><path d="M10 30 10 34" stroke="#ff4d3f" stroke-width="5"/>
<path d="M17 47a17 17 0 0 1 33 0ZM96 47a17 17 0 0 1 33 0Z" fill="#0b1116"/>
<path d="M9 47 141 47" stroke="#0b1116" stroke-width="5"/></svg>`;

/* Whether this player's keys are not the ones the lines were written with
 * (src/input/rig.js keeps them): then the lines that name a key are left out.
 * Read straight off the shelf, because this screen is up before the game that
 * could be asked. */
function moved(c) {
  try {
    const k = JSON.parse(localStorage.getItem(c.look ? 'fpv.surf.v1' : (c.car ? 'fpv.drive.v1' : 'fpv.ride.v1')) || 'null');
    return Boolean(k && k.keys && k.keys.binds && Object.keys(k.keys.binds).length);
  } catch (e) {
    return false;
  }
}

/*
 * Dress `loading` for map `id`, until its next run or a failure. `film` is a
 * pilot on the way to film the game and not to play it. `base` is where
 * assets/ is.
 */
export function dressLoading(loading, id, film = false, base = '') {
  const c = COVERS[id];
  const { root } = loading;
  if (!c || !root || root.classList.contains('is-ride')) {
    return;
  }
  const make = (tag, cls, html) => {
    const e = document.createElement(tag);
    e.className = cls;
    e.setAttribute('aria-hidden', 'true');
    if (html) {
      e.innerHTML = html;
    }
    return e;
  };
  const style = document.createElement('style');
  style.textContent = CSS;
  const pic = make('div', 'rc-pic');
  const src = `${base}assets/cover/${id}.jpg`;
  const img = new Image();
  img.onload = () => {
    pic.style.backgroundImage = `url("${src}")`;
    pic.classList.add('is-in');
  };
  img.src = src;
  const name = make('div', 'rc-name');
  const tag = document.createElement('i');
  tag.textContent = c.tag || 'Downhill';
  const big = document.createElement('b');
  big.textContent = c.name;
  const line = document.createElement('span');
  line.textContent = c.line;
  name.append(tag, big, line);
  root.prepend(style, pic, make('div', 'rc-dots'), name);

  const track = root.querySelector('.loading-track');
  const was = track.nextSibling;
  const home = track.parentNode;
  const hill = document.createElement('div');
  hill.className = 'rc-hill';
  home.insertBefore(hill, track);
  const drawn = c.look ? BOARD : c.car === 'gt' ? GTCAR : (c.car ? CAR : BIKE);
  const go = make('div', 'rc-go', `<div class="rc-bike${c.car ? ` is-car is-${c.car}` : ''}"><div class="rc-dust"><u></u><u></u><u></u></div>${c.look ? '' : '<div class="rc-w a"></div><div class="rc-w b"></div>'}<div class="rc-bob">${drawn}</div></div>`);
  hill.append(track, go);
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const lines = TIPS[c.look ? 'surf' : c.car || 'bike'][film ? 2 : (coarse ? 1 : 0)];
  loading.lines = moved(c) ? lines.filter((t) => !/\b[B-Z]\b|\bSpace\b/.test(t)) : lines;
  loading.follow(go);
  root.classList.add('is-ride');
  if (c.look) {
    root.classList.add(c.look);
  }
  loading.undress = () => {
    root.classList.remove('is-ride', 'is-surf');
    home.insertBefore(track, was);
    hill.remove();
    name.remove();
    pic.remove();
    root.querySelector('.rc-dots').remove();
    style.remove();
    loading.lines = null;
    loading.follow(null);
  };
}
