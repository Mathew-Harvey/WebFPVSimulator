/*
 * drharbor.js: Port Calista, one of the drift places of ./venues.js on the
 * ground it was measured on (./real/drharbor.js), dressed by ./venues/drharbor.js.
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

import './real/drharbor.js';
import './venues/drharbor.js';
import { VENUE_DOCS } from '../registry.js';
import { CIRCUITS } from './circuits.js';
import { buildCircuit } from './index.js';

export const CARD_LENS = CIRCUITS.drharbor.lens;

export const buildMap = (shell, onProgress, options) => buildCircuit('drharbor', VENUE_DOCS.drharbor, shell, onProgress, options);
