/*
 * dart-check.js: the arrows the markup HUD draws at the edge of the picture
 * point one way, in plain Node, in well under a second. bug-b2b4f75e,
 * 2026-12-02, career lesson 2-1: "When you present a directional arrow,
 * it's presented as a triangle, so it's hard to understand which direction
 * it's pointing."
 *
 * Two pointers turn to point at something off the picture: the career's
 * next target marker (src/career/screens.js, styled in src/career/style.js)
 * and the race's gate chevron (buildTargetLock in src/ui/ui.js, styled in
 * index.html). Both were CSS border triangles, 30 by 26 and 30 by 27, and a
 * triangle that near equilateral turned a third of a turn is itself again,
 * so it points at three places. Both now draw the dart in src/ui/dart.js.
 *
 *   1. rule      the test, on outlines made up here so it does not depend on
 *                the game: an outline points one way when no turn between 30
 *                and 330 degrees about its middle brings every corner within
 *                a quarter of its radius of a corner of the untouched one.
 *                An equilateral triangle, a square and a diamond are
 *                refused; a narrow triangle and a dart pass.
 *   2. dart      the game's outline passes it, is its own mirror image about
 *                the upright, and has one topmost corner, on the upright,
 *                so at no turn it points up, which is the way both HUDs
 *                measure their angle from (clockwise from up).
 *   3. career    what the marker draws: the stylesheet's rule draws no
 *                border triangle (if it does, that triangle is what is
 *                judged), the arrow's markup is the dart at its radius, and
 *                its square is centred on the marker's point.
 *   4. race      the same for the gate chevron, from index.html and ui.js.
 *
 * On main before the fix sections 3 and 4 fail on the triangles themselves:
 * the stylesheets are read as the browser would draw them, not trusted.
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

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (...p) => readFileSync(join(root, ...p), 'utf8');

let fails = 0;
function check(name, ok, extra) {
  if (!ok) {
    fails += 1;
  }
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${extra === undefined || extra === '' ? '' : `  ${extra}`}`);
  return ok;
}

/* Imported by path rather than statically, so a tree without the module
 * still runs this file and says what it draws instead. */
async function load(rel) {
  try {
    return await import(pathToFileURL(join(root, rel)).href);
  } catch (e) {
    return null;
  }
}

/* ---------------- the rule ---------------- */

/* The middle of an outline by area, which is where a shape's turn reads
 * from; the corners' mean would lean toward wherever corners bunch. */
function centroid(p) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < p.length; i += 1) {
    const [x0, y0] = p[i];
    const [x1, y1] = p[(i + 1) % p.length];
    const c = x0 * y1 - x1 * y0;
    a += c;
    cx += (x0 + x1) * c;
    cy += (y0 + y1) * c;
  }
  a /= 2;
  return [cx / (6 * a), cy / (6 * a)];
}

/* The nearest the outline comes to landing on itself when turned, as a
 * fraction of its radius, and the turn that does it. The misfit at one
 * turn is the furthest any turned corner is from the nearest corner of the
 * untouched outline. Turns under 30 degrees are left out: everything is
 * nearly itself turned a little, and an arrow has too few corners for a
 * true symmetry that fine. */
export function selfFit(p) {
  const [cx, cy] = centroid(p);
  const q = p.map(([x, y]) => [x - cx, y - cy]);
  const R = Math.max(...q.map(([x, y]) => Math.hypot(x, y)));
  let best = { misfit: Infinity, deg: 0 };
  for (let deg = 30; deg <= 330; deg += 0.5) {
    const t = (deg * Math.PI) / 180;
    const c = Math.cos(t);
    const s = Math.sin(t);
    let worst = 0;
    for (const [x, y] of q) {
      const rx = x * c - y * s;
      const ry = x * s + y * c;
      let near = Infinity;
      for (const [bx, by] of q) {
        near = Math.min(near, Math.hypot(rx - bx, ry - by));
      }
      worst = Math.max(worst, near);
    }
    if (worst / R < best.misfit) {
      best = { misfit: worst / R, deg };
    }
  }
  return best;
}

