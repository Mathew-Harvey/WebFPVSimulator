/*
 * shell-check.js: the first check that can see the menu shell.
 *
 * WHY THIS EXISTS. Nothing in tests/ or scripts/ loaded index.html. Check 13
 * loads tests/browser/harness.html, which is 43 lines and does not import
 * the shell, and the only reference to src/ui/ui.js anywhere in either
 * directory was one SETTINGS_KEY import in shots.js. So a rewrite of ui.js
 * could break Escape on four screens, strand the cursor on the flight
 * controller list, and leave `npm run verify` reporting exactly what it
 * reported before. Every regression would have been found by a pilot.
 *
 * It is a cheap lint, not part of `npm run verify`, because verify builds
 * the WASM module and this has nothing to say about the flight model. Same
 * shape as lint:fc, lint:presets and lint:catalog: run it on a shell change
 * and it answers in about a minute.
 *
 * WHAT IT ASSERTS, per screen:
 *
 *   reach   every item where isStop() is true is reachable from the first
 *           stop by SOME key: repeated ArrowDown, or Home then PageDown.
 *           Arrows alone is the wrong test, because arrows deliberately
 *           step over the 542 firmware keys this build does not implement.
 *           Reachable by some key is the property that actually matters.
 *   help    every stop that carries a note can be reached, because the help
 *           column is items[cursor].note and a row the cursor cannot hold
 *           is a row whose explanation is gone. On the flight controller
 *           that is 542 sentences, which is why the arrows skip them
 *           instead of the list dropping them.
 *   escape  Escape from the screen lands on a screen that exists.
 *   fit     the menu's scrollHeight minus its clientHeight, recorded as a
 *           budget rather than asserted at zero.
 *
 * THE BUDGETS ARE A BASELINE, NOT A TARGET. The title menu already overflows
 * on a short window and the project forbids moving a threshold to make a
 * check pass, so the recorded numbers are today's overflow. The check fails
 * when a screen gets WORSE than its baseline, and prints a note when one
 * gets better so the baseline can be re-recorded deliberately.
 *
 * Usage:
 *   node scripts/shell-check.js               check against the baseline
 *   node scripts/shell-check.js --record      rewrite the baseline
 *   node scripts/shell-check.js --w=1280 --h=720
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

import { readFile, writeFile } from 'node:fs/promises';
/* The shipped track set, so the Track room's assertions below are about
 * whatever ships rather than about a track named in this file. */
import { presetsForClass } from '../src/trackbuilder/presets.js';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openPage } from '../tests/lib/page.js';
import { SETTINGS_KEY } from '../src/ui/ui.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const BASELINE = join(root, 'tests', 'shell-baseline.json');

/*
 * THE PILOT'S LIBRARY, as the Track room will find it.
 *
 * Real documents rather than hand written ones: copies of two shipped
 * tracks under fresh trk- ids, which is exactly what the library holds
 * after somebody opens a shipped track in the builder and saves it. A
 * fabricated shape would pass this check and tell us nothing about the
 * documents the room actually meets.
 *
 * Two, so that seating one can be told from listing them: one moves to the
 * top card and the other stays in the list.
 */
const LIBRARY_KEY = 'webfpv.trackbuilder.library.v1';
const LIBRARY_SEED = presetsForClass('micro').slice(0, 2).map((d, i) => ({
  ...d,
  id: `trk-5e1f00${i}0`,
  name: `${d.name} (mine)`,
  /* Newest first is the room's order, so these are dated apart to make it
   * an order rather than whatever the object happened to enumerate in. */
  modifiedUtc: `2026-0${i + 1}-01T00:00:00.000Z`,
}));
const LIBRARY = Object.fromEntries(LIBRARY_SEED.map((d) => [d.id, d]));

/*
 * The screens this walks. `flight` is excluded because it has no menu at
 * all, and calibrate and padpick are excluded because their items() returns
 * nothing and their state machine is driven by a stick rather than a cursor.
 * Everything else in this.screens is here.
 */
/*
 * The room doors the return walk takes: [room, the door's action, the
 * screen it opens]. See "A DOOR IS NOT A ONE WAY DOOR".
 */
const ROOM_DOORS = [
  ['freestyle', 'quad', 'quad'],
  ['launch', 'pids', 'pids'],
  ['pilot', 'advanced', 'advanced'],
];

const SCREENS = [
  'title', 'courses', 'freestyle', 'quad', 'pilot', 'launch', 'rates', 'pids', 'fc',
  /* tricks was missing from this list until bug-f105cf4a, and that is how a
   * screen whose list sat entirely below the fold shipped: nothing walked
   * it. Its items() returns a row per trick, so it belongs here with the
   * rest. It stays here now that the menu rows opening it have been
   * withdrawn until the scoring is settled: the screen is still built and
   * still correct, and dropping the check the day the door closed is how
   * the three faults in that ticket would quietly come back when it
   * reopens. show() reaches it whether or not a row does. */
  'paused', 'results', 'howto', 'tricks', 'credits',
  /* Stick help, from 28 September: a room with rows, unlike the calibrate
   * screen whose stick help it is, so a radio pilot can leave it and this
   * walks it. */
  'stickhelp',
  /* Advanced, from 1 October (MENUS-PLAN.md 2.3): the picture and latency
   * knobs and the flight log, one door down from Settings. */
  'advanced',
];

/*
 * Walk one screen inside the page and report what the cursor can reach.
 *
 * This runs in the browser because the answer depends on the live item
 * list, which is rebuilt on every keypress and reads stored settings, the
 * loaded track and the board. Reimplementing that in Node would be checking
 * a copy of the shell rather than the shell.
 */
/*
 * Every walk below starts PAST the gate.
 *
 * A fresh load opens on it: three cards, and the menu these checks are about
 * is behind them. BOTH halves are answered here, the mode and the aircraft,
 * because the gate is up while either is open. They are set rather than
 * pressed, because act() would also navigate to a picker when there is
 * nothing seated, and each walk drives its own navigation. The first run
 * flag goes with them, so the primary row is Fly rather than the guided
 * First flight. The gate itself is checked in BEHAVIOUR, through act(),
 * which is the way a pilot answers it.
 */
const PAST_GATE = "ui.firstRun = false; ui.craftGate = false; if (!ui.mode) { ui.mode = 'race'; }";

const WALK = `(() => {
  const ui = window.__ui;
  ${PAST_GATE}
  const out = {};
  const screens = ${JSON.stringify(SCREENS)};
  for (const name of screens) {
    try {
      ui.show(name);
      /* The firmware bench travels its 542 unimplemented keys only when the
       * pilot asks. Turn that on here, because the property under test is
       * that every row CAN be reached, not that the default walks them. */
      if (name === 'fc' && ui.fc) { ui.fc.walkAll = true; }
      /*
       * ON ARRIVAL, BEFORE ANYTHING WALKS. This measurement has to be
       * taken here and not with the others at the bottom, and the first
       * version of it was taken at the bottom and was green for the wrong
       * reason: the walk below ends with jumpEdge(1), whose syncCursor
       * scrolls the last row into view, so by then every screen has been
       * scrolled to fit and none of them hangs off anything. What a pilot
       * meets is the screen as it opens.
       */
      const arrival = (() => {
        const sc = ui.root.querySelector(
          '.screen-' + name + ' .menu-scroll, .screen-' + name + ' .menu'
        );
        if (!sc) { return { belowFold: 0, rowsSeen: 0 }; }
        const r = sc.getBoundingClientRect();
        const seenRows = Array.from(
          ui.root.querySelectorAll('.screen-' + name + ' .menu .row')
        ).filter((n) => {
          const b = n.getBoundingClientRect();
          return b.top >= 0 && b.bottom <= window.innerHeight
            && b.top >= r.top - 1 && b.bottom <= r.bottom + 1;
        }).length;
        return {
          belowFold: Math.max(0, Math.round(r.bottom - window.innerHeight)),
          rowsSeen: seenRows,
        };
      })();
      const items = ui.items();
      const stops = [];
      for (let i = 0; i < items.length; i += 1) {
        if (ui.isStop(items[i])) { stops.push(i); }
      }
      if (!stops.length) {
        out[name] = {
          stops: 0, arrow: 0, reached: 0, unreachable: [], notesLost: 0, overflow: 0,
        };
        continue;
      }

      /* Walk with the same calls the keys use, so the check cannot pass
       * against a walk the pilot does not get. */
      const seen = new Set();

      ui.setCursor(ui.firstStop(items));
      seen.add(ui.cursor);
      let arrow = 1;
      for (let step = 0; step < items.length * 2; step += 1) {
        const before = ui.cursor;
        ui.move(1);
        if (ui.cursor === before || seen.has(ui.cursor)) { break; }
        seen.add(ui.cursor);
        arrow += 1;
      }

      /* Then Home and PageDown, which land on the rows the arrows skip. */
      ui.jumpEdge(-1);
      seen.add(ui.cursor);
      for (let step = 0; step < items.length + 4; step += 1) {
        const before = ui.cursor;
        ui.pageMove(1);
        seen.add(ui.cursor);
        if (ui.cursor === before) { break; }
      }
      ui.jumpEdge(1);
      seen.add(ui.cursor);

      /* And measure the default travel, which is the number the change
       * exists to reduce. */
      let arrowDefault = arrow;
      if (name === 'fc' && ui.fc) {
        ui.fc.walkAll = false;
        const fresh = ui.items();
        ui.setCursor(ui.firstStop(fresh));
        const walked = new Set([ui.cursor]);
        for (let step = 0; step < fresh.length * 2; step += 1) {
          const before = ui.cursor;
          ui.move(1);
          if (ui.cursor === before || walked.has(ui.cursor)) { break; }
          walked.add(ui.cursor);
        }
        arrowDefault = walked.size;
        ui.fc.walkAll = true;
      }

      const unreachable = stops.filter((i) => !seen.has(i));
      const notesLost = unreachable.filter((i) => items[i] && items[i].note).length;

      const scroller = ui.root.querySelector(
        '.screen-' + name + ' .menu-scroll, .screen-' + name + ' .menu'
      );
      const overflow = scroller
        ? Math.max(0, Math.round(scroller.scrollHeight - scroller.clientHeight))
        : 0;
      /*
       * HOW FAR THE LIST HANGS OFF THE BOTTOM OF THE WINDOW, which is a
       * different question from overflow above and the one that was not
       * being asked.
       *
       * overflow measures the scroller against ITSELF: how much taller its
       * contents are than its own box. A scroller can be perfectly healthy
       * by that measure and be somewhere the pilot cannot see or reach. The
       * trick list was: forty three rows, an internal scroller that worked,
       * and its box starting 867 pixels down a 919 pixel window, so not one
       * row was on screen and the page does not scroll to reach it.
       *
       *   bug-f105cf4a, Fernando: "solo sale un truco y no puedo bajar con
       *   la ruedita del raton"
       *
       * Recorded as a budget rather than asserted at zero, for the same
       * reason the overflow is: measured across every screen, several
       * already hang off the bottom at 1280 by 720, and moving the product
       * to make a new check go green is the wrong way round. The check
       * fails when a screen gets WORSE than it is today.
       */
      out[name] = {
        stops: stops.length,
        arrow: arrowDefault,
        reached: seen.size,
        unreachable: unreachable
          .map((i) => (items[i] && items[i].label) || ('index ' + i))
          .slice(0, 8),
        notesLost,
        overflow,
        belowFold: arrival.belowFold,
        rowsSeen: arrival.rowsSeen,
      };
    } catch (e) {
      out[name] = { error: String(e && e.message ? e.message : e) };
    }
  }
  return JSON.stringify(out);
})()`;

/*
 * The firmware bench, tab by tab. The headline defect was measured on the
 * Configuration tab: 141 arrow stops and 3 things you can change. This is
 * the assertion that the fix actually reached it, and that nothing became
 * unreachable in the process.
 */
const FC_TABS = `(() => {
  const ui = window.__ui;
  const out = {};
  ui.show('fc');
  for (const id of ['setup', 'configuration', 'pid', 'receiver', 'motors']) {
    try {
      ui.fc.setTab(id);

      ui.fc.walkAll = false;
      let items = ui.items();
      ui.setCursor(ui.firstStop(items));
      const walked = new Set([ui.cursor]);
      for (let step = 0; step < items.length * 2; step += 1) {
        const before = ui.cursor;
        ui.move(1);
        if (ui.cursor === before || walked.has(ui.cursor)) { break; }
        walked.add(ui.cursor);
      }

      ui.fc.walkAll = true;
      items = ui.items();
      let stops = 0;
      for (let i = 0; i < items.length; i += 1) {
        if (ui.isStop(items[i])) { stops += 1; }
      }
      ui.setCursor(ui.firstStop(items));
      const all = new Set([ui.cursor]);
      for (let step = 0; step < items.length * 2; step += 1) {
        const before = ui.cursor;
        ui.move(1);
        if (ui.cursor === before || all.has(ui.cursor)) { break; }
        all.add(ui.cursor);
      }

      out[id] = { stops, arrowDefault: walked.size, arrowAll: all.size };
    } catch (e) {
      out[id] = { error: String(e && e.message ? e.message : e) };
    }
  }
  ui.fc.walkAll = false;
  ui.fc.setTab('setup');
  return JSON.stringify(out);
})()`;

/*
 * STABLE IDS. Focus memory, and everything that comes after it, is built on
 * the claim that a row can be named across two rebuilds of the list. Three
 * things have to hold for that to be worth anything, and none of them is
 * visible from the walk:
 *
 *   every row HAS one, or the rows without are invisible to focus memory;
 *   they are UNIQUE within a screen, or a restore lands on the wrong row;
 *   they are STABLE across a rebuild that changed nothing, or every id is
 *   a fresh one and the memory never hits.
 *
 * The third is the one a derived id can quietly fail: items() runs the
 * whole builder again on every render, so an id that came from anything
 * that moves, an index, a counter, a value, would differ between two calls
 * a microsecond apart with the pilot having touched nothing.
 */
