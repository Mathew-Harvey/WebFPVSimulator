/*
 * demos.js: the "Show me" pictures on a lesson's briefing.
 *
 * A pilot who cannot tell from a line of words what a half flip or a
 * threaded pair of trees is can open a small drawing that does it once,
 * over and over, with no sound and no words in the picture. The drawings
 * are SVG with SMIL animation, built when the pilot presses Show me and
 * thrown away when they press it again or leave the page. Nothing here is
 * loaded, built or run until then, and none of it reaches the flying
 * display, the input path or the physics, so it costs the flight nothing.
 *
 * One picture per KIND of thing, not per lesson: lessons name a kind in
 * DEMO_OF below. The words under a picture are plain English strings, put
 * into the pilot's language by the same page watcher as every other line of
 * the briefing (src/i18n/i18n.js).
 *
 * This file is part of WebFPV.
 *
 * WebFPV is free software: you can redistribute it and/or modify it under
 * the terms of the GNU General Public License as published by the Free
 * Software Foundation, either version 3 of the License, or (at your option)
 * any later version.
 *
 * WebFPV is distributed in the hope that it will be useful, but WITHOUT ANY
 * WARRANTY, without even the implied warranty of MERCHANTABILITY or FITNESS
 * FOR A PARTICULAR PURPOSE. See the GNU General Public License for more
 * details.
 *
 * You should have received a copy of the GNU General Public License along
 * with WebFPV. If not, see <https://www.gnu.org/licenses/>.
 */

const INK = '#0b1116';
const AMBER = '#ffd45c';
const SAKURA = '#ff9fc4';
const MINT = '#7dffb4';
const SKY = '#dff0ff';
const WALL = '#9db3c8';
const LEAF = '#5fae6b';

/* Which picture a lesson shows. 'mode' is the Angle against Acro one. */
export const DEMO_OF = Object.freeze({
  '1-1': 'mode',
  '3-1': 'mode',
  '5-1': 'flip',
  '5-2': 'roll',
  '5-3': 'backflip',
  '5-4': 'rolls',
  '5-5': 'double',
  '6-1': 'knife',
  '6-2': 'inverted',
  '6-3': 'segroll',
  '6-4': 'segflip',
  '6-5': 'rewind',
  'px-1': 'skim',
  'px-3': 'thread',
  'px-4': 'under',
});

/*
 * The turning ones. `angle` is the quad's turn through the loop, `at` the
 * fraction of the loop each value is reached, `view` which way we look at
 * it: 'side' sees the nose and a flip, 'rear' sees a roll. A repeated angle
 * is a stop, which is the point of half the lessons here.
 */
const TURNS = Object.freeze({
  flip: { view: 'side', angle: [0, 360, 360], at: [0, 0.7, 1], dur: 3.2 },
  backflip: { view: 'side', angle: [0, -360, -360], at: [0, 0.7, 1], dur: 3.2 },
  roll: { view: 'rear', angle: [0, 360, 360], at: [0, 0.7, 1], dur: 3.2 },
  rolls: { view: 'rear', angle: [0, -360, -360, 0, 0], at: [0, 0.35, 0.5, 0.85, 1], dur: 6 },
  double: { view: 'side', angle: [0, 720, 720], at: [0, 0.75, 1], dur: 4 },
  knife: { view: 'rear', angle: [0, 90, 90, 0, 0], at: [0, 0.22, 0.55, 0.77, 1], dur: 4.4 },
  inverted: { view: 'rear', angle: [0, 180, 180, 0, 0], at: [0, 0.22, 0.58, 0.8, 1], dur: 4.6 },
  segroll: { view: 'rear', angle: [0, 180, 180, 360, 360], at: [0, 0.22, 0.5, 0.72, 1], dur: 5 },
  segflip: { view: 'side', angle: [0, 180, 180, 360, 360], at: [0, 0.22, 0.5, 0.72, 1], dur: 5 },
  rewind: { view: 'rear', angle: [0, 180, 180, 0, 0], at: [0, 0.22, 0.5, 0.72, 1], dur: 5 },
});