const ONE_WAY = 0.25;
const pointsOneWay = (p) => selfFit(p).misfit >= ONE_WAY;
const say = (p) => {
  const f = selfFit(p);
  return `nearest itself turned ${f.deg} degrees, within ${(f.misfit * 100).toFixed(1)} per cent of its radius`;
};

/* A CSS border triangle, from its widths: transparent sides and one solid
 * edge make a triangle pointing away from that edge. */
const triangle = (w, h) => [[w / 2, 0], [w, h], [0, h]];

/* The declarations of the first rule whose selector ends in `selector`. */
function ruleOf(css, selector) {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = css.match(new RegExp(`(?:^|[\\s,}])${esc}\\s*\\{([^}]*)\\}`, 'm'));
  return m ? m[1] : null;
}

/* What a rule draws as a border triangle, or null if it draws none. */
function borderTriangle(rule) {
  const px = (side) => {
    const m = rule.match(new RegExp(`border-${side}\\s*:\\s*([\\d.]+)px\\s+solid\\s+([^;]+);`));
    return m ? { w: Number(m[1]), clear: /transparent/.test(m[2]) } : null;
  };
  const l = px('left');
  const r = px('right');
  const solid = px('bottom') || px('top');
  if (!l || !r || !solid || !l.clear || !r.clear || solid.clear) {
    return null;
  }
  return { w: l.w + r.w, h: solid.w, outline: triangle(l.w + r.w, solid.w) };
}

/* The polygon an SVG string draws, and its square. */
function svgOf(markup) {
  const pts = (markup.match(/<polygon[^>]*\spoints="([^"]+)"/) || [])[1];
  const box = (markup.match(/viewBox="([^"]+)"/) || [])[1];
  return {
    outline: pts ? pts.trim().split(/\s+/).map((xy) => xy.split(',').map(Number)) : null,
    box: box ? box.trim().split(/\s+/).map(Number) : null,
  };
}

const sameOutline = (a, b, tol = 0.01) => a && b && a.length === b.length
  && a.every(([x, y], i) => Math.abs(x - b[i][0]) <= tol && Math.abs(y - b[i][1]) <= tol);

/* ---------------- 1. the rule ---------------- */

console.log('\n1. rule');
check('an equilateral triangle is refused', !pointsOneWay(triangle(30, 30 * Math.sqrt(3) / 2)), say(triangle(30, 30 * Math.sqrt(3) / 2)));
check('a square is refused', !pointsOneWay([[0, 0], [1, 0], [1, 1], [0, 1]]));
check('a diamond, which points both ways, is refused', !pointsOneWay([[0, -1], [0.6, 0], [0, 1], [-0.6, 0]]));
check('a narrow triangle, 22 by 30, passes', pointsOneWay(triangle(22, 30)), say(triangle(22, 30)));
check('a notched dart passes', pointsOneWay([[0, -1], [0.7, 0.7], [0, 0.3], [-0.7, 0.7]]));

/* ---------------- 2. the dart ---------------- */

console.log('\n2. dart');
const dartMod = await load('src/ui/dart.js');
const DART = dartMod ? dartMod.DART : null;
if (check('src/ui/dart.js exports the outline and its SVG', Boolean(DART && dartMod.dartSvg))) {
  check('the dart points one way', pointsOneWay(DART), say(DART));
  const mirrored = DART.map(([x, y]) => [-x, y]);
  check('it is its own mirror image about the upright',
    mirrored.every(([x, y]) => DART.some(([u, v]) => Math.abs(u - x) < 1e-9 && Math.abs(v - y) < 1e-9)));
  const top = Math.min(...DART.map(([, y]) => y));
  const tops = DART.filter(([, y]) => Math.abs(y - top) < 1e-9);
  check('its one topmost corner is on the upright, so unturned it points up',
    tops.length === 1 && Math.abs(tops[0][0]) < 1e-9 && top < 0, JSON.stringify(tops));
  const xs = DART.map(([x]) => x);
  const ys = DART.map(([, y]) => y);
  check('it turns about a point inside itself, not about its tip',
    Math.min(...xs) < 0 && Math.max(...xs) > 0 && Math.min(...ys) < 0 && Math.max(...ys) > 0);
  const svg = svgOf(dartMod.dartSvg(10));
  check('its SVG draws that outline at the radius asked for',
    sameOutline(svg.outline, DART.map(([x, y]) => [x * 10, y * 10])), JSON.stringify(svg.outline));
}

