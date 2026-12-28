/*
 * page.js: the world page. The globe under it is globe.js; this puts a pin
 * on it for every map with a home (homes.js), finds places by name, and
 * dives.
 *
 * FINDING AN ADDRESS asks OpenStreetMap's own search, once, when Find is
 * pressed and never while typing, which is what its rules ask for. Only the
 * words typed are sent.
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

import { Globe } from './globe.js';
import { homesOf, ISLAND } from './homes.js';
import { CLUBS, ISLES, coastOf, pilotHomes } from './pilots.js';
import { FAMOUS } from './famous.js';
import { Towns } from './towns.js';
import { boardOrigin } from '../share/board.js';
import { MAPS } from '../maps/registry.js';
import { paintTitle, letterCanvas } from '../ui/lettering.js';
import { initLanguage, tr, trf, watchPage } from '../i18n/i18n.js';

/* This tab's last spot on the globe, read by the game's menus to offer the way
 * back (globeReturnItem, src/ui/ui.js). */
const GLOBE_KEY = 'webfpv.globe.v1';
/* The streets' own map ends here; the poles are flown from its edge. */
const MOST = 84;

const $ = (q, from = document) => from.querySelector(q);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function letter(el, words, px, fill, maxW) {
  const text = tr(words);
  const c = letterCanvas();
  paintTitle(c, [{ text, fill }], px, { maxW });
  el.setAttribute('aria-label', text);
  el.replaceChildren(c);
}

/* sent by the builder to pick where the map on its canvas stands */
const putting = new URLSearchParams(window.location.search).get('put') === '1';