/* The words under each picture. Short, and the same as the lesson says. */
const CAPTION = Object.freeze({
  flip: 'A flip: the nose goes over and all the way round, back to level.',
  backflip: 'A back flip: the nose goes up and over, all the way round.',
  roll: 'A roll: one full turn sideways, back to level.',
  rolls: 'A roll each way: one full turn to the left, then one to the right.',
  double: 'A double: two full turns without stopping.',
  knife: 'Knife edge: a quarter turn onto its side, hold it, then back to level.',
  inverted: 'Upside down: half a roll, so the top of the quad faces the ground. Hold it, then roll back.',
  segroll: 'A roll in two halves: half a roll, stop upside down, then the other half the same way.',
  segflip: 'A flip in two halves: half a flip, stop upside down, then the other half the same way.',
  rewind: 'An invert rewind: half a roll, stop upside down, then half a roll back the way you came.',
  thread: 'Between two trees: fly through the gap level, without touching either one.',
  skim: 'A skim: fly along a wall, close and steady, without touching it.',
  under: 'Under: fly below a bridge or a walkway, level, without touching it.',
  mode: 'Angle levels the quad when you let go of the stick. Acro keeps the angle you left it at.',
});

/* Whether this lesson has a picture, and which. */
export function demoKindOf(lessonId) {
  return DEMO_OF[lessonId] || null;
}

export function demoCaption(kind) {
  return CAPTION[kind] || '';
}

const ARMS = `<line x1="-22" y1="0" x2="-30" y2="-9" stroke="${INK}" stroke-width="3"/><line x1="22" y1="0" x2="30" y2="-9" stroke="${INK}" stroke-width="3"/>`;

/* The quad as seen from the side or behind, drawn about its own centre.
 * The amber canopy is the TOP, so upside down reads at a glance, and the
 * pink wedge on a side view is the nose. */
function quadBody(view) {
  const nose = view === 'side'
    ? `<polygon points="22,-6 34,0 22,6" fill="${SAKURA}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`
    : '';
  return `${ARMS}
    <ellipse cx="-30" cy="-11" rx="13" ry="3" fill="${INK}" opacity="0.55"/>
    <ellipse cx="30" cy="-11" rx="13" ry="3" fill="${INK}" opacity="0.55"/>
    <rect x="-22" y="-6" width="44" height="12" rx="3" fill="${MINT}" stroke="${INK}" stroke-width="3"/>
    <rect x="-9" y="-13" width="18" height="8" rx="2" fill="${AMBER}" stroke="${INK}" stroke-width="3"/>${nose}`;
}

/* Values for an animateTransform that turns about the point cx, cy. */
function spinValues(angles, cx, cy) {
  return angles.map((a) => `${a} ${cx} ${cy}`).join(';');
}

function spinner(spec, cx, cy) {
  return `<g transform="translate(${cx} ${cy}) scale(1.7)"><g>
    <animateTransform attributeName="transform" type="rotate" calcMode="linear"
      values="${spinValues(spec.angle, 0, 0)}" keyTimes="${spec.at.join(';')}"
      dur="${spec.dur}s" repeatCount="indefinite"/>
    ${quadBody(spec.view)}
  </g></g>`;
}

const FRAME = (inner, w = 320, h = 180) => `<svg class="cr-demo-svg" viewBox="0 0 ${w} ${h}" role="img" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
  <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="10" fill="${SKY}" stroke="${INK}" stroke-width="4"/>${inner}</svg>`;

/* A turn, with the ground line under so "upside down" has a below. */
function turnPicture(spec) {
  return FRAME(`<line x1="20" y1="150" x2="300" y2="150" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    ${spinner(spec, 160, 84)}`);
}

/* Top down quad: body, four props, a pink nose. Moves along a path. */
function topQuad() {
  return `<g>
    <circle cx="-9" cy="-9" r="6" fill="${INK}" opacity="0.5"/><circle cx="9" cy="-9" r="6" fill="${INK}" opacity="0.5"/>
    <circle cx="-9" cy="9" r="6" fill="${INK}" opacity="0.5"/><circle cx="9" cy="9" r="6" fill="${INK}" opacity="0.5"/>
    <rect x="-12" y="-5" width="24" height="10" rx="3" fill="${MINT}" stroke="${INK}" stroke-width="3"/>
    <polygon points="12,-4 20,0 12,4" fill="${SAKURA}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  </g>`;
}

