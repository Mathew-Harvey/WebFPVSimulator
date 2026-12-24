/*
 * surf-pictures.js: take every picture the menus have of the surf spots again,
 * Ryujin Point's and the eight real ones', with one command:
 *
 *   node scripts/surf-pictures.js              all of them
 *   node scripts/surf-pictures.js surfmotu     one spot, or a few
 *   node scripts/surf-pictures.js --large DIR  and the two of each spot at
 *                                              1920 by 1080, into DIR
 *   node scripts/surf-pictures.js --only DIR   those alone, nothing in assets
 *
 * Three files a spot: assets/thumbs/<spot>.jpg, 960 by 540, on the track
 * page, the way in and the Steam slip; assets/cover, 1600 by 900, behind the
 * loading screen; and assets/gate, 720 by 448, the panel on the Mini games
 * page. The first two are one picture, `wide`, with what
 * the place is known by in it (`cover`, where that would be under the loading
 * screen's own words). The panel is another, `panel`: it is small,
 * cut to its middle band, and has its name and its stickers down the left and
 * along the bottom, so the surfer is large in it and right of the middle.
 * `near` is the second of the large pair and is in no menu.
 *
 * WHY THEY ARE POSED. A surf spot with nobody in the water is a picture of
 * the sea. The surfers out there are ridden by a bot that is made better now
 * and then, and each time it is, whoever was in the barrel at a given second
 * is somewhere else. So the wave, the place and the light are the game's own
 * at a second of the sea's clock, and the one surfer in the picture is stood
 * where the photograph wants them: a place on the wave from the curl
 * (`dz`, metres down the line from where the lip is going over) and a column
 * of its face (`u`, src/maps/surf/wave.js: 26 the bottom, 40 the wall, 52
 * the roof), with the way they came there, which draws the line behind them.
 * What a pose can do is what the game does: the figure, its shapes, the fan
 * off the rail and the trail are src/maps/surf/surfers.js's.
 *
 * Where a place is known by a photograph taken from a long way off, the lens
 * is as long as that one was (scripts/lib/surflens.js, which the films of the
 * same places are taken through).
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

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openPage } from '../tests/lib/page.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

/*
 * A picture: { peel, k, day, air, lens, surfer }.
 *   peel     how far down the line the lip is going over, metres: the curl is
 *            the one thing in a picture that has to be somewhere, and the
 *            second it is there is worked out. `t`, the sea's clock in
 *            seconds, instead of it where the second is what matters
 *   k        the wave the surfer is on
 *   day      which swell, 'clean', 'heavy' or 'giant'; heavy if it says none
 *   air      how many times clearer than it is the air may be: a photograph
 *            from a mile off waits for the day it is
 *   lens     { eye, at, fov, on, atOn } or { past, off, up, by, at, fov }
 *     `on` is what the metres are from: the world, 'wave' (the curl, y over
 *     the sea) or 'surfer' (their board), x on from the crest and z down the
 *     line, turned over on a left. `atOn` is the same for `at` alone.
 *     `past` puts the lens the far side of something in the world, `off`
 *     metres behind it and `up` over the sea, in line with the surfer but for
 *     `by` metres. `fov` is degrees from top to bottom
 *   surfer   { kit, dz, u, aim, lean, yaw, crouch, tube, state, lift,
 *     level, trail }
 *     dz and u are [where, how fast, how fast that changes], now and per
 *     second, so that the trail bends as the ride did. `aim` is where the
 *     nose points on the face, degrees: 0 down the line, 90 straight up,
 *     -90 straight down. `trail` is how many seconds of the line behind the
 *     board there are: inside a barrel the water takes all of it up over the
 *     roof, and a long one reads as a rope.
 */

