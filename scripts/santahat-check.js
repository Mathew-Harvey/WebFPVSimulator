/*
 * santahat-check.js: the festive hat costs nothing and stays out of the way.
 *
 * Holds: the season window (and the ?hat override), a small triangle count,
 * the five inch's hat clear of its antenna, every hat vertex of the five
 * inch and the whoop more than 85 degrees off the FPV lens axis at every
 * camera tilt the shell offers (so in no pilot's picture at the widest
 * lens), and that all three builders merge it (no new mesh, no new draw).
 *
 * This file is part of WebFPVSimulator, GPLv3 or later; see LICENSE.
 */
import fs from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage } from '../tests/lib/page.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
let bad = 0;
const ok = (c, m) => {
  console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`);
  if (!c) bad += 1;
};

/* three arrives by the page's import map, so the module is measured there. */
const MEASURE = `(async () => {
  const { santaHatParts, santaSeason } = await import('/src/render/santahat.js');
  const { CAMERA_MOUNT_FORWARD, CAMERA_MOUNT_UP } = await import('/src/render/lens.js');
  const day = (m, d) => new Date(2026, m - 1, d);
  const season = {
    dec1: santaSeason(day(12, 1), ''), dec25: santaSeason(day(12, 25), ''),
    jan6: santaSeason(day(1, 6), ''), jan7: santaSeason(day(1, 7), ''),
    jun: santaSeason(day(6, 15), ''), nov30: santaSeason(day(11, 30), ''),
    off: santaSeason(day(12, 25), '?hat=0'), on: santaSeason(day(6, 15), '?a=1&hat=1'),
  };
  const parts = santaHatParts(0.0300, 0, 0.0240, 0.0120);
  let tris = 0; let top = -Infinity; let offAxis = 180; let clear = Infinity;
  /* The antenna: its mast from herocraft.js (foot, lean, 21 mm plus the
   * 3.6 mm cap), and the printed block it stands in. */
  const d = new (await import('three')).Vector3(-0.14, 1, 0.40).normalize();
  const foot = [0, 0.0300, 0.0490];
  const mastLen = 0.0210 + 0.0072;
  for (const { geo } of parts) {
    const p = geo.getAttribute('position');
    tris += p.count / 3;
    for (let i = 0; i < p.count; i += 1) {
      top = Math.max(top, p.getY(i));
      const vx = p.getX(i) - foot[0]; const vy = p.getY(i) - foot[1]; const vz = p.getZ(i) - foot[2];
      const along = Math.min(mastLen, Math.max(-0.006, vx * d.x + vy * d.y + vz * d.z));
      clear = Math.min(clear, Math.hypot(vx - d.x * along, vy - d.y * along, vz - d.z * along));
      const ry = p.getY(i) - CAMERA_MOUNT_UP;
      const rz = p.getZ(i) + CAMERA_MOUNT_FORWARD;
      const rx = p.getX(i);
      const len = Math.hypot(rx, ry, rz);
      for (let deg = 0; deg <= 70; deg += 1) {
        const t = deg * Math.PI / 180;
        const cos = (ry * Math.sin(t) - rz * Math.cos(t)) / len;
        offAxis = Math.min(offAxis, Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI);
      }
    }
  }
  /* The whoop, built for real, measured from its own camera mount. */
  const { buildWhoopCraft } = await import('/src/render/whoopcraft.js');
  const w = buildWhoopCraft({});
  await w.ready;
  let wOff = 180; let wFound = 0;
  const mount = w.cameraMount.position;
  w.group.traverse((o) => {
    const from = o.geometry && o.geometry.userData.santaHatFrom;
    if (!(from >= 0)) { return; }
    const p = o.geometry.getAttribute('position');
    for (let i = from; i < p.count; i += 1) {
      wFound += 1;
      const rx = p.getX(i) - mount.x; const ry = p.getY(i) - mount.y; const rz = p.getZ(i) - mount.z;
      const len = Math.hypot(rx, ry, rz);
      for (let deg = 0; deg <= 70; deg += 1) {
        const t = deg * Math.PI / 180;
        const cos = (ry * Math.sin(t) - rz * Math.cos(t)) / len;
        wOff = Math.min(wOff, Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI);
      }
    }
  });
  /* Other pilots' quads: the room craft, built for real, both airframes.
   * Its airframe merge once came back null in season (the hat had no uv,
   * the boxes did), which emptied every room of other pilots. */
  const { buildRoomCraft } = await import('/src/render/roomcraft.js');
  const room = {};
  for (const whoop of [false, true]) {
    let ok = false; let err = '';
    try {
      const rc = buildRoomCraft({ capacity: 2, whoop });
      rc.group.traverse((o) => {
        if (o.name === 'room-craft-bodies' && o.geometry && o.geometry.getAttribute('position')) ok = true;
      });
    } catch (e) { err = String(e); }
    room[whoop ? 'whoop' : 'five'] = { ok, err };
  }
  return { season, tris, top, offAxis, clear, wOff, wFound, room };
})()`;

const page = await openPage({ root, width: 640, height: 360, url: '/index.html?hat=1' });
let r;
try {
  await page.until('!!window.__boot && window.__boot().frames > 2', 30000);
  r = await page.evaluate(MEASURE);
} finally {
  await page.close();
}
const s = r.season;
ok(s.dec1 && s.dec25 && s.jan6, 'on 1 Dec, 25 Dec and 6 Jan');
ok(!s.jan7 && !s.jun && !s.nov30, 'off 7 Jan, in June and 30 Nov');
ok(!s.off && s.on, '?hat=0 forces off, ?hat=1 forces on');
/* A few hundred triangles merged into one mesh at build time: against the
 * five inch's 9,500 it is noise, and it is never a draw of its own. */
ok(r.tris <= 300, `${r.tris} triangles (limit 300)`);
/* The hat is paint, like the antenna, and stands over the collider's roof
 * on purpose; craft-check measures the aircraft with ?hat=0. This only
 * reports how tall it is. */
ok(r.top < 0.080, `five inch hat top ${(r.top * 1000).toFixed(1)} mm`);
ok(r.clear > 0.004, `${(r.clear * 1000).toFixed(1)} mm clear of the antenna mast and cap`);
/* The widest picture the shell draws is the 115 degree setting, and a
 * fisheye only pulls pixels in from that frame. Its corner on a 32:9 screen
 * is about 80 degrees off the lens axis, so a hat more than 85 degrees off
 * it, at every tilt the shell offers (0 to 70), is in no pilot's picture. */
ok(r.wFound > 0 && r.wOff > 85, `whoop: ${r.wFound / 3} hat triangles, nearest ${r.wOff.toFixed(1)} degrees off the lens axis, tilt 0 to 70 (needs over 85)`);
ok(r.room.five.ok, `room craft five inch body built with the hat ${r.room.five.err}`);
ok(r.room.whoop.ok, `room craft whoop body built with the hat ${r.room.whoop.err}`);
ok(r.offAxis > 85, `five inch: nearest hat vertex ${r.offAxis.toFixed(1)} degrees off the lens axis, tilt 0 to 70 (needs over 85)`);
for (const f of ['herocraft', 'whoopcraft', 'roomcraft']) {
  const src = fs.readFileSync(new URL(`../src/render/${f}.js`, import.meta.url), 'utf8');
  ok(/santaHatParts\(/.test(src) && /santaSeason\(\)/.test(src), `${f} merges the hat in season`);
}
process.exit(bad ? 1 : 0);
