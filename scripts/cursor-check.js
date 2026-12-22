/*
 * cursor-check.js: the mouse cursor goes while a flight is live and comes back on any menu.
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

/*
 * Static check, no browser: the rule that hides the cursor exists, the frame
 * loop calls the sync that toggles it, and the sync hides only in live
 * flight (not a menu, a pause or the overview camera) and writes the class
 * only on change, so it costs nothing per frame. A browser-side look is the
 * pilot's: fly it and see the cursor go.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const main = fs.readFileSync(path.join(root, 'src/main.js'), 'utf8');
const fails = [];
if (!/html\.fpv-nocursor,\s*html\.fpv-nocursor \*\s*\{\s*cursor:\s*none\s*!important/.test(html)) fails.push('index.html lacks the fpv-nocursor rule');
const fn = main.match(/function syncFlightCursor\(now\) \{[\s\S]*?\n  \}\n/);
if (!fn) fails.push('syncFlightCursor missing');
else {
  const b = fn[0];
  if (!/mode === 'flight' && ui\.screen === 'flight'/.test(b)) fails.push('sync must require live flight');
  if (!/!ovOn/.test(b)) fails.push('sync must show the cursor in the overview camera');
  if (!/want !== cursorHidden/.test(b)) fails.push('sync must write only on change');
}
const fb = main.indexOf('function frameBody(');
if (fb < 0 || main.indexOf('syncFlightCursor(nowWall)', fb) < 0) fails.push('frameBody does not call syncFlightCursor');
if (fails.length) {
  console.error('cursor-check FAILED:\n  ' + fails.join('\n  '));
  process.exit(1);
}
console.log('cursor-check: ok');