/* somebody in the barrel, or in the mouth of it: `dz` from the curl */
const barrel = (dz, more = {}) => ({
  dz: [dz, 2], u: [37.5, 0.6], tube: true, crouch: 0.7, trail: 0.5, ...more,
});
/* over their shoulder and out of it at what is outside: the picture a camera
 * on a board behind them takes. As far back as the water has them, the lip is
 * all the way over and there is a frame round the place */
const out = (dz, peel, k, at, fov) => ({
  peel, k, lens: { on: 'surfer', eye: [1.7, 0.9, -4.8], at, fov }, surfer: barrel(dz),
});
/* from in front of them with all of it behind */
const front = (dz, peel, k, eye, at, fov) => ({
  peel, k, lens: { on: 'surfer', eye, at, fov }, surfer: barrel(dz),
});
/* from the channel, in at the mouth, with the land past the end of it */
const mouth = (dz, peel, k, eye, at, fov, u = 37.5) => ({
  peel, k, lens: { on: 'wave', eye, at, fov }, surfer: barrel(dz, { dz: [dz, 3], u: [u, 0.6] }),
});
/* down a giant's face with the brake off */
const down = (dz, u) => ({
  dz: [dz, 8], u: [u, -4], aim: -25, crouch: 0.75, trail: 1.2,
});
const FORT = [494, 40, 286];
const BELL = [266, 4, 370];

export const SHOTS = {
  /* the one on the web, and the snow on its mountain is the first thing in
   * the game anybody knows: from inside it, with the lip round the lot */
  surf: {
    file: 'ryujin-point',
    wide: out(-14, 30, 5, [3, 1.9, 9], 68),
    near: mouth(3, 20, 5, [11, 1.9, 13], [8.6, 3.8, -5], 56),
    panel: out(-9, 20, 5, [3.4, 1.7, 9], 58),
  },
  /* a left over a reef: out of it at the boats and the end of the island, and
   * from the boats at it, with the green ridges it is under */
  surfmotu: {
    file: 'motu-mana',
    wide: out(-13, -10, 5, [2.4, 1.7, 9], 68),
    near: {
      peel: -20, k: 5, lens: { on: 'surfer', eye: [5, 1.8, 24], at: [8.6, 2.9, 0], fov: 36 }, surfer: barrel(1),
    },
    panel: front(0, -20, 5, [3.6, 0.5, 5], [1.7, 1.2, -1], 54),
  },
  /* the photograph everybody has seen, and it is taken from a mile inland
   * down the longest lens there is: the fort, the red light and the crowd
   * on the wall, and the wave standing up behind the lot of them */
  surfforte: {
    file: 'forte-grande',
    wide: {
      peel: 40, k: 3, day: 'giant', air: 8,
      lens: { past: FORT, off: 870, up: 104, by: -14, at: [494, 42, 286], fov: 2.8 },
      surfer: down(14, 42),
    },
    /* the loading screen has its name where the light would be */
    cover: {
      peel: 60, k: 3, day: 'giant', air: 8,
      lens: { past: FORT, off: 870, up: 104, by: -14, at: [480, 42, 310], fov: 3.3 },
      surfer: down(14, 42),
    },
    near: {
      peel: 60, k: 3, day: 'giant',
      lens: { on: 'surfer', eye: [20, -2, 16], at: [0, 5, -3], fov: 56 },
      surfer: down(16, 38),
    },
    panel: {
      peel: 60, k: 3, day: 'giant',
      lens: { on: 'surfer', eye: [5.6, 0.2, -5.4], at: [1.2, 1.9, 2], fov: 60 },
      surfer: down(16, 36),
    },
  },
  /* the red cliffs, seen from inside it */
  surfniho: {
    file: 'niho-nui',
    wide: out(-18, 50, 5, [3, 1.8, 9], 70),
    near: mouth(3, 40, 5, [12, 2.2, 12], [9, 4.4, -5], 60),
    panel: out(-10, 40, 5, [3.4, 1.6, 9], 60),
  },
  /* the white ball on its bluff, over the end of the white water: half a mile
   * off, so from a long way down the line with the lens that brings it in */
  surffog: {
    file: 'foghorn-ledge',
    wide: {
      peel: 75, k: 5, lens: { on: 'surfer', eye: [16, 2.8, 40], at: [15, 3.8, 0], fov: 28 }, surfer: barrel(3),
    },
    near: mouth(1, 70, 5, [9, 1.9, 10], [6.4, 3.4, -5], 58),
    panel: out(-9, 40, 5, [2.6, 1.7, 9], 62),
  },
  /* on the edge of the step in the face of it, under the cliff */
  surfstair: {
    file: 'devils-stair',
    wide: mouth(2, -20, 5, [8, 1.8, 12], [7, 3.2, -3], 54, 39),
    near: out(-10, -20, 5, [3, 1.7, 9], 66),
    panel: out(-9, 0, 5, [3.2, 1.6, 9], 60),
  },
  /* no land for a hundred miles, so what says where it is is the bell */
  surfbank: {
    file: 'hundred-mile-bank',
    wide: {
      peel: 60, k: 5, lens: { past: BELL, off: 80, up: 6, by: 4, at: [0, -1.4, 0], atOn: 'surfer', fov: 7.6 }, surfer: barrel(4, { dz: [4, 3], u: [38, -1] }),
    },
    near: mouth(3, -40, 5, [13, 2, 14], [10, 5, -5], 60),
    panel: out(-10, -40, 2, [2.6, 1.8, 9], 62),
  },
  /* it breaks a stone's throw from the sand, and the sand is the best seat */
  surfcannon: {
    file: 'cannon-reef',
    wide: mouth(1, -20, 5, [7, 1.6, 7.5], [5.2, 2.4, -4], 56),
    near: {
      peel: -35, k: 5, lens: { eye: [175, 8, -62], at: [1, 0.9, 1], atOn: 'surfer', fov: 8.5 }, surfer: barrel(-1),
    },
    panel: front(-1, -25, 5, [3.4, 0.4, 4.4], [1.5, 1.1, -1], 54),
  },
  /* the castle and the flat mountain, and the low sun through the lip */
  surfbanshee: {
    file: 'banshee-head',
    wide: mouth(-1, -40, 5, [11, 1.9, 12], [9.4, 3.7, -5], 56),
    near: out(-15, -30, 5, [2.6, 1.6, 9], 70),
    panel: front(-2, -40, 5, [3.6, 0.4, 5], [2, 1.2, -1], 54),
  },
};

