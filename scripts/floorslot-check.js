/*
 * floorslot-check.js: no frame standing on the floor leaves a slot under
 * its lowest tubes that a craft can get into and not out of.
 *
 * THE REPORT THIS ANSWERS. bug-90442843, "Stuck inside gate", "Stuck inside
 * the gate", a 65 mm whoop on a published RaceGOW room course (Classic
 * physics, Weight 120, a radio), 2026-12-25. Its craft was at world
 * (-9.1, 0, 14), landed, leaning (upZ 0.91), still, and nothing had set it
 * down in two minutes. That is the plane of the course's seventh structure,
 * a hoop standing on the floor, 0.74 m of the world out from the point the
 * ring stands on.
 *
 * THE CAUSE. A hoop on the floor is a ring set into it, so either side of
 * its foot the ring rises off the floor, and under its lower arc there is a
 * crescent of air lower than a craft is across: in a room hoop the
 * underside of the tube is 0.07 m up 0.64 m out and 0.27 m up 0.90 m out.
 * A craft in there has the ring over its middle. Climbing presses it into
 * the ring, pitching lifts a blade into the ring and wedges it, and upright
 * on the floor, or upright and pressed under the ring at hover, is a pose
 * stuckTick in src/main.js leaves alone on purpose. Flown in the shell on the
 * ticket's own course, from the ticket's spot, with the throttle at 0.3, 0.4
 * or 0.5 (that whoop hovered at 0.39) it stayed in the ring's plane under the
 * arc for every second of the run and was never set down. frameParts in
 * src/props/aperture.js now closes the slot with undrawn posts (NO SLOT
 * UNDER A FRAME ON THE FLOOR there), on bedslot-check's rule: a gap under a
 * solid is none, or high enough to fly in and out of flat, two of the
 * craft's world radius.
 *
 * WHAT IS CHECKED.
 *
 *   the rule       FLOOR_SLOT_H is two of the seated craft's world radius,
 *                  for the whoop on a room course and the five inch on a
 *                  field, which is what the shell flies on each.
 *   the slot       for a hoop and a hex gate standing on the floor, in a
 *                  room (the race line's own solids, solidsOf in
 *                  src/game/raceline.js, which the scene's must equal) and
 *                  on a field (frameParts with the field's tube, as
 *                  scene.js calls it): along the frame, in its plane, no run
 *                  where the solid over the floor is lower than FLOOR_SLOT_H
 *                  and nothing stands on the floor is as wide as a craft.
 *                  Pure numbers, a few milliseconds. On the base the room
 *                  hoop had a run 0.49 m wide either side of its foot.
 *   what stays     the opening: no point inside it is nearer any new post
 *                  than it is to the ring. Nothing is added to a frame that
 *                  hangs (floating), one on posts, a leaning hoop or a
 *                  square gate, and a caller that passes no slot height gets
 *                  the frame it always got.
 *   the shell      with --shell: a room course with one hoop standing on the
 *                  floor, the whoop put down in the hoop's plane 0.74 m from
 *                  its foot (the ticket's spot) and held at 0.3, 0.4 and 0.5
 *                  throttle for six seconds. It must not end the run still
 *                  under the arc in the ring's plane without having been set
 *                  down. On the base every one of the three did.
 *
 * Usage:
 *   node scripts/floorslot-check.js            the numbers, Node only
 *   node scripts/floorslot-check.js --shell    and the whoop in the page,
 *                                               about a minute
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

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { frameParts, FLOOR_SLOT_H, insideShape } from '../src/props/aperture.js';
import { solidsOf } from '../src/game/raceline.js';
import { courseFromDocument } from '../src/game/trackdoc.js';
import { createTrack, toPlain } from '../src/trackbuilder/model.js';
import { placeOnTrack } from '../src/trackbuilder/snap.js';
import { BUILT_FRAME_TUBE_OD } from '../src/game/track.js';
import { setWorldScale } from '../src/render/frame.js';
import * as collide from '../src/game/collide.js';
import { airframeById, worldScaleFor, MICRO_SCALE } from '../configs/airframes.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const STUCK_MS = 1500;

let passed = 0;
let failed = 0;
function check(name, ok, note) {
  if (ok) {
    passed += 1;
  } else {
    failed += 1;
  }
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${note ? `: ${note}` : ''}`);
}

console.log('\nfloorslot-check: no slot under a frame on the floor that a craft cannot get out of\n');

/* ---------------- the rule ---------------- */

/* The radius the shell flies each seat at on its own course: the world scale
 * worldScaleFor gives it on that class's map, then the airframe's hull. */
