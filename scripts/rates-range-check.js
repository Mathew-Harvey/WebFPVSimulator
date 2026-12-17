/*
 * rates-range-check.js: every profile the Rates screen can store is a
 * config the compiled module takes, on every shipped tune.
 *
 * WHY THIS EXISTS. bug-4bcca4f8, 2026-12-16: "wont open in chrome but will
 * in incognito mode on chrome", and the boot screen said "WebFPV failed to
 * start: divide by zero". The Rates screen offered Throttle mid up to 1.00,
 * which is thr_mid 100, the top of Betaflight's own CLI range. Betaflight
 * builds its throttle curve in initRcProcessing (fc/rc.c), dividing by the
 * square of the distance from the mid to each point above it, and at
 * thr_mid 100 that distance is zero for the last point. On a flight
 * controller's ARM core an integer divide by zero quietly gives 0, so the
 * firmware has never minded; in WebAssembly it traps. The trap is a throw out of
 * sim_init, not a refused code, so it walked past the shell's fallback for
 * a refused config, and the stored profile went into every boot after it.
 * Incognito has no stored profile, so it booted.
 *
 * The profile is the menu's: normaliseRates clamps whatever is stored onto
 * the fields' ranges and ratesDiff writes every line of it, every time, at
 * the end of the config (configs/rates.js). So what reaches the module
 * from the menu is exactly what these ranges allow, and this check walks
 * them: every rate system's three fields at both ends on every axis, every
 * throttle limit, and the throttle curve's mid across its whole range at
 * no expo, half and full. Each config goes into a fresh instance of
 * dist/sim.wasm, the shell's join (composeConfig), and is stepped for a
 * moment after, because a trap can as well be in the loop as in the init.
 * It fails on any throw and on any refused code. A profile stored by the
 * build before the fix, thr_mid 100, is checked by name.
 *
 * Run it with `npm run check:ratesrange`. Seconds, no browser.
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

import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Sim, SIM_OK, simErrorName } from '../tests/lib/simmod.js';
import { TUNES } from '../configs/registry.js';
import {
  RATE_AXES, RATE_DEFAULTS, RATE_FIELDS, RATE_TYPES, THROTTLE_CAP_CHOICES, THROTTLE_CURVE_FIELDS,
  normaliseRates, rateField,
} from '../configs/rates.js';
import { composeConfig, RATES_KEEP } from '../src/fc/dump.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const mod = new WebAssembly.Module(await readFile(join(root, 'dist/sim.wasm')));

/* The imports simmod's loadSim gives, on a module compiled once: a fresh
 * instance per config, so one config's trap cannot leave the next one a
 * half applied module to start from. */
function stubImports() {
  return new Proxy({}, { get: () => new Proxy({}, { get: () => () => 0 }) });
}
function freshSim() {
  const instance = new WebAssembly.Instance(mod, stubImports());
  if (typeof instance.exports._initialize === 'function') {
    instance.exports._initialize();
  }
  return new Sim(instance.exports);
}

/* The config the shell would fly, the way it joins one, and what the
 * module made of it: null when it took it and flew, else why not. */
function fly(tuneText, rates) {
  const text = composeConfig(tuneText, rates, RATES_KEEP, '');
  const sim = freshSim();
  try {
    const code = sim.init(text);
    if (code !== SIM_OK) {
      return `sim_init returned ${simErrorName(code)}`;
    }
    sim.setCellVoltage(4.2);
    for (let i = 0; i < 25; i += 1) {
      sim.input(i * 0.004, (i % 3) - 1, 0.4, -0.3, i % 2 ? 1 : 0);
      sim.e.sim_step(4);
    }
    return null;
  } catch (e) {
    return `${e.constructor.name}: ${e.message}`;
  }
}

/* The profiles: a name and the rates, as the menu would store them. */
function profiles() {
  const out = [];
  for (const type of RATE_TYPES) {
    for (const key of RATE_FIELDS) {
      const spec = rateField(type, key);
      for (const v of [spec.cliMin, spec.cliMax]) {
        const r = normaliseRates({ type });
        for (const axis of RATE_AXES) {
          r[axis][key] = v;
        }
        out.push([`${type} ${key} ${v} on every axis`, r]);
      }
    }
  }
  for (const cap of THROTTLE_CAP_CHOICES) {
    out.push([`throttle limit ${cap}`, normaliseRates({ ...RATE_DEFAULTS, throttleCap: cap })]);
  }
  const mid = THROTTLE_CURVE_FIELDS.thrMid;
  const expo = THROTTLE_CURVE_FIELDS.thrExpo;
  for (const e of [expo.cliMin, Math.round((expo.cliMin + expo.cliMax) / 2), expo.cliMax]) {
    for (let m = mid.cliMin; m <= mid.cliMax; m += 1) {
      out.push([`thr_mid ${m} thr_expo ${e}`, normaliseRates({ ...RATE_DEFAULTS, thrMid: m, thrExpo: e })]);
    }
  }
  /* What the build before the fix could store, read back as the next
   * boot reads it. */
  out.push(['a stored thr_mid 100 (bug-4bcca4f8), no expo', normaliseRates({ ...RATE_DEFAULTS, thrMid: 100, thrExpo: 0 })]);
  out.push(['a stored thr_mid 100 (bug-4bcca4f8), full expo', normaliseRates({ ...RATE_DEFAULTS, thrMid: 100, thrExpo: 100 })]);
  return out;
}

const list = profiles();
let failed = 0;
let flown = 0;
console.log('rates-range-check: every profile the Rates screen can store, against the compiled module\n');
for (const tune of TUNES) {
  const tuneText = await readFile(join(root, 'configs', `${tune.id}.diff`), 'utf8');
  let bad = 0;
  for (const [name, rates] of list) {
    flown += 1;
    const why = fly(tuneText, rates);
    if (why) {
      bad += 1;
      failed += 1;
      console.log(`FAIL  ${tune.id}: ${name}: ${why}`);
    }
  }
  console.log(`${bad === 0 ? ' ok ' : 'FAIL'}  ${tune.id}: ${list.length - bad} of ${list.length} profiles taken and flown`);
}
console.log(`\n${flown - failed} of ${flown} configs taken and flown`);
process.exit(failed === 0 ? 0 : 1);
