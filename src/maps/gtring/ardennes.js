/*
 * ardennes.js: Ardennes, one of the circuits of ./circuits.js on the ground it really
 * lies on (./real/ardennes.js). Everything it is built with is Ryusei Ring's.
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

import './real/ardennes.js';
import { GTARDENNES_DOC_ID } from '../registry.js';
import { CIRCUITS } from './circuits.js';
import { buildCircuit } from './index.js';

export const CARD_LENS = CIRCUITS.gtardennes.lens;

export const buildMap = (shell, onProgress, options) => buildCircuit('gtardennes', GTARDENNES_DOC_ID, shell, onProgress, options);