function seatedRadius(id, mapScale) {
  setWorldScale(worldScaleFor(id, mapScale));
  collide.setCraftAirframe(airframeById(id).dims);
  return collide.CRAFT_WORLD_R;
}
const whoopR = seatedRadius('whoop65', MICRO_SCALE);
const fiveR = seatedRadius('5inch', 1);
check('FLOOR_SLOT_H is two of the whoop\'s world radius in a room and of the five inch\'s on a field',
  Math.abs(FLOOR_SLOT_H - 2 * whoopR) < 0.001 && Math.abs(FLOOR_SLOT_H - 2 * fiveR) < 0.001,
  `${FLOOR_SLOT_H} against ${(2 * whoopR).toFixed(4)} and ${(2 * fiveR).toFixed(4)}`);

/* ---------------- the slot ---------------- */

function segDist(p, a, b) {
  const vx = b[0] - a[0];
  const vy = b[1] - a[1];
  const vz = b[2] - a[2];
  const l2 = vx * vx + vy * vy + vz * vz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy + (p[2] - a[2]) * vz) / l2)) : 0;
  return Math.hypot(p[0] - (a[0] + vx * t), p[1] - (a[1] + vy * t), p[2] - (a[2] + vz * t));
}

/*
 * Along a frame, in its own plane: at each point across it, the height of
 * the lowest solid over the floor there (a vertical line from the floor up,
 * the first height a capsule reaches it). A run of points where that is
 * above the floor and under FLOOR_SLOT_H is a slot; the craft fits in one
 * only if it is as wide as the craft. `caps` are { a, b, r } in the frame's
 * own axes (x across, y up from the floor, z through), `span` how far out
 * to look. Returns the widest slot and where it is.
 */
function widestSlot(caps, span) {
  const STEP = 0.004;
  let best = { width: 0, from: 0, to: 0, roof: 0 };
  let runFrom = null;
  let runRoof = Infinity;
  for (let x = -span; x <= span + 1e-9; x += STEP) {
    let roof = Infinity;
    for (let y = 0; y <= FLOOR_SLOT_H + 0.02 && roof === Infinity; y += 0.004) {
      for (const c of caps) {
        if (segDist([x, y, 0], c.a, c.b) <= c.r) {
          roof = y;
          break;
        }
      }
    }
    const open = roof > 0.02 && roof < FLOOR_SLOT_H;
    if (open) {
      if (runFrom === null) {
        runFrom = x;
        runRoof = roof;
      }
      runRoof = Math.min(runRoof, roof);
      const width = x - runFrom + STEP;
      if (width > best.width) {
        best = { width, from: runFrom, to: x, roof: runRoof };
      }
    } else {
      runFrom = null;
    }
  }
  return best;
}

/* A course with one piece on it, read as the game reads it. */
function oneFrame(cls, type) {
  const doc = createTrack('floorslot-check', cls);
  const el = placeOnTrack(doc, type, cls === 'micro' ? { x: 5, y: 6 } : { x: 30, y: 30 });
  const course = courseFromDocument(doc);
  const s = course.structures.find((x) => x.id === el.id);
  const st = course.stations.find((x) => x.elementId === el.id);
  return { doc, el, course, s, st };
}

/* World caps back into the frame's own axes, by the transform scene.js and
 * raceline.js place a frame with (its position and its first station's
 * heading, x across, z through). */
function intoFrame(caps, s, yaw) {
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const back = (p) => {
    const dx = p[0] - s.x;
    const dz = p[2] - s.z;
    return [dx * cs - dz * sn, p[1] - s.baseY, dx * sn + dz * cs];
  };
  return caps.map((c) => ({ a: back(c.a), b: back(c.b), r: c.r }));
}

const partsCaps = (parts) => parts.caps.map((c) => ({ a: [c.ax, c.ay, c.az], b: [c.bx, c.by, c.bz], r: c.r }));

