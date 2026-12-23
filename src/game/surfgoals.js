/*
 * surfgoals.js: things to go and do on the big wave, and which are done. No
 * browser in it but the one key it keeps them under.
 *
 * Three are up at a time, the first three not yet done, easy ones first, so
 * there is always one to be had on the next wave. They are done in either
 * mode and on any size unless they say so.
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

const KEY = 'webfpv.surf.goals.v1';
export const UP = 3;

/*
 * `on` is asked once a wave ends, of { list, mark, tube, fell, made, full,
 * size, mode, steered }, or with `heat` once a heat does, of { total, place,
 * marks, size, mode, alone, steered }. `steered` false is hands that never
 * touched a rail: a board left to itself has done nothing, and is given
 * nothing for it.
 */
const has = (w, f) => w.list.some(f);
const count = (w, f) => w.list.filter(f).length;
export const GOALS = [
  { id: 'ride', says: 'Ride a wave all the way in', on: (w) => w.made },
  { id: 'lip', says: 'Hit the lip', on: (w) => has(w, (t) => t.name === 'Off the lip') },
  { id: 'tube', says: 'Come out of a barrel', on: (w) => has(w, (t) => t.kind === 'tube') },
  { id: 'air', says: 'Land an air', on: (w) => has(w, (t) => t.kind === 'air') },
  { id: 'late', says: 'Let go of the rope late and make the drop', on: (w) => has(w, (t) => t.name === 'Late drop') },
  { id: 'cut', says: 'Turn back to the lip with a cutback', on: (w) => has(w, (t) => t.name === 'Cutback') },
  { id: 'six', says: 'Score a 6 on one wave', on: (w) => w.mark >= 6 },
  { id: 'grab', says: 'Land an air with a hand on the board', on: (w) => has(w, (t) => t.held > 0) },
  { id: 'flow', says: 'Fill the flow bar', on: (w) => w.full },
  { id: 'deep', says: 'Stay three seconds in one barrel and come out', on: (w) => has(w, (t) => t.kind === 'tube' && t.secs >= 3) },
  { id: 'slide', says: 'Lean back in a turn off the top and slide the tail', on: (w) => has(w, (t) => t.name === 'Tail slide') },
  { id: 'win', says: 'Win a heat', heat: (h) => h.alone && h.place === 1 },
  { id: 'spin', says: 'Land an air 360', on: (w) => has(w, (t) => t.spins >= 2) },
  { id: 'flip', says: 'Land a backflip', on: (w) => has(w, (t) => t.flips >= 1) },
  { id: 'twice', says: 'Two barrels on one wave', on: (w) => count(w, (t) => t.kind === 'tube') >= 2 },
  { id: 'giant', says: 'Ride a giant all the way in', on: (w) => w.made && w.size === 'giant' },
  { id: 'eight', says: 'Score an 8 on one wave', on: (w) => w.mark >= 8 },
  { id: 'all', says: 'A turn, an air and a barrel on one wave', on: (w) => ['turn', 'air', 'tube'].every((k) => has(w, (t) => t.kind === k)) },
  { id: 'clean', says: 'Finish a heat without a wipeout', heat: (h) => h.falls === 0 },
  { id: 'hand', says: 'Score a 6 in Manual', on: (w) => w.mode === 'manual' && w.mark >= 6 },
  { id: 'fifteen', says: 'Score 15 in a heat', heat: (h) => h.total >= 15 },
  { id: 'five', says: 'Five seconds in one barrel on a giant', on: (w) => w.size === 'giant' && has(w, (t) => t.kind === 'tube' && t.secs >= 5) },
  { id: 'nine', says: 'Score a 9 on one wave', on: (w) => w.mark >= 9 },
  { id: 'king', says: 'Win a heat of giants in Manual', heat: (h) => h.alone && h.place === 1 && h.size === 'giant' && h.mode === 'manual' },
];

export class SurfGoals {
  constructor(store = null) {
    this.done = new Set();
    try {
      /* a browser told to keep nothing throws at the very name of the store */
      this.store = store || globalThis.localStorage;
      const v = JSON.parse(this.store.getItem(KEY) || '[]');
      for (const id of Array.isArray(v) ? v : []) {
        if (GOALS.some((g) => g.id === id)) {
          this.done.add(id);
        }
      }
    } catch (e) {
      /* private mode, or somebody else's words under the key: none done */
    }
  }

  /* The three to go for. */
  up() {
    return GOALS.filter((g) => !this.done.has(g.id)).slice(0, UP);
  }

  /* Told how a wave went (`kind` 'on') or a heat ('heat'): the ones it did.
   * Any of them counts, and not only the three that are up. */
  tell(kind, what) {
    if (what.steered === false) {
      return [];
    }
    const got = GOALS.filter((g) => g[kind] && !this.done.has(g.id) && g[kind](what));
    if (got.length) {
      for (const g of got) {
        this.done.add(g.id);
      }
      try {
        this.store.setItem(KEY, JSON.stringify([...this.done]));
      } catch (e) {
        /* it lasts the session */
      }
    }
    return got;
  }
}
