/*
 * The driver's view settings (src/car/seatview.js): what a pilot can set,
 * where it stops, what is kept, and that both car games read the one store.
 * Node only, no browser, a second of wall clock.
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

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};
const M = await import('../src/car/seatview.js');

let bad = 0;
const ok = (c, what) => {
  if (!c) {
    bad += 1;
    console.log(`FAIL  ${what}`);
  }
};
const near = (a, b) => Math.abs(a - b) < 1e-9;
const eye = { x: 0, y: 0, z: 0, copy(o) { this.x = o.x; this.y = o.y; this.z = o.z; return this; } };

/* defaults leave the seat where the car put it */
let S = M.seatView();
ok(S.fov === 0 && S.height === 0 && S.near === 0 && S.tilt === 0 && S.head === 1 && S.wheel && S.dash, 'defaults');
M.eyeAt(eye, { x: 0.3, y: 1.1, z: -0.33 });
ok(near(eye.x, 0.3) && near(eye.y, 1.1) && near(eye.z, -0.33), 'default eye is the seat\u2019s own');

/* height and distance move the eye in the car's frame, and nothing else */
M.setSeat({ height: 0.04, near: -0.05 });
M.eyeAt(eye, { x: 0.3, y: 1.1, z: -0.33 });
ok(near(eye.x, 0.25) && near(eye.y, 1.14) && near(eye.z, -0.33), 'offsets applied');

/* it stops at its limits, whatever it is told */
M.setSeat({ height: 9, near: -9, tilt: 99, fov: 5, head: 7 });
S = M.seatView();
ok(S.height === 0.1 && S.near === -0.16 && S.tilt === 8 && S.fov === 20 && S.head === 1, 'limits');
M.setSeat({ fov: 'wide', height: NaN });
ok(M.seatView().fov === 0 && M.seatView().height === 0, 'junk is dropped');

/* what is kept is read back, by the other game too */
M.setSeat({ fov: 55, height: 0.03, wheel: false, dash: false });
const kept = JSON.parse(store.get(M.SEAT_KEY));
ok(kept.fov === 55 && near(kept.height, 0.03) && kept.wheel === false && kept.dash === false, 'kept');
M.resetSeat();
S = M.seatView();
ok(S.fov === 0 && S.height === 0 && S.wheel && S.dash, 'reset');

/* the rows turn each setting both ways and wrap nowhere */
M.setSeat({ fov: 0 });
const rows = M.seatRows(62);
const by = (n) => rows.find((r) => r.name === n);
by('View from the seat').turn(1);
ok(M.seatView().fov === 67, 'fov from Usual goes up from the game\u2019s own');
by('View from the seat').turn(-1);
by('View from the seat').turn(-1);
ok(M.seatView().fov === 57, 'fov steps down');
for (let i = 0; i < 20; i += 1) {
  by('View from the seat').turn(-1);
}
ok(M.seatView().fov === 0, 'fov below its narrowest is Usual again');
by('Eye height').turn(1);
by('Eye height').turn(1);
ok(near(M.seatView().height, 0.02), 'height steps by a centimetre');
by('Seat distance').turn(-1);
ok(near(M.seatView().near, -0.01), 'distance steps by a centimetre');
by('Head movement').turn(-1);
ok(M.seatView().head === 0.75, 'head movement');
by('Wheel and hands').turn(1);
by('Dash and pillars').turn(1);
ok(M.seatView().wheel === false && M.seatView().dash === false, 'wheel and dash hide');
const fresh = (n) => M.seatRows(62).find((r) => r.name === n).value;
ok(fresh('Wheel and hands') === 'Hidden' && fresh('Dash and pillars') === 'Hidden', 'rows say so');
M.resetSeat();

/* keys on the road, and the parts that are dressed */
ok(M.seatKey('KeyZ') === '', 'a stranger key is not ours');
ok(M.seatKey('Equal', 62).includes('63') && M.seatView().fov === 63, 'equals widens one degree from the game\u2019s own');
M.seatKey('BracketRight');
ok(near(M.seatView().height, 0.01), 'bracket raises');
M.seatKey('Comma');
ok(near(M.seatView().near, -0.01), 'comma is further from the wheel');
M.seatKey('KeyH');
const part = { wheel: true, dash: true, wheelOn(v) { this.wheel = v; }, dashOn(v) { this.dash = v; } };
M.dress(part);
ok(part.wheel === false && part.dash === true, 'H hides the wheel and nothing else');
M.resetSeat();

/* both games use the one module, and neither keeps a field of view of its own */
const gt = fs.readFileSync(path.join(root, 'src/game/gt/gt.js'), 'utf8');
const dr = fs.readFileSync(path.join(root, 'src/game/drift/drive.js'), 'utf8');
const cams = fs.readFileSync(path.join(root, 'src/game/drift/cams.js'), 'utf8');
ok(/car\/seatview\.js/.test(gt) && /eyeAt\(this\.v1, this\.cockpit\.eye\)/.test(gt), 'GT reads the shared seat');
ok(!/prefs\.fov|FOVS/.test(gt), 'GT has no field of view of its own');
ok(/car\/seatview\.js/.test(dr) && /seatRows\(/.test(dr) && /dress\(this\.cabin\)/.test(dr), 'drift rows and dress use the shared seat');
ok(/eyeAt\(this\.v3, this\.cabin\.eye\)/.test(cams), 'drift lens reads the shared seat');

console.log(bad ? `seatview: ${bad} failed` : 'seatview: all passed');
process.exit(bad ? 1 : 0);