/* In the page: the world moved on to a picture's moment and its surfer put
 * where the picture wants them. */
export function pose(shot) {
  const S = window.__stills;
  const G = S.view.downhill;
  const { bikes: surfers, self, clock } = G;
  /* the fan off a board is thrown with Math.random: the same picture twice */
  let seed = 7;
  Math.random = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return seed / 4294967296;
  };
  surfers.alone(true);
  const day = shot.day || 'heavy';
  if (G.brk.size.id !== day) {
    G.setSize(day);
  }
  const { k, surfer: s } = shot;
  const B = G.brk;
  /* the second the curl is where the picture has it */
  let { t } = shot;
  if (t === undefined) {
    let a = k * B.period - 60;
    let b = k * B.period + 200;
    for (let i = 0; i < 50; i += 1) {
      const m = (a + b) / 2;
      if ((B.peelZ(k, m) - shot.peel) * B.dir < 0) {
        a = m;
      } else {
        b = m;
      }
    }
    t = (a + b) / 2;
  }
  const curl = [B.crestX(k, t) - B.bow(B.peelZ(k, t)), 0, B.peelZ(k, t)];
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  const him = {};
  if (s) {
    B.raw.point(him, k, first(s.u), B.raw.peelZ(k, t) + first(s.dz), t);
  }
  const from = { wave: curl, surfer: [him.x, him.y, him.z * B.dir] };
  const world = (v, on) => (from[on] ? [from[on][0] + v[0], from[on][1] + v[1], from[on][2] + v[2] * B.dir] : v);
  const { lens: L0 } = shot;
  const lens = { at: world(L0.at, L0.atOn || L0.on), fov: L0.fov || 85 };
  if (L0.past) {
    /* the far side of something in the world from the surfer, looking over it
     * at them: `off` metres behind it, `up` metres over the sea */
    const [x, y, z] = L0.past;
    const [dx, dz] = [x - from.surfer[0], z - from.surfer[2]];
    const l = Math.hypot(dx, dz) || 1;
    const by = L0.by || 0;
    lens.eye = [x + (dx * L0.off + dz * by) / l, L0.up, z + (dz * L0.off - dx * by) / l];
    lens.about = [x, y, z];
  } else {
    lens.eye = world(L0.eye, L0.on);
  }
  S.lens(lens);
  /* what else has to know how long the lens is, and how clear the air is */
  S.long = S.long || new S.SurfLens(S.view.scene, S.view.post.ink.mat.uniforms);
  S.long.set({ ...lens, air: shot.air || 1 });

  const at = (v, d) => (Array.isArray(v) ? v[0] + (v[1] || 0) * d + 0.5 * (v[2] || 0) * d * d : v);
  const P = {};
  const Q = {};
  /* how long they have been there, which is how long the line behind them is */
  const been = s && s.trail !== undefined ? s.trail : 3;
  const put = (now) => {
    clock.from = () => now;
    self.on = Boolean(s) && t - now <= been;
    if (!self.on) {
      return;
    }
    const { brk } = G;
    const R = brk.raw;
    const d = now - t;
    const e = 0.02;
    const where = (o, x) => {
      R.point(o, k, at(s.u, x - t), R.peelZ(k, x) + at(s.dz, x - t), x);
      o.x -= R.crestX(k, x);
      return o;
    };
    where(Q, now - e);
    where(P, now);
    const a = (at(s.aim || 0, d) * Math.PI) / 180;
    /* up the face, and along it square to that */
    const ul = Math.hypot(P.tx, P.ty) || 1;
    const U = [P.tx / ul, P.ty / ul, 0];
    const L = [U[1] * P.nz - U[2] * P.ny, U[2] * P.nx - U[0] * P.nz, U[0] * P.ny - U[1] * P.nx];
    const flip = L[2] < 0 ? -1 : 1;
    const f = [0, 1, 2].map((i) => Math.cos(a) * L[i] * flip + Math.sin(a) * U[i]);
    /* in the air it stands on nothing: `level` brings its deck round from the
     * face of the wave to flat */
    const v = s.level || 0;
    const n = [P.nx * (1 - v), P.ny * (1 - v) + v, P.nz * (1 - v)];
    const nl = Math.hypot(...n);
    const lift = at(s.lift || 0, d);
    const m = brk.dir;
    Object.assign(self, {
      x: P.x + R.crestX(k, now) + P.nx * lift,
      y: P.y + P.ny * lift,
      z: (P.z + P.nz * lift) * m,
      fx: f[0], fy: f[1], fz: f[2] * m, nx: n[0] / nl, ny: n[1] / nl, nz: (n[2] / nl) * m,
      vx: R.speed + (P.x - Q.x) / e, vy: (P.y - Q.y) / e, vz: ((P.z - Q.z) / e) * m,
      crouch: s.crouch === undefined ? 0.35 : s.crouch,
      lean: at(s.lean || 0, d) * m,
      yaw: at(s.yaw || 0, d) * m,
      rel: s.rel || 14,
      state: { ride: 1, air: 2 }[s.state || 'ride'],
      tube: Boolean(s.tube),
      grab: s.grab ? 1 : 0,
      claim: false,
      k, since: 99, z0: undefined, u: at(s.u, d),
    });
  };
  if (s && surfers.all[surfers.SELF].kit !== (s.kit || 0)) {
    surfers.wear(s.kit || 0);
  }
  /* long enough for the longest trail to be all there */
  for (let n = 180; n >= 0; n -= 1) {
    put(t - n / 60);
    S.tick();
  }
  put(t);
  return { x: self.x, y: self.y, z: self.z, peel: G.brk.peelZ(k, t), crest: G.brk.crestX(k, t), h: P.h, pit: P.pit, ph: P.ph };
}

