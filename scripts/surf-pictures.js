/*
 * surf-pictures.js: take every picture the menus have of the real surf spots
 * again, with one command:
 *
 *   node scripts/surf-pictures.js              all of them
 *   node scripts/surf-pictures.js surfmotu     one spot, or a few
 *   node scripts/surf-pictures.js --large DIR  and the two of each spot at
 *                                              1920 by 1080, into DIR
 *   node scripts/surf-pictures.js --only DIR   those alone, nothing in assets
 *
 * Three files a spot, as Ryujin Point has: assets/thumbs/<spot>.jpg, 960 by
 * 540, on the track page, the way in and the Steam slip; assets/cover, 1600
 * by 900, behind the loading screen; and assets/gate, 720 by 448, the panel
 * on the Mini games page. The first two are one picture, `wide`, with what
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
 * The lens is in the world's metres. `fov` is degrees from top to bottom,
 * and where a place is known by a photograph taken from a long way off, it
 * is as long as that one was.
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
 * A picture: { t, k, lens: { eye, at, fov }, surfer }.
 *   t   the sea's clock, seconds; k the wave the surfer is on
 *   day      which swell, 'clean', 'heavy' or 'giant'; heavy if it says none
 *   air      how many times clearer than it is the air may be: a photograph
 *            from a mile off waits for the day it is
 *   surfer   { kit, dz, u, aim, lean, yaw, crouch, tube, state, lift,
 *     level, trail }
 *     dz and u are [where, how fast, how fast that changes], now and per
 *     second, so that the trail bends as the ride did. `aim` is where the
 *     nose points on the face, degrees: 0 down the line, 90 straight up,
 *     -90 straight down. `trail` is how many seconds of the line behind the
 *     board there are: inside a barrel the water takes all of it up over the
 *     roof, and a long one reads as a rope.
 */