for (const type of ['hoop', 'hexGate']) {
  /* In a room: the race line's solids, which is frameParts with the room's
   * pipe and FLOOR_SLOT_H, as the scene builds the same frame. */
  const { s, st, course } = oneFrame('micro', type);
  const { caps } = solidsOf(course);
  const mine = intoFrame(caps, s, st.yaw).filter((c) => Math.abs(c.a[2]) < 0.5 && Math.abs(c.b[2]) < 0.5
    && Math.max(Math.abs(c.a[0]), Math.abs(c.b[0])) < s.dims.clearW);
  const span = s.dims.clearW / 2 + 0.2;
  const slot = widestSlot(mine, span);
  check(`a ${type === 'hoop' ? 'hoop' : 'hex gate'} on a room's floor (${s.dims.clearW.toFixed(2)} m): no slot under it as wide as the whoop`,
    slot.width < 2 * whoopR,
    slot.width ? `widest ${slot.width.toFixed(3)} m, ${slot.from.toFixed(2)} to ${slot.to.toFixed(2)} across, ${slot.roof.toFixed(2)} m high`
      : 'none');

  /* On a field, as scene.js calls frameParts for it: the field's tube. */
  const f = oneFrame('full', type);
  const fieldTube = BUILT_FRAME_TUBE_OD * 0.5;
  const fparts = frameParts(f.s.shape, f.s.dims.clearW / 2, f.s.dims.clearH / 2, fieldTube, f.s.dims.sillH,
    f.st.pitch ?? 0, false, f.s.floating === true, FLOOR_SLOT_H);
  const fslot = widestSlot(partsCaps(fparts), f.s.dims.clearW / 2 + 0.2);
  check(`a ${type === 'hoop' ? 'hoop' : 'hex gate'} on a field's floor (${f.s.dims.clearW.toFixed(2)} m): no slot under it as wide as the five inch`,
    fslot.width < 2 * fiveR,
    fslot.width ? `widest ${fslot.width.toFixed(3)} m, ${fslot.roof.toFixed(2)} m high` : 'none');

  /* The opening is as it was: nothing added is nearer any point inside it
   * than the ring is. */
  const R = s.dims.clearW / 2;
  const H = s.dims.clearH / 2;
  const tube = mine[0] ? mine[0].r : 0;
  const parts = frameParts(s.shape, R, H, tube, s.dims.sillH, 0, false, false, FLOOR_SLOT_H);
  const ringCaps = parts.caps.slice(0, parts.tubes.length).map((c) => ({ a: [c.ax, c.ay, c.az], b: [c.bx, c.by, c.bz], r: c.r }));
  const fillCaps = parts.caps.slice(parts.tubes.length).map((c) => ({ a: [c.ax, c.ay, c.az], b: [c.bx, c.by, c.bz], r: c.r }));
  let worst = Infinity;
  for (let i = 0; i <= 60; i += 1) {
    for (let j = 0; j <= 60; j += 1) {
      const u = -1 + (2 * i) / 60;
      const v = -1 + (2 * j) / 60;
      if (!insideShape(s.shape, R, H, u * R, v * H)) {
        continue;
      }
      const p = [u * R, parts.centreY + v * H, 0];
      const ring = Math.min(...ringCaps.map((c) => segDist(p, c.a, c.b) - c.r));
      const fill = fillCaps.length ? Math.min(...fillCaps.map((c) => segDist(p, c.a, c.b) - c.r)) : Infinity;
      worst = Math.min(worst, fill - ring);
    }
  }
  check(`and inside its opening every point is at least as near the ring as any post under it (${(parts.fill ?? []).length} posts)`,
    (parts.fill ?? []).length > 0 && worst >= -1e-9, `closest margin ${worst === Infinity ? 'none' : worst.toFixed(4)} m`);
}

{
  const tube = 0.0457;
  const R = 1.2193;
  const plain = (args) => JSON.stringify(frameParts(...args));
  const same = (args) => plain(args) === plain([...args, FLOOR_SLOT_H]);
  check('nothing is added to a hoop that hangs, a hoop on its post, a leaning hoop or a square gate',
    same(['circle', R, R, tube, 0, 0, false, true]) && same(['circle', R, R, tube, 0.3, 0, false, false])
    && same(['circle', R, R, tube, 0, 0.5, false, false]) && same(['square', R, R, tube, 0, 0, false, false])
    && same(['circle', R, R, tube, 0, 0, true, false]));
  const bare = frameParts('circle', R, R, tube, 0);
  check('and a caller that passes no slot height gets the frame it always got: one solid per tube',
    bare.caps.length === bare.tubes.length && (bare.fill ?? []).length === 0, `${bare.tubes.length} tubes, ${bare.caps.length} solids`);
  check('the same numbers every time', plain(['circle', R, R, tube, 0, 0, false, false, FLOOR_SLOT_H])
    === plain(['circle', R, R, tube, 0, 0, false, false, FLOOR_SLOT_H]));
}

/* ---------------- the shell ---------------- */