function movePath(d, dur) {
  return `<animateMotion path="${d}" dur="${dur}s" repeatCount="indefinite" calcMode="linear"/>`;
}

function threadPicture() {
  const tree = (cy) => `<circle cx="160" cy="${cy}" r="22" fill="${LEAF}" stroke="${INK}" stroke-width="4"/>
    <circle cx="160" cy="${cy}" r="7" fill="#7a5632" stroke="${INK}" stroke-width="3"/>`;
  return FRAME(`${tree(46)}${tree(134)}
    <path d="M20 90 L300 90" stroke="${INK}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round" opacity="0.5"/>
    <g>${movePath('M24 90 L296 90', 4)}<g transform="scale(1.5)">${topQuad()}</g></g>`);
}

function skimPicture() {
  return FRAME(`<rect x="12" y="116" width="296" height="36" rx="4" fill="${WALL}" stroke="${INK}" stroke-width="4"/>
    <path d="M20 100 L300 100" stroke="${INK}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round" opacity="0.5"/>
    <g>${movePath('M24 94 L296 94', 4)}<g transform="scale(1.5)">${topQuad()}</g></g>`);
}

function underPicture() {
  return FRAME(`<rect x="40" y="40" width="14" height="110" fill="${WALL}" stroke="${INK}" stroke-width="4"/>
    <rect x="266" y="40" width="14" height="110" fill="${WALL}" stroke="${INK}" stroke-width="4"/>
    <rect x="30" y="34" width="260" height="22" rx="4" fill="${WALL}" stroke="${INK}" stroke-width="4"/>
    <line x1="14" y1="150" x2="306" y2="150" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <g>${movePath('M20 108 L300 108', 4)}<g transform="scale(1.1)">${quadBody('side')}</g></g>`);
}

/* Angle against Acro, side by side: the stick is pushed, then let go. In
 * Angle the quad comes back level, in Acro it stays where it was. */
function modePicture() {
  const half = (cx, back) => {
    const tilt = back ? '0;22;22;0;0' : '0;22;22;22;22;0';
    const at = back ? '0;0.2;0.45;0.62;1' : '0;0.2;0.45;0.5;0.92;1';
    const knob = `0 0;0 -12;0 -12;0 0;0 0`;
    return `<g transform="translate(${cx} 0)">
      <g transform="translate(0 74) scale(1.25)"><g>
        <animateTransform attributeName="transform" type="rotate" calcMode="linear"
          values="${tilt.split(';').map((a) => `${a} 0 0`).join(';')}" keyTimes="${at}" dur="4.5s" repeatCount="indefinite"/>
        ${quadBody('side')}
      </g></g>
      <circle cx="0" cy="140" r="17" fill="#ffffff" stroke="${INK}" stroke-width="3.5"/>
      <circle cx="0" cy="140" r="8" fill="${AMBER}" stroke="${INK}" stroke-width="3">
        <animateTransform attributeName="transform" type="translate" calcMode="linear"
          values="${knob}" keyTimes="0;0.2;0.45;0.5;1" dur="4.5s" repeatCount="indefinite"/>
      </circle></g>`;
  };
  return FRAME(`${half(80, true)}${half(240, false)}
    <line x1="160" y1="14" x2="160" y2="166" stroke="${INK}" stroke-width="3" stroke-dasharray="4 7" opacity="0.4"/>`);
}

/* The drawing for a kind, as SVG markup. */
export function demoSvg(kind) {
  if (TURNS[kind]) {
    return turnPicture(TURNS[kind]);
  }
  switch (kind) {
    case 'thread': return threadPicture();
    case 'skim': return skimPicture();
    case 'under': return underPicture();
    case 'mode': return modePicture();
    default: return '';
  }
}
