/*
 * santahat-check.js: the festive hat costs nothing and stays out of the way.
 *
 * Holds: the season window (and the ?hat override), a small triangle count,
 * the five inch's hat under the 39.6 mm roof craft-check pins, every vertex
 * behind the FPV lens plane at every camera tilt from 0 to 75 degrees, and
 * that all three builders merge it (no new mesh) rather than add a draw.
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
  const parts = santaHatParts(0.0165, 0, 0.0240, 0.0150);
  let tris = 0; let top = -Infinity; let behind = true;
  for (const { geo } of parts) {
    const p = geo.getAttribute('position');
    tris += p.count / 3;
    for (let i = 0; i < p.count; i += 1) {
      top = Math.max(top, p.getY(i));
      for (let deg = 0; deg <= 75; deg += 5) {
        const t = deg * Math.PI / 180;
        const dot = (p.getY(i) - CAMERA_MOUNT_UP) * Math.sin(t) - (p.getZ(i) + CAMERA_MOUNT_FORWARD) * Math.cos(t);
        if (dot >= 0) behind = false;
      }
    }
  }
  return { season, tris, top, behind };
})()`;

const page = await openPage({ root, width: 640, height: 360 });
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
ok(r.tris <= 100, `${r.tris} triangles (limit 100)`);
ok(r.top < 0.0396, `five inch hat top ${(r.top * 1000).toFixed(1)} mm under the 39.6 mm roof`);
ok(r.behind, 'every vertex behind the lens plane, tilt 0 to 75 degrees');
for (const f of ['herocraft', 'whoopcraft', 'roomcraft']) {
  const src = fs.readFileSync(new URL(`../src/render/${f}.js`, import.meta.url), 'utf8');
  ok(/santaHatParts\(/.test(src) && /santaSeason\(\)/.test(src), `${f} merges the hat in season`);
}
process.exit(bad ? 1 : 0);
