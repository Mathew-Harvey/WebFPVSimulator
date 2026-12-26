/*
 * mapcat.js: the black cat, on a freestyle map whose builder put one there.
 * The owner's ask of 2026-12-07: "Also in the map builder a the cat, again
 * with a way to introduce the cat and what is does".
 *
 * It is the yard cat (src/maps/yardtrack/), mind, body and drawing, word for
 * word: it stalks the quad, crouches, pounces, bats at it and never touches
 * it. What a yard gives it and a map does not is a track to live round, so
 * this makes it one: the patch of ground the builder gave it (the piece's
 * Roam, a square that far each way of where it was put), with whatever is
 * solid there read from the map's own colliders, as a yard's cat reads its
 * yard's. When the map has a race (./gaterace.js) its gates and its line go
 * in too, so the cat keeps out of a gate's mouth and lies in wait beside the
 * line, as it does on a yard track.
 *
 * SIZE. A cat's metres are the yard's own unit, and Size is how many world
 * metres one of them is: 1 is a cat as big as a real one beside a five inch,
 * 2 (the piece's default) a manga cat that reads from the air.
 *
 * FOR THE LATENCY RULE, per cat: the yard cat's own cost, one draw call
 * while it is in view and none while it is not, about ten microseconds of
 * thinking a frame, no texture, no download, and nothing compiled in flight
 * (it is in the scene before the map's programs are warmed). A map flies at
 * most MAX_CATS of them; the builder says so of any past that. A map with
 * none builds nothing here and pays nothing.
 *
 * A CAT THAT THROWS IS PUT AWAY, never the map: a throw building one leaves
 * the map with no cat, and a throw in its step hides it for the rest of the
 * visit, so a fault in the cat can neither stop a map loading nor raise the
 * frame fault banner over a flight.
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

import { makeCat } from '../yardtrack/catdraw.js';
import { mapCatTrack, MAX_CATS } from './mapcattrack.js';

export { MAX_CATS };

/*
 * Every cat the map flies, added to `scene` before the map's programs are
 * warmed. `items` are the placed map's items (./place.js), `race` the map's
 * race or null, `spawn` where a run starts, `colliders` the map's built
 * collider set, `sun` its sun, `floorAt(x, z)` the ground where it is not
 * level. Returns { cats, update(step), stats() }.
 */
export function addMapCats({
  scene, items, race = null, spawn = null, colliders = null, shell, lite = false, sun = null, floorAt = null,
}) {
  const cats = [];
  const placedCats = items.filter((it) => it.el && it.el.type === 'cat').slice(0, MAX_CATS);
  for (const it of placedCats) {
    try {
      const track = mapCatTrack(it, race);
      const cat = makeCat({
        track,
        colliders,
        parts: null,
        starts: spawn ? [spawn] : null,
        camera: shell.camera,
        craftAt: () => (shell.quad ? shell.quad.position : null),
        lite,
        sun,
        renderer: shell.renderer,
      });
      if (cat) {
        scene.add(cat.mesh);
        cats.push(cat);
      }
    } catch (e) {
      console.error('cat: this one is not on the map', e);
    }
  }
  return {
    cats,
    update(step) {
      for (const cat of cats) {
        if (cat.mesh.userData.broken) {
          continue;
        }
        try {
          cat.update(step);
          if (floorAt) {
            /* real ground is not level, and the cat goes up and down it */
            cat.mesh.position.y = floorAt(cat.mesh.position.x, cat.mesh.position.z);
          }
        } catch (e) {
          cat.mesh.userData.broken = true;
          cat.mesh.userData.off = true;
          cat.mesh.visible = false;
          console.error('cat: put away for this visit', e);
        }
      }
    },
    stats: () => cats.map((c) => c.stats()),
  };
}
