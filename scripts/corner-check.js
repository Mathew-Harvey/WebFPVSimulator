/*
 * corner-check.js: the pilots' corner behind a five inch track's start pads stands clear of the lap, in plain Node,
 * in well under a second. The corner is drawn and made solid by src/render/scene.js `pilotsCorner`; where it stands
 * is src/game/pilotscorner.js, which is what this reads. bug-10188c67, 2026-12-01: "Pits literally in the way of the
 * start/finish gate", on the Drone Nationals 2026 qualifier.
 *
 *   1. rule       the rule on courses made up here, so it does not depend on any track staying as it is: a lap that
 *                 closes along the pads' axis slides the corner along the start line; a line just behind the pads
 *                 steps it back; a flag on the owner's place moves it off the flag; a start with the line all round
 *                 it gets no corner; a clear start keeps the owner's place to the bit; no first station still works;
 *                 the answer is the same twice and the course is not touched
 *   2. slots      the places tried start at the owner's, are each tried once, and stay within the reach stated
 *   3. report     the qualifier as the builder ships it (src/trackbuilder/presets5.js): the line runs through the
 *                 corner at the owner's place, and wherever the corner is put, if anywhere, it is clear
 *   4. fixture    tests/fixtures/course-reference.json, verify's own copy of the 2022 AU Nationals: the same fault at
 *                 the owner's place, and here the corner moves rather than goes
 *   5. presets    every five inch preset: put clear or left out, and the six chapter tracks, which were drawn with
 *                 the corner in mind, keep the owner's place exactly
 *   6. scene      src/render/scene.js asks this module where, draws nothing when the answer is nowhere, and has no
 *                 sizes of its own, because a check of a module the scene does not use proves nothing
 *
 * "Clear" is the module's own test, slotClearance and slotIsClear: what is solid of the corner keeps LINE_CLEAR from
 * every point of the racing line and ELEMENT_CLEAR from the edge of everything else the track builds. Sections 3 and
 * 4 fail on main before the fix, where the corner always stood at the owner's place.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { courseFromDocument } from '../src/game/trackdoc.js';
import { FIVE_INCH_PRESETS } from '../src/trackbuilder/presets5.js';
import {
  CORNER, DEEPER, ELEMENT_CLEAR, LINE_CLEAR, SLIDE_MAX, SLOTS,
  cornerFrame, cornerPlace, netWidth, slotClearance, slotIsClear,
} from '../src/game/pilotscorner.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

let fails = 0;
function check(name, ok, extra) {
  if (ok) {
    console.log(`  pass  ${name}${extra === undefined ? '' : `  ${extra}`}`);
    return;
  }
  fails += 1;
  console.log(`  FAIL  ${name}${extra === undefined ? '' : `  ${extra}`}`);
}

const HOME = { deeper: 0, across: 0 };
const fmt = (c) => `line ${c.line.toFixed(2)} m, nearest piece ${c.piece.toFixed(2)} m${c.pieceType ? ` (${c.pieceType})` : ''}`;
const where = (p) => (p ? `deeper ${p.deeper} across ${p.across}` : 'nowhere');

/* Put or left out, and if put, clear by the module's own test. */
function putClearOrNot(course, s) {
  const place = cornerPlace(course, s);
  if (!place) {
    return { ok: true, place, detail: 'left out' };
  }
  const c = slotClearance(course, s, place);
  return { ok: slotIsClear(c) && c.line >= LINE_CLEAR && c.piece >= ELEMENT_CLEAR, place, detail: `${where(place)}, ${fmt(c)}` };
}

/*
 * A course made up in the scene's frame, holding only what cornerPlace reads. Four pads at 1.5 m facing +z toward a
 * first station 4 m ahead, so behind is -z and across, to the pilots' right, is -x.
 */
function madeUp({ line = [], pieces = [], first = true } = {}) {
  const pads = { kind: 'start', type: 'startPads', x: 0, z: 0, yaw: 0, baseY: 0, dims: { pads: 4, spacing: 1.5, padSize: 0.6 } };
  return {
    stations: first ? [{ x: 0, z: 4, yaw: 0 }] : [],
    structures: [pads, ...pieces],
    line,
    pads,
  };
}
/* A straight run of line points from a to b, every 0.25 m, at gate height. */
function run(a, b) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25));
  const out = [];
  for (let i = 0; i <= n; i += 1) {
    out.push({ x: a.x + ((b.x - a.x) * i) / n, y: 0.85, z: a.z + ((b.z - a.z) * i) / n });
  }
  return out;
}
/* The line well ahead of the pads, the lap's own business, so the corner has nothing to keep off but what a case
 * adds. */
