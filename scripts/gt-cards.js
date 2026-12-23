/*
 * gt-cards.js: the picture of each GT circuit, for its card and its loading
 * page: the whole pack coming at the lens on High, posed at the place the
 * circuit is known for, with no word over it.
 *
 *   node scripts/gt-cards.js                 all nine, into assets/cover/ and
 *                                            assets/thumbs/
 *   node scripts/gt-cards.js gtridge gtnuit  those
 *   node scripts/gt-cards.js gtridge --out=DIR --view=2700,24,-7,1.4,-6,1,3,46
 *                                            another view of one, to look at,
 *                                            as DIR/gtridge-1.jpg and on, as
 *                                            many as there are --view
 *
 * Run by hand and its pictures committed, whenever the look of a circuit or
 * of the cars has moved. The cars stand still: they are put on their line, one
 * behind the other, with the wheels turned the way the road goes.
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

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerQuadPicker, openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1600;
const H = 900;

/*
 * Where each is taken: [s, ahead, d, h, to, td, th, fov]. `s` is where the
 * first car stands, metres round the lap; the lens is `ahead` metres past it,
 * `d` right of the road's middle (left is minus) and `h` over the road there;
 * it looks at a place `to` metres past the car, `td` across and `th` up.
 */
const VIEWS = {
  gtring: [1690, 14, 7, 1.2, -12, 0, 3, 46],
  gtreiho: [752, 14, 6, 1.2, -14, 0, 3, 44],
  gtparco: [2874, 14, 7, 1.2, -10, 0, 2.4, 48],
  gteifelgp: [880, 13, -6, 1.2, -12, 0, 2.4, 48],
  gtridge: [2718, 12, 5.5, 1.1, -14, 0, 2.2, 46],
  gtardennes: [1225, 17, -6, 1.4, -16, 0, 1, 40],
  gtnuit: [1370, 14, -7, 1.2, -12, 0, 2.4, 48],
  gtmount: [3725, 12, 3.2, 1.2, -10, 0, 2, 48],
  gteifel: [14990, 13, -6, 1.3, -10, -2, 1.6, 50],
};

/* In the page. The pack is put down, the game's own frames stop, and the lens
 * is ours. */
const POSE = `async (v) => {
  const { pointAt } = await import('/src/maps/gtring/course.js');
  const G = window.__ride();
  const [s, ahead, d, h, to, td, th, fov] = v;
  const { R } = G;
  G.frame = () => {};
  const list = [G.player, ...G.race.cars.filter((c) => c !== G.player)];
  let back = 0;
  list.forEach((c, i) => {
    const at = s - back;
    const line = R.lineD[((Math.round(at / R.step) % R.n) + R.n) % R.n];
    const off = i ? [0, 1.9, -1.2, 1.4, -1.8][i % 5] : 0;
    G.race.placeCar(c, at, Math.max(-3.4, Math.min(3.4, line + off)), 30);
    back += 7.6 + ((i * 7) % 5) * 0.9;
  });
  const q = {};
  const p = pointAt(s - 12, 0, {});
  pointAt(s + 12, 0, q);
  const o = pointAt(s, 0, {});
  const bend = (o.x - p.x) * (q.z - o.z) - (o.z - p.z) * (q.x - o.x);
  G.hands.input.steer = Math.max(-0.5, Math.min(0.5, bend / 60));
  G.driving = false;
  G.pose(0);
  G.fx.frame(G.cars.bikes, G.byK, 0);
  G.line.show(false);
  const e = pointAt(s + ahead, d, {});
  const t = pointAt(s + to, td, {});
  G.useQuat = false;
  G.fov = fov;
  [e.x, e.y + h, e.z, t.x, t.y + th, t.z].forEach((n, i) => { G.cam[i] = n; });
  if (!document.getElementById('no-words')) {
    const css = document.createElement('style');
    css.id = 'no-words';
    css.textContent = 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important; } #app canvas ~ canvas { display: none !important; }';
    document.head.append(css);
    document.querySelectorAll('canvas').forEach((c) => {
      if (c.clientWidth < innerWidth * 0.9) {
        c.style.setProperty('display', 'none', 'important');
      }
    });
  }
  return [o.x, o.y, o.z].map((n) => Math.round(n));
}`;

/* The picture as the browser has it, made a JPEG at both sizes there. */
const SHRINK = `async (png, sizes) => {
  const img = new Image();
  img.src = 'data:image/png;base64,' + png;
  await img.decode();
  return sizes.map(([w, h]) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.84).split(',')[1];
  });
}`;

async function take(id, views, out) {
  const page = await openPage({
    root: ROOT,
    width: W,
    height: H,
    url: `/index.html?map=${id}&fly=1&unlock=1`,
    seed: ["localStorage.setItem('webfpv.settings.v3', JSON.stringify({ hasFlown: true, graphics: 'high', graphicsAuto: false }));"],
  });
  try {
    await page.until(`window.__ui && (window.__ui.rideAsk = true) && window.__map && window.__map() && window.__map().ready && window.__map().id === '${id}'`, 200000);
    await answerQuadPicker(page).catch(() => {});
    await page.until('window.__ride && window.__ride() && window.__ride().R && window.__ride().state === "garage"', 60000);
    await page.evaluate('(() => { const G = window.__ride(); G.prefs.rivals = 4; G.prefs.help = 0; G.prefs.line = false; G.start(false); return 1; })()');
    await page.sleep(1500);
    for (const [i, v] of views.entries()) {
      /* eslint-disable no-await-in-loop */
      await page.evaluate(`(${POSE})(${JSON.stringify(v)})`);
      await page.sleep(3500);
      const { data } = await page.cdp.send('Page.captureScreenshot', { format: 'png' }, page.sessionId);
      const [cover, thumb] = await page.evaluate(`(${SHRINK})(${JSON.stringify(data)}, [[${W}, ${H}], [960, 540]])`);
      const put = (file, b) => {
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, Buffer.from(b, 'base64'));
        console.log(`  ${file}, ${Math.round((b.length * 0.75) / 1024)} kB`);
      };
      if (out) {
        put(join(out, `${id}-${i + 1}.jpg`), thumb);
      } else {
        put(join(ROOT, 'assets', 'cover', `${id}.jpg`), cover);
        put(join(ROOT, 'assets', 'thumbs', `${id}.jpg`), thumb);
      }
      /* eslint-enable no-await-in-loop */
    }
  } finally {
    await page.close();
  }
}

const args = process.argv.slice(2);
const ids = args.filter((a) => !a.startsWith('--'));
const out = (args.find((a) => a.startsWith('--out=')) || '').slice(6);
const other = args.filter((a) => a.startsWith('--view=')).map((a) => a.slice(7).split(',').map(Number));
for (const id of ids.length ? ids : Object.keys(VIEWS)) {
  console.log(id);
  // eslint-disable-next-line no-await-in-loop
  await take(id, other.length ? other : [VIEWS[id]], out);
}
