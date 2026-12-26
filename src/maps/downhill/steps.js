/*
 * steps.js: Sakamichi Steps as a map (./index.js buildDownhill), the module the
 * registry loads for 'dhsteps'.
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

import { DHSTEPS_DOC_ID } from '../registry.js';
import { buildDownhill } from './index.js';

export const CARD_LENS = { eye: [-22, 50.5, -24], at: [-22, 60, -60] };

export function buildMap(shell, onProgress, options) {
  return buildDownhill('dhsteps', 'Sakamichi Steps', DHSTEPS_DOC_ID, CARD_LENS, shell, onProgress, options);
}