/* A page with one spot standing in it, ready to be posed. */
export async function openSpot(map) {
  const page = await openPage({
    root, width: 640, height: 360, url: `/src/share/orbit.html?map=${map}&stills=1&unlock=1`,
  });
  await page.until('Boolean(window.__stills || window.__orbitError)', 300000);
  const error = await page.evaluate('window.__orbitError || ""');
  if (error) {
    await page.close();
    throw new Error(`${map}: ${error}`);
  }
  await page.evaluate("import('/scripts/lib/surflens.js').then((m) => { window.__stills.SurfLens = m.SurfLens; })");
  await page.until('Boolean(window.__stills.SurfLens)', 20000);
  return page;
}

/* One picture of it, as bytes. */
export async function take(page, shot, size) {
  const said = await page.cdp.send('Runtime.evaluate', {
    expression: `(async () => { window.__posed = (${pose.toString()})(${JSON.stringify(shot)}); return window.__stills.shoot(${JSON.stringify(size)}); })()`,
    awaitPromise: true,
    returnByValue: true,
  }, page.sessionId);
  if (said.exceptionDetails) {
    const d = said.exceptionDetails;
    throw new Error((d.exception && d.exception.description) || d.text);
  }
  return Buffer.from(said.result.value, 'base64');
}

const FILES = [
  { dir: 'cover', shot: 'wide', w: 1600, h: 900, most: 200000 },
  { dir: 'thumbs', shot: 'wide', w: 960, h: 540, most: 100000 },
  { dir: 'gate', shot: 'panel', w: 720, h: 448, most: 66000 },
];