const IDS = `(() => {
  const ui = window.__ui;
  ${PAST_GATE}
  const out = {};
  for (const name of ${JSON.stringify(SCREENS)}) {
    try {
      ui.show(name);
      const first = ui.items();
      const second = ui.items();
      const ids = first.map((it) => (it ? it.id : null));
      const missing = [];
      for (let i = 0; i < first.length; i += 1) {
        if (!ids[i]) { missing.push(first[i] && first[i].label ? first[i].label : 'row ' + i); }
      }
      const seen = new Map();
      const dupes = [];
      for (const id of ids) {
        if (!id) { continue; }
        if (seen.has(id)) { dupes.push(id); } else { seen.set(id, 1); }
      }
      const unstable = [];
      for (let i = 0; i < Math.min(first.length, second.length); i += 1) {
        const a = first[i] ? first[i].id : null;
        const b = second[i] ? second[i].id : null;
        if (a !== b) { unstable.push(a + ' -> ' + b); }
      }
      out[name] = {
        rows: first.length,
        missing,
        dupes,
        unstable,
        lengthChanged: first.length !== second.length,
      };
    } catch (e) {
      out[name] = { error: String(e && e.message ? e.message : e) };
    }
  }
  return JSON.stringify(out);
})()`;

/*
 * Behaviours the walk cannot see, each asserted against the thing it is
 * meant to prevent rather than against its own implementation.
 */