export const SHOTS = {
  /* a left over a reef: from the boats' side, in through the mouth of it to
   * the green mountain and the judges' tower on its legs */
  surfmotu: {
    file: 'motu-mana',
    wide: {
      t: 145, k: 9,
      lens: { eye: [14, 2.4, -1.3], at: [19.4, 3.2, -24.3], fov: 60 },
      surfer: { dz: [1.5, 1], u: [38, 0], tube: true, aim: 2, crouch: 0.7, trail: 0.4 },
    },
    near: {
      t: 145, k: 9,
      lens: { eye: [19.5, 2, -22.3], at: [14.8, 3.6, -6.3], fov: 46 },
      surfer: { dz: [-7, 2], u: [37, 1], tube: true, crouch: 0.7, trail: 0.4 },
    },
    panel: {
      t: 145, k: 9,
      lens: { eye: [18.5, 2, -20], at: [13.3, 2.8, -6.3], fov: 44 },
      surfer: { dz: [-7, 2], u: [37.5, 1], tube: true, crouch: 0.7, trail: 0.3 },
    },
  },
  /* the photograph everybody has seen, and it is taken from a mile inland
   * down the longest lens there is: the fort, the red light and the crowd
   * on the wall, and the wave standing up behind the lot of them */
  surfforte: {
    file: 'forte-grande',
    wide: {
      t: 64.2, k: 3, day: 'giant', air: 8,
      lens: { eye: [1250, 100, 705], at: [494.5, 37, 286], fov: 2.7 },
      surfer: { dz: [24, 9], u: [42, -6], aim: -35, crouch: 0.7, yaw: 0.9, lean: 0.5 },
    },
    /* the loading screen has its name where the light would be */
    cover: {
      t: 64.2, k: 3, day: 'giant', air: 8,
      lens: { eye: [1250, 100, 705], at: [479, 40.8, 314], fov: 3.6 },
      surfer: { dz: [24, 9], u: [42, -6], aim: -35, crouch: 0.7, yaw: 0.9, lean: 0.5 },
    },
    near: {
      t: 102, k: 5, day: 'giant',
      lens: { eye: [146, 3, 74], at: [118.1, 13, 91], fov: 48 },
      surfer: { dz: [9, 7, 3], u: [36.5, -6, 2], aim: -35, crouch: 0.8, yaw: 1.2, lean: 0.7, trail: 0.5 },
    },
    panel: {
      t: 102, k: 5, day: 'giant',
      lens: { eye: [143, 3, 74], at: [127, 10.6, 105], fov: 42 },
      surfer: { dz: [9, 7, 3], u: [36.5, -6, 2], aim: -35, crouch: 0.8, yaw: 1.2, lean: 0.7, trail: 0.3 },
    },
  },
  /* the red cliffs, seen from inside it */
  surfniho: {
    file: 'niho-nui',
    wide: {
      t: 97, k: 5,
      lens: { eye: [79.9, 4, 35.9], at: [89.9, 7, 73.9], fov: 60 },
      surfer: { dz: [-7, 2], u: [37, 1], tube: true, crouch: 0.7, trail: 0.4 },
    },
    near: {
      t: 99, k: 5,
      lens: { eye: [123.9, 2.6, 105.7], at: [113.4, 6.4, 85.7], fov: 46 },
      surfer: { dz: [-6, 3], u: [36, 0.5], tube: true, crouch: 0.7, trail: 0.4 },
    },
    panel: {
      t: 97, k: 5,
      lens: { eye: [78.9, 2.4, 46.9], at: [79.9, 3.4, 73.9], fov: 48 },
      surfer: { dz: [-0.5, 3], u: [37.5, -1], aim: -10, crouch: 0.7, yaw: -0.9, lean: 0.4, trail: 0.3 },
    },
  },
  /* the white ball on its bluff, over the end of the white water */
  surffog: {
    file: 'foghorn-ledge',
    wide: {
      t: 104, k: 5,
      lens: { eye: [172, 3, 146], at: [161.5, 8, 106], fov: 38 },
      surfer: { dz: [3, 4], u: [37, -3], aim: -25, crouch: 0.7, yaw: 1, lean: 0.6, trail: 0.8 },
    },
    near: {
      t: 104, k: 5,
      lens: { eye: [160, 2.4, 122.6], at: [152.5, 5.8, 104.6], fov: 42 },
      surfer: { dz: [2, 4], u: [36, -4], aim: -35, crouch: 0.8, yaw: 1.1, lean: 0.7, trail: 0.9 },
    },
    panel: {
      t: 104, k: 5,
      lens: { eye: [149, 2.4, 88.6], at: [150, 3.4, 115.6], fov: 48 },
      surfer: { dz: [-0.5, 3], u: [37.5, -1], aim: -10, crouch: 0.7, yaw: -0.9, lean: 0.4, trail: 0.3 },
    },
  },
  /* off the step in the face of it, under the cliff */
  surfstair: {
    file: 'devils-stair',
    wide: {
      t: 84, k: 5,
      lens: { eye: [-12.7, 2.6, -7.6], at: [-19.7, 5, -29.6], fov: 48 },
      surfer: { dz: [2, 3], u: [36, -6], state: 'air', lift: [1.5, 1], aim: -20, crouch: 0.4, level: 0.6 },
    },
    near: {
      t: 84, k: 5,
      lens: { eye: [-14.7, 2.2, -5.6], at: [-21.7, 4.6, -18.6], fov: 44 },
      surfer: { dz: [5, 3], u: [36, -6], state: 'air', lift: [1.2, 1], aim: -15, crouch: 0.5, level: 0.7 },
    },
    panel: {
      t: 84, k: 5,
      lens: { eye: [-21.2, 2.4, -38.6], at: [-21.7, 3.4, -11.6], fov: 48 },
      surfer: { dz: [-2, 3], u: [37.5, 0.5], tube: true, crouch: 0.7, trail: 0.3 },
    },
  },
  /* no land for a hundred miles, so what says where it is is the bell */
  surfbank: {
    file: 'hundred-mile-bank',
    wide: {
      t: 118.6, k: 5,
      lens: { eye: [302, 6, 485], at: [261, 7.6, 370], fov: 9.6 },
      surfer: { dz: [27, 8], u: [39, -4], aim: -25, crouch: 0.7, yaw: 1, lean: 0.7, trail: 1.5 },
    },
    near: {
      t: 116, k: 5,
      lens: { eye: [159.6, 3.4, 84.5], at: [142.6, 9.6, 61.5], fov: 46 },
      surfer: { dz: [11, 6], u: [34, -3], aim: -15, crouch: 0.8, yaw: 1.2, lean: 0.9 },
    },
    panel: {
      t: 116, k: 5,
      lens: { eye: [159.6, 2.4, 34.5], at: [150.6, 6, 66.5], fov: 40 },
      surfer: { dz: [0, 3], u: [37.5, -1], aim: -10, crouch: 0.7, yaw: -0.9, lean: 0.4, trail: 0.3 },
    },
  },
  /* it breaks a stone's throw from the sand, and the sand is the best seat */
  surfcannon: {
    file: 'cannon-reef',
    wide: {
      t: 84, k: 5,
      lens: { eye: [175, 8, -62], at: [70, 1.6, -63.5], fov: 11.5 },
      surfer: { dz: [-1, 1], u: [37, 0.5], tube: true, aim: -3, crouch: 0.7, trail: 0.6 },
    },
    near: {
      t: 81, k: 5,
      lens: { eye: [24.9, 2.2, -31.6], at: [29.7, 3, -52.6], fov: 60 },
      surfer: { dz: [0, 1], u: [37, 0.5], tube: true, aim: -3, crouch: 0.7, trail: 0.4 },
    },
    panel: {
      t: 78.7, k: 5,
      lens: { eye: [7.9, 2.2, -27.7], at: [4.2, 2.8, -10.7], fov: 40 },
      surfer: { dz: [-6, 3], u: [37, 0.5], tube: true, crouch: 0.7, trail: 0.3 },
    },
  },
  /* the castle and the flat mountain, and the low sun through the lip */
  surfbanshee: {
    file: 'banshee-head',
    wide: {
      t: 87.7, k: 5,
      lens: { eye: [14.8, 3, -54], at: [14.8, 6.8, -28], fov: 46 },
      surfer: { dz: [-9, 1.5], u: [40, 0.7], tube: true, crouch: 0.7, trail: 0.4 },
    },
    near: {
      t: 87.7, k: 5,
      lens: { eye: [11.3, 2.4, -36], at: [8.4, 4.2, -19], fov: 40 },
      surfer: { dz: [-9, 3], u: [37, 0.7], tube: true, crouch: 0.7, trail: 0.4 },
    },
    panel: {
      t: 87.7, k: 5,
      lens: { eye: [11.3, 2.4, -36], at: [7, 3.1, -19], fov: 40 },
      surfer: { dz: [-9, 3], u: [37.5, 0.7], tube: true, crouch: 0.7, trail: 0.3 },
    },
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
  /*
   * A LONG LENS BRINGS A THING NEAR, and the pen has to know. What is drawn
   * round in ink, and what is taken for the sky and glows as it does, is
   * told by how far off it is, for the lens a pilot has: a fort through a
   * long one is as big in the picture as one across the road and had no
   * line on it.
   */
  const near = Math.max(1, Math.tan((60 * Math.PI) / 360) / Math.tan(((shot.lens.fov || 85) * Math.PI) / 360));
  const pen = S.view.post.ink.mat.uniforms;
  S.pen = S.pen || { start: pen.uFadeStart.value, end: pen.uFadeEnd.value, sky: pen.uSkyDepth.value };
  pen.uFadeStart.value = S.pen.start * near;
  pen.uFadeEnd.value = S.pen.end * near;
  pen.uSkyDepth.value = Math.min(S.pen.sky * near, pen.uFar.value * 0.9);
  /*
   * AND THE PLACE HAS TO KNOW TOO. A boat, a crowd and a tree far off are drawn
   * plainer (src/maps/surf/build.js, as the scene is drawn), told by how far the
   * camera is: the bell buoy, filling a quarter of the picture, was drawn with
   * no legs. So while that is asked, and only then, the camera is as near as
   * its lens makes it.
   */
  const { scene } = S.view;
  if (!S.asked) {
    S.asked = scene.onBeforeRender;
    scene.onBeforeRender = (...all) => {
      const eye = S.shell.camera.position;
      const was = eye.clone();
      eye.set(...S.close);
      S.asked.apply(scene, all);
      eye.copy(was);
    };
  }
  S.close = shot.lens.at.map((v, i) => v + (shot.lens.eye[i] - v) / near);
  /*
   * The water as well: its paint is plainer the further off it is, and a swell
   * well out is let go flat (src/maps/surf/sea.js, `dist`), which
   * through the longest lens was the wave the picture is of. It has no number
   * of its own for a lens, so it is given one here.
   */
  if (!S.reach) {
    S.reach = { value: 1 };
    const line = 'vec3 dir = to / dist;';
    let found = 0;
    scene.traverse((o) => {
      const m = o.material;
      if (m && m.fragmentShader && m.fragmentShader.includes(line) && !m.uniforms.uReach) {
        m.uniforms = { ...m.uniforms, uReach: S.reach };
        m.fragmentShader = `uniform highp float uReach;\n${m.fragmentShader.replace(line, `${line}\n  dist /= uReach;`)}`;
        m.needsUpdate = true;
        found += 1;
      }
    });
    if (!found) {
      throw new Error('surf-pictures: the sea no longer says how far off it is in the words this looks for (src/maps/surf/sea.js, dist)');
    }
  }
  S.reach.value = near;
  /* how far the eye goes through the air of the place, for a lens that long */
  const thin = shot.air || 1;
  const { fog } = S.view.scene;
  S.air = S.air || { near: fog.near, far: fog.far, seas: new Map() };
  fog.near = S.air.near * thin;
  fog.far = S.air.far * thin;
  S.view.scene.traverse((o) => {
    const u = o.material && o.material.uniforms && o.material.uniforms.uAir;
    if (u) {
      const was = S.air.seas.get(u) || u.value.clone();
      S.air.seas.set(u, was);
      u.value.set(was.x * thin, was.y * thin, was.z / thin, was.w);
    }
  });
  const { t, k, surfer: s } = shot;
  S.lens(shot.lens);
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