/* What one HUD's pointer draws, judged. `css` is the stylesheet, `selector`
 * the pointer's rule, `markup` the SVG it is given (null if none), `r` the
 * radius it should have and `side` the square its rule gives it. */
function judgeDrawn(name, { css, selector, markup, r, side }) {
  const rule = ruleOf(css, selector);
  if (!check(`${name}: its rule is in the stylesheet`, rule !== null)) {
    return;
  }
  const tri = borderTriangle(rule);
  if (tri) {
    check(`${name}: draws a ${tri.w} by ${tri.h} border triangle, which points one way`, pointsOneWay(tri.outline), say(tri.outline));
    return;
  }
  check(`${name}: the stylesheet draws no border triangle`, true);
  const svg = markup ? svgOf(markup) : null;
  if (!check(`${name}: its markup is an SVG polygon`, Boolean(svg && svg.outline), markup ? '' : 'no markup')) {
    return;
  }
  check(`${name}: which points one way`, pointsOneWay(svg.outline), say(svg.outline));
  check(`${name}: and is the game's dart at radius ${r}`,
    Boolean(DART) && sameOutline(svg.outline, DART.map(([x, y]) => [x * r, y * r])), JSON.stringify(svg.outline));
  const [bx, by, bw, bh] = svg.box || [];
  check(`${name}: its square is centred on the point it turns about`,
    Boolean(svg.box) && bx === -bw / 2 && by === -bh / 2 && bw === bh, String(svg.box));
  const w = Number((rule.match(/(?:^|[;\s])width\s*:\s*([\d.]+)px/) || [])[1]);
  const h = Number((rule.match(/(?:^|[;\s])height\s*:\s*([\d.]+)px/) || [])[1]);
  check(`${name}: and its rule gives it that square, ${side} px`, w === side && h === side && bw === side, `width ${w}, height ${h}, SVG ${bw}`);
  return rule;
}

/* ---------------- 3. the career's marker ---------------- */

console.log('\n3. career');
{
  const css = read('src', 'career', 'style.js');
  const screens = read('src', 'career', 'screens.js');
  const icons = await load('src/career/icons.js');
  const markup = icons && icons.markerArrowSvg ? icons.markerArrowSvg() : null;
  const rule = judgeDrawn('the next target marker', {
    css, selector: '.cr-marker .cr-marker-arrow', markup, r: icons && icons.MARKER_ARROW_R, side: 40,
  });
  if (rule) {
    check('the next target marker: its square is laid out round the marker\'s point',
      /left\s*:\s*-20px/.test(rule) && /top\s*:\s*-20px/.test(rule));
  }
  check('the next target marker: screens.js puts markerArrowSvg() in the arrow',
    /const arrow = el\('div', 'cr-marker-arrow'\);\s*arrow\.innerHTML = markerArrowSvg\(\);/.test(screens));
}

/* ---------------- 4. the race's gate chevron ---------------- */

console.log('\n4. race');
{
  const css = read('index.html');
  const ui = read('src', 'ui', 'ui.js');
  const body = (ui.match(/\n {2}buildTargetLock\(\) \{([\s\S]*?)\n {2}\}/) || [])[1] || '';
  const given = (body.match(/this\.lockArrow\.innerHTML = dartSvg\((\d+)\);/) || [])[1];
  const markup = given && dartMod ? dartMod.dartSvg(Number(given)) : null;
  judgeDrawn('the gate chevron', {
    css, selector: '.lock-arrow', markup, r: 17, side: 34,
  });
  check('the gate chevron: ui.js imports the dart from src/ui/dart.js',
    /import \{ dartSvg \} from '\.\/dart\.js';/.test(ui));
}

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
