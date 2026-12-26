/*
 * sun.js: where the sun really stands over a place at a moment, as a light's
 * offset in the site's own frame. The usual low precision almanac, good to a
 * fraction of a degree. Drawing only: nothing here reaches the physics.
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

const RAD = Math.PI / 180;

/* { alt, az } in degrees, azimuth clockwise from north. */
export function sunOver(lat, lon, date) {
  const d = date.getTime() / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = 23.439 * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const H = (280.46062 + 360.98564737 * d + lon) * RAD - ra;
  const p = lat * RAD;
  const alt = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(H));
  return { alt: alt / RAD, az: ((az / RAD) % 360 + 360) % 360 };
}

/* The light's offset, [x, y, z], over a place turned `turn` degrees. */
export function sunOffset({ alt, az }, turn, far = 110) {
  const a = (az - 90 + turn) * RAD; /* clockwise from the site's x axis */
  const c = Math.cos(alt * RAD);
  return [Math.cos(a) * c * far, Math.sin(alt * RAD) * far, Math.sin(a) * c * far];
}