/* The best of it that is no heavier than `most`. */
async function fit(page, shot, { w, h, most }) {
  let bytes = null;
  for (const quality of [0.88, 0.84, 0.8, 0.75, 0.7]) {
    bytes = await take(page, shot, { w, h, quality });
    if (bytes.length <= most) {
      break;
    }
  }
  return bytes;
}

async function main() {
  const argv = process.argv.slice(2);
  let large = '';
  let menus = true;
  const spots = [];
  while (argv.length) {
    const a = argv.shift();
    if (a === '--large' || a === '--only') {
      large = argv.shift() || '';
      menus = a === '--large';
    } else if (SHOTS[a]) {
      spots.push(a);
    } else {
      console.log(`surf-pictures: no spot called ${a}. There are: ${Object.keys(SHOTS).join(', ')}`);
      process.exitCode = 1;
      return;
    }
  }
  for (const map of spots.length ? spots : Object.keys(SHOTS)) {
    const page = await openSpot(map);
    try {
      for (const f of menus ? FILES : []) {
        const bytes = await fit(page, (f.dir === 'cover' && SHOTS[map].cover) || SHOTS[map][f.shot], f);
        await writeFile(join(root, 'assets', f.dir, `${map}.jpg`), bytes);
        console.log(`  assets/${f.dir}/${map}.jpg, ${(bytes.length / 1024).toFixed(0)} kB`);
      }
      if (large) {
        await mkdir(large, { recursive: true });
        for (const [i, shot] of ['wide', 'near'].entries()) {
          const file = join(large, `${SHOTS[map].file}-${i + 1}.jpg`);
          await writeFile(file, await take(page, SHOTS[map][shot], { w: 1920, h: 1080, quality: 0.92 }));
          console.log(`  ${file}`);
        }
      }
      for (const line of page.errors) {
        console.log(`    page said: ${line}`);
      }
    } finally {
      await page.close();
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
