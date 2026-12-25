/*
 * runout.js: a run of each of the games on the ground from wherever it is to
 * its results, as fast as the machine goes: the game's own bot has the hands
 * and the frames are called one after another and not waited for. For a check
 * that is about what comes after the run.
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

const HANDS_RUN = {
  dhsteps: 'r.read = () => Object.assign(r.sticks, { pedal: 1, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, pop: false, keys: false }); r.held = false;',
  surf: "const { SurfBot } = await import('/src/game/surfbot.js'); const b = new SurfBot(0.9, 5); r.read = () => b.think(r.model, 1 / 60, r.t);",
  drhoshi: "const { DriftBot, planOf } = await import('/src/game/drift/bot.js'); r.held = false; r.count = 0; r.countSaid = 0; const b = new DriftBot(r.C, planOf(r.C, 1), 3); r.readHands = function () { const i = b.drive(1 / 60, this.me.car, null); Object.assign(this.me.input, { throttle: i.throttle, brake: i.brake, steer: i.steer, hand: i.hand, clutch: 0, shift: 0 }); };",
  gtring: "const m = await import('/src/game/gt/driver.js'); r.laps = 1; r.race.laps = 1; const c = r.player; const d = new m.Driver(c.spec, { ...m.DRIVERS[0], name: 'x' }, 0.9, 5); d.put(c.s, c.d, c.speed); c.model = d.car; c.bot = d;",
};

/* Any other track of a game is driven as the one written down for it, and the
 * wharf and the station street are drift's too. */
const handsFor = (map) => HANDS_RUN[map] || HANDS_RUN[{ dr: 'drhoshi', do: 'drhoshi', ek: 'drhoshi', gt: 'gtring', dh: 'dhsteps' }[map.slice(0, 2)]] || HANDS_RUN.surf;

export const RUN_OUT = (map) => `const r = window.__ride(); ${handsFor(map)} let n = 0; while (r.state !== 'done' && n < 40000) { r.frame(1000 / 60, null, false); n += 1; if (n % 300 === 0) await new Promise((k) => setTimeout(k, 0)); } delete r.read; delete r.readHands; return r.state;`;
