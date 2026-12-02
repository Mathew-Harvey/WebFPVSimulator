#!/usr/bin/env node
/*
 * lapreplay-words-selftest.js: src/lapreplay/words.js, driven in Node.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

import { LEVEL_MS, chasedLabel, deltaText, seconds, toneOf } from '../src/lapreplay/words.js';

let failures = 0;

function check(name, cond, detail = '') {
  if (cond) {
    console.log(`  pass  ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? `  (${detail})` : ''}`);
  }
}


console.log('seconds');
check('to the hundredth, as the lap clock rounds', seconds(12345) === '12.35' && seconds(12344) === '12.34' && seconds(0) === '0.00');

console.log('tone and text');
check('faster is gained', toneOf(-230) === 'gained' && deltaText(-230) === '-0.23 s');
check('slower is lost', toneOf(410) === 'lost' && deltaText(410) === '+0.41 s');
check('under the level line is level, both ways', toneOf(LEVEL_MS - 1) === 'level' && toneOf(-(LEVEL_MS - 1)) === 'level' && deltaText(3) === '0.00 s');
check('at the line it is a difference', toneOf(LEVEL_MS) === 'lost' && toneOf(-LEVEL_MS) === 'gained');
check('nothing to compare is level, not a number', toneOf(NaN) === 'level');

console.log('the ghost\'s name');
check('a lap that beat the best it chased names it the previous best', chasedLabel('Best  12.50', true, 12000, 12500) === 'Previous best  12.50');
check('a lap slower than the best it chased still says Best', chasedLabel('Best  12.50', true, 13000, 12500) === 'Best  12.50');
check('a rival keeps its name', chasedLabel('Rival  12.50', false, 12000, 12500) === 'Rival  12.50');

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