const BEHAVIOUR = `(() => {
  const ui = window.__ui;
  const out = {};

  /* Focus memory. Settings, move down a few rows, leave, come back: the
   * cursor belongs on the row it was on, not on row 0 of 30. */
  try {
    ui.show('pilot');
    ui.move(1); ui.move(1); ui.move(1);
    const want = ui.items()[ui.cursor].label;
    ui.show('rates');
    ui.show('pilot');
    const got = ui.items()[ui.cursor].label;
    out.focusMemory = { want, got, ok: want === got };
  } catch (e) {
    out.focusMemory = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * THE TRICK FILM FOLLOWS THE CURSOR.
   *
   * renderTricks paints the name, the points, the how-to and the animation
   * for the row the cursor is on, and it is only called from renderMenu. A
   * cursor move deliberately does not rebuild the menu, so walking the list
   * moved the highlight and left the panel showing the first trick for
   * ever: bug-f105cf4a, "cuando selecciono otro truco no sale solo se ve el
   * primer truco". Asserted on the NAME the panel shows, which is what the
   * pilot reads, rather than on which function was called.
   */
  try {
    ui.show('tricks');
    ui.setCursor(ui.firstStop(ui.items()));
    const first = ui.trickName.textContent;
    ui.move(1);
    const second = ui.trickName.textContent;
    ui.move(1);
    const third = ui.trickName.textContent;
    out.trickFilm = {
      first, second, third,
      rows: ui.items().length,
      ok: Boolean(first) && first !== second && second !== third,
    };
  } catch (e) {
    out.trickFilm = { error: String(e && e.message ? e.message : e) };
  }

  /* A screen never visited still opens on its first stop rather than
   * throwing or landing on a heading. */
  try {
    ui.cursorMemory = {};
    ui.show('pilot');
    const it = ui.items()[ui.cursor];
    out.freshOpen = { label: it && it.label, ok: ui.isStop(it) };
  } catch (e) {
    out.freshOpen = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * ENTER MUST NOT CHANGE A LONG VALUE LIST.
   *
   * This is the bug the row grammar exists to make unrepresentable: driving
   * the shipped build, one Enter one row below where it was meant changed
   * the flight tune from Betaflight default to Karate race 6S, with nothing
   * confirming it and nothing announcing it. select() called adjust(1) on
   * any row that had an adjust.
   *
   * Asserted on the value, not on the code path: press Enter on the row and
   * the tune must be the tune it was.
   */
  try {
    /*
     * THE CHECK FOLLOWS THE CONTROL, it does not follow the room.
     *
     * The tune picker was on Quad, then Quad's Tune row became the door to
     * the PIDs room and the picker went in with it. What is asserted here is
     * a property of the picker, that Enter opens it rather than stepping it,
     * so this points at wherever the picker is. Repointing it at some other
     * long list because this one moved would have been a different check
     * wearing this one's name.
     */
    ui.show('pids');
    const i = ui.items().findIndex((it) => it && it.id === 'pids:tune');
    ui.setCursor(i);
    const before = ui.items()[i].value;
    ui.select();
    const after = ui.items()[i].value;
    out.enterOnList = {
      found: i >= 0,
      before,
      after,
      unchanged: before === after,
      opened: Boolean(ui.dropEl),
    };
    ui.closeDrop();
  } catch (e) {
    out.enterOnList = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * THE ONE PATH THAT TUNES THE QUAD, walked end to end and back out again.
   *
   * Quad, Tune, Firmware bench, back, back. (The bench's row was called
   * Every setting until MENUS-PLAN.md 1.5 named the door for the room it
   * opens.) The last step used to land on the
   * TITLE: show() dropped pidsFrom on the way from the PIDs room to the
   * bench, so the room forgot it had been opened from Quad while the pilot
   * was one door deeper, and Escape threw them out of the machine. Nothing
   * saw it, because every check here walked one room at a time and the bug
   * only exists two rooms in.
   *
   * Asserted on where the pilot LANDS at each step, not on the pointers,
   * because a pointer is the mechanism and the landing is the promise.
   */
  try {
    ui.returnTo = 'title';
    ui.show('quad');
    const step = (label) => {
      const items = ui.items();
      const i = items.findIndex((it) => it && it.label === label);
      if (i < 0) { return 'no such row: ' + label; }
      ui.setCursor(i);
      ui.select();
      return ui.screen;
    };
    const toPids = step('Tune');
    const toBench = step('Firmware bench');
    ui.back();
    const backToPids = ui.screen;
    ui.back();
    const backToQuad = ui.screen;
    out.tuningPath = { toPids, toBench, backToPids, backToQuad };
  } catch (e) {
    out.tuningPath = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * ONE LABEL, ONE DESTINATION.
   *
   * Tune appears on four screens. It may be the picker itself, which lives
   * in exactly one room, or a door into that room. What it must never be is
   * a door somewhere ELSE: that is what it was on Freestyle, which opened
   * Quad, so a pilot who had learned Tune on Quad pressed Tune here and got
   * a screen with another Tune row on it to press again. One label teaching
   * two things is the whole failure this records.
   */
  try {
    const dests = {};
    for (const name of ${JSON.stringify(SCREENS)}) {
      ui.returnTo = 'title';
      ui.show(name);
      for (const it of ui.items()) {
        if (!it || it.label !== 'Tune') { continue; }
        const d = it.options ? 'picker' : (it.action || 'dead');
        if (!dests[d]) { dests[d] = []; }
        dests[d].push(name);
      }
    }
    out.tuneRows = dests;
  } catch (e) {
    out.tuneRows = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * WHERE A PILOT LOOKS FOR FLIGHT FEEL. A player's review of 2026-12-28
   * asked where the camera angle setting was, and called the physics
   * hard to adjust, when every control existed but lived in other rooms.
   * So the pause carries Camera angle beside Weight, and Settings carries
   * Weight and the flight feel switch under Flying, with Air grip and Motor
   * power after it while the switch is on. Labels, because a label is what
   * the pilot reads.
   */
  try {
    const labels = (name) => {
      ui.returnTo = name === 'pilot' ? 'paused' : 'title';
      ui.show(name);
      return ui.items().filter((it) => it && !it.section).map((it) => it.label);
    };
    const keep = ui.settings.feelTuning;
    const paused = labels('paused');
    /* The heading over each row of the pause, because the owner said
     * "Cam angles should not be under weight, it's got nothing to do with
     * weight" (2026-12-28): Camera angle sits under a Camera heading. */
    let head = '';
    const under = {};
    for (const it of ui.items()) {
      if (!it) { continue; }
      if (it.section) { head = it.label; } else { under[it.label] = head; }
    }
    const pilot = labels('pilot');
    ui.settings.feelTuning = true;
    const pilotTuning = labels('pilot');
    ui.settings.feelTuning = keep;
    ui.returnTo = 'title';
    out.feelRows = {
      pausedCamera: paused.includes('Camera angle'),
      pausedCameraApart: under['Camera angle'] === 'Camera' && under['Weight'] !== 'Camera',
      pausedWeight: paused.includes('Weight'),
      pilotWeight: pilot.includes('Weight'),
      pilotCamera: pilot.includes('Camera angle'),
      pilotSwitch: pilot.includes('Advanced flight feel tuning'),
      pilotSliders: pilotTuning.includes('Air grip') || pilotTuning.includes('Motor power'),
      pilotSlidersOff: !(pilot.includes('Air grip') || pilot.includes('Motor power')),
    };
  } catch (e) {
    out.feelRows = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * A SWITCH IS A SWITCH: Enter flips it, and Enter again puts it back.
   * Left sets it off and Right sets it on, rather than both cycling, which
   * is what a two item popup's adjust used to do.
   */
  try {
    ui.show('pilot');
    /* By ID, not by label. Pilot carries a Sound HEADING and a Sound
     * SWITCH, and looking up the label found the heading, which is the
     * exact collision stable ids were added to remove. */
    const i = ui.items().findIndex((it) => it && it.id === 'pilot:sound');
    ui.setCursor(i);
    const start = ui.items()[i].on;
    ui.select();
    const flipped = ui.items()[i].on;
    ui.select();
    const back = ui.items()[i].on;
    ui.adjust(-1);
    const off = ui.items()[i].on;
    ui.adjust(-1);
    const stillOff = ui.items()[i].on;
    ui.adjust(1);
    const on = ui.items()[i].on;
    /* Put it back the way it was found. */
    ui.adjust(start ? 1 : -1);
    out.switchRow = {
      found: i >= 0,
      isSwitch: Boolean(ui.items()[i] && ui.items()[i].sw),
      flips: flipped === !start,
      flipsBack: back === start,
      leftIsOff: off === false && stillOff === false,
      rightIsOn: on === true,
      noPopup: !(ui.items()[i] && ui.items()[i].options),
    };
  } catch (e) {
    out.switchRow = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * NO TWO ITEM POPUP SURVIVES ANYWHERE. The complaint was not about one
   * row, it was that every on and off in the product opened a menu to
   * answer a yes or no, so the assertion sweeps every screen rather than
   * naming the rows that used to do it.
   */
  try {
    const offenders = [];
    for (const name of ${JSON.stringify(SCREENS)}) {
      ui.show(name);
      for (const it of ui.items()) {
        /* The renderer's OWN predicate, so this cannot drift from what is
         * actually drawn. A two option row that fits on the row is a
         * segment strip and is the fix; a two option row that does not is
         * still a menu opened to answer yes or no. */
        /* A pickOnly row opens its list on purpose and never steps (the
         * Tune row, tunePickItem in src/ui/ui.js: a tune swap costs the
         * lap), so two tunes on it are a choice of machine, not a yes or no. */
        if (it && it.options && it.options.length === 2 && !it.pickOnly && !ui.fitsAsSegments(it)) {
          offenders.push(name + ':' + it.label);
        }
      }
    }
    out.noTinyPopups = { offenders };
  } catch (e) {
    out.noTinyPopups = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * ONE FOCUS AUTHORITY.
   *
   * Xbox Accessibility Guideline 112: exactly one element is focused,
   * always, and focus is application state rather than a CSS pseudo-class.
   * The shell painted a cursor bar with a class while document.activeElement
   * was somewhere else entirely, which is two authorities that agree only by
   * not being asked. Asserted three ways.
   */
  try {
    ui.show('pilot');
    ui.setCursor(ui.firstStop(ui.items(), ui.rowOffset));
    /* Put focus in the menu, the way Tab would. */
    const first = ui.menuRows.find((r) => r.classList.contains('row'));
    if (first) { first.focus(); }
    ui.move(1);
    ui.move(1);
    const painted = ui.menuRows.filter((r) => r.classList.contains('on')).length;
    const at = ui.menuRows[ui.cursor - ui.rowOffset];
    const focusFollows = at === document.activeElement;
    /* Exactly one row is Tab reachable, and it is that one. */
    const tabbable = ui.menuRows.filter((r) => r.classList.contains('row') && r.tabIndex === 0);
    const selected = ui.menuRows.filter((r) => r.getAttribute('aria-selected') === 'true');

    /*
     * And focus arriving from OUTSIDE the shell moves the cursor: a screen
     * reader or a Tab press lands on a row, and the cursor has to be there
     * too or the next arrow press jumps somewhere else.
     */
    const rows = ui.menuRows.filter((r) => r.classList.contains('row'));
    const target = rows[rows.length - 1];
    let cursorFollowedFocus = false;
    if (target) {
      target.focus();
      cursorFollowedFocus = ui.menuRows[ui.cursor - ui.rowOffset] === target;
    }
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    out.focusAuthority = {
      painted,
      focusFollows,
      tabbable: tabbable.length,
      selected: selected.length,
      cursorFollowedFocus,
    };
  } catch (e) {
    out.focusAuthority = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * THE CURSOR BELONGS TO A ROW, NOT AN INDEX.
   *
   * A filter that removes rows above the cursor slides everything up under
   * it, so an index-based cursor stays at 27 and is now pointing at a
   * different key. The bench has four filters, so this is the screen that
   * proves it: land on a key, turn on show-only-modified, and the cursor
   * must still be on a row rather than at the same number.
   */
  try {
    ui.show('fc');
    const wasTab = ui.fc.tab;
    ui.fc.setTab('pid');
    ui.fc.discard();
    ui.fc.setValue('p_roll', String(Number(ui.fc.cliValue('p_roll') || 0) + 3));
    ui.renderMenu();
    const i = ui.items().findIndex((it) => it && it.key === 'p_roll');
    ui.setCursor(i);
    const before = ui.items()[ui.cursor].key;
    const beforeIndex = ui.cursor;
    /* The filter drops every row above it. */
    ui.fc.onlyModified = true;
    ui.renderMenu();
    const after = ui.items()[ui.cursor] ? ui.items()[ui.cursor].key : null;
    const movedIndex = ui.cursor !== beforeIndex;
    ui.fc.onlyModified = false;
    ui.fc.discard();
    ui.fc.setTab(wasTab);
    ui.renderMenu();
    out.stickyCursor = {
      before, after, sameRow: before === after, movedIndex,
    };
  } catch (e) {
    out.stickyCursor = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * THE BENCH CAN BE SEARCHED, AND THE HELP SAYS SOMETHING.
   *
   * 696 keys across 23 flat tabs with no grouping and no cross-tab search
   * is a memory test: a pilot who has read a guide naming a key has to know
   * which tab Betaflight files it under before they can find it. And
   * fieldNote() ended in a bare return of field.key, so the help column beside 115
   * typed rows read the key name back at somebody looking at a row labelled
   * with that key name.
   */
  try {
    ui.show('fc');
    const startTab = ui.fc.tab;
    ui.fc.search = 'failsafe_procedure';
    let rows = ui.items();
    const exact = rows.find((it) => it && it.key === 'failsafe_procedure');
    const foundAcrossTabs = Boolean(exact) && ui.fc.tab === startTab;

    /* Ranking: an exact hit and a prefix hit must beat a substring. */
    ui.fc.search = 'd_min';
    rows = ui.items();
    const keys = rows.filter((it) => it && it.key && it.key !== 'fc-search').map((it) => it.key);
    const firstIsPrefix = Boolean(keys.length) && keys[0].startsWith('d_min');

    /* The cap has to be honest: a search that matches more than it shows
     * must say so, or a pilot concludes the key is not there. */
    ui.fc.search = '_';
    rows = ui.items();
    const moreLine = rows.find((it) => it && /more not shown/.test(String(it.label || '')));
    const shown = rows.filter((it) => it && it.key && it.key !== 'fc-search').length;

    /* A miss says so rather than showing an empty list. */
    ui.fc.search = 'zzzz_not_a_key';
    rows = ui.items();
    const missLine = rows.find((it) => it && /No key contains/.test(String(it.label || '')));

    /*
     * Leaving the field with Down must take the FOCUS into the results, not
     * only the painted bar. The first cut blurred the field and let focus
     * fall to the body, so the cursor walked the results with nothing
     * focused: a screen reader followed none of it and Tab restarted from
     * the top of the page.
     */
    ui.fc.search = 'gyro';
    ui.renderMenu();
    ui.setCursor(ui.firstStop(ui.items(), ui.rowOffset));
    ui.focusCursorRow();
    const fieldRow = ui.menuRows[ui.cursor - ui.rowOffset];
    const input = fieldRow && fieldRow.querySelector('.row-textfield');
    let focusLeftTheField = false;
    if (input) {
      input.focus();
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      focusLeftTheField = document.activeElement
        === ui.menuRows[ui.cursor - ui.rowOffset]
        && document.activeElement !== input;
    }

    ui.fc.search = null;
    ui.items();
    out.benchSearch = {
      focusLeftTheField,
      foundAcrossTabs,
      firstIsPrefix,
      capped: Boolean(moreLine) && shown <= 60,
      shown,
      saysMiss: Boolean(missLine),
      tabRestored: ui.fc.tab === startTab,
    };
  } catch (e) {
    out.benchSearch = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * NO HELP TEXT REPEATS ITS OWN ROW LABEL. Swept over every typed row on
   * every tab rather than spot checked, because the defect was a fallthrough
   * that covered 115 of them at once.
   */
  try {
    const offenders = [];
    let checked = 0;
    ui.show('fc');
    const startTab = ui.fc.tab;
    ui.fc.walkAll = true;
    for (const tab of ['setup', 'configuration', 'pid', 'receiver', 'motors']) {
      ui.fc.setTab(tab);
      for (const it of ui.items()) {
        if (!it || !it.key || it.key === 'fc-search') { continue; }
        checked += 1;
        const note = String(it.note || '').trim();
        if (!note || note === it.key || note === it.label) {
          offenders.push(tab + ':' + it.key);
        }
      }
    }
    ui.fc.walkAll = false;
    ui.fc.setTab(startTab);
    out.benchHelp = { checked, offenders };
  } catch (e) {
    out.benchHelp = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * SHOW ONLY WHAT I CHANGED. A pilot ten minutes into an edit had no way
   * to see what Save is about to write except by walking every tab.
   */
  try {
    ui.show('fc');
    const wasTab = ui.fc.tab;
    ui.fc.setTab('pid');
    const before = ui.fc.modifiedKeys().size;
    ui.fc.setValue('p_roll', String(Number(ui.fc.cliValue('p_roll') || 0) + 3));
    const after = ui.fc.modifiedKeys().size;
    ui.fc.onlyModified = true;
    const rows = ui.items().filter((it) => it && it.key && it.key !== 'fc-search');
    const onlyTheOne = rows.length === 1 && rows[0].key === 'p_roll';
    ui.fc.onlyModified = false;
    ui.fc.discard();
    const cleaned = ui.fc.modifiedKeys().size;
    /* Put the bench back on the tab it was found on. Leaving it elsewhere
     * changes how many rows the id sweep below counts, which made the
     * reported total move between runs for no product reason. */
    ui.fc.setTab(wasTab);
    out.benchModified = {
      startedClean: before === 0,
      sawTheEdit: after === 1,
      onlyTheOne,
      rows: rows.length,
      discardClears: cleaned === 0,
    };
  } catch (e) {
    out.benchModified = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * THE LIST DOES NOT MOVE UNDER THE POINTER.
   *
   * Reported as "the menu is a bit laggy throughout, following the mouse",
   * and it was not slow code. setCursor called syncCursor with scrolling
   * ON, so hovering a row scrolled that row into view. The row is already
   * in view, by definition, and near the ends of a scroller a nearest
   * block scroll still shifts the list a few pixels, sliding a
   * DIFFERENT row under a stationary pointer, which fires another mousemove
   * and moves the cursor again.
   *
   * Measured by sweeping the pointer down the rows and summing every
   * scrollTop change: 750 px of travel on the Pilot room before the fix.
   */
  try {
    const out2 = {};
    for (const name of ['pilot', 'fc']) {
      ui.show(name);
      const host = ui.menuRows[0].parentElement;
      host.scrollTop = 0;
      let jump = 0;
      let last = host.scrollTop;
      let x = 0;
      const rows = ui.menuRows.filter((r) => r.classList.contains('row'));
      for (const r of rows.slice(0, 25)) {
        const b = r.getBoundingClientRect();
        if (b.height === 0) { continue; }
        for (let k = 0; k < 3; k += 1) {
          x += 1;
          /* The clientX has to CHANGE or pointerMoved rejects the event as
           * a rebuilt row appearing under a still pointer, which is a real
           * guard and would make this check measure nothing. */
          r.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true,
            clientX: 200 + (x % 3),
            clientY: Math.round(b.top + (b.height / 2)),
          }));
          jump += Math.abs(host.scrollTop - last);
          last = host.scrollTop;
        }
      }
      out2[name] = jump;
    }
    ui.show('title');
    out.hoverScroll = out2;
  } catch (e) {
    out.hoverScroll = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * A DOOR IS NOT A ONE WAY DOOR.
   *
   * The Race and Freestyle rooms and the launch card all carry a Tune row
   * that is a door into Quad, and act() set returnTo to 'title' from
   * anywhere that was not paused. So a pilot who changed a tune from the
   * Freestyle room and pressed Back landed on the title instead of the room
   * they were standing in. Reported exactly that way.
   *
   * Asserted on the trip, not on the pointer: walk in through the door,
   * press Back, and check where you are.
   */
  try {
    const trips = {};
    const go = (id) => {
      const i = ui.items().findIndex((it) => it && it.id === id);
      if (i < 0) { return false; }
      ui.setCursor(i);
      ui.select();
      return true;
    };
    const reset = (room) => {
      ui.show('title');
      ui.roomFrom = null;
      ui.returnTo = null;
      ui.show(room);
    };

    /*
     * One door out of each room, and the screen it opens. The launch card
     * and Settings carried a Quad door until MENUS-PLAN.md 2.3 and 2.7: the
     * launch card's machine row is Tune now, into the Tune room, and
     * Settings' tuning door went with the tune to Quad, leaving Advanced as
     * its door to another screen. The property is the same: in through the
     * door, Back, and you are in the room you left.
     */
    for (const [room, door, at] of ${JSON.stringify(ROOM_DOORS)}) {
      reset(room);
      trips[room] = go(room + ':a-' + door)
        ? (() => { const there = ui.screen; ui.back(); return { at: there, want: at, back: ui.screen }; })()
        : { missing: true };
    }

    /* Two hops. Quad's Rates row is a signpost into Pilot's screen, so the
     * way back out is Quad and then the room Quad was opened from. */
    reset('freestyle');
    go('freestyle:a-quad');
    go('quad:a-rates');
    const deep = [ui.screen];
    ui.back(); deep.push(ui.screen);
    ui.back(); deep.push(ui.screen);
    trips.deep = deep;

    /* A paused run still wins. returnTo is the pause chain and losing it
     * strands a flight. */
    ui.show('title');
    ui.returnTo = 'paused';
    ui.roomFrom = 'freestyle';
    ui.show('quad');
    ui.back();
    trips.paused = ui.screen;

    /* Settings from the pause, then a room of its own (Advanced, Stick
     * help): Back is Settings, and Back again the pause. The menu sweep of
     * 2026-11-11 found both skipping Settings straight to the pause. */
    for (const door of ['advanced', 'stickhelp']) {
      ui.show('title');
      ui.roomFrom = null;
      ui.returnTo = 'paused';
      ui.show('paused');
      ui.act('pilot');
      ui.act(door);
      const hops = [ui.screen];
      ui.back(); hops.push(ui.screen);
      ui.back(); hops.push(ui.screen);
      trips['pause-' + door] = hops;
    }

    /* Change map, from the pause and from Results (the Discord ask of
     * 2026-11-13). The row is the way's own picker, opened with the run
     * kept: Back is the screen it was opened from, and the row is named for
     * what the seat is, a map or a track. Not in a room, not in a lesson. */
    const changeRows = {};
    for (const [mode, label, door] of [['freestyle', 'Change map', 'freestyle'], ['race', 'Change track', 'courses']]) {
      for (const from of ['paused', 'results']) {
        ui.show('title');
        ui.roomFrom = null;
        ui.returnTo = from === 'paused' ? 'paused' : null;
        ui.mode = mode;
        ui.show(from);
        const row = ui.items().find((it) => it.action === door && it.label === label);
        const key = mode + '-' + from;
        changeRows[key] = { row: Boolean(row) };
        if (row) {
          ui.act(door);
          changeRows[key].opened = ui.screen;
          ui.back();
          changeRows[key].back = ui.screen;
        }
      }
    }
    ui.show('title');
    ui.roomFrom = null;
    ui.returnTo = 'paused';
    ui.mode = 'freestyle';
    ui.roomInfo = { code: 'TEST', n: 2, host: true };
    ui.show('paused');
    changeRows.room = ui.items().some((it) => /^Change (map|track)$/.test(it.label));
    ui.roomInfo = null;
    trips.changeMap = changeRows;

    /* Back from a way's rooms (the Tracks or Maps picker) is the gate's Fly
     * solo page, never the list behind the gate (the owner, 2026-11-11, on
     * that list: "this is the legacy screen"). */
    ui.returnTo = null;
    ui.roomFrom = null;
    ui.show('title');
    ui.mode = 'race';
    ui.craftGate = false;
    ui.act('courses');
    ui.back();
    trips.wayBack = [ui.screen, ui.onGate(), ui.gatePageNow()].join(' ');

    ui.returnTo = null;
    ui.roomFrom = null;
    ui.show('title');
    out.roomReturn = trips;
  } catch (e) {
    out.roomReturn = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * THE LAUNCH CARD IS FOR A MEASURED RUN, and only for one.
   *
   * Freestyle has no clock, no lap, no ghost and no board, so a card asking
   * what the run counts as would be ceremony in front of a flight that
   * counts as nothing. Fly must go straight to the air there, and must stop
   * at the card when there is a time to be set.
   */
  try {
    const seen = [];
    const tryFly = (map) => {
      const before = ui.settings.map;
      const heldMode = ui.mode;
      ui.settings.map = map;
      /* The seat and the mode are one state now: a pilot sitting in a
       * gateless world got there by answering Freestyle, and Fly checks
       * that they agree before it launches anything. */
      ui.mode = 'freestyle';
      ui.show('title');
      /* onAction is what launches. Stub it so the check does not start a
       * run it would then have to get out of. */
      const realAction = ui.onAction;
      let launched = false;
      ui.onAction = (a) => { if (a === 'fly') { launched = true; } };
      try {
        ui.act('fly');
      } finally {
        ui.onAction = realAction;
      }
      const landed = ui.screen;
      ui.settings.map = before;
      ui.mode = heldMode;
      ui.show('title');
      return { map, landed, launched };
    };
    /* A dressed world is freestyle by MAPS[].mode and must fly straight.
     * There was a second call here for Industrial bando, which was removed
     * with the other two freestyle worlds on 2026-08-30; one world is all
     * there is to try. */
    seen.push(tryFly('city'));
    out.launchGate = { seen };
  } catch (e) {
    out.launchGate = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * ONE ROOM PER THING.
   *
   * Tune, PIDs and Rates were built once and spread onto four screens, so
   * "where do I change my rates" had four correct answers with different
   * surrounding context. This asserts the fix on the shipped lists rather
   * than on the intent: an EDITABLE copy, one that changes the value in
   * place, may exist on at most one screen. A DOOR, a navigation row that
   * opens the room where the real one lives, may exist anywhere, because a
   * signpost is not a second answer.
   *
   * Tune is allowed two: its room, and the pause menu, where "does this
   * feel wrong" is the question being asked and the row is the answer.
   *
   * A ROOM IS REACHED BY THE ACTION THAT OPENS IT, not by a row that shares
   * its name. Quad's Tune and PIDs rows are one row now, labelled Tune and
   * opening the PIDs room, so no row anywhere is labelled PIDs and a check
   * that counted that label would have read the room as unreachable while a
   * pilot was walking into it. The opens map counts the actions instead.
   */
  try {
    const homes = { tune: [], pids: [], rates: [] };
    const doors = { tune: [], pids: [], rates: [] };
    const opens = { pids: [], rates: [] };
    const which = (it) => {
      if (!it || !it.label) { return null; }
      if (it.label === 'Tune') { return 'tune'; }
      if (it.label === 'PIDs') { return 'pids'; }
      if (it.label === 'Rates') { return 'rates'; }
      return null;
    };
    for (const name of ${JSON.stringify(SCREENS)}) {
      ui.show(name);
      for (const it of ui.items()) {
        if (it && it.action === 'pids') { opens.pids.push(name); }
        if (it && it.action === 'rates') { opens.rates.push(name); }
        const k = which(it);
        if (!k) { continue; }
        /* Editable means it changes the value where it stands. */
        if (it.options || it.sw || it.num || it.step) {
          homes[k].push(name);
        } else if (it.action) {
          doors[k].push(name);
        }
      }
    }
    out.oneHome = {
      tune: homes.tune,
      pids: homes.pids,
      rates: homes.rates,
      tuneDoors: doors.tune,
      pidsDoors: doors.pids,
      ratesDoors: doors.rates,
      pidsOpens: opens.pids,
      ratesOpens: opens.rates,
    };
  } catch (e) {
    out.oneHome = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * THE MID-RUN WARNING CANNOT BE LOST BY ROUTE.
   *
   * Changing a tune, a PID or a rate during a run puts the quad back on the
   * start line, and only the pause menu's own copies said so. Pause reached
   * Settings by a route that showed the same rows without it, so whether a
   * pilot was told depended on which of four doors they came through. The
   * warning belongs to the ROOM being entered from a paused run, not to one
   * screen's copy of a row.
   */
  try {
    const warn = 'back on the start line';
    const scan = (screen, returnTo) => {
      ui.returnTo = returnTo;
      ui.show(screen);
      /*
       * RATES ARE NOT IN THIS SET ANY MORE, and that is the assertion rather
       * than an omission. A rate change no longer re-seats the run: main.js
       * puts the craft back where it stood instead of resetting, so a Rates
       * row carrying this warning would be promising something that does not
       * happen. Counted separately below so the claim is tested both ways,
       * and a Rates row that grows the sentence back fails.
       */
      const all = ui.items();
      const rows = all.filter((it) => it && (it.label === 'Tune' || it.label === 'PIDs'));
      const rates = all.filter((it) => it && it.label === 'Rates');
      return {
        rows: rows.length,
        warned: rows.filter((it) => String(it.note || '').includes(warn)).length,
        ratesRows: rates.length,
        ratesWarned: rates.filter((it) => String(it.note || '').includes(warn)).length,
      };
    };
    const quadPaused = scan('quad', 'paused');
    const pilotPaused = scan('pilot', 'paused');
    const quadTitle = scan('quad', 'title');
    const pilotTitle = scan('pilot', 'title');
    ui.returnTo = 'title';
    ui.show('title');
    out.midRun = {
      quadPaused, pilotPaused, quadTitle, pilotTitle,
    };
  } catch (e) {
    out.midRun = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * THE RADIO DEAD ENDS. A pad whose switches arrive as axes reports no
   * buttons, so padMenuButtons answers a permanent no and the cursor walks
   * a list nothing can be selected from. The screens cannot be driven by a
   * real radio here, headless Chromium has no gamepad, so both halves are
   * exercised directly: the shell with a synthetic padSummary, and the
   * input layer with a synthetic gamepad.
   */
  try {
    const input = window.__input;
    const before = ui.padInfo;
    /*
     * The title has two states and only the second has rows: the gate, then
     * the menu. This block is about a warning ROW, so both halves of the
     * gate are answered for the length of it and put back afterwards.
     * Without this every case here read a gate card and reported no banner.
     */
    const heldCraftGate = ui.craftGate;
    const heldMode = ui.mode;
    ui.craftGate = false;
    ui.mode = ui.mode || 'race';
    const rowAt0 = (info) => {
      ui.setPadInfo(info);
      /* The sweep above ends on credits, which pins #credits, and show()
       * maps a request for the title back onto a pinned screen. Without
       * this the whole block silently measured the credits screen. */
      if (window.location.hash) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      ui.show('title');
      const first = ui.items()[0];
      return {
        onTitle: ui.screen === 'title',
        label: first ? first.label : null,
        action: first ? first.action : null,
        cls: first ? first.rowClass : null,
      };
    };

    const noButtons = rowAt0({
      count: 1, using: 'Joystick 1, TX16S', buttons: 0, hasSelect: false, calibrated: false,
    });
    const uncal = rowAt0({
      count: 1, using: 'Joystick 1, TX16S', buttons: 12, hasSelect: false, calibrated: false,
    });
    const fine = rowAt0({
      count: 1, using: 'Joystick 1, TX16S', buttons: 12, hasSelect: false, calibrated: true,
    });
    const keyboard = rowAt0({ count: 0, using: 'Keyboard' });
    ui.setPadInfo(before);
    ui.craftGate = heldCraftGate;
    ui.mode = heldMode;
    ui.show('title');

    out.padBanner = {
      /* onTitle on every one of them, so a redirect can never fake a pass
       * by measuring a screen with no warning row on it. */
      onTitle: [noButtons, uncal, fine, keyboard].every((r) => r && r.onTitle),
      noButtons: Boolean(noButtons.onTitle && noButtons.cls === 'row-warn' && noButtons.action === 'calibrate'),
      uncalibrated: Boolean(uncal.onTitle && uncal.cls === 'row-warn' && uncal.action === 'calibrate'),
      /*
       * The two cases must say DIFFERENT things. Both are a warning row
       * pointing at calibration, so a check that only looked at the class
       * and the action passed while the no-buttons branch was deleted and
       * the uncalibrated one answered for both. A pilot whose radio reports
       * no buttons needs to be told about the hold gesture; "not calibrated
       * yet" does not tell them how to press the row that fixes it.
       */
      distinct: Boolean(noButtons.label && uncal.label && noButtons.label !== uncal.label),
      namesTheCause: Boolean(noButtons.label && /button/i.test(noButtons.label)),
      /* A working radio and a keyboard must NOT get a warning row: a banner
       * that is always there is a banner nobody reads. */
      quietWhenFine: !(fine && fine.cls === 'row-warn'),
      quietOnKeyboard: !(keyboard && keyboard.cls === 'row-warn'),
    };

    /*
     * The input half. A pad with no buttons must still be able to press
     * something, or the banner is advice a pilot cannot take.
     */
    const fakePad = { index: 0, id: 'fake', axes: [0, 0, 0, 0], buttons: [] };
    const realFirst = input.firstGamepad;
    input.firstGamepad = () => fakePad;
    const savedMap = input.map;
    const savedRest = input.navRest;
    try {
      input.map = { ...savedMap, select: null };
      input.navRest = [0, 0, 0, 0];
      input.holdMs = 0;
      input.holdFired = false;
      input.holdAt = 0;

      /* Centred: nothing. */
      const atRest = input.padMenuButtons().select;

      /*
       * Held past the threshold: one press, and only one.
       *
       * holdSelect reads its own clock, so the bank is set up relative to
       * performance.now() rather than to an invented timestamp. Each call
       * below adds one clamped tick of at most 100 ms.
       */
      const now = () => performance.now();
      fakePad.axes = [0, 0, 0, 0.9];

      /* 100 ms banked, one tick short of nothing: well under the hold. */
      input.holdMs = 0;
      input.holdFired = false;
      input.holdAt = now() - 100;
      const early = input.padMenuButtons().select;

      /* 650 ms banked plus a 100 ms tick clears the 700 ms hold. */
      input.holdMs = 650;
      input.holdFired = false;
      input.holdAt = now() - 100;
      const fired = input.padMenuButtons().select;

      /* Still held. The latch must not let it press again. */
      input.holdAt = now() - 100;
      const again = input.padMenuButtons().select;

      /* Released and held again: it presses once more, or a radio gets one
       * press per page load. */
      fakePad.axes = [0, 0, 0, 0];
      input.holdAt = now();
      input.padMenuButtons();
      fakePad.axes = [0, 0, 0, 0.9];
      input.holdMs = 650;
      input.holdAt = now() - 100;
      const rearmed = input.padMenuButtons().select;

      /* An assigned menu switch behaves like a button: level, edge latched
       * by the caller, and no hold needed. */
      input.map = {
        ...savedMap,
        select: {
          axis: 3, center: 0, pos: 1, neg: -1,
        },
      };
      fakePad.axes = [0, 0, 0, 0.9];
      const switchOn = input.padMenuButtons().select;
      fakePad.axes = [0, 0, 0, 0];
      const switchOff = input.padMenuButtons().select;

      out.padSelect = {
        quietAtRest: atRest === false,
        notBeforeTheHold: early === false,
        firesOnHold: fired === true,
        oncePerHold: again === false,
        rearmsAfterRelease: rearmed === true,
        assignedSwitchOn: switchOn === true,
        assignedSwitchOff: switchOff === false,
      };
    } finally {
      input.firstGamepad = realFirst;
      input.map = savedMap;
      input.navRest = savedRest;
    }
  } catch (e) {
    out.padBanner = { error: String(e && e.message ? e.message : e) };
  }

  /* Escape on the firmware bench with unsaved edits must not discard.
   * Dirty the draft through the same setter the rows use. */
  try {
    ui.show('fc');
    const before = ui.fc.dirty();
    ui.fc.setValue('p_roll', String(Number(ui.fc.cliValue('p_roll') || 0) + 3));
    const dirty = ui.fc.dirty();
    ui.back();
    out.discardGuard = {
      wasClean: before === false,
      dirty,
      stayed: ui.screen === 'fc',
      panel: ui.fc.confirm === 'leave',
      stillDirty: ui.fc.dirty(),
    };
    /* Put it back the way it was found. */
    ui.fc.confirm = null;
    ui.fc.discard();
    ui.show('title');
  } catch (e) {
    out.discardGuard = { error: String(e && e.message ? e.message : e) };
  }

  /*
   * THE GATE IS ONE SCREEN, THREE CARDS, AND ONE PRESS.
   *
   * A visit opens on what to fly: five inch racing, whoop racing, freestyle.
   * Answering any of them seats an aircraft AND a mode and lands on the menu
   * behind, and the menu names a track or a map and never a mode. It used to
   * be two screens in a row, the second of which was skipped on the whoop,
   * so a pilot pressed twice and what the second press asked depended on
   * what the first one answered. Four things would quietly come back: a Race
   * row and a Freestyle row on the front page, the cards turning back into
   * plain rows, the aircraft question sliding back under Quad where a pilot
   * had to already know it was there, or the one gate splitting into two.
   *
   * EVERY CARD CARRIES A PHOTOGRAPH AND A DRAWING. The photograph is the
   * place, which is the thing a sentence is worst at. The drawing is the
   * aircraft in plan, and all three are drawn in one viewBox, so the whoop's
   * mark is a fifth of the width of the five inch's: that is the one fact
   * three cropped photographs cannot carry. So the detector counts both, and
   * a card missing either is the failure.
   *
   * AND A FOURTH CARD, Map builder, which the owner asked for on 2026-09-25.
   * It is not a fourth way in: it seats nothing and leaves for the builder,
   * so it is last, it carries a picture and NO drawing (the drawing is the
   * aircraft, and it seats no aircraft), and the three ways in are pinned
   * exactly as they were. lint:input walks it into the builder.
   *
   * Answered through act(), which is what a keypress calls, so the seat has
   * to follow the answer as well as the flag.
   */
  try {
    const held = ui.mode;
    const heldFirst = ui.firstRun;
    const heldCraft = ui.craftGate;
    const cardsOf = () => [...ui.root.querySelectorAll('.screen-title .gate-card')].map((c) => ({
      shot: c.querySelector('.gate-card-shot')
        ? c.querySelector('.gate-card-shot').getAttribute('src') : null,
      drawn: Boolean(c.querySelector('.gate-card-mark svg')),
      wide: c.getBoundingClientRect().width > 0,
    }));
    ui.firstRun = false;
    /* The root, with neither half answered. */
    ui.craftGate = true;
    ui.mode = null;
    ui.show('title');
    /* The cover has been Fly solo and Multiplayer since the front screen
     * became a magazine (2026-10-26); the cards below are the Fly solo
     * page's, so the page is turned first. */
    ui.turnGate('solo');
    const gateItems = ui.items().filter((it) => ui.isStop(it));
    const gate = gateItems.map((it) => it.label);
    const cards = cardsOf();
    /* The builder card's action, read and not pressed: pressing it leaves for
     * the builder, which would end this probe. */
    const lastCard = gateItems.find((it) => it.label === 'Builder');
    const builderAction = lastCard ? lastCard.action : null;
    /*
     * THE GATE WITH THE MODE ALREADY ANSWERED, which is the case that
     * shipped broken once and which a probe that always nulls the mode
     * cannot see. The builder's Fly this track link carries map=custom,
     * which linkedMode reads as race, and renderMenu once dressed the
     * screen from the mode alone rather than from onGate(), so the cards
     * were built and then left invisible by CSS with the menu's own copy
     * showing behind them and no way to fly.
     */
    ui.mode = 'race';
    ui.show('title');
    ui.turnGate('solo');
    ui.renderMenu();
    const modeSetGate = {
      isGate: ui.root.querySelector('.screen-title').classList.contains('is-gate'),
      cards: cardsOf(),
      keepNote: [...ui.root.querySelectorAll('.screen-title .keep-note')]
        .filter((n) => n.getBoundingClientRect().height > 0).length,
    };
    ui.craftGate = true;
    ui.mode = null;
    ui.show('title');

    /*
     * ONE PRESS SEATS BOTH HALVES. The whoop card is pressed for real, and
     * it has to leave the gate, seat the whoop, and set race: the aircraft
     * is what makes the seat readable, so a card that moved the mode and
     * not the machine would send a whoop pilot to the five inch's track.
     */
    ui.act('way-race-whoop65');
    const whoop = {
      craft: ui.settings.airframe,
      mode: ui.mode,
      map: ui.settings.map,
      gate: ui.onGate(),
      menu: ui.items().filter((it) => ui.isStop(it)).map((it) => it.label),
      cards: ui.items().filter((it) => it.card).length,
    };
    /*
     * THE TRACK ROOM LISTS TWO THINGS AND NO THIRD: what is on the board,
     * and what is in this browser's library.
     *
     * It used to list the tracks that ship with the simulator as well, and
     * this check pinned that. A shipped track is a copy of something that
     * is also on the board under another id, so taking one off the board
     * did not take it off the screen, and one that was still on the board
     * was listed twice. The rule changed; this changed with it, and it
     * now pins the rule rather than the old behaviour.
     *
     * The library was seeded before the page loaded, with copies of the
     * shipped documents, which is what a pilot's library holds after they
     * open one and save it. No comment here may contain a backtick: this
     * body is a template literal.
     */
    ui.show('courses');
    const stockCards = ui.items().filter((it) => it.course && it.course.kind === 'stock');
    const localCards = ui.items().filter((it) => it.course && it.course.kind === 'local');
    const localNames = localCards.map((it) => it.label);
    const picked = localCards[0] ? localCards[0].course.track : null;
    ui.act(picked ? 'local:' + picked.id : 'local:nothing-is-saved');
    const seatedMap = ui.settings.map;
    /*
     * Seating leaves the Track room for the map, so come back to it
     * before counting: the seated track moves to the top card and the
     * others stay listed beneath it.
     */
    ui.show('courses');
    const readKey = (k) => {
      try {
        return JSON.parse(localStorage.getItem(k) || 'null');
      } catch (e) {
        return null;
      }
    };
    /* writeAutosave stores the DOCUMENT, not a wrapper round it, so the id
       is on the object itself. It files by the document's own class, which
       is why this is the micro chair. */
    const autosaved = readKey('webfpv.trackbuilder.autosave.micro.v1');
    /*
     * The pause menu's Back to the builder, for a track of the pilot's own,
     * which this one out of the library is. Read without showing the pause
     * screen, which belongs to a flight this check never starts: items() is
     * the list that screen would draw. (It said Back to the track builder
     * until the builder became one name, Builder: MENUS-PLAN.md 4.1.)
     */
    const screenWas = ui.screen;
    ui.screen = 'paused';
    const pauseRow = ui.items().find((it) => it.label === 'Back to the builder') || null;
    ui.screen = screenWas;
    const stockSeat = {
      pauseBuilder: pauseRow ? pauseRow.action : null,
      stockCount: stockCards.length,
      count: localCards.length,
      names: localNames,
      pickedId: picked ? picked.id : null,
      pickedName: picked ? picked.name : null,
      map: seatedMap,
      /*
       * THE AUTOSAVE, AND AN EMPTY SHARE SEAT. Your own track is what the
       * autosave holds; the share seat is for a track that is not yours,
       * and a leftover one would shadow this and fly the wrong course.
       */
      shareId: ui.share ? ui.share.id : null,
      shareImport: readKey('webfpv.share.import.micro.v1'),
      autosaveId: autosaved ? autosaved.id : null,
      topCard: (ui.items().filter((it) => it.course)[0] || {}).label || null,
      listedAfter: ui.items().filter((it) => it.course && it.course.kind === 'local').length,
    };
    ui.setShare(null);
    ui.show('title');
    /* And Escape from the menu is the gate, one level, on the whoop as on
     * anything else. It used to be two levels on one aircraft and one on
     * the other, which is the thing that made Escape unpredictable. */
    ui.back();
    const backFromWhoop = ui.items().filter((it) => ui.isStop(it)).map((it) => it.label);
    /*
     * Race is pressed for real on the five inch too. Freestyle is only set,
     * because answering it can seat a world, and seating a world hands
     * main.js a swap: the city is nineteen thousand meshes and this check
     * has nothing to say about it. What act() does on the way is the same
     * code either way.
     */
    ui.act('way-race-5inch');
    const landed = ui.screen;
    const seated = ui.seatMatchesMode();
    const fiveCraft = ui.settings.airframe;
    ui.show('title');
    const race = ui.items().map((it) => it.label);
    ui.mode = 'freestyle';
    const free = ui.items().map((it) => it.label);
    ui.mode = held;
    ui.firstRun = heldFirst;
    ui.craftGate = heldCraft;
    ui.show('title');
    out.stockSeat = stockSeat;
    out.modeGate = {
      gate,
      cards,
      backFromWhoop,
      whoop,
      /* The three ways in, every one of them with a photograph AND a plan
       * drawing, then the builder's card with a photograph and no drawing,
       * and not a row among them: the whole point of the screen is that it
       * is not a menu. */
      asksFour: gate.length === 9
        /* The Career card leads (src/ui/ui.js CAREER_CARD, since the career
         * came over from the Steam edition). The last card is the builder,
         * under its one name since MENUS-PLAN.md 4.1: it was Map builder on
         * this card and Track builder in the builder's own title. The four
         * after it came with the fourth quarter's pages: what pilots built
         * and the pilot's own times (2026-12-05), the clubs (2026-12-09) and
         * the mini games, which are last because the page they open is one
         * more turn and not a flight. */
        && gate.join() === 'Career,Five inch racing,Whoop racing,Freestyle,Builder,Maps and Tracks,My times,Clubs,Mini games'
        && gateItems.filter((it) => !it.card).length === 0,
      asCards: cards.length === 9 && cards.slice(1, 4).every((c) => c.shot && c.drawn)
        && Boolean(cards[0].shot) && !cards[0].drawn
        && cards.slice(4).every((c) => c.shot && !c.drawn),
      builderAction,
      modeSetGate,
      /* Four cards, laid out and visible, and the menu's own copy off the
       * screen, when the mode is answered and the aircraft is not. */
      gateWithMode: modeSetGate.isGate && modeSetGate.cards.length === 9
        && modeSetGate.cards.every((c) => c.wide) && modeSetGate.keepNote === 0,
      /* One press: the whoop is seated, the mode is race, the seat is a
       * track rather than a world, the gate is gone and no Freestyle row
       * turned up on the menu behind it. */
      onePress: whoop.craft === 'whoop65' && whoop.mode === 'race' && whoop.map === 'custom'
        && !whoop.gate && whoop.cards === 0 && !whoop.menu.includes('Freestyle'),
      escapeToGate: backFromWhoop.join() === gate.join(),
      /* Answering it either seats something to fly or opens the picker for
       * the thing it could not seat. Landing on a menu with neither is the
       * failure: a Fly row over an empty seat. And the five inch card seats
       * the five inch, which is the other half of the same press. */
      answered: seated || landed === 'courses',
      landed,
      fiveCraft,
      race,
      free,
      raceNamesTrack: race.includes('Track') && !race.includes('Race') && !race.includes('Freestyle'),
      /*
       * "Map", as it was before 30 August, and "The town" in between.
       *
       * What this assertion is FOR is unchanged: after the gate has been
       * answered, the title carries one row for the PLACE and does not ask
       * the mode question a second time. The label follows the room behind
       * it. While there was one freestyle world the room was no map picker,
       * and the row read "The town". The built freestyle map (Your map,
       * src/maps/built) makes it a picker of two worlds again, and "The
       * town" beside a seated "Your map" named the world that would not be
       * flown. See the WAYS branch of act() and the freestyle branch of
       * items() in src/ui/ui.js.
       */
      freeNamesMap: free.includes('Map') && !free.includes('Race') && !free.includes('Freestyle'),
    };
  } catch (e) {
    out.modeGate = { error: String(e && e.message ? e.message : e) };
  }

  return JSON.stringify(out);
})()`;