async function shell() {
  const { openPage } = await import('../tests/lib/page.js');
  const sleep = (ms) => new Promise((res) => { setTimeout(res, ms); });
  /* A room course with one hoop standing on the floor, in the whoop's seat. */
  const { doc, el } = oneFrame('micro', 'hoop');
  const plainDoc = JSON.stringify(toPlain(doc));
  const seed = [`try {
    localStorage.setItem('webfpv.trackbuilder.autosave.micro.v1', JSON.stringify(${plainDoc}));
    const s = JSON.parse(localStorage.getItem('webfpv.settings.v3') || '{}');
    s.map = 'custom'; s.graphics = 'low'; s.graphicsAuto = false; s.airframeAsked = true; s.airframe = 'whoop65';
    s.weight = 120;
    localStorage.setItem('webfpv.settings.v3', JSON.stringify(s));
    localStorage.setItem('webfpv.airhint.v2', '1');
  } catch (e) { /* the run boots on the default map */ }`];
  const page = await openPage({ root, width: 400, height: 260, url: '/index.html', seed });
  const ev = async (expr) => {
    const res = await page.cdp.send('Runtime.evaluate', {
      expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true,
    }, page.sessionId);
    if (res.exceptionDetails) {
      throw new Error(JSON.stringify(res.exceptionDetails).slice(0, 900));
    }
    return res.result.value;
  };
  try {
    for (let i = 0; i < 240 && !(await ev('return !!window.__shellReady')); i += 1) {
      await sleep(500);
    }
    await ev("const ui = window.__ui; ui.onAction('fly', ui.settings); return 1;");
    let ready = false;
    for (let i = 0; i < 120 && !ready; i += 1) {
      ready = await ev('const m = window.__map && window.__map(); return !!(m && m.ready)');
      if (!ready) {
        await sleep(500);
      }
    }
    check('the room course loads, the whoop seated', ready
      && (await ev("return window.__ui.settings.airframe === 'whoop65' && window.__map().id === 'custom'")));
    if (!ready) {
      return;
    }
    await sleep(2000);
    await ev('window.__drawOff && window.__drawOff(true); return 1;');
    /* Where the hoop is and which way its plane runs, from the race. */
    const gate = await ev(`const g = window.__race().gates[0];
      const n = Math.hypot(g.az.x, g.az.z);
      return { x: g.x, y: g.y, z: g.z, az: [g.az.x / n, g.az.z / n] };`);
    /* Across the opening is level and square to the way through it. */
    const across = [gate.az[1], -gate.az[0]];
    const OUT = 0.74;
    const spot = { x: gate.x + across[0] * OUT, z: gate.z + across[1] * OUT };
    for (const thr of [0.3, 0.4, 0.5]) {
      /* eslint-disable no-await-in-loop */
      const res = await ev(`
        window.__stick(0, 0, 0, 0);
        window.__placeCraft(${spot.x}, 0.15, ${spot.z});
        const rows = [];
        await new Promise((done) => {
          const t0 = performance.now();
          const tick = () => {
            const t = (performance.now() - t0) / 1000;
            window.__stick(0, 0, 0, t < 0.5 ? 0 : ${thr});
            const c = window.__craftState();
            rows.push({ ms: window.__stickPath().moduleMs, x: c.worldX, y: c.worldY, z: c.worldZ,
              stuck: /^Stuck/.test(c.banner || '') });
            if (t >= 6.5) { done(); return; }
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
        return rows;`);
      /* Through the plane is along az; in the slot is within a craft of the
       * plane, under the arc, and near the spot. */
      const inSlot = (r) => {
        const dx = r.x - gate.x;
        const dz = r.z - gate.z;
        const through = dx * gate.az[0] + dz * gate.az[1];
        const out = Math.abs(dx * across[0] + dz * across[1]);
        return Math.abs(through) < whoopR && r.y < 0.3 && out > 0.4 && out < 1.0;
      };
      let setDown = false;
      for (let i = 1; i < res.length; i += 1) {
        if (res[i].ms < res[i - 1].ms || res[i].stuck) {
          setDown = true;
        }
      }
      const last = res[res.length - 1];
      const heldFor = (() => {
        let from = null;
        for (const r of res) {
          if (inSlot(r)) {
            from = from === null ? r.ms : from;
          } else {
            from = null;
          }
        }
        return from === null ? 0 : last.ms - from;
      })();
      check(`throttle ${thr}: the whoop is not left in the slot under the arc, unset down, for STUCK_MS and two seconds`,
        setDown || heldFor < STUCK_MS + 2000,
        `${setDown ? 'set down' : 'never set down'}, last ${heldFor} ms of the run in the slot, ends at `
        + `(${last.x.toFixed(2)}, ${last.y.toFixed(2)}, ${last.z.toFixed(2)})`);
    }
  } catch (e) {
    check('the shell run completes', false, e.message);
  } finally {
    await page.close();
  }
}

if (process.argv.includes('--shell')) {
  await shell();
}

console.log(`\nfloorslot-check: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