const AHEAD = run({ x: -20, z: 12 }, { x: 20, z: 12 });

console.log('\n1. rule');
{
  /* The report's shape: the lap closes from a last gate 15 m behind the pads straight up their axis to the first. */
  const c = madeUp({ line: [...AHEAD, ...run({ x: 0, z: -15 }, { x: 0, z: 4 })] });
  const home = slotClearance(c, c.pads, HOME);
  check('a lap that closes along the pads\' axis runs through the corner at the owner\'s place', home.line === 0, fmt(home));
  const p = cornerPlace(c, c.pads);
  const need = Math.ceil(netWidth(c.pads) / 2 + CORNER.netH / 2 + LINE_CLEAR);
  check('and it slides along the start line, no further than it has to and no deeper',
    p && p.deeper === 0 && Math.abs(p.across) === need, `${where(p)}, needed ${need}`);
  check('to a place clear of the line', p && slotIsClear(slotClearance(c, c.pads, p)), p && fmt(slotClearance(c, c.pads, p)));
}
{
  /* A line just behind the pads and along them, as wide as the field: sliding cannot get off it, stepping back can. */
  const c = madeUp({ line: [...AHEAD, ...run({ x: -30, z: -0.5 }, { x: 30, z: -0.5 })] });
  const p = cornerPlace(c, c.pads);
  check('a line along the pads just behind them steps the corner back instead', p && p.deeper > 0 && p.across === 0,
    where(p));
  check('and the net\'s solid is then LINE_CLEAR behind that line', p && slotClearance(c, c.pads, p).line >= LINE_CLEAR,
    p && fmt(slotClearance(c, c.pads, p)));
}
{
  /* A flag standing where the shade would go, the line nowhere near. */
  const flag = { kind: 'marker', type: 'flag', x: 0, z: -CORNER.back, dims: { height: 2.5, poleRadius: 0.025, clearance: 1.5 } };
  const c = madeUp({ line: AHEAD, pieces: [flag] });
  const home = slotClearance(c, c.pads, HOME);
  check('a flag on the owner\'s place is in the way there', home.piece < ELEMENT_CLEAR, fmt(home));
  const p = cornerPlace(c, c.pads);
  check('and the corner moves off it', p && (p.deeper || p.across) && slotClearance(c, c.pads, p).piece >= ELEMENT_CLEAR,
    p && `${where(p)}, ${fmt(slotClearance(c, c.pads, p))}`);
}
{
  /* A waypoint is a pin in the line and is not built: it does not move the corner. */
  const pin = { kind: 'marker', type: 'waypoint', x: 0, z: -CORNER.back, dims: { height: 1.6, poleRadius: 0.02, clearance: 0 } };
  const c = madeUp({ line: AHEAD, pieces: [pin] });
  const p = cornerPlace(c, c.pads);
  check('a waypoint where the shade would go does not move it', p && p.deeper === 0 && p.across === 0, where(p));
}
{
  /* The line everywhere behind and beside the start, a metre off the pads: nowhere in reach is clear. */
  const line = [...AHEAD];
  for (let b = 1; b <= 22; b += 0.5) {
    line.push(...run({ x: -22, z: -b }, { x: 22, z: -b }));
  }
  const c = madeUp({ line });
  check('a start with the line all round it gets no corner at all', cornerPlace(c, c.pads) === null,
    where(cornerPlace(c, c.pads)));
}
{
  const c = madeUp({ line: AHEAD });
  const p = cornerPlace(c, c.pads);
  const f = cornerFrame(c, c.pads);
  check('a clear start keeps the owner\'s place, in the pads\' own frame to the bit',
    p && p.deeper === 0 && p.across === 0 && p.fx === f.fx && p.fz === f.fz && p.ax === f.ax && p.az === f.az
    && p.width === netWidth(c.pads), where(p));
  check('behind is away from the first station', f.fx === 0 && f.fz === 1 && f.ax === -1 && f.az === 0,
    JSON.stringify(f));
  const before = JSON.stringify(c);
  const again = cornerPlace(c, c.pads);
  check('the same course gives the same answer, and is not touched', JSON.stringify(again) === JSON.stringify(p)
    && JSON.stringify(c) === before);
}
{
  const c = madeUp({ line: AHEAD, first: false });
  c.pads.yaw = Math.PI / 2;
  const p = cornerPlace(c, c.pads);
  check('with no station the pads\' own heading says which way is behind',
    p && Math.abs(p.fx - 1) < 1e-12 && Math.abs(p.fz) < 1e-12, p && `${p.fx} ${p.fz}`);
}