/*
 * Escape from every screen has to land somewhere real. back() has eight
 * branches and a four variable return chain, which is exactly the shape
 * that strands a pilot when one of them is edited.
 */
const ESCAPE = `(() => {
  const ui = window.__ui;
  ${PAST_GATE}
  const known = new Set(Object.keys(ui.screens).concat(['flight']));
  const out = {};
  for (const name of ${JSON.stringify(SCREENS)}) {
    try {
      ui.show(name);
      ui.back();
      out[name] = { to: ui.screen, known: known.has(ui.screen) };
    } catch (e) {
      out[name] = { error: String(e && e.message ? e.message : e) };
    }
  }
  return JSON.stringify(out);
})()`;

/*
 * ONE DOOR, ONE NAME (MENUS-PLAN.md 0.3 and 5.4).
 *
 * The rows that open the board were called Tracks and Statistics, Tracks
 * and Statistics on the web, Open Tracks and Statistics and Open on the
 * web, for one page that calls itself Maps and Tracks. Every row whose
 * action opens it says the board's own name now, or is the Published state
 * of the track's own row. The Tracks room's sheets are read too, by
 * choosing the seated card and the first board card, because that is where
 * most of these doors are.
 */
const BOARD_ACTIONS = ['leaderboard', 'seat-board', 'card-board'];

