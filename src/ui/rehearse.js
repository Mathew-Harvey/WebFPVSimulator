/*
 * rehearse.js: a game's pop ups painted once before the game, so that the
 * first of them in the middle of it is not a late frame.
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

/*
 * WHY. The browser paints the page on the same card and in the same queue the
 * game is drawn in, and for each new KIND of thing it paints (turned boxes,
 * a gradient on a slant, thick lettering) it builds itself a shader the first
 * time. Measured on the owner's PC (2026-12-24): the drift game's slide score,
 * shown for the first time 13 seconds into a run, held the whole card for
 * 168 ms, with nothing of ours running. The same box a second time: nothing.
 *
 * So whatever comes up mid game is shown here first, behind a page that is
 * being read: copies of the real things, in the real styles, on a layer of
 * their own that is one hundredth there. It has to be a layer (`will-change`)
 * for the hundredth to be laid on after the painting and not in it, or what
 * is built is the shader of something else; and it cannot be nought, because
 * what is at nought is not painted.
 */
const LONG = 450;
const done = new Set();

/*
 * `box` is where the real ones live, `nodes` are the real ones, `dress(copy,
 * n)` puts the nth as it is when it is up, `key` names the lot: once for each,
 * for as long as the page is open. Says whether it was done now.
 */
export function rehearse(key, box, nodes, dress) {
  if (done.has(key)) {
    return false;
  }
  done.add(key);
  const stage = document.createElement('div');
  stage.setAttribute('aria-hidden', 'true');
  stage.className = 'is-rehearsal';
  stage.style.cssText = 'position:absolute;inset:0;pointer-events:none;will-change:transform,opacity;opacity:.01;z-index:9';
  const copies = nodes.map((n) => {
    const c = n.cloneNode(true);
    c.hidden = false;
    c.removeAttribute('id');
    stage.append(c);
    return c;
  });
  box.append(stage);
  /* they come up from nothing, as the real ones do, and not already there */
  void stage.offsetWidth;
  copies.forEach(dress);
  setTimeout(() => stage.remove(), LONG);
  return true;
}