console.log('\n2. slots');
{
  check('the owner\'s place is tried first', SLOTS[0].deeper === 0 && SLOTS[0].across === 0, JSON.stringify(SLOTS[0]));
  const keys = SLOTS.map((s) => `${s.deeper},${s.across}`);
  check('each place is tried once', new Set(keys).size === keys.length, `${keys.length} places`);
  check('and every one is within reach', SLOTS.every((s) => DEEPER.includes(s.deeper) && Math.abs(s.across) <= SLIDE_MAX
    && Number.isInteger(s.across)), `${DEEPER.join(', ')} back, ${SLIDE_MAX} across`);
  const cost = SLOTS.map((s) => s.deeper * s.deeper + s.across * s.across);
  check('nearest first', cost.every((v, i) => i === 0 || v >= cost[i - 1]));
}

/* The course a document flies, and its start pads. */
function flown(doc) {
  const course = courseFromDocument(JSON.parse(JSON.stringify(doc)));
  return { course, pads: course.structures.filter((s) => s.type === 'startPads') };
}

console.log('\n3. report: the Drone Nationals 2026 qualifier');
{
  const doc = FIVE_INCH_PRESETS.find((d) => d.id === 'nationals-2026-qualifier');
  check('the builder ships it', Boolean(doc));
  if (doc) {
    const { course, pads } = flown(doc);
    check('a full size course with one row of start pads', course.trackClass === 'full' && pads.length === 1,
      `${course.trackClass}, ${pads.length}`);
    for (const s of pads) {
      const home = slotClearance(course, s, HOME);
      check('at the owner\'s place the racing line runs through the corner, as reported', home.line === 0, fmt(home));
      const r = putClearOrNot(course, s);
      check('wherever it is put, if anywhere, it is clear of the line and the gates', r.ok, r.detail);
    }
  }
}

console.log('\n4. fixture: tests/fixtures/course-reference.json');
{
  const doc = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'course-reference.json'), 'utf8'));
  const { course, pads } = flown(doc);
  check('one row of start pads', pads.length === 1, pads.length);
  for (const s of pads) {
    const home = slotClearance(course, s, HOME);
    check('at the owner\'s place the racing line runs through the corner', home.line === 0, fmt(home));
    const r = putClearOrNot(course, s);
    check('here it is moved, not left out, and it is clear', r.ok && r.place !== null, r.detail);
  }
}

console.log('\n5. presets');
{
  const chapters = new Set(['trk-178a4de4', 'trk-d79909cb', 'trk-00a85dee', 'trk-4e8b1e0e', 'trk-85a412d1', 'trk-2998f9c3']);
  let seen = 0;
  for (const doc of FIVE_INCH_PRESETS) {
    const { course, pads } = flown(doc);
    for (const s of pads) {
      const r = putClearOrNot(course, s);
      check(`${doc.name}: put clear or left out`, r.ok, r.detail);
      if (chapters.has(doc.id)) {
        seen += 1;
        check(`${doc.name}: keeps the owner's place`, r.place && r.place.deeper === 0 && r.place.across === 0, r.detail);
      }
    }
  }
  check('all six chapter tracks were looked at', seen === chapters.size, `${seen} of ${chapters.size}`);
}

console.log('\n6. scene');
{
  const src = readFileSync(join(root, 'src', 'render', 'scene.js'), 'utf8');
  check('scene.js takes the corner\'s sizes and place from src/game/pilotscorner.js',
    /import\s*\{[^}]*\bCORNER\b[^}]*\bcornerPlace\b[^}]*\}\s*from\s*'\.\.\/game\/pilotscorner\.js'/.test(src));
  check('and has no sizes of its own', !/\bconst CORNER\s*=/.test(src));
  const body = (src.match(/function pilotsCorner\([^)]*\)\s*\{([\s\S]*?)\n\}/) || [])[1] || '';
  check('pilotsCorner asks where before it draws, and draws nothing for nowhere',
    /const place = cornerPlace\(course, s\);\s*if \(!place\) \{\s*return;\s*\}/.test(body)
    && body.indexOf('cornerPlace(') < body.indexOf('new THREE.'));
  check('every part it lays out is placed through the slot',
    /const b = back \+ place\.deeper;/.test(body) && /const a = across \+ place\.across;/.test(body)
    && !/\bfx \* back\b/.test(body));
  check('and its net is the module\'s width', /const width = place\.width;/.test(body));
}

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