const BOARD_DOORS = `(() => {
  const ui = window.__ui;
  ${PAST_GATE}
  const out = [];
  const read = (name) => {
    for (const it of ui.items()) {
      if (it && ${JSON.stringify(BOARD_ACTIONS)}.includes(it.action)) {
        out.push({ screen: name, label: it.label, action: it.action });
      }
    }
  };
  for (const name of ${JSON.stringify(SCREENS)}) {
    try { ui.show(name); } catch (e) { continue; }
    read(name);
    if (name === 'courses') {
      const cards = ui.items().filter((it) => it && it.course);
      const pick = ['current', 'board'].map((k) => cards.find((c) => c.course.kind === k)).filter(Boolean);
      for (const c of pick) {
        ui.cardSubject = c.course.kind === 'current' ? 'current' : 'board:' + c.course.track.id;
        read('courses sheet');
      }
      ui.cardSubject = null;
    }
  }
  ui.show('title');
  return JSON.stringify(out);
})()`;

/*
 * THE FOLD AT THREE WINDOWS (MENUS-PLAN.md 0.2).
 *
 * The walk above measures one window, 1600 by 900, and several of the
 * findings in the menu review existed only at 1280 by 720 or on a phone on
 * its side: How to fly's Back was 123 px under the window on a laptop, and
 * the pause menu showed two and a half rows on a phone. So the screens a
 * pilot passes through on every run are opened at all three, and on
 * arrival, before anything is walked:
 *
 *   primary   the row the screen exists for can be pressed without a
 *             scroll: the row itself is wholly in sight, or the command
 *             bar's button that repeats it is.
 *   way out   so can a way out (not on the title, which is the root): a
 *             Back or Quit to title row in sight, or the bar's Back button.
 *   hang      how far the list hangs below the window, less the command bar,
 *             recorded as a budget per window like the walk's below the
 *             fold, because a new check must not move the product to go
 *             green. It fails when a screen gets worse.
 *
 * The pause menu is shown without a flight under it, as the walk shows it,
 * and the results from a three lap log, with the feel question already
 * answered so it cannot open over the next screen.
 */
const FOLD_SIZES = [
  { w: 1600, h: 900, touch: false },
  { w: 1280, h: 720, touch: false },
  { w: 844, h: 390, touch: true },
];
const FOLD_SCREENS = ['title', 'launch', 'paused', 'results', 'stickhelp', 'howto', 'credits'];

const FOLD = `(() => {
  const ui = window.__ui;
  ${PAST_GATE}
  ui.settings.feelAsked = true;
  const out = {};
  const cs = getComputedStyle(ui.root);
  const shown = (n) => {
    if (!n || n.hidden) { return false; }
    const st = getComputedStyle(n);
    if (st.display === 'none' || st.visibility === 'hidden') { return false; }
    const r = n.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight + 1;
  };
  for (const name of ${JSON.stringify(FOLD_SCREENS)}) {
    try {
      ui.roomFrom = null;
      ui.returnTo = 'title';
      if (name === 'results') {
        ui.showResults([{ n: 1, ms: 30000 }, { n: 2, ms: 29500 }, { n: 3, ms: 29800 }], 29500, null, null, {});
      } else {
        ui.show(name);
      }
      ui.syncFrame();
      ui.syncPrimaryButton();
      const node = ui.screens[name];
      const items = ui.items();
      const rowOf = (i) => (ui.menuRows ? ui.menuRows[i - ui.rowOffset] : null);
      /* By its flag, not by identity: items() builds new objects on every
       * call, so the one primaryItem() found is not in this array. */
      const pi = items.findIndex((it) => it && it.primary && !it.disabled);
      const primary = pi >= 0 ? items[pi] : null;
      const primaryRow = pi >= 0 ? rowOf(pi) : null;
      const primarySeen = !primary
        || Boolean(primaryRow && ui.rowInSight(primaryRow))
        || shown(ui.framePrimary);
      const exits = items
        .map((it, i) => (it && (it.action === 'back' || it.action === 'title') ? i : -1))
        .filter((i) => i >= 0);
      const exitRowSeen = exits.some((i) => { const r = rowOf(i); return Boolean(r && ui.rowInSight(r)); });
      const barBack = Array.from(ui.frameLegend.querySelectorAll('.legend-act'))
        .some((b) => /Back/.test(b.textContent) && shown(b));
      const sc = node.querySelector('.menu-scroll') || node.querySelector('.menu');
      const bot = window.innerHeight - (parseFloat(getComputedStyle(ui.root).getPropertyValue('--bar-bot')) || 0);
      const hang = sc ? Math.max(0, Math.round(sc.getBoundingClientRect().bottom - bot)) : 0;
      out[name] = {
        primary: primary ? primary.label : null,
        primarySeen,
        wayOut: name === 'title' ? true : (exitRowSeen || barBack),
        hang,
      };
    } catch (e) {
      out[name] = { error: String(e && e.message ? e.message : e) };
    }
  }
  ui.show('title');
  return JSON.stringify(out);
})()`;