async function start() {
  /* the Steam edition's language; nothing in a browser (src/i18n/i18n.js) */
  await initLanguage();
  watchPage(document.body);
  const res = await fetch(new URL('./land.json', import.meta.url));
  const data = await res.json();
  /* Pilot Island, drawn on: three lumps and a bay. */
  data.land.push(Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    const r = 2.6 + Math.sin(a * 3 + 0.6) * 0.7 + Math.sin(a * 5) * 0.35;
    return [Math.round((ISLAND.at[1] + Math.cos(a) * r * 1.35) * 100), Math.round((ISLAND.at[0] + Math.sin(a) * r) * 100)];
  }).flat());
  data.peaks.push(ISLAND.at[1] * 100 - 60, ISLAND.at[0] * 100 + 60, 70, ISLAND.at[1] * 100 + 90, ISLAND.at[0] * 100 + 110, 50);
  for (let i = 0; i < 9; i += 1) {
    data.woods.push(Math.round((ISLAND.at[1] + Math.cos(i * 2.4) * 2) * 100), Math.round((ISLAND.at[0] + Math.sin(i * 2.4) * 1.5) * 100), 80);
  }
  ISLES.forEach((at, k) => data.land.push(coastOf(at, k)));
  const sky = $('#sky');
  const globe = new Globe(sky, data);
  const homes = homesOf([...MAPS, ...(window.__moreMaps || [])]);
  letter($('h1'), putting ? 'Pick a spot for your map' : 'The world', 44, '#ffd45c', innerWidth < 760 ? innerWidth - 40 : undefined);
  if (putting) {
    $('.back').textContent = tr('Back to the builder');
    $('.back').href = `./src/trackbuilder/index.html?${carried(new URLSearchParams({ mode: 'freestyle' }))}`;
  }

  /* THE PINS. The first of a crowd wears its picture and the rest are
   * dots until there is room for them. */
  const box = $('#pins');
  const pinFor = (home, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = home.pilot ? 'pin small pilot' : 'pin small';
    b.style.setProperty('--tilt', `${((i * 37) % 9) - 4}deg`);
    const img = document.createElement('img');
    img.alt = '';
    img.addEventListener('error', () => img.remove());
    const name = document.createElement('b');
    name.textContent = home.name;
    b.append(document.createElement('i'), img, name);
    b.addEventListener('click', () => pick(pin));
    box.append(b);
    const pin = { home, b, at: { x: 0, y: 0, front: false }, small: true };
    return pin;
  };
  const pins = homes.map(pinFor);
  const order = [...pins];

  /* PILOTS' OWN MAPS. The list is asked for once, the first time their
   * islands are looked at from near or a name is searched for. */
  let asked = null;
  function askPilots() {
    if (asked) {
      return asked;
    }
    const board = boardOrigin();
    const list = (kind) => fetch(`${board}/api/${kind}?plans=0`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    asked = Promise.all([list('maps'), list('tracks')]).then(([m, t]) => {
      if (!m || !t) {
        /* a board that is asleep is asked again, in a while */
        setTimeout(() => { asked = null; }, 8000);
        return;
      }
      const more = pilotHomes({ maps: m.maps, tracks: t.tracks }, board).map(pinFor);
      pins.push(...more);
      order.push(...more);
      dirty = true;
    });
    return asked;
  }
  let chosen = null;
  let dirty = true;
  let touched = 0;

  /* Where a dot goes when another has its point: beside and below, because
   * a picture stands above. Two real circuits can share a village. */
  const ASIDE = [[16, 6], [-16, 6], [0, 18], [16, 24], [-16, 24], [0, 36]];
  function clear(p, dots) {
    const free = (dx, dy) => !dots.some((q) => Math.abs(q.x - p.at.x - dx) < 14 && Math.abs(q.y - p.at.y - dy) < 14);
    const [dx, dy] = free(0, 0) ? [0, 0] : ASIDE.find((a) => free(...a)) || [0, 0];
    p.at.x += dx;
    p.at.y += dy;
    dots.push({ x: p.at.x, y: p.at.y });
  }

  function lay() {
    const kept = [];
    const dots = [];
    /* a crowd of dots is only worth drawing from near */
    const near = globe.far < 2.3;
    if (near && !asked && [...ISLES, ...CLUBS.map((c) => c.at)].some(([lat, lon]) => Math.hypot(globe.want.lat - lat, ((((globe.want.lon - lon) % 360) + 540) % 360) - 180) < 24)) {
      askPilots();
    }
    for (const p of order) {
      if (p.home.pilot && !near && p !== chosen) {
        p.b.hidden = true;
        continue;
      }
      globe.onScreen(p.home.lat, p.home.lon, p.at);
      const seen = p.at.front && p.at.x > -40 && p.at.y > -20 && p.at.x < globe.w + 40 && p.at.y < globe.h + 80;
      if (p.b.hidden === seen) {
        p.b.hidden = !seen;
      }
      if (!seen) {
        continue;
      }
      if (near && (!p.home.pilot || p.home.placed)) {
        clear(p, dots);
      }
      const small = p !== chosen && kept.some((q) => Math.abs(q.at.x - p.at.x) < 74 && Math.abs(q.at.y - p.at.y) < 66);
      if (!small) {
        kept.push(p);
      }
      if (small !== p.small) {
        p.small = small;
        /* its little picture, the first time there is room for it */
        const img = !small && $('img', p.b);
        if (img && !img.src) {
          img.src = p.home.thumb || (p.home.pilot ? '' : `assets/world/${p.home.id}.jpg`);
        }
        p.b.classList.toggle('small', small);
      }
      p.b.style.transform = `translate(${p.at.x.toFixed(1)}px, ${p.at.y.toFixed(1)}px)`;
    }
  }

  /* THE TOWNS, lettered on the ground from near: the largest in view that do
   * not touch each other or a map's picture. The words take no pointer, so a
   * drag goes through them, and a click on one is found by `townAt`. */
  const towns = new Towns();
  const signs = Array.from({ length: 28 }, () => {
    const b = document.createElement('b');
    b.dataset.i18n = 'off';
    b.hidden = true;
    $('#towns').append(b);
    return { b, town: null, at: {}, wide: 0 };
  });
  let townsFor = '';
  let chose = { at: 0, view: '' };
  function askTowns() {
    const { lat, lon, far } = globe.want;
    const key = far > 1.4 ? 'big' : `${Math.round(lat / 3)},${Math.round(lon / 3)}`;
    if (key !== townsFor) {
      townsFor = key;
      (far > 1.4 ? towns.world() : towns.around(lat, lon, 3)).then((ok) => {
        chose.view = '';
        dirty = true;
        $('#credit').textContent = creditOf();
        if (!ok) {
          townsFor = '';
        }
      });
    }
  }
  function choose() {
    const taken = pins.filter((p) => !p.b.hidden).map((p) => (p.small ? [p.at.x - 9, p.at.y - 9, p.at.x + 9, p.at.y + 9] : [p.at.x - 40, p.at.y - 74, p.at.x + 40, p.at.y + 10]));
    const pool = [[], [], [], [], [], [], [], []];
    const reach = (globe.far - 1) * 48;
    const cos = Math.max(0.1, Math.cos((globe.lat * Math.PI) / 180));
    for (const t of towns.here()) {
      if (Math.abs(t.lat - globe.lat) < reach && Math.abs((((t.lon - globe.lon) % 360) + 540) % 360 - 180) * cos < reach * 1.6) {
        pool[t.size].push(t);
      }
    }
    let n = 0;
    const at = {};
    const most = globe.w < 760 ? 12 : signs.length;
    for (let size = 7; size >= 0 && n < most; size -= 1) {
      for (const t of pool[size]) {
        globe.onScreen(t.lat, t.lon, at, 1);
        const wide = 14 + t.name.length * 7.4;
        const me = [at.x - 8, at.y - 13, at.x + wide, at.y + 13];
        if (!at.front || at.x < 8 || at.y < 14 || me[2] > globe.w || at.y > globe.h - 40 || taken.some((q) => me[0] < q[2] && me[2] > q[0] && me[1] < q[3] && me[3] > q[1])) {
          continue;
        }
        taken.push([me[0] - 16, me[1] - 12, me[2] + 16, me[3] + 12]);
        const s = signs[n];
        n += 1;
        if (s.town !== t) {
          s.town = t;
          s.wide = wide;
          s.b.textContent = t.name;
          s.b.className = t.size > 4 ? 'big' : '';
        }
        if (n === most) {
          break;
        }
      }
    }
    for (const s of signs.slice(n)) {
      s.town = null;
    }
  }
  function letterTowns(now) {
    const near = globe.far < 2.3 && !diving;
    if (near) {
      if (!globe.coast) {
        globe.coast = {};
        fetch(new URL('./coast.json', import.meta.url)).then((r) => r.json()).then((c) => {
          c.land.push(...data.land.slice(-1 - ISLES.length));
          globe.coast = c;
          globe.drew = null;
          dirty = true;
        }).catch(() => {});
      }
      askTowns();
      const view = `${globe.lat.toFixed(2)},${globe.lon.toFixed(2)},${globe.far.toFixed(3)}`;
      if (view !== chose.view && now - chose.at > 220) {
        chose = { at: now, view };
        choose();
      }
    }
    for (const s of signs) {
      const seen = near && s.town && globe.onScreen(s.town.lat, s.town.lon, s.at, 1).front;
      if (s.b.hidden === Boolean(seen)) {
        s.b.hidden = !seen;
      }
      if (seen) {
        s.b.style.transform = `translate(${s.at.x.toFixed(1)}px, ${s.at.y.toFixed(1)}px)`;
      }
    }
  }
  const townAt = (x, y) => (signs.find((s) => !s.b.hidden && x > s.at.x - 12 && x < s.at.x + s.wide && Math.abs(y - s.at.y) < 14) || {}).town;
  const asPlace = (t) => ({ lat: t.lat, lon: t.lon, name: t.name, where: t.where, town: true });

  /* A CLICK ON THE GROUND picks that very spot, called after the town it is
   * near. From far out it comes down first: a finger covers a country. */
  let drops = 0;
  async function drop(x, y) {
    drops += 1;
    const mine = drops;
    const t = townAt(x, y);
    const p = t || globe.under(x, y);
    if (!p) {
      return;
    }
    touched = performance.now();
    if (t) {
      stick(asPlace(t));
      return;
    }
    if (globe.far > 2.3) {
      globe.go(p.lat, p.lon, 1.6);
      return;
    }
    /* the name of the nearest town, if it comes soon; the spot is picked
     * either way, and not at all once something else has been */
    const had = chosen;
    await Promise.race([towns.around(p.lat, p.lon, 1.5), new Promise((r) => { setTimeout(r, 1500); })]);
    if (mine !== drops || chosen !== had || diving) {
      return;
    }
    const [first] = towns.nearest(p.lat, p.lon, 1);
    const close = first && first.away < 150;
    stick({ ...p, name: close ? (first.away < 4 ? first.name : trf('Near {0}', first.name)) : tr('Somewhere on Earth'), where: close ? first.where : tr('Far from any town') });
  }

  /* The card's other towns: the nearest few, so a finger can walk from one
   * to the next. */
  async function neighbours(home) {
    const row = $('.near', card);
    row.replaceChildren();
    if (!home.found) {
      return;
    }
    /* what pilots have built close by comes first, and the towns do not
     * wait for the board to answer */
    let near = [];
    const show = () => {
      if (chosen && chosen.home === home) {
        row.replaceChildren(...built(), ...near);
      }
    };
    askPilots().then(show);
    const built = () => pins.filter((p) => p.home.placed && Math.hypot(p.home.lat - home.lat, ((((p.home.lon - home.lon) % 360) + 540) % 360 - 180) * Math.cos((home.lat * Math.PI) / 180)) < 0.1).slice(0, 4).map((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'built';
      b.dataset.i18n = 'off';
      b.textContent = p.home.name;
      b.addEventListener('click', () => pick(p));
      return b;
    });
    if (home.look) {
      return;
    }
    await towns.around(home.lat, home.lon, 1.5);
    if (!chosen || chosen.home !== home) {
      return;
    }
    near = towns.nearest(home.lat, home.lon, 60).filter((t) => t.away < 150 && t.name !== home.name && (t.away > 3 || t.size > 2))
      .sort((a, b) => a.away / (1 + a.size) - b.away / (1 + b.size)).slice(0, 5).map((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.i18n = 'off';
      b.textContent = t.name;
      b.addEventListener('click', () => stick(asPlace(t)));
      return b;
    });
    show();
  }

  /* THE CARD. */
  const card = $('#card');
  let searched = false;
  let warned = false;
  const creditOf = () => ['Map data: Natural Earth.', towns.known || towns.names.size ? 'Towns: GeoNames.' : '', searched ? 'Search: © OpenStreetMap contributors.' : ''].filter(Boolean).join(' ');
  function pick(pin) {
    if (diving) {
      return;
    }
    found.replaceChildren();
    if (chosen) {
      chosen.b.classList.remove('on');
    }
    chosen = pin;
    order.sort((a, b) => (b === pin) - (a === pin));
    dirty = true;
    if (!pin) {
      card.hidden = true;
      return;
    }
    pin.b.classList.add('on');
    const { home } = pin;
    const img = $('img', card);
    img.hidden = !home.id || (home.pilot && !home.thumb);
    img.src = home.thumb || (home.id && !home.pilot ? `assets/thumbs/${home.id}.jpg` : '');
    card.hidden = false;
    letter($('h2', card), home.name, 30, '#e8a8b8', 320);
    $('.where', card).textContent = home.where;
    $('.note', card).textContent = home.note;
    $('.fly', card).hidden = putting || (!home.id && !home.found);
    /* any place that is not a map already, and a pilot's map to add to */
    warned = false;
    card.classList.remove('warned');
    const mine = home.link && home.link.mapshare;
    $('.build', card).hidden = !(home.found || (mine && !putting));
    $('.build', card).textContent = mine ? tr('Add to it') : putting ? tr('Put my map here') : tr('Build here');
    touched = performance.now();
    globe.go(home.lat, home.lon, Math.min(globe.want.far, 1.85));
    neighbours(home);
  }
  $('.shut', card).addEventListener('click', () => {
    const was = chosen;
    pick(null);
    if (was) {
      was.b.focus();
    }
  });
  $('.fly', card).addEventListener('click', () => dive(chosen.home));
  /* BUILD HERE: the builder, on this very spot. Said first, in the card:
   * a map there is on the globe for everybody once it is published. A
   * pilot's map opens as a copy, at the place it stands. */
  $('.build', card).addEventListener('click', () => {
    const { home } = chosen;
    if (home.found && !warned) {
      warned = true;
      card.classList.add('warned');
      $('.note', card).textContent = tr('When you publish a map here, everybody can see exactly where it is. Do not build at a home unless the people who live there are happy for the whole world to find it.');
      $('.build', card).textContent = putting ? tr('Yes, put it here') : tr('Yes, build here');
      return;
    }
    remember(home);
    const q = new URLSearchParams(home.found
      ? { mode: 'freestyle', at: `${home.lat.toFixed(5)},${home.lon.toFixed(5)}`, place: home.name.slice(0, 60), ...(putting ? { put: '1' } : {}) }
      : { mode: 'freestyle', mapshare: home.link.mapshare });
    window.location.href = `./src/trackbuilder/index.html?${carried(q)}`;
  });

  /* Where the pilot left from, for this tab: they come back to it, by the
   * browser's Back or by the game's own Back to the globe (GLOBE_KEY). */
  function remember({ id, found: mine, lat, lon, look, name, where }) {
    try {
      sessionStorage.setItem(GLOBE_KEY, JSON.stringify(mine ? { lat, lon, look, name, where } : { id }));
    } catch (e) {
      /* no session storage: the globe opens as it does the first time */
    }
  }
  /* A page asked to use another board hands it on. */
  function carried(q) {
    const board = new URLSearchParams(window.location.search).get('board');
    if (board) {
      q.set('board', board);
    }
    return q;
  }

  /* THE DIVE: down through the clouds, ink lines closing in, and the paper
   * goes white where the map's own loading screen takes over. */
  let diving = null;
  function dive(home) {
    if (diving) {
      return;
    }
    diving = { home, from: performance.now(), far: globe.far };
    const c = $('#dive');
    c.width = innerWidth;
    c.height = innerHeight;
    c.classList.add('on');
    globe.go(home.lat, home.lon);
    box.style.opacity = 0;
    card.hidden = true;
  }
  function diveFrame(now) {
    const t = Math.min(1, (now - diving.from) / (calm ? 1 : 1500));
    globe.want.far = diving.far + (1.012 - diving.far) * t * t;
    globe.far = globe.want.far;
    const c = $('#dive');
    const g = c.getContext('2d');
    const [w, h] = [c.width, c.height];
    g.clearRect(0, 0, w, h);
    const open = Math.hypot(w, h) * 0.62 * (1 - t * t * 0.85);
    for (let i = 0; i < 90; i += 1) {
      const a = (i / 90) * Math.PI * 2 + Math.sin(i * 7.3 + Math.floor(now / 50) * 1.7) * 0.05;
      const r = open * (0.86 + 0.3 * Math.abs(Math.sin(i * 12.9 + Math.floor(now / 50))));
      const wide = 0.012 + 0.014 * Math.abs(Math.sin(i * 3.1));
      const R = Math.hypot(w, h);
      g.fillStyle = i % 3 ? '#f7f0dc' : '#141226';
      g.globalAlpha = Math.min(1, t * 2.4);
      g.beginPath();
      g.moveTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
      g.lineTo(w / 2 + Math.cos(a - wide) * R, h / 2 + Math.sin(a - wide) * R);
      g.lineTo(w / 2 + Math.cos(a + wide) * R, h / 2 + Math.sin(a + wide) * R);
      g.fill();
    }
    g.globalAlpha = Math.max(0, (t - 0.8) / 0.2);
    g.fillStyle = '#f7f0dc';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
    if (t === 1 && !diving.gone) {
      diving.gone = true;
      const { home } = diving;
      const q = home.found
        ? new URLSearchParams({ map: 'place', at: `${home.lat.toFixed(5)},${home.lon.toFixed(5)}`, place: home.name, ...(home.look ? { look: home.look.join() } : {}), fly: '1' })
        : new URLSearchParams({ ...(home.link || { map: home.id }), fly: '1' });
      remember(home);
      window.location.href = `./index.html?${carried(q)}`;
    }
  }
  /* Up again: Escape before the paper is white, or the browser's Back. */
  function surface() {
    diving = null;
    $('#dive').classList.remove('on');
    box.style.opacity = '';
    globe.want.far = 1.85;
    card.hidden = !chosen;
    dirty = true;
  }
  /* Back from the game, the page can be the one that was left. */
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && diving) {
      surface();
    }
  });

  /* TURNING IT: a drag moves the ground with the finger, at any height. */
  const held = new Map();
  let pinch = 0;
  let pressed = null;
  const reach = (far) => Math.max(1.18, Math.min(5.5, far));
  sky.addEventListener('pointerdown', (e) => {
    sky.setPointerCapture(e.pointerId);
    held.set(e.pointerId, [e.clientX, e.clientY]);
    sky.classList.add('held');
    pinch = 0;
    pressed = held.size === 1 ? { x: e.clientX, y: e.clientY } : null;
  });
  sky.addEventListener('pointermove', (e) => {
    const was = held.get(e.pointerId);
    if (!was || diving) {
      return;
    }
    touched = performance.now();
    if (pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 6) {
      pressed = null;
    }
    if (held.size === 1) {
      const deg = ((globe.far - 1) * Math.tan((globe.camera.fov * Math.PI) / 360) * 2 / globe.h) * (180 / Math.PI);
      globe.go(globe.want.lat + (e.clientY - was[1]) * deg, globe.want.lon - ((e.clientX - was[0]) * deg) / Math.max(0.25, Math.cos((globe.want.lat * Math.PI) / 180)));
    }
    held.set(e.pointerId, [e.clientX, e.clientY]);
    if (held.size === 2) {
      const [a, b] = [...held.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) {
        globe.want.far = reach(1 + (globe.want.far - 1) * (pinch / d));
      }
      pinch = d;
    }
    dirty = true;
  });
  for (const n of ['pointerup', 'pointercancel']) {
    sky.addEventListener(n, (e) => {
      held.delete(e.pointerId);
      pinch = 0;
      sky.classList.toggle('held', held.size > 0);
      if (pressed && n === 'pointerup' && !diving) {
        drop(pressed.x, pressed.y);
      }
      pressed = null;
    });
  }
  window.addEventListener('wheel', (e) => {
    if (e.target.closest && e.target.closest('#found, #card')) {
      return;
    }
    e.preventDefault();
    if (!diving) {
      touched = performance.now();
      globe.want.far = reach(1 + (globe.want.far - 1) * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0035));
      dirty = true;
    }
  }, { passive: false });
  sky.addEventListener('keydown', (e) => {
    const step = 14 * (globe.want.far - 1);
    const by = { ArrowLeft: [0, -step], ArrowRight: [0, step], ArrowUp: [step, 0], ArrowDown: [-step, 0] }[e.key];
    if (by) {
      globe.go(globe.want.lat + by[0], globe.want.lon + by[1]);
    } else if (e.key === '+' || e.key === '=' || e.key === '-') {
      globe.want.far = reach(1 + (globe.want.far - 1) * (e.key === '-' ? 1.3 : 1 / 1.3));
    } else {
      return;
    }
    e.preventDefault();
    touched = performance.now();
    dirty = true;
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && diving) {
      if (!diving.gone) {
        surface();
      }
    } else if (e.key === 'Escape' && chosen) {
      $('.shut', card).click();
    }
  });

  /* A GAMEPAD turns the globe too, or a pilot who came here with one from the
   * game's menus had no way on and no way back. Left stick turns, right stick
   * goes nearer and further, A picks what is under the cross and then flies
   * it, X builds there, B goes back a step. A radio says no mapping, and its
   * throttle rests at the bottom, so it is left alone. */
  const aim = $('#aim');
  let padHeld = true;
  let padAt = 0;
  function padFrame(now) {
    const pad = navigator.getGamepads && [...navigator.getGamepads()].find((g) => g && g.connected && g.mapping === 'standard');
    if (!pad) {
      if (padAt) {
        aim.hidden = true;
        padAt = 0;
      }
      return;
    }
    const dt = padAt ? Math.min(0.1, (now - padAt) / 1000) : 0;
    padAt = now;
    const down = (k) => Boolean(pad.buttons[k] && pad.buttons[k].pressed);
    const any = [0, 1, 2].some(down);
    const press = any && !padHeld;
    /* the press that opened this page is not one of ours */
    padHeld = any;
    const stick = (k, less, more) => {
      const v = Math.abs(pad.axes[k] || 0) > 0.18 ? pad.axes[k] : 0;
      return v || (down(more) ? 1 : 0) - (down(less) ? 1 : 0);
    };
    const [x, y, z] = [stick(0, 14, 15), stick(1, 12, 13), stick(3, 7, 6)];
    if (diving) {
      if (press && down(1) && !diving.gone) {
        surface();
      }
      return;
    }
    if (x || y || z) {
      const step = 55 * (globe.want.far - 1) * dt;
      if (x || y) {
        globe.go(globe.want.lat - y * step, globe.want.lon + (x * step) / Math.max(0.25, Math.cos((globe.want.lat * Math.PI) / 180)));
      }
      globe.want.far = reach(1 + (globe.want.far - 1) * Math.exp(z * dt * 1.6));
      aim.hidden = false;
      touched = performance.now();
      dirty = true;
    }
    if (!press) {
      return;
    }
    if (down(1)) {
      if (found.children.length) {
        found.replaceChildren();
      } else if (chosen) {
        pick(null);
      } else {
        $('.back').click();
      }
    } else if (down(2)) {
      if (chosen && !$('.build', card).hidden) {
        $('.build', card).click();
      }
    } else if (chosen) {
      const go = ['.fly', '.build'].map((q) => $(q, card)).find((b) => !b.hidden);
      if (go) {
        go.click();
      }
    } else {
      aim.hidden = false;
      /* the map under the cross, or the ground there */
      const mid = [globe.w / 2, globe.h / 2];
      const [p] = pins.filter((q) => !q.b.hidden && Math.hypot(q.at.x - mid[0], q.at.y - mid[1]) < 26)
        .sort((a, b) => Math.hypot(a.at.x - mid[0], a.at.y - mid[1]) - Math.hypot(b.at.x - mid[0], b.at.y - mid[1]));
      if (p) {
        pick(p);
      } else {
        drop(...mid);
      }
    }
  }

  /* FINDING. Our own maps as it is typed; anywhere else when asked. */
  const ask = $('#ask');
  const found = $('#found');
  let spot = null;
  const row = (title, sub, go) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    const t = document.createElement('b');
    t.textContent = title;
    const s = document.createElement('span');
    s.textContent = sub;
    b.append(t, s);
    b.addEventListener('click', () => {
      go();
      /* the row that was pressed is gone, so the keyboard goes to the card */
      $(putting ? '.build' : '.fly', card).focus({ preventScroll: true });
    });
    b.addEventListener('keydown', (e) => {
      const to = { ArrowDown: li.nextElementSibling, ArrowUp: li.previousElementSibling }[e.key];
      if (to !== undefined) {
        e.preventDefault();
        (to ? $('button', to) || ask : e.key === 'ArrowUp' ? ask : b).focus();
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        ask.focus();
        found.replaceChildren();
      }
    });
    li.append(b);
    return li;
  };
  const say = (text) => {
    const li = document.createElement('li');
    const p = document.createElement('p');
    p.textContent = text;
    li.append(p);
    return li;
  };
  const ours = () => {
    const q = ask.value.trim().toLowerCase();
    return q ? pins.filter((p) => p.home.id && `${p.home.name} ${p.home.where} ${p.home.pilot ? p.home.note : ''}`.toLowerCase().includes(q)).slice(0, 8) : [];
  };
  const rowsOf = (list) => list.map((p) => row(p.home.name, p.home.where, () => {
    found.replaceChildren();
    pick(p);
  }));
  /* Places worth a first flight: all of them before a word is typed, and by
   * name as it is. They ask nobody anything. */
  const famous = () => {
    const q = ask.value.trim().toLowerCase();
    return FAMOUS.filter(([name, where]) => [name, where, tr(name), tr(where)].join(' ').toLowerCase().includes(q)).slice(0, q ? 5 : 99)
      .map(([name, where, lat, lon, look]) => row(tr(name), tr(where), () => {
        found.replaceChildren();
        stick({ lat, lon, look, name: tr(name), where: tr(where) });
      }));
  };
  const named = () => towns.find(ask.value, 6).map((t) => row(t.name, t.where, () => {
    found.replaceChildren();
    stick(asPlace(t));
  }));
  /* what the search answered, or is about to, for the words in the box: the
   * towns and the pilots' maps can come after it and are put over it */
  let far = { words: '', rows: [] };
  const offer = () => {
    found.replaceChildren(...rowsOf(ours()), ...famous(), ...named(), ...(far.words === ask.value.trim() ? far.rows : []));
    $('#credit').textContent = creditOf();
  };
  ask.addEventListener('input', () => {
    offer();
    if (ask.value.trim().length > 1) {
      const words = ask.value;
      towns.called(words).then((ok) => ok && ask.value === words && !diving && document.activeElement === ask && offer());
    }
    if (!asked && ask.value.trim().length > 2) {
      askPilots().then(() => ask.value && !diving && !chosen && offer());
    }
  });
  ask.addEventListener('focus', () => ask.value || offer());
  ask.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      /* the list first, and the card with the next press */
      if (found.children.length) {
        e.stopPropagation();
      }
      found.replaceChildren();
      ask.blur();
    } else if (e.key === 'ArrowDown' && $('button', found)) {
      e.preventDefault();
      $('button', found).focus();
    }
  });
  sky.addEventListener('pointerdown', () => ask.value || found.replaceChildren());
  let asking = 0;
  $('.find').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = ask.value.trim();
    if (!q || diving || Date.now() - asking < 1100) {
      return;
    }
    asking = Date.now();
    const had = chosen;
    /* an answer to words that are no longer there, or that comes after
     * something was picked, is not put over it */
    const late = () => ask.value.trim() !== q || chosen !== had || diving;
    far = { words: q, rows: [say('Looking...')] };
    offer();
    try {
      /* through the board, which keeps every pilot's questions together to
       * the one a second the service allows, and asks nothing twice */
      const r = await fetch(`${boardOrigin()}/api/place`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q }), signal: AbortSignal.timeout(15000) });
      if (!r.ok) {
        throw new Error(`the search answered ${r.status}`);
      }
      const { places: list } = await r.json();
      searched = true;
      $('#credit').textContent = creditOf();
      const rows = list.map((p) => {
        const [front, ...rest] = String(p.name).split(', ');
        /* a house is said as '10, High Street, ...', and '10' is no name */
        const first = /^\d[\w/-]*$/.test(front) && rest.length ? `${front} ${rest.shift()}` : front;
        return row(first, rest.slice(-3).join(', '), () => {
          found.replaceChildren();
          stick({ lat: Number(p.lat), lon: Number(p.lon), name: first, where: rest.filter((w) => !/^[\d -]+$/.test(w)).slice(-2).join(', ') });
        });
      });
      if (far.words === q) {
        far.rows = rows;
      }
      if (late()) {
        return;
      }
      offer();
      if (!found.children.length) {
        far.rows = [say('Nothing by that name. Try the town as well.')];
        offer();
      }
    } catch (err) {
      if (far.words === q) {
        far.rows = [];
      }
      if (!late()) {
        far.rows = [say('The search did not answer. Try again in a moment.')];
        offer();
      }
    }
  });
  /* A place that was looked for: a pin of its own, and it can be flown. */
  function stick({ lat, ...place }) {
    if (diving) {
      return;
    }
    if (spot) {
      spot.b.remove();
      for (const list of [pins, order]) {
        list.splice(list.indexOf(spot), 1);
      }
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pin small';
    const name = document.createElement('b');
    name.textContent = place.name;
    b.append(document.createElement('i'), name);
    box.append(b);
    spot = { home: { id: '', found: true, note: 'A real place, drawn as you arrive: its own streets and buildings, in our style.', ...place, lat: Math.max(-MOST, Math.min(MOST, lat)) }, b, at: {}, small: true };
    const mine = spot;
    b.addEventListener('click', () => pick(mine));
    pins.push(spot);
    order.push(spot);
    pick(spot);
  }

  window.addEventListener('resize', () => {
    globe.resize();
    dirty = true;
  });
  let drawn = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    padFrame(now);
    if (diving) {
      diveFrame(now);
    } else if (!calm && !chosen && now - touched > 6000 && globe.want.far > 2.2) {
      globe.want.lon += 0.02;
      dirty = true;
    }
    /* thirty a second is enough for a world nobody is touching */
    if (!dirty && now - drawn < 33) {
      return;
    }
    drawn = now;
    const fresh = !diving && globe.closer();
    dirty = globe.draw(now, calm ? 1 : diving ? 0.02 : 0.0045) || fresh;
    lay();
    letterTowns(now);
  }
  requestAnimationFrame(frame);
  setInterval(() => globe.light(), 60000);
  /* the first look: the side of the world the pilot is on */
  globe.go(18, -new Date().getTimezoneOffset() / 4, globe.w < 760 ? 5 : 3.5);
  /* sent back by a place that did not load (backToGlobe, the live places) */
  const back = new URLSearchParams(window.location.search);
  const [lat, lon] = (back.get('at') || '').split(',').map(Number);
  if (back.get('lost') && Math.abs(lat) <= 84 && Math.abs(lon) <= 180) {
    window.history.replaceState(null, '', `./world.html?${carried(new URLSearchParams(putting ? { put: '1' } : {}))}`.replace(/\?$/, ''));
    stick({ lat, lon, look: back.get('look') ? back.get('look').split(',') : undefined, name: (back.get('place') || 'Somewhere on Earth').slice(0, 60), where: 'Somewhere on Earth', note: 'This place did not load. Check your connection, or give it a minute, then press Fly here again.' });
  } else {
    let last = null;
    try {
      last = JSON.parse(sessionStorage.getItem(GLOBE_KEY));
    } catch (e) {
      /* nothing to come back to */
    }
    if (last && last.id) {
      const it = () => pins.find((p) => p.home.id === last.id);
      if (it()) {
        pick(it());
      } else {
        askPilots().then(() => !chosen && !diving && it() && pick(it()));
      }
    } else if (last && Math.abs(last.lat) <= 90 && Math.abs(last.lon) <= 180 && last.name) {
      stick({ lat: last.lat, lon: last.lon, look: Array.isArray(last.look) ? last.look : undefined, name: String(last.name), where: String(last.where || '') });
    }
  }
  window.__world = { globe, pins, towns, signs, askPilots, pick, dive, stick };
}

/* No line, or a computer that cannot draw it: said, with a way on. */
start().catch((e) => {
  console.error(e);
  const li = document.createElement('li');
  const p = document.createElement('p');
  p.textContent = tr('The globe did not load. Check your connection.');
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = tr('Try again');
  b.addEventListener('click', () => window.location.reload());
  li.append(p, b);
  $('#found').replaceChildren(li);
});
