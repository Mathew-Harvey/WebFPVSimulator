/*
 * uiscale.js: the one number the mini games' pages and HUDs grow by on a
 * window taller than 1080.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

/*
 * A 4K window at 100 percent kept every page and HUD at its 1080p pixel
 * size, so what has to be read while playing was 12 pixels high on 2160 of
 * them. Above 1080 it all grows with the window instead, so 4K looks like
 * 1080p, only sharper: the root's --ui-k, which every one of those styles
 * reads as `zoom: var(--ui-k, 1)`. Never by more than the width allows, so
 * a tall narrow window does not run off its sides, and at 1080 and under it
 * is 1 and nothing moves. Written when the window changes, never per frame.
 */
export const scaleFor = (w, h) => Math.max(1, Math.round(Math.min(w / 1920, h / 1080) * 1000) / 1000);

let k = 1;

function measure() {
  k = scaleFor(window.innerWidth, window.innerHeight);
  document.documentElement.style.setProperty('--ui-k', String(k));
}

/* For what is measured in the window's own pixels and written in a zoomed
 * box's: a list's height, a canvas's points. */
export const uiScale = () => k;

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  measure();
  window.addEventListener('resize', measure);
}