function parseArgs(argv) {
  const opts = { w: 1600, h: 900, record: false };
  for (const a of argv) {
    const m = a.match(/^--([a-z]+)(?:=(.*))?$/);
    if (!m) {
      continue;
    }
    if (m[1] === 'record') {
      opts.record = true;
    } else if (m[2] !== undefined) {
      opts[m[1]] = /^\d+$/.test(m[2]) ? Number(m[2]) : m[2];
    }
  }
  return opts;
}

/* The stored state every page this check opens starts from: see main. */
const SEED = [`try {
      const k = ${JSON.stringify(SETTINGS_KEY)};
      const s = JSON.parse(localStorage.getItem(k) || '{}');
      s.graphics = 'low';
      s.graphicsAuto = false;
      localStorage.setItem(k, JSON.stringify(s));
    } catch (e) { /* Storage refused. The run still boots. */ }`,
    /* A pilot who has saved two tracks, because the Track room lists the
     * library now and an empty one would let the whole half of the screen
     * be missing without a word. Seeded through the same key the builder
     * writes rather than through a hook, so what is checked is what a
     * pilot's browser actually holds. */
    `try {
      localStorage.setItem(${JSON.stringify(LIBRARY_KEY)}, ${JSON.stringify(JSON.stringify(LIBRARY))});
    } catch (e) { /* Storage refused. The room then lists none, and says so. */ }`];

/*
 * WHERE A PAGE OF CARDS KEEPS ITS LIST. The menu under the cards holds only
 * the rows after the last one, so on a page forty maps long it starts
 * thousands of pixels down with nothing wrong, and the walk's measurement of
 * it said 0 of 45 rows were visible over a window full of maps. The question
 * is the same, is the list in sight on arrival, and here it is asked of the
 * cards. Not inside the walk, because the cards arrive after the page does.
 */
const CARDS_SEEN = `(() => {
  const ui = window.__ui;
  const cards = Array.from(ui.root.querySelectorAll('.room-picker .wp-card'))
    .map((n) => n.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
  return JSON.stringify({
    belowFold: cards.length ? Math.max(0, Math.round(Math.min(...cards.map((b) => b.bottom)) - window.innerHeight)) : 9999,
    rowsSeen: cards.filter((b) => b.top >= 0 && b.bottom <= window.innerHeight).length,
  });
})()`;

/*
 * WHAT A PHONE ON ITS SIDE CAN PRESS. The chosen card's buttons are one line
 * under 480 px of height, and the quad's badge, added to that line later,
 * pushed Fly this off the right of a 667 wide phone for six weeks: the page
 * does not scroll sideways, so the one button it exists for could not be
 * pressed. Every button of the caption has to be wholly inside its own
 * panel, at the narrow windows a phone on its side gives.
 */
const PICKER_SIZES = [[568, 320], [667, 375], [740, 360], [844, 390], [390, 844]];
const PICKER_ROOMS = ['freestyle', 'courses'];
const PICKER_ACTS = `(() => {
  const ui = window.__ui;
  const hero = Array.from(ui.root.querySelectorAll('.room-picker .wp-hero')).find((n) => n.getBoundingClientRect().width > 0);
  if (!hero) { return JSON.stringify({ acts: 0, out: ['no chosen card on the page'] }); }
  const h = hero.getBoundingClientRect();
  const acts = Array.from(hero.querySelectorAll('.wp-act'));
  const out = acts.filter((n) => {
    const b = n.getBoundingClientRect();
    return b.left < h.left - 1 || b.right > h.right + 1 || b.right > window.innerWidth
      || b.top < 0 || b.bottom > window.innerHeight;
  }).map((n) => { const b = n.getBoundingClientRect(); return n.textContent + ' at ' + Math.round(b.left) + ' to ' + Math.round(b.right); });
  return JSON.stringify({ acts: acts.length, primary: Boolean(hero.querySelector('.is-primary')), out, panel: Math.round(h.left) + ' to ' + Math.round(h.right) });
})()`;

/* One window of the fold pass, in a page of its own. The 1600 by 900 one
 * reuses the main page. */
