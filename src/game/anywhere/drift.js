/*
 * drift.js: the drift cars on a map a pilot made. The same cars, runs, battles
 * and film as anywhere (../drift/drive.js), told what there is here: a judged
 * run along every way there is (./ways.js), and the whole map to drive.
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

import * as THREE from 'three';
import { CarFx, rubber } from '../../car/fx.js';
import { veilInk } from '../../car/veil.js';
import { Drive } from '../drift/drive.js';
import { driftCourse } from '../drift/course.js';
import { Back } from './site.js';
import { Laid } from './laid.js';

const FREE = ['Free drive'];

export function driftHere(kit) {
  const { dh: at } = kit;
  const ready = kit.own ? Promise.resolve() : kit.drifters();
  return ready.then(() => class extends Drive {
    constructor(dh, root, env) {
      super(adapter(kit), root, env);
      at.driving = this;
      kit.seated(true);
    }

    dispose() {
      super.dispose();
      at.driving = null;
      this.dh.unlay();
      kit.seated(false);
    }
  });
}

function adapter(kit) {
  const { dh: at, map, site, made, own } = kit;
  const S = site;
  const { ground } = S;
  /* the road the map's own drift cars are on is driven the way they drive it,
   * and its scores are the ones it always had */
  const native = own ? driftCourse(at.traffic, { id: S.id, name: S.name }) : null;
  if (native && S.ways.length) {
    /* theirs first */
    const mid = Math.floor(native.n / 2);
    const i = S.ways.findIndex((w) => w.kind === 'road' && w.pts.some((p) => (p.x - native.x[mid]) ** 2 + (p.z - native.z[mid]) ** 2 < 2));
    if (i > 0) {
      const [w] = S.ways.splice(i, 1);
      S.ways.unshift(w);
      S.raceAt = S.ways.findIndex((q) => q.race);
      S.trialAt = S.raceAt >= 0 ? S.raceAt : S.ways.findIndex((q) => q.trial);
      S.at = -1;
    }
  }
  const back = new Back(S);
  let laid = null;
  let laidFor = -1;
  const unlay = () => {
    if (laid) {
      laid.dispose();
      laid = null;
    }
    laidFor = -1;
  };
  /* A track's picture has bloom on it, from 0.78 up (src/render/post.js): the
   * town's white smoke glowed there like a lamp. */
  const smoke = new THREE.Color(made.race ? 0xdcd6cc : 0xf4efe6);
  const shade = new THREE.Color(0xaea4cc);
  return {
    own: true,
    films: own,
    kind: 'drift',
    id: S.id,
    course: { name: S.name },
    map,
    look: made.look || { groundId: 'grass' },
    quality: at.quality,
    light: kit.light,
    carSet: made.carSet || { hide() {} },
    guests: own ? at.guests : at.drifters.guests,
    self: at.self,
    low: made.low || null,
    clear: at.clear,
    fxFor: own ? at.fxFor : (most) => {
      const T = made.look && made.look.time;
      const c = smoke.clone();
      const s = shade.clone();
      if (T && T.flats) {
        const f = T.flats.map((v) => Math.sqrt(v));
        c.setRGB(c.r * f[0], c.g * f[1], c.b * f[2]);
        s.setRGB(s.r * f[0], s.g * f[1], s.b * f[2]);
      }
      const fx = new CarFx({
        light: c, shade: s, ink: T && T.ink != null ? T.ink : 0x2a2438, most, skids: true, ribs: rubber(most),
      });
      veilInk(map.post, fx);
      return fx;
    },
    floor: (x, z) => ground.floor(x, z),
    under: (x, z, y) => ground.under(x, z, y + 0.4),
    tyres: () => S.tyres(),
    parts: S.ways.length ? S.ways.map((w) => w.name) : FREE,
    /* nothing to be judged on */
    freeOnly: !S.ways.length,
    raceable: S.raceable,
    why: S.why,
    refused: kit.refused,
    courseFor: (which, from = which) => {
      const i = which < 0 ? from : which;
      const w = S.pick(i);
      if (laidFor !== i) {
        unlay();
        laidFor = i;
        if (w && w.kind !== 'road') {
          laid = new Laid(S.course(i), (x, z) => ground.floor(x, z), { flat: !ground.land });
          map.scene.add(laid.mesh);
        }
      }
      if (i === 0 && native) {
        native.part = w ? w.name : 'The road';
        native.way = w;
        return native;
      }
      return S.course(i);
    },
    wallsFor: () => S.sides,
    /* stones in the road only where there is a road of the map's own */
    paved: (C) => Boolean(C.way && C.way.kind === 'road'),
    back,
    gone: (car) => S.gone(car.x, car.y, car.z) || ground.within(car.x, car.z, car.y),
    unlay,
  };
}