async function foldAt(page) {
  return JSON.parse(await page.evaluate(FOLD));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  /* Pin the graphics preset for the same reason the window is pinned: a
   * measurement taken at two different presets reports a regression that
   * is only a setting. And skip the first run split, because this check
   * is about the returning pilot's twelve rows. The library is a pilot who
   * has saved two tracks, because the Track room lists the library now and
   * an empty one would let the whole half of the screen be missing without
   * a word. Seeded through the same keys the shell and the builder write
   * rather than through a hook, so what is checked is what a pilot's
   * browser actually holds. */
  const page = await openPage({
    root,
    width: opts.w,
    height: opts.h,
    seed: SEED,
  });

  let failures = [];
  const notes = [];
  try {
    await page.until('window.__shellReady === true', 90000);
    await page.until('!!window.__ui', 10000);

    const walk = JSON.parse(await page.evaluate(WALK));
    for (const room of PICKER_ROOMS) {
      await page.evaluate(`window.__ui.show('title'); window.__ui.show('${room}')`);
      await page.until("Boolean(document.querySelector('.room-picker .wp-hero .wp-act.is-primary'))", 15000);
      await page.sleep(300);
      Object.assign(walk[room], JSON.parse(await page.evaluate(CARDS_SEEN)));
    }
    const escape = JSON.parse(await page.evaluate(ESCAPE));
    const fcTabs = JSON.parse(await page.evaluate(FC_TABS));
    const behaviour = JSON.parse(await page.evaluate(BEHAVIOUR));
    const ids = JSON.parse(await page.evaluate(IDS));
    const boardDoors = JSON.parse(await page.evaluate(BOARD_DOORS));
    /* Leave the shell where it started, so a failing run does not also
     * leave a half torn down screen behind it. */
    await page.evaluate('window.__ui.show("title")');

    /* The fold at three windows: see FOLD. The main page is the first of
     * them when it is at 1600 by 900, and the others open pages of their
     * own from the same stored state. */
    const fold = {};
    for (const size of FOLD_SIZES) {
      const key = `${size.w}x${size.h}${size.touch ? ' touch' : ''}`;
      if (!size.touch && size.w === opts.w && size.h === opts.h) {
        fold[key] = await foldAt(page);
        continue;
      }
      const other = await openPage({
        root, width: size.w, height: size.h, touch: size.touch, seed: SEED,
      });
      try {
        await other.until('window.__shellReady === true', 90000);
        await other.until('!!window.__ui', 10000);
        fold[key] = await foldAt(other);
        const real = other.errors.filter((m) => !/net::ERR_|Failed to load resource/.test(m));
        failures = failures.concat(real.map((m) => `console at ${key}: ${m}`));
      } finally {
        await other.close();
      }
    }

    for (const [w, h] of PICKER_SIZES) {
      const phone = await openPage({ root, width: w, height: h, touch: true, seed: SEED });
      try {
        await phone.until('window.__shellReady === true', 90000);
        await phone.until('!!window.__ui', 10000);
        await phone.evaluate(`(() => { const ui = window.__ui; ${PAST_GATE} })()`);
        for (const room of PICKER_ROOMS) {
          await phone.evaluate(`window.__ui.show('${room}')`);
          await phone.until("Boolean(document.querySelector('.room-picker .wp-hero .wp-act.is-primary'))", 15000);
          await phone.sleep(300);
          const r = JSON.parse(await phone.evaluate(PICKER_ACTS));
          if (!r.primary) {
            failures.push(`${room} at ${w}x${h}: the chosen card has no main button`);
          }
          for (const line of r.out) {
            failures.push(`${room} at ${w}x${h}: ${line} is outside its panel, ${r.panel || 'none'}`);
          }
          if (r.primary && !r.out.length) {
            notes.push(`${room} at ${w}x${h}: all ${r.acts} buttons of the chosen card are inside its panel`);
          }
        }
      } finally {
        await phone.close();
      }
    }

    const baseline = existsSync(BASELINE)
      ? JSON.parse(await readFile(BASELINE, 'utf8'))
      : null;

    if (opts.record) {
      const record = {};
      for (const name of SCREENS) {
        record[name] = {
          overflow: walk[name] ? walk[name].overflow ?? 0 : 0,
          belowFold: walk[name] ? walk[name].belowFold ?? 0 : 0,
        };
      }
      const foldRecord = {};
      for (const [key, res] of Object.entries(fold)) {
        foldRecord[key] = {};
        for (const name of FOLD_SCREENS) {
          foldRecord[key][name] = res[name] && Number.isFinite(res[name].hang) ? res[name].hang : 0;
        }
      }
      await writeFile(
        BASELINE,
        `${JSON.stringify({
          note: 'Today\'s overflow, in CSS pixels, at the window below. Not a target: a screen may already overflow. The check fails when a screen gets worse than this.',
          window: { w: opts.w, h: opts.h },
          screens: record,
          foldNote: 'How far each list hangs under the command bar on arrival, per window, from the fold pass (MENUS-PLAN.md 0.2). A budget like the one above.',
          fold: foldRecord,
        }, null, 2)}\n`,
      );
      console.log(`recorded baseline at ${opts.w}x${opts.h}: ${BASELINE}`);
    }

    const rows = [];
    for (const name of SCREENS) {
      const w = walk[name];
      const e = escape[name];
      if (!w || w.error) {
        failures.push(`${name}: walk failed: ${w ? w.error : 'no result'}`);
        continue;
      }
      if (w.unreachable.length) {
        failures.push(
          `${name}: ${w.unreachable.length} stop(s) unreachable by any key: ${w.unreachable.join(', ')}`,
        );
      }
      if (w.notesLost) {
        failures.push(
          `${name}: ${w.notesLost} unreachable row(s) carry a note, so their help can never be shown`,
        );
      }
      if (!e || e.error) {
        failures.push(`${name}: Escape failed: ${e ? e.error : 'no result'}`);
      } else if (!e.known) {
        failures.push(`${name}: Escape landed on unknown screen "${e.to}"`);
      }

      const sameWindow = baseline && baseline.window.w === opts.w && baseline.window.h === opts.h;
      const base = sameWindow ? (baseline.screens[name] || {}).overflow : undefined;
      if (base !== undefined && w.overflow > base) {
        failures.push(`${name}: overflow grew from ${base} to ${w.overflow} px`);
      } else if (base !== undefined && w.overflow < base) {
        notes.push(`${name}: overflow improved from ${base} to ${w.overflow} px, re-record the baseline`);
      }
      /* Undefined on a baseline recorded before this measurement existed,
       * which is skipped rather than treated as zero: a missing record is
       * not evidence that a screen used to fit. */
      const foldBase = sameWindow ? (baseline.screens[name] || {}).belowFold : undefined;
      if (foldBase !== undefined && w.belowFold > foldBase) {
        failures.push(
          `${name}: the list hangs ${w.belowFold} px off the bottom of the window, was ${foldBase} px`
          + ` (${w.rowsSeen} of ${w.stops} rows visible)`,
        );
      } else if (foldBase !== undefined && w.belowFold < foldBase) {
        notes.push(`${name}: below the fold improved from ${foldBase} to ${w.belowFold} px, re-record the baseline`);
      }

      rows.push(
        `  ${name.padEnd(10)} stops ${String(w.stops).padStart(4)}` +
        `  arrow ${String(w.arrow).padStart(4)}` +
        `  reached ${String(w.reached).padStart(4)}` +
        `  overflow ${String(w.overflow).padStart(4)} px` +
        `  below ${String(w.belowFold).padStart(4)} px` +
        `  seen ${String(w.rowsSeen).padStart(3)}` +
        `  escape -> ${e && e.to ? e.to : '?'}`,
      );
    }

    /* One door, one name: see BOARD_DOORS. At least the title's own row,
     * so a walk that found none cannot pass for one that found them right. */
    if (!boardDoors.length) {
      failures.push('board doors: no row that opens the board was found, so the name was not checked');
    }
    for (const d of boardDoors) {
      if (!/Maps and Tracks/.test(d.label) && d.label !== 'Published') {
        failures.push(`board doors: "${d.label}" on ${d.screen} opens the board under another name than Maps and Tracks`);
      }
    }
    notes.push(`board doors: ${boardDoors.length} rows open the board, every one as Maps and Tracks`);

    /* The fold pass's three assertions, per window. */
    const foldRows = [];
    for (const [key, res] of Object.entries(fold)) {
      const base = baseline && baseline.fold ? baseline.fold[key] : null;
      for (const name of FOLD_SCREENS) {
        const r = res[name];
        if (!r || r.error) {
          failures.push(`fold at ${key}: ${name}: ${r ? r.error : 'no result'}`);
          continue;
        }
        if (!r.primarySeen) {
          failures.push(`fold at ${key}: ${name}: ${r.primary} is not on screen on arrival, and neither is the bar's button for it`);
        }
        if (!r.wayOut) {
          failures.push(`fold at ${key}: ${name}: no way out is on screen on arrival, neither a Back row nor the bar's Back`);
        }
        const b = base ? base[name] : undefined;
        if (b !== undefined && r.hang > b) {
          failures.push(`fold at ${key}: ${name}: the list hangs ${r.hang} px under the command bar, was ${b} px`);
        } else if (b !== undefined && r.hang < b) {
          notes.push(`fold at ${key}: ${name}: the hang improved from ${b} to ${r.hang} px, re-record the baseline`);
        }
        foldRows.push(`  ${key.padEnd(14)} ${name.padEnd(10)} primary ${r.primarySeen ? 'seen' : 'MISSING'}`
          + `  way out ${r.wayOut ? 'seen' : 'MISSING'}  hang ${String(r.hang).padStart(4)} px`);
      }
    }

    let idRows = 0;
    for (const name of SCREENS) {
      const r = ids[name];
      if (!r || r.error) {
        failures.push(`ids on ${name}: ${r ? r.error : 'no result'}`);
        continue;
      }
      idRows += r.rows;
      if (r.missing.length) {
        failures.push(
          `ids on ${name}: ${r.missing.length} row(s) carry no id: ${r.missing.slice(0, 4).join(', ')}`,
        );
      }
      if (r.dupes.length) {
        failures.push(
          `ids on ${name}: ${r.dupes.length} duplicate id(s): ${r.dupes.slice(0, 4).join(', ')}`,
        );
      }
      if (r.lengthChanged) {
        failures.push(`ids on ${name}: two calls to items() returned different lengths`);
      }
      if (r.unstable.length) {
        failures.push(
          `ids on ${name}: ${r.unstable.length} id(s) changed between two rebuilds: ${r.unstable.slice(0, 4).join(', ')}`,
        );
      }
    }
    notes.push(`ids: ${idRows} rows across ${SCREENS.length} screens, all named, unique and stable`);

    const b = behaviour;
    if (!b.focusMemory || b.focusMemory.error) {
      failures.push(`focus memory: ${b.focusMemory ? b.focusMemory.error : 'no result'}`);
    } else if (!b.focusMemory.ok) {
      failures.push(
        `focus memory: left Settings on "${b.focusMemory.want}", came back on "${b.focusMemory.got}"`,
      );
    }
    if (!b.trickFilm || b.trickFilm.error) {
      failures.push(`trick film: ${b.trickFilm ? b.trickFilm.error : 'no result'}`);
    } else if (!b.trickFilm.ok) {
      failures.push(
        'trick film: the panel does not follow the cursor. Across three rows it showed '
        + `"${b.trickFilm.first}", "${b.trickFilm.second}", "${b.trickFilm.third}"`,
      );
    } else {
      notes.push(`trick film: follows the cursor across ${b.trickFilm.rows} tricks`);
    }
    if (!b.freshOpen || b.freshOpen.error || !b.freshOpen.ok) {
      failures.push(`fresh open: ${b.freshOpen && b.freshOpen.error ? b.freshOpen.error : 'did not land on a stop'}`);
    }
    if (!b.enterOnList || b.enterOnList.error) {
      failures.push(`Enter on a list: ${b.enterOnList ? b.enterOnList.error : 'no result'}`);
    } else {
      const e2 = b.enterOnList;
      if (!e2.found) {
        failures.push('Enter on a list: the Tune row was not found, so nothing was exercised');
      }
      if (!e2.unchanged) {
        failures.push(
          `Enter on a list: Enter changed the tune from "${e2.before}" to "${e2.after}"`,
        );
      }
      if (!e2.opened) {
        failures.push('Enter on a list: Enter did not open the picker either, so the row is dead');
      }
    }

    if (!b.tuningPath || b.tuningPath.error) {
      failures.push(`tuning path: ${b.tuningPath ? b.tuningPath.error : 'no result'}`);
    } else {
      const tp = b.tuningPath;
      const want = { toPids: 'pids', toBench: 'fc', backToPids: 'pids', backToQuad: 'quad' };
      const said = {
        toPids: 'Quad\'s Tune row did not open the PIDs room',
        toBench: 'Firmware bench did not open the bench',
        backToPids: 'leaving the bench did not come back to the PIDs room',
        backToQuad: 'leaving the PIDs room did not come back to Quad',
      };
      for (const k of Object.keys(want)) {
        if (tp[k] !== want[k]) {
          failures.push(`tuning path: ${said[k]} (landed on "${tp[k]}", wanted "${want[k]}")`);
        }
      }
    }

    if (!b.feelRows || b.feelRows.error) {
      failures.push(`feel rows: ${b.feelRows ? b.feelRows.error : 'no result'}`);
    } else {
      const fr = b.feelRows;
      const said = {
        pausedCamera: 'the pause has no Camera angle row',
        pausedCameraApart: 'the pause\'s Camera angle is not under a Camera heading of its own, apart from Weight',
        pausedWeight: 'the pause has no Weight row',
        pilotWeight: 'Settings has no Weight row',
        pilotCamera: 'Settings has no Camera angle row',
        pilotSwitch: 'Settings has no Advanced flight feel tuning switch',
        pilotSliders: 'Settings shows neither Air grip nor Motor power with the switch on',
        pilotSlidersOff: 'Settings shows the tuning sliders with the switch off',
      };
      const missing = Object.keys(said).filter((k) => !fr[k]);
      if (missing.length) {
        for (const k of missing) { failures.push(`feel rows: ${said[k]}`); }
      } else {
        notes.push('feel rows: Camera angle and Weight on the pause, the feel controls in Settings');
      }
    }

    if (!b.tuneRows || b.tuneRows.error) {
      failures.push(`tune rows: ${b.tuneRows ? b.tuneRows.error : 'no result'}`);
    } else {
      const tr = b.tuneRows;
      const kinds = Object.keys(tr).sort();
      if (!tr.picker || tr.picker.length !== 1) {
        failures.push(
          `tune rows: the picker is on ${tr.picker ? tr.picker.length : 0} screens (${(tr.picker || []).join(', ')}), wanted exactly one`,
        );
      }
      const stray = kinds.filter((k) => k !== 'picker' && k !== 'pids');
      if (stray.length) {
        failures.push(
          `tune rows: a row labelled Tune goes somewhere other than the PIDs room: ${
            stray.map((k) => `${k} on ${tr[k].join(', ')}`).join('; ')}`,
        );
      }
      notes.push(`tune rows: picker on ${(tr.picker || []).join(', ')}, doors on ${(tr.pids || []).join(', ')}`);
    }

    if (!b.switchRow || b.switchRow.error) {
      failures.push(`switch row: ${b.switchRow ? b.switchRow.error : 'no result'}`);
    } else {
      const sw = b.switchRow;
      if (!sw.found) {
        failures.push('switch row: the Sound row was not found, so nothing was exercised');
      }
      if (!sw.isSwitch) {
        failures.push('switch row: Sound is not a switch');
      }
      if (sw.options) {
        failures.push('switch row: Sound still carries an option list');
      }
      if (!sw.flips) {
        failures.push('switch row: Enter did not flip it');
      }
      if (!sw.flipsBack) {
        failures.push('switch row: Enter again did not put it back');
      }
      if (!sw.leftIsOff) {
        failures.push('switch row: Left does not set it off, it cycles');
      }
      if (!sw.rightIsOn) {
        failures.push('switch row: Right does not set it on');
      }
      if (!sw.noPopup) {
        failures.push('switch row: it would still open a popup');
      }
    }

    const st = b.stockSeat;
    if (!st) {
      failures.push('the Track room: the library seat probe returned nothing');
    } else {
      /*
       * NOT ONE SHIPPED TRACK, however many presets.js carries. This is the
       * rule the room was changed to keep: it lists the board and this
       * browser, and a shipped track is neither. presetsForClass is read
       * here only to say how many were on offer and are now correctly not.
       */
      const shipped = presetsForClass('micro');
      if (st.stockCount !== 0) {
        failures.push(`the Track room lists ${st.stockCount} shipped track(s) on the whoop, and should list none of the ${shipped.length} in presets.js`);
      }
      if (st.count !== LIBRARY_SEED.length) {
        failures.push(`the Track room lists ${st.count} of the pilot's own ${LIBRARY_SEED.length} saved track(s): ${(st.names || []).join(', ') || 'none'}`);
      }
      if (!st.pickedId || !LIBRARY_SEED.some((d) => d.id === st.pickedId)) {
        failures.push(`the Track room offered ${st.pickedId || 'no'} saved track, which the seeded library does not carry`);
      }
      /*
       * SEATED IN THE AUTOSAVE AND NOWHERE ELSE. A share seat left behind
       * here is read BEFORE the autosave by inspectCourse, so the pilot
       * would fly whatever they last opened from the board instead of the
       * card they just pressed.
       */
      if (st.map !== 'custom' || st.autosaveId !== st.pickedId) {
        failures.push(`choosing a saved track seated map ${st.map} and autosave ${st.autosaveId}, not ${st.pickedId}`);
      }
      if (st.shareId !== null || st.shareImport !== null) {
        failures.push(`choosing a saved track left a share seat behind: ${JSON.stringify(st.shareImport)}`);
      }
      /* It becomes the seated card at the top, so it is listed once, not
       * twice: as itself above and as a library row below. */
      if (st.topCard !== st.pickedName) {
        failures.push(`the seated track is ${st.topCard}, not the ${st.pickedName} that was chosen`);
      }
      if (st.listedAfter !== LIBRARY_SEED.length - 1) {
        failures.push(`with one saved track seated the room lists ${st.listedAfter} others, not ${LIBRARY_SEED.length - 1}`);
      }
      /* Escape in flight offers the builder, which is where this track
       * lives: fly, edit, fly, the owner's ask of 2026-09-26. */
      if (st.pauseBuilder !== 'trackbuilder') {
        failures.push(`flying a saved track of the pilot's own, the pause menu's way back to the track builder is ${st.pauseBuilder ? `"${st.pauseBuilder}"` : 'missing'}`);
      }
    }
    if (!b.modeGate || b.modeGate.error) {
      failures.push(`the gate: ${b.modeGate ? b.modeGate.error : 'no result'}`);
    } else {
      const g = b.modeGate;
      if (!g.asksFour) {
        failures.push(`the gate opens on ${g.gate.join(', ') || 'nothing'}, not on the career, the three ways in and the builder`);
      }
      if (!g.asCards) {
        failures.push(
          `the gate: ${g.cards.length} card(s) drawn as ${JSON.stringify(g.cards)}, so a card is a row again, has lost its picture or its plan, or the builder's card has grown an aircraft`,
        );
      }
      if (g.builderAction !== 'builder') {
        failures.push(`the gate's Builder card acts as ${g.builderAction}, not as the builder`);
      }
      if (!g.gateWithMode) {
        failures.push(`the gate: with the mode already answered it drew ${g.modeSetGate.cards.length} card(s), ${g.modeSetGate.cards.filter((c) => c.wide).length} of them visible, is-gate ${g.modeSetGate.isGate}, ${g.modeSetGate.keepNote} menu note(s) still showing`);
      }
      if (!g.onePress) {
        failures.push(`the gate: one press of Whoop racing seated ${g.whoop.craft} in ${g.whoop.mode} on ${g.whoop.map}, gate ${g.whoop.gate}, and landed on ${g.whoop.menu.join(', ') || 'nothing'}`);
      }
      if (!g.escapeToGate) {
        failures.push(`the gate: Escape from the menu reached ${g.backFromWhoop.join(', ') || 'nothing'}, not the three cards`);
      }
      if (!g.answered) {
        failures.push(`the gate: answering Five inch racing left nothing seated and stayed on ${g.landed}`);
      }
      if (g.fiveCraft !== '5inch') {
        failures.push(`the gate: the five inch card seated ${g.fiveCraft}, so a card moves the mode and not the machine`);
      }
      if (!g.raceNamesTrack) {
        failures.push(`the title in Race names ${g.race.join(', ')}, which is not a Track row without a mode beside it`);
      }
      if (!g.freeNamesMap) {
        failures.push(`the title in Freestyle names ${g.free.join(', ')}, which is not a Map row without a mode beside it`);
      }
    }

    if (!b.noTinyPopups || b.noTinyPopups.error) {
      failures.push(`two item popups: ${b.noTinyPopups ? b.noTinyPopups.error : 'no result'}`);
    } else if (b.noTinyPopups.offenders.length) {
      failures.push(
        `two item popups: ${b.noTinyPopups.offenders.length} row(s) still open a menu to answer`
        + ` yes or no: ${b.noTinyPopups.offenders.slice(0, 5).join(', ')}`,
      );
    }

    if (!b.focusAuthority || b.focusAuthority.error) {
      failures.push(`focus authority: ${b.focusAuthority ? b.focusAuthority.error : 'no result'}`);
    } else {
      const fa = b.focusAuthority;
      if (fa.painted !== 1) {
        failures.push(`focus authority: ${fa.painted} rows look selected, not 1`);
      }
      if (!fa.focusFollows) {
        failures.push('focus authority: the browser focus is not on the row the cursor is on');
      }
      if (fa.tabbable !== 1) {
        failures.push(`focus authority: ${fa.tabbable} rows are Tab reachable, not 1`);
      }
      if (fa.selected !== 1) {
        failures.push(`focus authority: ${fa.selected} rows report aria-selected, not 1`);
      }
      if (!fa.cursorFollowedFocus) {
        failures.push('focus authority: focus arriving from Tab or a screen reader does not move the cursor');
      }
    }

    if (!b.stickyCursor || b.stickyCursor.error) {
      failures.push(`sticky cursor: ${b.stickyCursor ? b.stickyCursor.error : 'no result'}`);
    } else {
      const sc = b.stickyCursor;
      if (!sc.movedIndex) {
        failures.push('sticky cursor: the filter did not change the row index, so nothing was exercised');
      }
      if (!sc.sameRow) {
        failures.push(
          `sticky cursor: a filter moved the cursor from "${sc.before}" to "${sc.after}"`,
        );
      }
    }

    if (!b.benchSearch || b.benchSearch.error) {
      failures.push(`bench search: ${b.benchSearch ? b.benchSearch.error : 'no result'}`);
    } else {
      const bs = b.benchSearch;
      if (!bs.foundAcrossTabs) {
        failures.push('bench search: failsafe_procedure is not findable without knowing its tab');
      }
      if (!bs.firstIsPrefix) {
        failures.push('bench search: a prefix hit does not rank above a substring hit');
      }
      if (!bs.capped) {
        failures.push(`bench search: a search matching more than it shows does not say so (${bs.shown} rows)`);
      }
      if (!bs.saysMiss) {
        failures.push('bench search: a search that matches nothing shows an empty list rather than saying so');
      }
      if (!bs.tabRestored) {
        failures.push('bench search: leaving search moved the pilot to a different tab');
      }
      if (!bs.focusLeftTheField) {
        failures.push('bench search: Down out of the search field leaves the focus behind, on nothing');
      }
    }

    if (!b.benchHelp || b.benchHelp.error) {
      failures.push(`bench help: ${b.benchHelp ? b.benchHelp.error : 'no result'}`);
    } else if (b.benchHelp.offenders.length) {
      failures.push(
        `bench help: ${b.benchHelp.offenders.length} of ${b.benchHelp.checked} row(s) have help that is`
        + ` empty or just the key name: ${b.benchHelp.offenders.slice(0, 5).join(', ')}`,
      );
    } else {
      notes.push(`bench help: ${b.benchHelp.checked} rows across 5 tabs, none repeating its own label`);
    }

    if (!b.benchModified || b.benchModified.error) {
      failures.push(`bench modified: ${b.benchModified ? b.benchModified.error : 'no result'}`);
    } else {
      const bm = b.benchModified;
      if (!bm.startedClean) {
        failures.push('bench modified: the draft was already dirty, so nothing was exercised');
      }
      if (!bm.sawTheEdit) {
        failures.push('bench modified: an edited key is not reported as modified');
      }
      if (!bm.onlyTheOne) {
        failures.push(`bench modified: show-only-modified listed ${bm.rows} rows for one edit`);
      }
      if (!bm.discardClears) {
        failures.push('bench modified: discarding the draft leaves keys reported as modified');
      }
    }

    if (!b.hoverScroll || b.hoverScroll.error) {
      failures.push(`hover scroll: ${b.hoverScroll ? b.hoverScroll.error : 'no result'}`);
    } else {
      for (const [name, px] of Object.entries(b.hoverScroll)) {
        if (px > 0) {
          failures.push(`hover scroll: the ${name} list moved ${px}px under the pointer during a sweep`);
        }
      }
    }

    if (!b.roomReturn || b.roomReturn.error) {
      failures.push(`room return: ${b.roomReturn ? b.roomReturn.error : 'no result'}`);
    } else {
      const rr = b.roomReturn;
      for (const [room, door, want] of ROOM_DOORS) {
        const t = rr[room];
        if (!t || t.missing) {
          failures.push(`room return: ${room} has no ${door} door, so nothing was exercised`);
          continue;
        }
        if (t.at !== want) {
          failures.push(`room return: the ${door} door on ${room} opened "${t.at}", not "${want}"`);
        }
        if (t.back !== room) {
          failures.push(`room return: Back from ${want} opened from ${room} landed on "${t.back}"`);
        }
      }
      const d = rr.deep || [];
      if (d.join(' -> ') !== 'rates -> quad -> freestyle') {
        failures.push(`room return: freestyle to quad to rates and back twice went "${d.join(' -> ')}"`);
      }
      for (const door of ['advanced', 'stickhelp']) {
        const hops = (rr['pause-' + door] || []).join(' -> ');
        if (hops !== `${door} -> pilot -> paused`) {
          failures.push(`room return: Settings from the pause, then ${door}, then Back twice went "${hops}"`);
        }
      }
      const cm = rr.changeMap || {};
      for (const key of ['freestyle-paused', 'race-paused', 'freestyle-results', 'race-results']) {
        const c = cm[key];
        if (!c || !c.row) {
          failures.push(`change map: no Change map or Change track row on ${key}`);
          continue;
        }
        const want = key.startsWith('race') ? 'courses' : 'freestyle';
        if (c.opened !== want) {
          failures.push(`change map: ${key} opened "${c.opened}", not "${want}"`);
        }
        const home = key.endsWith('paused') ? 'paused' : 'results';
        if (c.back !== home) {
          failures.push(`change map: Back from the picker opened from ${key} landed on "${c.back}", not "${home}"`);
        }
      }
      if (cm.room) {
        failures.push('change map: a room\'s pause offers Change map, and the host owns the map there');
      }
      if (rr.wayBack !== 'title true solo') {
        failures.push(`room return: Back from Tracks landed on "${rr.wayBack}", not the gate's Fly solo page`);
      }
      if (rr.paused !== 'paused') {
        failures.push(`room return: a paused run lost its pause chain, Back landed on "${rr.paused}"`);
      }
    }

    if (!b.launchGate || b.launchGate.error) {
      failures.push(`launch gate: ${b.launchGate ? b.launchGate.error : 'no result'}`);
    } else {
      for (const r of b.launchGate.seen) {
        if (r.landed === 'launch') {
          failures.push(`launch gate: Fly on the freestyle world "${r.map}" stopped at the launch card`);
        }
        if (!r.launched) {
          failures.push(`launch gate: Fly on the freestyle world "${r.map}" did not launch at all`);
        }
      }
    }

    if (!b.oneHome || b.oneHome.error) {
      failures.push(`one room per thing: ${b.oneHome ? b.oneHome.error : 'no result'}`);
    } else {
      const oh = b.oneHome;
      /* Tune is allowed its room and the pause menu, and nowhere else. */
      if (oh.tune.length > 2) {
        failures.push(`one room per thing: Tune is editable on ${oh.tune.length} screens: ${oh.tune.join(', ')}`);
      }
      if (oh.pids.length > 1) {
        failures.push(`one room per thing: PIDs is editable on ${oh.pids.length} screens: ${oh.pids.join(', ')}`);
      }
      if (oh.rates.length > 1) {
        failures.push(`one room per thing: Rates is editable on ${oh.rates.length} screens: ${oh.rates.join(', ')}`);
      }
      /* And each still has to exist SOMEWHERE, or the split deleted it. */
      if (!oh.tune.length) {
        failures.push('one room per thing: Tune cannot be changed anywhere');
      }
      if (!oh.pids.length && !oh.pidsOpens.length) {
        failures.push('one room per thing: PIDs is not reachable from anywhere');
      }
      if (!oh.ratesOpens.length) {
        failures.push('one room per thing: Rates is not reachable from anywhere');
      }
    }

    if (!b.midRun || b.midRun.error) {
      failures.push(`mid-run warning: ${b.midRun ? b.midRun.error : 'no result'}`);
    } else {
      const mr = b.midRun;
      /*
       * Quad must HAVE such a row, because its Tune row restarts the run and
       * a room that lost it would be a room that lost the warning with it.
       * Pilot need not: its only tuning row is Rates, and rates stopped
       * restarting the run, so an empty set there is the correct answer
       * rather than a missing check. Whatever rows either room does have,
       * all of them warn.
       */
      if (!mr.quadPaused.rows) {
        failures.push('mid-run warning: Quad entered from a paused run has no tuning row to warn about');
      }
      for (const [name, r] of [['Quad', mr.quadPaused], ['Pilot', mr.pilotPaused]]) {
        if (r.warned < r.rows) {
          failures.push(
            `mid-run warning: ${name} entered from a paused run warns on ${r.warned} of ${r.rows} tuning rows`,
          );
        }
      }
      /* And a Rates row never carries it, from anywhere, because rates do
       * not do the thing it warns about. */
      for (const [name, r] of [['Quad', mr.quadPaused], ['Pilot', mr.pilotPaused],
        ['Quad', mr.quadTitle], ['Pilot', mr.pilotTitle]]) {
        if (r.ratesWarned) {
          failures.push(
            `mid-run warning: ${name} warns that changing rates restarts the run, which it no longer does`,
          );
        }
      }
      /* And it is NOT shown from the title, where it is not true and would
       * be the kind of always-on warning nobody reads. */
      for (const [name, r] of [['Quad', mr.quadTitle], ['Pilot', mr.pilotTitle]]) {
        if (r.warned) {
          failures.push(`mid-run warning: ${name} warns about a run that is not happening`);
        }
      }
    }

    if (!b.padBanner || b.padBanner.error) {
      failures.push(`radio banner: ${b.padBanner ? b.padBanner.error : 'no result'}`);
    } else {
      const pb = b.padBanner;
      if (!pb.onTitle) {
        failures.push('radio banner: one of the cases did not land on the title, so it measured nothing');
      }
      if (!pb.noButtons) {
        failures.push('radio banner: a pad reporting no buttons gets no warning row on the title');
      }
      if (!pb.uncalibrated) {
        failures.push('radio banner: an uncalibrated pad gets no warning row on the title');
      }
      if (!pb.distinct) {
        failures.push('radio banner: the no-buttons and uncalibrated cases say the same thing');
      }
      if (!pb.namesTheCause) {
        failures.push('radio banner: the no-buttons row does not mention buttons');
      }
      if (!pb.quietWhenFine) {
        failures.push('radio banner: a working, calibrated pad is warned at anyway');
      }
      if (!pb.quietOnKeyboard) {
        failures.push('radio banner: a keyboard-only visitor is warned about a radio');
      }
    }

    if (!b.padSelect || b.padSelect.error) {
      failures.push(`radio select: ${b.padSelect ? b.padSelect.error : 'no result'}`);
    } else {
      const ps = b.padSelect;
      if (!ps.quietAtRest) {
        failures.push('radio select: a pad at rest presses something');
      }
      if (!ps.notBeforeTheHold) {
        failures.push('radio select: a brief stick excursion presses, so the cursor cannot move');
      }
      if (!ps.firesOnHold) {
        failures.push('radio select: holding a stick never presses, so the pad has no Enter at all');
      }
      if (!ps.oncePerHold) {
        failures.push('radio select: a held stick presses repeatedly rather than once');
      }
      if (!ps.rearmsAfterRelease) {
        failures.push('radio select: releasing and holding again does not press, so a radio gets one press per page load');
      }
      if (!ps.assignedSwitchOn) {
        failures.push('radio select: an assigned menu switch does not press');
      }
      if (!ps.assignedSwitchOff) {
        failures.push('radio select: an assigned menu switch presses while it is off');
      }
    }

    if (!b.discardGuard || b.discardGuard.error) {
      failures.push(`discard guard: ${b.discardGuard ? b.discardGuard.error : 'no result'}`);
    } else {
      const d = b.discardGuard;
      if (!d.dirty) {
        failures.push('discard guard: the draft did not become dirty, so the guard was not exercised');
      }
      if (!d.stayed) {
        failures.push('discard guard: Escape left the firmware bench with unsaved edits');
      }
      if (!d.panel) {
        failures.push('discard guard: Escape did not raise the leave panel');
      }
      if (!d.stillDirty) {
        failures.push('discard guard: the draft was discarded without an answer');
      }
    }

    console.log(`shell check at ${opts.w}x${opts.h}`);
    console.log(rows.join('\n'));
    console.log('\n  the fold on arrival, at three windows');
    console.log(foldRows.join('\n'));

    console.log('\n  firmware bench, arrow travel per tab');
    for (const [id, t] of Object.entries(fcTabs)) {
      if (t.error) {
        failures.push(`fc tab ${id}: ${t.error}`);
        continue;
      }
      /* Walking every key must reach every key. This is the property the
       * skip mechanism has to preserve and the one a naive fix breaks. */
      if (t.arrowAll < t.stops) {
        failures.push(
          `fc tab ${id}: walk-every-key reaches ${t.arrowAll} of ${t.stops} stops`,
        );
      }
      if (t.arrowDefault > t.stops) {
        failures.push(`fc tab ${id}: default travel ${t.arrowDefault} exceeds ${t.stops} stops`);
      }
      const saved = t.stops - t.arrowDefault;
      console.log(
        `  ${id.padEnd(14)} stops ${String(t.stops).padStart(4)}` +
        `  arrows stop on ${String(t.arrowDefault).padStart(4)}` +
        `  (${saved} skipped)`,
      );
    }

    /*
     * The console has to be clean too: a shell that throws on a screen
     * transition is a regression whether or not the cursor still moves.
     *
     * A failed network fetch is NOT that. The board is a separate service on
     * a separate origin and the product is required to work without it, so a
     * refused connection here is the offline path being exercised rather
     * than a defect. It is printed, so a run that is quietly missing the
     * board still says so, and it does not fail the check.
     */
    const offline = page.errors.filter((m) => /net::ERR_|Failed to load resource/.test(m));
    const real = page.errors.filter((m) => !/net::ERR_|Failed to load resource/.test(m));
    if (offline.length) {
      notes.push(`${offline.length} network fetch(es) refused, the board is not running here`);
    }
    if (real.length) {
      failures = failures.concat(real.map((m) => `console: ${m}`));
    }
  } finally {
    await page.close();
  }

  for (const n of notes) {
    console.log(`note: ${n}`);
  }
  if (failures.length) {
    console.error(`\nFAIL, ${failures.length} problem(s):`);
    for (const f of failures) {
      console.error(`  ${f}`);
    }
    process.exitCode = 1;
    return;
  }
  console.log('\nPASS');
}

main().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exitCode = 1;
});
