/*
 * together-shots.js: fly the real shell with other pilots, every way in,
 * and take pictures of what it draws.
 *
 * Multiplayer can only be looked at with somebody else in the room, and the
 * only somebody a container has is a program. So this starts a board from
 * the leaderboard checkout beside this one (or NET_BOARD), has pilots in
 * Node open rooms and fly and talk in them, and boots the shell in headless
 * Chromium the ways a pilot gets in: Fly together on a map, the Rooms tab,
 * a room's link with and without its invite, and a race room. The pilots
 * in Node use src/net/room.js, the same client the shell runs, so the
 * bytes on the wire are the real ones in both directions. The direct links
 * of stage 5 need two real browsers, so that scene opens two.
 *
 * Scenes, each its own browser, its own storage and its own board (--only=a,b runs some):
 *
 *   host    Fly together from the picker: meet your avatar, the host sheet,
 *           the invite sheet, the chip; pilots join and fly near (the hello,
 *           and three craft for three draw calls); quick chat both ways,
 *           typed chat, the pilots list, the room's pause rows, the room's
 *           page, a report, room settings, handing the host on, leaving
 *   lobby   the Rooms shelf with listed rooms, a card on this world, and a
 *           card on another world, which reloads into it and joins
 *   link    a room link: "Join this room?", Join, and the invite out of the
 *           address bar; then a password room without the invite
 *   race    a race room: the pit, ready with G, the countdown, standings,
 *           results and one more
 *   direct  two browsers in one room, near each other: their direct link
 *           comes up and poses cross it
 *   steam   the Steam edition (?edition=steam): nothing reaches the board
 *           before the pilot's yes, the yes opens the rooms routes and no
 *           others, a room on a map this copy lacks is greyed, and Turn
 *           online off asks again next time
 *   door    every way in that says no: a wrong code, a full room, Cancel
 *           while the board is slow, a kick over the room's own pages and
 *           the kick said again at the door, and Open room with the board
 *           down, then Try again once it is back
 *   drop    the board gone mid flight: the chip and a banner while the
 *           page tries again, back in from the ticket when it returns, and
 *           a board that cannot read the ticket ending the room
 *   tools   the host's tools in the page's hands
 *   late    joining a room whose race is on
 *   tabs    a resized window, and a second tab
 *   stream  a streamer room and its crowd
 *   names   Twitch and YouTube names in a streamer room
 *   keys    the sheets by keyboard and pad, and the Steam keyboard
 *   shelf   the Rooms shelf empty, full, gone offline and back, the
 *           board's own map and track with their pictures, and a room on
 *           this map that flies the other aircraft
 *   track   the host's race on a board track: the laps, Start, the page's
 *           own lap through the gates reaching the room, the podium, Back
 *           to the pit, Call it off, and G too late to join
 *   teach   what a first-timer is told: Fly together on the title, Host a
 *           room on a shelf with rooms, the room's controls once (keys, a
 *           pad and a phone), and the room card opening the room's page
 *   gate    the front screen as a magazine: the cover asks solo or
 *           multiplayer, each turns to its page and Escape turns back; Host
 *           a room meets the pilot, opens the maps hosting, and a double
 *           click hosts that map; Find a room, Join with a code and Your
 *           pilot each open their own page
 *   watch   watching another pilot: the callout the first time somebody
 *           else is flying, its Watch button, the camera's flight out of
 *           the goggles to ride behind them, following them round, the
 *           arrows to the next pilot, a pilot who stops or leaves, V home
 *           into the goggles with the flight carrying on, the room page's
 *           Watch a pilot and a pilot's own Watch, and a pad's button home
 *   overview the free camera over the whole field: O in flight, the
 *           trails, the panels, WASD and the wheel, a name picked and
 *           kept in view, T, H and the keys sheet, F down behind the pilot
 *           picked and O back up, Esc home, and the frame cost of it all
 *   vote    the host moving the room to another map: the banner that
 *           asks, N to stay and the room left to the page; then Change
 *           map, the picker, the tally, and the whole room moving
 *   swap    the host swapping quads: a pilot moved onto the new quad with
 *           the splash, the world scale with it, and the page as host
 *           swapping everybody back from the room's page
 *   drive     a room on Drift Matsuri: a friend in a car, driven with, then
 *             filming the page's car, and the film of both
 *   drivecircuit  a friend on a circuit in a drift car, then in a race car,
 *             and the page in each
 *   downhill  a room on a downhill course: the page films a friend who is
 *           riding, then gets on a bike itself with B, the friend's quad
 *           follows it, V looks through the friend's camera, a round puts
 *           it back at the gate, and its edit is cut from their footage
 *   surf     a room on the big wave (surfmotu and the rest of the waves by their
 *           own names, one each): a friend surfs the same wave the page
 *           sees and is filmed, then the page surfs and the friend films it
 *   surfroom  a room at the Steam edition's waves: in while a heat is on, a
 *           round, the board gone for ten seconds, the room moved to another
 *           wave, and what a friend on the web is told
 *
 *   live     a listed room with a round on is in the lobby's Live now band; a
 *            page that joins from it is a quad that films, and B gives it no
 *            car until the round is over
 *
 *   gt       a grid of friends and bots on Ryusei Ring, one set of lights
 *   groundpad  each of those games in a room by a pad alone: Start, B, and
 *            Leave out of the room (groundpad-surf is one)
 *   rounds   two pages in a GT room from its card: the friend lands in a car,
 *            race one starts for both, outlasts a film take, asks before it is
 *            started again, and race one of their next room starts for both
 *   ridemove a room moves from the circuit to the break with a driver in it,
 *            and a room of Ribbon at the break, where B gets nobody a board
 *   cards    each game on the ground with friends from its own card, to the
 *            host out in it and a friend seeing them (cards-surf is one)
 *
 * The race scene also has the host leave in the countdown.
 *
 * Usage:
 *   node scripts/together-shots.js [--out=DIR] [--w=1280] [--h=720] [--only=host,race] [--launched=1]
 * DIR defaults to .loop/together, whose pictures git ignores.
 *
 * --launched=1 is for the day ROOMS_LAUNCHED in src/main.js is turned on:
 * every page opens without ?mp=1, and the links the page writes must not
 * carry it either. Without the switch on it fails, which is the point.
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

import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage } from '../tests/lib/page.js';
import { SETTINGS_KEY } from '../src/ui/ui.js';
import { ALL_LISTS, FREE } from '../src/maps/tracks.js';
import { roomsUrl } from '../src/net/link.js';
import { RoomSession } from '../src/net/room.js';
import { roomUrl } from '../src/net/roomlinks.js';
import { rollAvatar } from '../src/net/avatar.js';
import { QUICK } from '../src/net/together.js';
import { starterMap } from '../src/maps/built/starter.js';
import { courseOf, pointAt } from '../src/maps/downhill/course.js';
import { Race, slotIn } from '../src/game/gt/race.js';
import { Heard, Teller } from '../src/game/gt/tell.js';
import { saidPaint } from '../src/car/ownpaint.js';
import { DRIVERS, Driver } from '../src/game/gt/driver.js';
import { at as roadAt, driftCourse, find as roadFind } from '../src/game/drift/course.js';
import { circuitCourse } from '../src/game/drift/stretches.js';
import { circuitGround } from '../src/maps/gtring/ground.js';
import { pick } from '../src/maps/gtring/course.js';
import { trafficOf } from '../src/maps/built/traffic.js';
import { driftDocument } from '../src/maps/drift/yard.js';
import { SPOTS } from '../src/maps/surf/spots.js';
import { startOf } from '../src/maps/surf/takes.js';
import { makeBreak } from '../src/maps/surf/wave.js';
import { toWire, unwire } from '../src/maps/surf/wire.js';
import { SurfModel, SURF_STEP } from '../src/game/surfmodel.js';
import { SurfBot } from '../src/game/surfbot.js';
import { RoomRace } from '../src/net/roomrace.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const opts = {
  out: '.loop/together', w: 1280, h: 720, only: '',
};
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([a-z]+)=(.*)$/);
  if (m) opts[m[1]] = /^\d+$/.test(m[2]) ? Number(m[2]) : m[2];
}
const outDir = isAbsolute(String(opts.out)) ? String(opts.out) : join(root, opts.out);
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const only = new Set(String(opts.only || '').split(',').filter(Boolean));
const wanted = (name) => !only.size || only.has(name);

let failures = 0;
function check(name, cond, detail = '') {
  console.log(`  ${cond ? 'pass' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!cond) failures += 1;
  return Boolean(cond);
}

async function until(fn, ms = 10000, step = 50) {
  const end = Date.now() + ms;
  for (;;) {
    if (await fn()) return true;
    if (Date.now() > end) return false;
    await wait(step);
  }
}

const boardDir = [process.env.NET_BOARD, join(root, '..', 'WebFPVSimulator-LeaderBoard'), join(root, '..', 'webfpvsimulator-leaderboard')]
  .filter(Boolean).find((p) => existsSync(join(p, 'src', 'rooms.js')));
if (!boardDir) {
  console.log('together-shots: no checkout of the board\'s repository beside this one; set NET_BOARD to one');
  process.exit(1);
}

const scratch = mkdtempSync(join(tmpdir(), 'webfpv-together-'));
const port = 4700 + Math.floor(Math.random() * 200);
const boardOrigin = `http://127.0.0.1:${port}`;
const roomSecret = randomBytes(24).toString('hex');
let board = null;

/*
 * Twitch's chat and YouTube's live chat, as stand ins on this machine, so
 * a streamer room's names are proved here the way they are live, and no
 * board this script starts ever reaches the real ones.
 */
const irc = { socks: new Set(), joined: new Set() };
const ircServer = net.createServer((sock) => {
  irc.socks.add(sock);
  sock.setEncoding('utf8');
  let buf = '';
  sock.on('data', (c) => {
    buf += c;
    for (let at = buf.indexOf('\r\n'); at >= 0; at = buf.indexOf('\r\n')) {
      const line = buf.slice(0, at);
      buf = buf.slice(at + 2);
      if (line.startsWith('NICK ')) sock.write(':tmi.twitch.tv 001 justinfan :Welcome, GLHF!\r\n');
      const j = /^(JOIN|PART) #(\S+)/.exec(line);
      if (j && j[1] === 'JOIN') irc.joined.add(j[2]);
      if (j && j[1] === 'PART') irc.joined.delete(j[2]);
      /* What Twitch answers an anonymous JOIN of a channel it does not
       * know. */
      if (j && j[1] === 'JOIN' && j[2] === 'nosuchchannel') {
        sock.write('@msg-id=msg_channel_suspended :tmi.twitch.tv NOTICE #nosuchchannel :This channel does not exist or has been suspended.\r\n');
      }
    }
  });
  sock.on('error', () => {});
  sock.on('close', () => {
    irc.socks.delete(sock);
    if (!irc.socks.size) irc.joined.clear();
  });
});
await new Promise((r) => { ircServer.listen(0, '127.0.0.1', r); });
ircServer.unref();
function ircSay(channel, uid, name, text) {
  const login = name.toLowerCase();
  for (const sock of irc.socks) {
    sock.write(`@display-name=${name};user-id=${uid} :${login}!${login}@${login}.tmi.twitch.tv PRIVMSG #${channel} :${text}\r\n`);
  }
}
const yt = { live: new Set(['LIVEvideo01']), said: [], reads: 0 };
const ytServer = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  res.setHeader('content-type', 'application/json');
  if (u.pathname.endsWith('/videos')) {
    const id = u.searchParams.get('id');
    res.end(JSON.stringify({ items: [{ liveStreamingDetails: yt.live.has(id) ? { activeLiveChatId: `chat-${id}` } : {} }] }));
  } else if (u.pathname.endsWith('/liveChat/messages')) {
    yt.reads += 1;
    res.end(JSON.stringify({ pollingIntervalMillis: 1000, nextPageToken: `p${yt.reads}`, items: yt.said.splice(0) }));
  } else {
    res.statusCode = 404;
    res.end('{}');
  }
});
await new Promise((r) => { ytServer.listen(0, '127.0.0.1', r); });
ytServer.unref();
const standIns = {
  BOARD_TWITCH_IRC: `127.0.0.1:${ircServer.address().port}`,
  BOARD_YOUTUBE_KEY: 'shots-stand-in',
  BOARD_YOUTUBE_API: `http://127.0.0.1:${ytServer.address().port}/youtube/v3`,
};

/* A board whose clock can be moved on: each SIGUSR2 is twenty seconds
 * nobody has to sit through. */
const FAST_CLOCK = `data:text/javascript,${encodeURIComponent('const real = Date.now; let on = 0; Date.now = () => real() + on; process.on("SIGUSR2", () => { on += 20000; });')}`;

/*
 * A board of the scene's own. The board allows six rooms hosted from one
 * address in ten minutes, and every pilot here is 127.0.0.1, so the whole
 * run hosts more than one board would let it; a new board for each scene
 * keeps the limit as it is and each scene as it would be on its own.
 */
async function freshBoard({ secret = roomSecret, clock = false } = {}) {
  await killBoard();
  board = spawn(process.execPath, [...(clock ? ['--import', FAST_CLOCK] : []), join(boardDir, 'src', 'server.js')], {
    cwd: boardDir,
    env: {
      ...process.env, PORT: String(port), BOARD_FILE: join(scratch, 'board.json'), DATABASE_URL: '', BOARD_ROOM_SECRET: secret, ...standIns,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  board.stdout.resume();
  board.stderr.resume();
  for (let i = 0; i < 200; i += 1) {
    try {
      if ((await fetch(`${boardOrigin}/api/rooms/counts`)).ok) return;
    } catch (e) {
      /* Not listening yet. */
    }
    await wait(25);
  }
  throw new Error('the board did not start');
}

/* The board gone without a word, as a crash or a lost route looks to a
 * pilot: no close frame, so every socket drops with 1006. */
async function killBoard() {
  if (!board) {
    return;
  }
  const was = board;
  board = null;
  was.kill('SIGCONT');
  was.kill('SIGKILL');
  await new Promise((r) => { if (was.exitCode !== null || was.signalCode) r(); else was.once('exit', r); });
}
const wsUrl = roomsUrl(boardOrigin);
await mkdir(outDir, { recursive: true });

/*
 * The picture the board holds for a room link (src/net/roomcard.js), once
 * the page has sent it: its listing and its bytes, written beside the
 * shots so it can be looked at, or null if none came within `ms`.
 */
async function roomCardOf(code, file, ms = 8000) {
  let listing = null;
  const came = await until(async () => {
    listing = await (await fetch(`${boardOrigin}/api/rooms/${code}`)).json();
    return listing.hasCard;
  }, ms, 200);
  if (!came) {
    return null;
  }
  const res = await fetch(`${boardOrigin}/api/rooms/${code}/card?v=${encodeURIComponent(listing.cardUtc)}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  await writeFile(join(outDir, file), bytes);
  /* The frame size out of the JPEG, the way the board's inspectCard reads it. */
  let size = '';
  for (let i = 2; i + 9 < bytes.length && bytes[i] === 0xff;) {
    const marker = bytes[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      size = `${bytes.readUInt16BE(i + 7)}x${bytes.readUInt16BE(i + 5)}`;
      break;
    }
    i += 2 + bytes.readUInt16BE(i + 2);
  }
  return {
    listing, bytes: bytes.length, size, type: res.headers.get('content-type'),
  };
}

const placeOf = (map) => ALL_LISTS.find((l) => l.map === map).name;

/* A pilot in Node, with a made up avatar and what it heard. */
function bot(handle, seed) {
  let n = seed;
  const rand = () => {
    n = (n * 16807) % 2147483647;
    return (n - 1) / 2147483646;
  };
  const b = { handle, heard: [] };
  b.s = new RoomSession({
    url: wsUrl,
    key: randomBytes(16).toString('hex'),
    handle,
    avatar: rollAvatar(rand),
    onEvent: (name, data) => b.heard.push({ name, data }),
  });
  return b;
}

async function hostRoom(b, room) {
  b.s.host(room);
  if (!(await until(() => b.s.inRoom, 5000))) {
    const no = b.heard.find((x) => x.name === 'refused' || x.name === 'closed');
    throw new Error(`${b.handle} could not host ${room.name}${no ? ` (${no.data.why || no.data.reason || no.data.code})` : ''}`);
  }
  return b.s.room;
}

async function joinRoom(b, code, invite) {
  b.s.join(code, { invite });
  return until(() => b.s.inRoom, 5000);
}

/*
 * The shell's instruments a room's own panels must keep off: the clock,
 * the score, the music, Report bug and Pause, the speed corner, the
 * stick overlay and the flight's line across the heading ("Throttle up
 * to take off"). That line is .banner, fades to nothing when it is empty,
 * and is as wide as half the page whatever its words, so it is held to
 * the boxes of its words, line by line, not its own. Returns the ones the
 * panels named by `sel` sit on, '' when none, with the boxes for the log.
 */
const CLEAR_OF = ['.osd-clock', '.music-dock', '.score-total', '.bug-chip', '.osd-right', '.osd-sticks', '.banner'];
/* And a room banner keeps off the room's own panels as well. */
const BANNER_CLEAR_OF = [...CLEAR_OF, '#tg .roomchip', '#tg .pit', '#tg .standings', '#tg .roster', '#tg .pos'];
function overlaps(page, sel, clearOf = CLEAR_OF) {
  return page.evaluate(`(() => {
    const box = (e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0' ? r : null;
    };
    const mine = [...document.querySelectorAll(${JSON.stringify(sel)})].map(box).filter(Boolean);
    const out = [];
    const words = (e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    };
    for (const s of ${JSON.stringify(clearOf)}) {
      for (const e of document.querySelectorAll(s)) {
        if (!box(e)) continue;
        for (const r of s === '.banner' ? words(e) : [box(e)]) for (const m of mine) {
          if (m.left < r.right && r.left < m.right && m.top < r.bottom && r.top < m.bottom) {
            out.push(s + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(',') + ' under ' + [m.left, m.top, m.right, m.bottom].map(Math.round).join(','));
          }
        }
      }
    }
    return out.join('; ');
  })()`);
}

/*
 * Whether the pilot can see the element `sel` names: in the DOM is not
 * enough, because a panel can be there and drawn invisible, as every room
 * banner was by the shell's own .banner rule. '' when it is seen, else
 * what is wrong with it. Not a hit test: the room's layer takes no
 * pointer, so the page's hit test sees straight through it.
 */
async function settled(page, sel) {
  await page.until(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return Boolean(e) && e.getAnimations().length === 0; })()`, 5000).catch(() => {});
}
function unseen(page, sel) {
  return page.evaluate(`(() => {
    const e = document.querySelector(${JSON.stringify(sel)});
    if (!e) return 'not there';
    const r = e.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return 'no size';
    for (let p = e; p; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') return 'hidden by ' + (p.id ? '#' + p.id : p.className || p.tagName) + ' (' + [cs.visibility, cs.display, 'opacity ' + cs.opacity].join(' ') + ')';
    }
    return r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth ? 'off screen' : '';
  })()`);
}

/* The pilot's name and settings, through the doors a pilot uses. */
/* watched: the pilot has been shown that another pilot can be watched,
 * and has ridden along once, so no scene but the watch scene gets the
 * callout over what it is looking at. */
function seedFor({ map = 'bardwell', airframe = '5inch', name = 'Shell Pilot', met = false, taught = true, watched = true }) {
  return `try {
  const k = ${JSON.stringify(SETTINGS_KEY)};
  const s = JSON.parse(localStorage.getItem(k) || '{}');
  s.airframeAsked = true;
  s.graphics = 'low';
  s.graphicsAuto = false;
  s.map = ${JSON.stringify(map)};
  s.airframe = ${JSON.stringify(airframe)};
  localStorage.setItem(k, JSON.stringify(s));
  localStorage.setItem('webfpv.pilot.name', ${JSON.stringify(name)});
  ${met ? `localStorage.setItem('webfpv.together.v1', JSON.stringify({ avatar: ${JSON.stringify(rollAvatar(() => 0.37))}, met: true, taught: ${taught}, watchTaught: ${watched}, watchRode: ${watched} }));`
    : `localStorage.setItem('webfpv.together.v1', JSON.stringify({ met: false, taught: ${taught}, watchTaught: ${watched}, watchRode: ${watched} }));`}
} catch (e) { /* Storage refused; the run boots on the defaults. */ }`;
}

async function open(path, seed, extra = {}) {
  if (opts.launched) {
    path = path.replace(/([?&])mp=1(&|$)/, (m, a, b) => (b ? a : ''));
  }
  const page = await openPage({
    root, width: opts.w, height: opts.h, url: path, seed: [seed], ...extra,
  });
  await page.until('window.__shellReady === true', 120000);
  await page.until('window.__map && window.__map().ready', 120000);
  return page;
}

/*
 * Whatever of the room's has words or a picture and a size, but is drawn
 * at opacity 0 with nothing animating it there. That is how every room
 * banner was invisible for a day: a style of the shell's set it, and the
 * checks read the words, which were there. A fade that is running, or one
 * that has finished and holds (a spoken line leaving), is meant.
 */
function invisibles(page) {
  return page.evaluate(`(() => {
    const out = [];
    const root = document.querySelector('#tg');
    if (!root) return out;
    for (const e of root.querySelectorAll('*')) {
      if (!e.textContent.trim() && !e.matches('canvas, img')) continue;
      const r = e.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) continue;
      if (getComputedStyle(e).opacity !== '0' || e.getAnimations().length) continue;
      if (out.some((o) => o.el.contains(e))) continue;
      out.push({ el: e, what: (e.className && e.className.baseVal === undefined ? '.' + String(e.className).split(' ').join('.') : e.tagName) + ' "' + e.textContent.trim().slice(0, 30) + '"' });
    }
    return out.map((o) => o.what);
  })()`);
}

/*
 * Every button of the sheet on top in the window, without scrolling, or ''
 * when they are. At 1280 by 720 a sheet must show everything it has: a
 * control below the fold is one a pilot does not know is there.
 */
function offSheet(page) {
  return page.evaluate(`(() => {
    const top = [...document.querySelectorAll('#tg .sheet')].filter((e) => e.getBoundingClientRect().width > 0).pop();
    if (!top) return 'no sheet';
    const out = [];
    for (const b of top.querySelectorAll('button, input')) {
      const r = b.getBoundingClientRect();
      if (!(r.width > 0)) continue;
      let clip = null;
      for (let p = b.parentElement; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p).overflowY;
        if (o === 'auto' || o === 'scroll' || o === 'hidden') { clip = p.getBoundingClientRect(); break; }
      }
      const bottom = Math.min(innerHeight, clip ? clip.bottom : innerHeight);
      if (r.bottom > bottom + 1 || r.top < (clip ? clip.top : 0) - 1) out.push((b.dataset.k || b.textContent.trim()).slice(0, 24));
    }
    return out.join(', ');
  })()`);
}

function shooter(page, scene) {
  page.invisible = page.invisible || [];
  return async (name) => {
    for (const what of await invisibles(page)) {
      page.invisible.push(`${name}: ${what}`);
    }
    const { data } = await page.cdp.send('Page.captureScreenshot', { format: 'png' }, page.sessionId);
    const file = `${scene}-${name}.png`;
    await writeFile(join(outDir, file), Buffer.from(data, 'base64'));
    console.log(`  shot  ${join(opts.out, file)}`);
  };
}

const T = 'window.__together && window.__together()';
/* A room opened from the host sheet is flown at once, with no invite page
 * between (together.js flyHosted): in the room, in the air, no sheet up. */
async function openedAndFlying(page, ms = 30000) {
  await page.until(`${T} && window.__together().inRoom`, ms);
  await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", ms);
  await page.until(`${T} && window.__together().sheet === ''`, 10000);
}
/* The invite page, where it lives now: the pause menu's Room rows. */
async function invitePage(page) {
  await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-invite'); return 1; })()");
  await page.until(`${T} && window.__together().sheet === 'share'`, 10000);
}

/*
 * An expression, for evaluate or until, that is true when a pilot can see
 * `words` inside `scope`: some text holding them, with a size, on screen,
 * and nothing above it hidden or drawn at opacity 0. A fade that is still
 * running counts as seen, because it is on its way in. The checks used to
 * ask only whether the words were in the page, and that is how a day's
 * worth of invisible banners passed them.
 */
const SEES = (words, scope = '#tg') => `(() => {
  const want = ${JSON.stringify(words)};
  const box = document.querySelector(${JSON.stringify(scope)});
  if (!box) return false;
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.data.includes(want)) continue;
    let ok = true;
    for (let p = n.parentElement; p && ok; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden') ok = false;
      else if (cs.opacity === '0' && !p.getAnimations().some((a) => a.playState === 'running')) ok = false;
    }
    if (!ok) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) return true;
  }
  return false;
})()`;
const toastText = (page) => page.evaluate("(() => { const t = document.querySelector('#tg .tg-toasts'); return t ? t.textContent : ''; })()");
const sheetIs = (page, name, ms = 20000) => page.until(`${T} && window.__together().sheet === ${JSON.stringify(name)}`, ms);
const state = (page) => page.evaluate(`${T}`);

/* Press a button in the room's layer by the words on it. */
async function press(page, words, scope = '#tg') {
  const ok = await page.evaluate(`(() => {
    const want = ${JSON.stringify(words)};
    const box = document.querySelector(${JSON.stringify(scope)});
    if (!box) return false;
    const all = [...box.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null);
    const hit = all.find((b) => b.textContent.trim() === want) || all.find((b) => b.textContent.trim().startsWith(want));
    if (!hit) return false;
    hit.click();
    return true;
  })()`);
  if (!ok) {
    throw new Error(`no button "${words}" in ${scope}`);
  }
  await wait(120);
}

async function pressKey(page, data) {
  await page.evaluate(`(() => { const b = document.querySelector('#tg [data-k=${JSON.stringify(data)}]'); if (!b) throw new Error('no ${data}'); b.click(); return 1; })()`);
  await wait(120);
}

function errorsOf(page) {
  return page.errors.filter((e) => !/favicon|ERR_CONNECTION_REFUSED|stun\.cloudflare|net::ERR/.test(String(e)));
}

/* The two checks every scene ends with: the page said nothing it should
 * not have, and no picture of it had anything of the room's drawn
 * invisible. `allow` names the console lines a scene asked for. */
function endChecks(page, allow = null) {
  const errors = errorsOf(page).filter((e) => !allow || !allow.test(e));
  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  const gone = page.invisible || [];
  check('nothing of the room\'s drawn invisible in any picture', gone.length === 0, gone.slice(0, 4).join(' | '));
}

/* Where the page's craft is, as a bot hears it, and its forward. */
async function poseOf(b, handle) {
  let centre = null;
  await until(() => {
    b.s.eachRemote((id, pose, pilot) => {
      if (pilot.handle === handle) centre = { ...pose };
    });
    return Boolean(centre);
  }, 10000, 100);
  if (!centre) return null;
  const q = centre;
  let fx = -2 * (q.qx * q.qz + q.qw * q.qy);
  let fz = -(1 - 2 * (q.qx * q.qx + q.qy * q.qy));
  const fl = Math.hypot(fx, fz) || 1;
  fx /= fl;
  fz /= fl;
  return { ...centre, fx, fz };
}

/* ------------------------------------------------------------------ */

async function sceneHost() {
  console.log('\nhost: Fly together from the picker');
  const bots = [bot('Sakura Wing', 11), bot('Amber Hornet', 23), bot('Slate Kite', 37)];
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`, seedFor({}));
  const shot = shooter(page, 'host');
  let flying = null;
  try {
    await page.evaluate("(() => { window.__ui.show('freestyle'); return 1; })()");
    await page.until("document.querySelector('.wp-rooms') !== null", 30000);
    await wait(600);
    await shot('picker-rooms-tab');
    check('the picker has a Rooms tab', true);
    await page.evaluate("(() => { window.__ui.picker.select('map:bardwell'); return 1; })()");
    await wait(200);
    const hasFt = await page.evaluate("[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Fly together')");
    check('the chosen map offers Fly together', hasFt);
    await page.evaluate("(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Fly together').click(); return 1; })()");
    check('the first time, the pilot meets their avatar', await sheetIs(page, 'meet').then(() => true, () => false));
    await wait(400);
    await shot('meet');
    await pressKey(page, 'look');
    await sheetIs(page, 'editor');
    await pressKey(page, 'tab-Hair');
    await pressKey(page, 'hair-3');
    await wait(300);
    await shot('editor');
    await pressKey(page, 'done');
    await sheetIs(page, 'meet');
    await pressKey(page, 'keep');
    check('then the host sheet', await sheetIs(page, 'host').then(() => true, () => false));
    await wait(300);
    await shot('host-sheet');
    const chatAtFirst = await page.evaluate(`document.querySelector('#tg [data-k="sw-typedChat"]').getAttribute('aria-checked')`);
    check('typed chat starts off in a private room, until the host turns it on', chatAtFirst === 'false', chatAtFirst);
    await pressKey(page, 'sw-typedChat');
    check('and one press turns it on', (await page.evaluate(`document.querySelector('#tg [data-k="sw-typedChat"]').getAttribute('aria-checked')`)) === 'true');
    await pressKey(page, 'open');
    check('Open room and fly makes the room and flies it, with no invite page between', await openedAndFlying(page).then(() => true, () => false));
    const st = await state(page);
    check('the page is in a room with a code', st && st.inRoom && /^[A-Z2-9]{6}$/.test(st.code), JSON.stringify(st));
    check('under a banner with the room\'s code and a Copy link button', await page.until(SEES(`Room code ${st.code}`, '#tg .tg-banner'), 8000).then(() => true, () => false)
      && await page.evaluate("Boolean(document.querySelector('#tg .tg-banner [data-k=\"open-copy\"]'))"));
    await wait(300);
    await shot('open-banner');
    await invitePage(page);
    await wait(300);
    await shot('invite');
    /* The picture a posted room link shows: the host's pilot over the map,
     * drawn by the page while the room opens and sent before it takes
     * off, or at the first pause on a machine too slow for that (never in
     * the air), and kept by the board. The pause above is that pause. */
    const card = await roomCardOf(st.code, 'host-room-card.jpg', 20000);
    check('the host\'s page gives the room its link picture', card && card.type === 'image/jpeg' && card.size === '1200x630'
      && card.bytes > 20000 && card.bytes <= 300000, JSON.stringify(card && { ...card, listing: undefined }));
    const link = await page.evaluate("document.querySelector('#tg input[aria-label=\"Room link\"]').value");
    check('the room link names the world, the room and nothing secret', /map=bardwell/.test(link) && link.includes(`room=${st.code}`) && !link.includes('#i='), link);
    check(opts.launched ? 'and no ?mp=1, now rooms are on for everybody' : 'and ?mp=1, until rooms launch', /[?&]mp=1/.test(link) === !opts.launched, link);
    await page.tap('Escape');
    await page.until(`${T} && window.__together().sheet === ''`, 10000);
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    await page.until("window.__mode === 'flight'", 30000);
    const addr = await page.evaluate('location.href');
    check('flying, with the room in the address bar', addr.includes(`room=${st.code}`) && !addr.includes('i='), addr);
    await wait(500);
    await shot('flying-chip');
    const chipOn = await overlaps(page, '#tg .roomchip');
    check('the room chip covers none of the shell\'s instruments', !chipOn, chipOn);

    for (const b of bots) {
      await joinRoom(b, st.code, '');
    }
    check('three pilots join by the code', bots.every((b) => b.s.inRoom));
    await page.until(`${T} && window.__together().pilots === 4`, 10000);
    check('the page sees four pilots', (await state(page)).pilots === 4);

    const c = await poseOf(bots[0], 'Shell Pilot');
    check('the page\'s pose reaches the other pilots', Boolean(c));
    const t0 = performance.now();
    flying = setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      const cx = c.px + c.fx * 5;
      const cz = c.pz + c.fz * 5;
      bots.forEach((b, k) => {
        const a = k === 0 ? t * 0.9 : (k === 1 ? -0.9 : 0.9);
        const r = k === 0 ? 2.2 : 1.6;
        const near = k === 2 && t < 6;
        const px = near ? c.px + c.fx * 1.6 : cx + Math.cos(a) * r;
        const pz = near ? c.pz + c.fz * 1.6 : cz + Math.sin(a) * r;
        const yaw = -a + (k === 0 ? Math.PI : 0);
        const h = yaw / 2;
        const bank = k === 0 ? 0.35 : 0;
        b.s.uplink(px, c.py + 0.6 + (k === 1 ? 0.5 : 0), pz,
          Math.sin(bank / 2) * Math.cos(h), Math.sin(h) * Math.cos(bank / 2), -Math.sin(bank / 2) * Math.sin(h), Math.cos(h) * Math.cos(bank / 2),
          k !== 2, 0);
      });
    }, 1000 / 60);
    const hello = await page.until("document.querySelector('#tg .hello') !== null", 8000).then(() => true, () => false);
    check('a pilot flying close gets the hello', hello);
    await shot('hello');
    await wait(2600);
    const drawn = await page.evaluate(`(() => {
      const s = window.__mapScene ? window.__mapScene() : null;
      let g = null;
      if (s) s.traverse((o) => { if (o.name === 'room-craft') g = o; });
      return g ? { visible: g.visible, counts: g.children.map((c) => c.name + ':' + c.count) } : null;
    })()`);
    check('the other three pilots are drawn', Boolean(drawn && drawn.visible && drawn.counts.includes('room-craft-bodies:3')), JSON.stringify(drawn));
    const cost = await page.evaluate(`(async () => {
      const s = window.__mapScene();
      let g = null;
      s.traverse((o) => { if (o.name === 'room-craft') g = o; });
      let draws = 0;
      const kept = g.children.map((c) => c.onBeforeRender);
      g.children.forEach((c, i) => { c.onBeforeRender = function (...a) { draws += 1; return kept[i].apply(this, a); }; });
      let renders = 0;
      const sceneKept = s.onBeforeRender;
      s.onBeforeRender = function (...a) { renders += 1; return sceneKept.apply(this, a); };
      let ticks = 0;
      await new Promise((r) => { const tick = () => { ticks += 1; if (renders >= 12 || ticks > 600) r(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
      s.onBeforeRender = sceneKept;
      g.children.forEach((c, i) => { c.onBeforeRender = kept[i]; });
      return { perRender: renders ? draws / renders : -1, renders, meshes: g.children.length };
    })()`);
    check(`three pilots cost three draw calls each time the scene is drawn (${cost.perRender.toFixed(2)} over ${cost.renders} renders)`,
      cost.perRender === 3 && cost.meshes === 3);
    await shot('three-pilots');

    bots[0].s.say('gg');
    const talk = await page.until(SEES('GG!', '#tg .talk'), 5000).then(() => true, () => false);
    check('a quick line arrives as dialogue, with the speaker\'s portrait', talk);
    await wait(500);
    await shot('talk-quick');
    const talkOn = await overlaps(page, '#tg .talk');
    check('a line said covers none of the shell\'s instruments, the sticks and the pack included', !talkOn, talkOn);
    await wait(1800);
    bots[1].s.chat('Nice to fly with you', 'laugh');
    const typed = await page.until(SEES('Nice to fly with you', '#tg .talk'), 5000).then(() => true, () => false);
    check('a typed line arrives in a private room with typed chat on', typed);
    await wait(1400);
    await shot('talk-typed');
    bots[1].s.chat('find me at www.example.com', 'calm');
    await until(() => bots[1].heard.some((e) => e.name === 'chatRefused'), 3000);
    check('the board refuses a link in chat, and says why to the one who typed it', bots[1].heard.some((e) => e.name === 'chatRefused' && e.data.why === 'links'));

    const before = bots[0].heard.filter((e) => e.name === 'say').length;
    await page.tap('Digit1');
    await until(() => bots[0].heard.filter((e) => e.name === 'say').length > before, 3000);
    const said = bots[0].heard.filter((e) => e.name === 'say').pop();
    check('1 says Hi! to the room', said && said.data.line === 'hi', JSON.stringify(said && said.data));
    await page.tap('KeyQ');
    await wait(400);
    await shot('quick-strip');
    await page.tap('KeyQ');
    await page.tap('Tab');
    await wait(400);
    check('Tab shows the pilots', await page.evaluate("!document.querySelector('#tg .roster').hidden"));
    await shot('pilots-list');
    const rosterOn = await overlaps(page, '#tg .roster');
    check('the pilots list covers none of the shell\'s instruments', !rosterOn, rosterOn);
    await page.tap('Tab');
    check('and the browser did not move its focus', await page.evaluate("document.activeElement === document.body || document.activeElement === null || document.activeElement.tagName === 'CANVAS'"));

    await page.tap('Escape');
    await page.until("window.__ui.screen === 'paused'", 10000);
    await wait(300);
    const rows = await page.evaluate("window.__ui.items().map((r) => r.label)");
    check('the pause menu is the room\'s', rows.includes('Room') && rows.includes('Leave room') && rows.includes('Quit to title'), rows.join(', '));
    const quitShown = await page.evaluate(`(() => {
      const q = [...document.querySelectorAll('button, [role="button"], li, .row')].find((e) => e.textContent.trim().startsWith('Quit to title'));
      if (!q) return 'no Quit to title row';
      const b = q.getBoundingClientRect();
      return b.bottom <= window.innerHeight - 40 ? '' : 'Quit to title ends at ' + Math.round(b.bottom) + ' of ' + window.innerHeight;
    })()`);
    check('every room row is above the fold, Quit to title included', !quitShown, quitShown);
    await shot('pause');
    await page.evaluate("(() => { window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await wait(300);
    await shot('room-page');
    const otherId = bots[1].s.you;
    await pressKey(page, `pilot-${otherId}`);
    await wait(200);
    await shot('room-pilot-open');
    await pressKey(page, `report-${otherId}`);
    await sheetIs(page, 'report');
    await pressKey(page, 'why-spam');
    await wait(200);
    await shot('report');
    await pressKey(page, 'send');
    const thanks = await page.until(SEES('Sent.'), 5000).then(() => true, () => false);
    check('a report is sent and thanked', thanks);
    await shot('report-sent');
    await pressKey(page, 'back');
    await sheetIs(page, 'room');
    await pressKey(page, 'talk');
    await sheetIs(page, 'scene');
    await wait(400);
    await shot('talk-scene');
    await page.evaluate("(() => { const i = document.querySelector('#tg-say'); i.value = 'Hello from the shell'; i.dispatchEvent(new Event('input')); return 1; })()");
    const heardBefore = bots[0].heard.filter((e) => e.name === 'chat').length;
    await pressKey(page, 'say-go');
    await until(() => bots[0].heard.filter((e) => e.name === 'chat').length > heardBefore, 3000);
    const line = bots[0].heard.filter((e) => e.name === 'chat').pop();
    check('the talk scene says a typed line to the room', line && line.data.text === 'Hello from the shell', JSON.stringify(line && line.data));
    await pressKey(page, 'done');
    await sheetIs(page, 'room');
    await pressKey(page, 'settings');
    await sheetIs(page, 'roomSettings');
    await page.evaluate("(() => { const i = document.querySelector('#tg-rn2'); i.value = 'Evening laps'; i.dispatchEvent(new Event('input')); return 1; })()");
    await wait(200);
    await shot('room-settings');
    await pressKey(page, 'save');
    await until(() => bots[0].s.room && bots[0].s.room.name === 'Evening laps', 4000);
    check('room settings reach the other pilots', bots[0].s.room.name === 'Evening laps', bots[0].s.room.name);
    await sheetIs(page, 'room');
    const hostId = bots[0].s.you;
    await pressKey(page, `pilot-${hostId}`);
    await pressKey(page, `mh-${hostId}`);
    await sheetIs(page, 'confirm');
    await wait(200);
    await shot('confirm-host');
    check('Cancel has the focus on a host action', await page.evaluate("document.activeElement && document.activeElement.dataset.k === 'no'"));
    await pressKey(page, 'yes');
    await until(() => bots[0].s.link.hostId === hostId, 4000);
    check('make host hands the room on', bots[0].s.link.hostId === hostId);
    await pressKey(page, 'leave');
    await sheetIs(page, 'confirm');
    await pressKey(page, 'yes');
    await until(() => bots[0].s.link.pilots.size === 3, 4000);
    check('leave takes the page out, and the others see it go', bots[0].s.link.pilots.size === 3);
    const after = await page.evaluate('location.href');
    check('and the room is gone from the address bar', !after.includes('room='), after);
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (flying) clearInterval(flying);
    for (const b of bots) b.s.leave();
    await page.close();
  }
}

async function sceneLobby() {
  console.log('\nlobby: the Rooms shelf');
  const bots = [bot('Mint Ranger', 41), bot('Sky Darter', 53), bot('Rose Comet', 67)];
  await hostRoom(bots[0], {
    name: 'Pines at dusk', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50, listed: true, tags: ['chill'],
  });
  await hostRoom(bots[1], {
    name: 'Lounge whoops', way: 'freestyle', map: 'house', mapName: "Nick Burns' house", scale: 100, listed: true, tags: ['beginners'],
  });
  await joinRoom(bots[2], bots[0].s.room.code, '');
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`, seedFor({ met: true, name: 'Lobby Pilot' }));
  const shot = shooter(page, 'lobby');
  try {
    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'lobby');
    await page.until("document.querySelectorAll('#tg .room h4').length >= 2", 10000);
    await wait(800);
    await shot('shelf');
    const names = await page.evaluate("[...document.querySelectorAll('#tg .room h4')].map((h) => h.textContent)");
    check('the shelf lists the listed rooms', names.includes('Pines at dusk') && names.includes('Lounge whoops'), names.join(', '));
    await pressKey(page, `room-${bots[0].s.room.code}`);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    check('a card on this world joins it at once', true);
    await page.until("window.__mode === 'flight'", 30000);
    await wait(600);
    await shot('joined');
    const welcome = await page.until(SEES('Welcome to'), 3000).then(() => true, () => false);
    check('with a welcome', welcome);
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    await page.evaluate("(() => { window.__ui.act('room-leave'); return 1; })()");
    await sheetIs(page, 'confirm');
    await pressKey(page, 'yes');
    await page.until(`${T} && !window.__together().inRoom && window.__ui.screen === 'title'`, 8000);
    check('Leave room lands on the Multiplayer page', await page.evaluate("window.__ui.onGate() && window.__ui.gatePageNow() === 'together'"),
      await page.evaluate('window.__ui.gatePageNow()'));
    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'lobby');
    await page.until(`document.querySelector('#tg [data-k="room-${bots[1].s.room.code}"]') !== null`, 10000);
    await pressKey(page, `room-${bots[1].s.room.code}`);
    /* Another world: the page reloads into it, and the press goes with it. */
    await wait(1500);
    await page.until('window.__shellReady === true', 120000);
    await page.until("location.search.includes('map=house')", 60000);
    await page.until(`${T} && window.__together().inRoom`, 60000);
    check('a card on another world reloads into it and joins, without asking twice', true);
    await page.until("window.__mode === 'flight'", 30000);
    await wait(800);
    await shot('joined-other-world');
    const craft = await page.evaluate('window.__ui.settings.airframe');
    check('on the room\'s aircraft', craft === 'whoop65', craft);
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    for (const b of bots) b.s.leave();
    await page.close();
  }
}

async function sceneLink() {
  console.log('\nlink: a room link');
  const hostBot = bot('Kite Runner', 71);
  const room = await hostRoom(hostBot, {
    name: "Kite's room", way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50, password: 'pines4ever',
  });
  const base = 'http://127.0.0.1/index.html';
  const withInvite = roomUrl(base, room, { invite: hostBot.s.invite, mp: !opts.launched });
  const path = (u) => {
    const x = new URL(u);
    x.searchParams.set('board', boardOrigin);
    return `${x.pathname}${x.search}${x.hash}`;
  };
  let page = await open(path(withInvite), seedFor({ name: 'Link Pilot' }));
  let shot = shooter(page, 'link');
  try {
    check('a link shows "Join this room?" and nothing more', await sheetIs(page, 'join').then(() => true, () => false));
    const st = await state(page);
    check('and has not joined', !st.inRoom);
    const addr = await page.evaluate('location.href');
    check('the invite is out of the address bar at once', !addr.includes('i='), addr);
    await wait(500);
    await shot('join-card');
    await pressKey(page, 'join');
    await sheetIs(page, 'meet');
    await pressKey(page, 'keep');
    await page.until(`${T} && window.__together().inRoom`, 15000);
    check('Join, then the avatar, then in: the invite skipped the password', true);
    await page.until("window.__mode === 'flight'", 30000);
    await wait(500);
    await shot('in');
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    await page.close();
  }
  const plain = roomUrl(base, room, { mp: !opts.launched });
  page = await open(path(plain), seedFor({ name: 'Door Pilot', met: true }));
  shot = shooter(page, 'link');
  try {
    await sheetIs(page, 'join');
    await pressKey(page, 'join');
    check('without the invite, the password', await sheetIs(page, 'password').then(() => true, () => false));
    await page.evaluate("(() => { const i = document.querySelector('#tg-pw2'); i.value = 'wrong one'; i.dispatchEvent(new Event('input')); return 1; })()");
    await pressKey(page, 'pw-go');
    await page.until("document.querySelector('#tg .help.bad') !== null", 10000);
    check('a wrong password says so, and stays on the card', (await state(page)).sheet === 'password');
    await wait(300);
    await shot('password-wrong');
    await page.evaluate("(() => { const i = document.querySelector('#tg-pw2'); i.value = 'pines4ever'; i.dispatchEvent(new Event('input')); return 1; })()");
    await pressKey(page, 'pw-go');
    await page.until(`${T} && window.__together().inRoom`, 15000);
    check('the right one lets the pilot in', true);
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    hostBot.s.leave();
    await page.close();
  }
}

async function sceneRace() {
  console.log('\nrace: a race room');
  const bots = [bot('Pit Boss', 83), bot('Gate Ghost', 97)];
  const room = await hostRoom(bots[0], {
    name: 'Friday night race', way: '5inch', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  await joinRoom(bots[1], room.code, bots[0].s.invite);
  const link = roomUrl('http://127.0.0.1/index.html', room, { invite: bots[0].s.invite });
  const u = new URL(link);
  u.searchParams.set('board', boardOrigin);
  const page = await open(`${u.pathname}${u.search}${u.hash}`, seedFor({ name: 'Race Pilot', met: true }));
  const shot = shooter(page, 'race');
  try {
    await sheetIs(page, 'join');
    await pressKey(page, 'join');
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight'", 30000);
    await page.until("!document.querySelector('#tg .pit').hidden", 10000);
    await wait(500);
    await shot('pit');
    check('a race room shows the pit', true);
    const pitOn = await overlaps(page, '#tg .pit');
    check('the pit covers none of the shell\'s instruments', !pitOn, pitOn);
    const welcomeOn = await overlaps(page, '#tg .tg-banner', BANNER_CLEAR_OF);
    check('nor does the welcome banner, the pit included', !welcomeOn, welcomeOn);
    bots[0].s.link.raceSend({ t: 'laps', n: 2 });
    bots[0].s.link.raceSend({ t: 'ready', on: true });
    bots[1].s.link.raceSend({ t: 'ready', on: true });
    await wait(400);
    await page.tap('KeyG');
    const counting = await page.until(`${T} && window.__together().race === 'count'`, 8000).then(() => true, () => false);
    check('G readies the page, and everybody ready starts the countdown', counting);
    await page.until("!document.querySelector('#tg .count-big').hidden", 5000).catch(() => {});
    /* READY has two seconds and must be up for both. It once faded with
     * the numbers' one second animation and left the sky empty for the
     * next; its animation is moved to 1.9 s in and read, so a slow page
     * cannot make this pass or fail. */
    const readyHeld = await page.until(`(() => { const s = document.querySelector('#tg .count-big .tg-sr'); return Boolean(s && s.textContent === 'READY'); })()`, 3000)
      .then(() => page.evaluate(`(() => {
        const c = document.querySelector('#tg .count-big canvas');
        const a = c && c.getAnimations()[0];
        if (!a) return 'no animation on READY';
        a.currentTime = 1900;
        const op = Number(getComputedStyle(c).opacity);
        return op > 0.95 ? '' : 'READY is at opacity ' + op + ' 1.9 s in';
      })()`), () => 'READY was never on screen');
    check('READY stays up for its two seconds', !readyHeld, readyHeld);
    /* A new pilot obeyed "Throttle up to take off" here and was sent back
     * for a false start. */
    const gridLine = await page.evaluate("(window.__ui.banner && window.__ui.banner.textContent) || ''");
    check('on the grid the shell\'s line says wait for GO, not throttle up', /Wait for GO/.test(gridLine) && !/Throttle up/.test(gridLine), gridLine);
    check('and nobody has a place before GO', await page.evaluate("document.querySelector('#tg .pos').hidden"));
    await wait(300);
    await shot('countdown');
    const goes = await page.until(`${T} && window.__together().race === 'live'`, 9000).then(() => true, () => false);
    check('GO, on the board\'s clock', goes);
    const placed = await page.until("!document.querySelector('#tg .pos').hidden", 3000).then(() => true, () => false);
    check('and GO shows the pilot their place', placed);
    const gridded = await page.evaluate('window.__mode');
    check('the page is flying the race', gridded === 'flight', gridded);
    /* Laps the board will believe: never more time than has passed since
     * GO (src/rooms.js refuses those), so these are short ones. */
    await wait(2200);
    bots[0].s.link.raceSend({ t: 'lap', n: 1, ms: 1700 });
    bots[1].s.link.raceSend({ t: 'lap', n: 1, ms: 1900 });
    await wait(800);
    await shot('standings');
    check('the standings show while racing', await page.evaluate("!document.querySelector('#tg .standings').hidden"));
    const raceOn = await overlaps(page, '#tg .roomchip, #tg .standings');
    check('the chip and the standings cover none of the shell\'s instruments', !raceOn, raceOn);
    await wait(1400);
    bots[0].s.link.raceSend({ t: 'lap', n: 2, ms: 1600 });
    bots[1].s.link.raceSend({ t: 'lap', n: 2, ms: 1650 });
    await until(() => bots[0].s.link.race && bots[0].s.link.race.rows.filter((r) => r.done).length === 2, 4000);
    check('the board takes the other pilots\' laps and sees them home', bots[0].s.link.race.rows.filter((r) => r.done).length === 2,
      JSON.stringify(bots[0].s.link.race.rows));
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    await page.evaluate("(() => { window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, 'race');
    await sheetIs(page, 'race');
    await wait(300);
    await shot('race-page');
    await pressKey(page, 'dnf');
    const results = await page.until(`${T} && window.__together().race === 'results'`, 8000).then(() => true, () => false);
    check('retiring ends the race for the page, and results follow', results);
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 10000).catch(() => {});
    await page.until("!document.querySelector('#tg .pit').hidden", 5000).catch(() => {});
    await wait(500);
    await shot('results');
    bots[0].s.link.raceSend({ t: 'again' });
    await page.tap('KeyG');
    const again = await page.until(`${T} && window.__together().race === 'count'`, 8000).then(() => true, () => false);
    check('G for one more, and a majority starts the next', again);
    /* The host leaves in the countdown: the room is handed on, and the
     * race goes at GO all the same. */
    const oldHost = bots[0].s.you;
    bots[0].s.leave();
    const handed = await page.until(`${T} && window.__together().host !== ${oldHost} && window.__together().host !== 0`, 6000).then(() => true, () => false);
    check('the host leaving in the countdown hands the room on', handed, JSON.stringify(await state(page)));
    const stillGoes = await page.until(`${T} && window.__together().race === 'live'`, 9000).then(() => true, () => false);
    check('and the race still goes at GO', stillGoes, JSON.stringify(await state(page)));
    /* One more from the race's page, reached from the pause menu, is the
     * pilot going racing: back to the flight, where the pit is. */
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, 'race');
    await sheetIs(page, 'race');
    await pressKey(page, 'dnf');
    await page.until(`${T} && window.__together().race === 'results'`, 8000);
    await page.evaluate("(() => { window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, 'race');
    await sheetIs(page, 'race');
    const me = (await state(page)).you;
    await pressKey(page, 'again');
    /* Counted: still in the votes, or, with the page in the menus and the
     * other pilot the only one flying, already the majority that started
     * the next countdown. */
    const voted = await until(() => {
      const rc = bots[1].s.link.race;
      return Boolean(rc && ((rc.votes || []).includes(me) || (rc.phase === 'count' && rc.racers.includes(me))));
    }, 4000);
    const screen = await page.until("window.__ui.screen === 'flight'", 4000).then(() => 'flight', () => page.evaluate('window.__ui.screen'));
    check('One more on the race page counts the vote and goes back to flying', voted && screen === 'flight', screen);
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    for (const b of bots) b.s.leave();
    await page.close();
  }
}

async function sceneDirect() {
  console.log('\ndirect: two browsers, one direct link');
  const hostBot = bot('Link Keeper', 101);
  const room = await hostRoom(hostBot, {
    name: 'Direct test', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  const link = roomUrl('http://127.0.0.1/index.html', room, { invite: hostBot.s.invite });
  const u = new URL(link);
  u.searchParams.set('board', boardOrigin);
  const path = `${u.pathname}${u.search}${u.hash}`;
  /* Two browsers on one machine find each other by their local
   * addresses, which Chromium otherwise hides behind mDNS names that a
   * container cannot resolve. */
  const args = ['--disable-features=WebRtcHideLocalIpsWithMdns'];
  const a = await open(path, seedFor({ name: 'Left Pilot', met: true }), { args });
  const b = await open(path, seedFor({ name: 'Right Pilot', met: true }), { args });
  try {
    for (const p of [a, b]) {
      await sheetIs(p, 'join');
      await pressKey(p, 'join');
      await p.until(`${T} && window.__together().inRoom`, 15000);
      await p.until("window.__mode === 'flight'", 30000);
    }
    const linked = await until(async () => (await state(a)).direct >= 1 && (await state(b)).direct >= 1, 40000, 500);
    check('the two browsers open a direct link', linked, JSON.stringify([await state(a), await state(b)]));
    /* Lift one craft a little so its pose changes and is sent again. */
    await a.evaluate("(() => { window.__input && window.__input.keys && window.__input.keys.add('KeyW'); return 1; })()");
    const crossed = await until(async () => (await state(b)).peerPoses > 0, 10000, 300);
    check('and poses cross it', crossed, JSON.stringify(await state(b)));
    await a.evaluate("(() => { window.__input && window.__input.keys && window.__input.keys.delete('KeyW'); return 1; })()");
    await shooter(b, 'direct')('right-sees-left');
    for (const p of [a, b]) {
      endChecks(p);
    }
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
  } finally {
    hostBot.s.leave();
    await a.close();
    await b.close();
  }
}

async function sceneSteam() {
  console.log('\nsteam: the Steam edition asks first');
  const bots = [bot('Deck Pilot', 83), bot('Shelf Rider', 89)];
  await hostRoom(bots[0], {
    name: 'Pines on Steam', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50, listed: true, tags: ['chill'],
  });
  await hostRoom(bots[1], {
    name: 'Board only room', way: 'freestyle', map: 'nowhere-map-1', mapName: 'A board map', scale: 50, listed: true, tags: [],
  });
  /* The Steam repository's main.js imports src/steam/edition.js at boot,
   * which puts the network guard in before anything reaches for the board;
   * this checkout's shell does not, so the scene does it as early. */
  const page = await open(`/index.html?mp=1&edition=steam&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`,
    `${seedFor({ met: true, name: 'Steam Pilot' })}\nimport('/src/steam/edition.js');`);
  const shot = shooter(page, 'steam');
  /* Every request the page makes to the board from here on, and every
   * socket it opens. */
  const seen = [];
  page.cdp.onEvent((msg) => {
    if (msg.sessionId !== page.sessionId) return;
    if (msg.method === 'Network.requestWillBeSent' && msg.params.request.url.startsWith(boardOrigin)) {
      seen.push(msg.params.request.url.slice(boardOrigin.length));
    } else if (msg.method === 'Network.webSocketCreated') {
      seen.push(`socket ${msg.params.url}`);
    }
  });
  await page.cdp.send('Network.enable', {}, page.sessionId);
  try {
    await page.evaluate("(() => { window.__ui.show('freestyle'); return 1; })()");
    await page.until("document.querySelector('.wp-rooms') !== null", 30000);
    await wait(1500);
    check('nothing reaches the board before the yes, the Rooms count included', seen.length === 0, seen.join(', '));
    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'consent');
    await wait(500);
    await shot('consent');
    check('Fly together asks before going online', seen.length === 0, seen.join(', '));
    await press(page, 'Turn on and continue');
    await sheetIs(page, 'lobby');
    await page.until("document.querySelectorAll('#tg .room h4').length >= 2", 10000);
    await wait(800);
    await shot('lobby');
    const cards = await page.evaluate("[...document.querySelectorAll('#tg .room')].map((c) => ({ name: c.querySelector('h4').textContent, grey: c.classList.contains('is-full') }))");
    const onSteam = cards.find((c) => c.name === 'Pines on Steam');
    const boardOnly = cards.find((c) => c.name === 'Board only room');
    check('a room on a world this copy ships is open', onSteam && !onSteam.grey, JSON.stringify(cards));
    check('a room on a map this copy lacks is greyed', boardOnly && boardOnly.grey, JSON.stringify(cards));
    const offRoutes = seen.filter((u) => !u.startsWith('/api/rooms') && !u.startsWith('socket'));
    check('the yes reached the rooms routes and no others', seen.some((u) => u.startsWith('/api/rooms')) && offRoutes.length === 0, seen.join(', '));
    await pressKey(page, `room-${bots[1].s.room.code}`);
    await wait(300);
    check('pressing the greyed card does not join', !(await state(page)).inRoom);
    await pressKey(page, `room-${bots[0].s.room.code}`);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    check('a room on a shipped world joins', true);
    await page.until("window.__mode === 'flight'", 30000);
    await wait(600);
    await shot('joined');
    check('the socket went to the rooms address', seen.some((u) => u === `socket ${wsUrl}`), seen.filter((u) => u.startsWith('socket')).join(', '));
    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'lobby');
    await pressKey(page, 'offline');
    await page.until(`${T} && !window.__together().inRoom && !window.__together().sheet`, 5000);
    await wait(400);
    await shot('offline');
    check('Turn online off leaves the room and closes the page', true);
    const before = seen.length;
    const counts = await page.evaluate(`fetch(${JSON.stringify(`${boardOrigin}/api/rooms/counts`)}).then(() => 'reached', (e) => String(e.message || e))`);
    check('and the board is answered offline again', /Offline/.test(counts) && seen.length === before, counts);
    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'consent');
    check('the next Fly together asks again', true);
    endChecks(page, /Offline: the Steam edition/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    for (const b of bots) b.s.leave();
    await page.close();
  }
}

/* The words on the card on top, for the cards that say why. */
/* What the open card's character says, and only if a pilot can see it. */
const says = (page) => page.evaluate(`(() => {
  const s = document.querySelector('#tg .tg-modal .say');
  if (!s) return '';
  for (let p = s; p; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.display === 'none' || cs.visibility === 'hidden' || (cs.opacity === '0' && !p.getAnimations().some((a) => a.playState === 'running'))) return '';
  }
  return s.textContent;
})()`);
const pauseRows = (page) => page.evaluate('window.__ui.items().map((r) => r.label)');

async function sceneDoor() {
  console.log('\ndoor: every way a room says no, and Cancel');
  const keeper = bot('Door Keeper', 131);
  const filler = bot('Seat Taker', 137);
  const room = await hostRoom(keeper, {
    name: 'Two seats', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50, listed: true, max: 2,
  });
  await joinRoom(filler, room.code, '');
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`, seedFor({ met: true, name: 'Door Pilot' }));
  const shot = shooter(page, 'door');
  const typeCode = (code) => page.evaluate(`(() => { const i = document.querySelector('#tg-code'); i.value = ${JSON.stringify(code)}; i.dispatchEvent(new Event('input')); return 1; })()`);
  try {
    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'lobby');
    await typeCode('ZZZZZ2');
    await pressKey(page, 'code-go');
    await sheetIs(page, 'cant', 10000);
    const nobody = await says(page);
    check('a code that is nobody\'s says so', nobody.includes('No room has the code ZZZZZ2'), nobody);
    await wait(300);
    await shot('no-such-room');
    await page.tap('Escape');
    check('and Back is the Rooms shelf again', await sheetIs(page, 'lobby', 3000).then(() => true, () => false), (await state(page)).sheet);

    await typeCode(room.code);
    await pressKey(page, 'code-go');
    await sheetIs(page, 'cant', 10000);
    const full = await says(page);
    check('a full room says so, and how full', full.includes('is full: 2 of 2'), full);
    await wait(300);
    await shot('full');

    filler.s.leave();
    await until(() => keeper.s.link.pilots.size === 1, 4000);
    /* The board stopped, so the room's card is still on its way when the
     * pilot changes their mind. */
    board.kill('SIGSTOP');
    await pressKey(page, 'retry');
    await sheetIs(page, 'connecting', 5000);
    await wait(300);
    await shot('finding');
    await pressKey(page, 'cancel');
    const backTo = (await state(page)).sheet;
    board.kill('SIGCONT');
    await wait(2500);
    const after = await state(page);
    check('Cancel while the board is slow goes back to the Rooms shelf', backTo === 'lobby', backTo);
    check('and nothing joins when the board answers after', !after.inRoom && after.sheet === 'lobby' && keeper.s.link.pilots.size === 1, JSON.stringify(after));

    await typeCode(room.code);
    await pressKey(page, 'code-go');
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight'", 30000);
    check('the code joins once there is a seat', true);
    const pageId = (await state(page)).you;
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    await page.evaluate("(() => { window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, `pilot-${keeper.s.you}`);
    await pressKey(page, `report-${keeper.s.you}`);
    await sheetIs(page, 'report');
    keeper.s.link.hostAction('kick', pageId);
    await sheetIs(page, 'cant', 8000);
    const kicked = await says(page);
    check('a kick says who and for how long, over whatever was open', kicked.includes('took you out of Two seats') && kicked.includes('five minutes'), kicked);
    await wait(300);
    await shot('kicked');
    await page.tap('Escape');
    await wait(300);
    const gone = await state(page);
    check('and Back closes it: the room\'s own pages went with the room', gone.sheet === '', JSON.stringify(gone));
    const rows = await pauseRows(page);
    check('the pause menu is a solo one again', !rows.includes('Room') && !rows.includes('Leave room'), rows.join(', '));

    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'lobby');
    await typeCode(room.code);
    await pressKey(page, 'code-go');
    await sheetIs(page, 'cant', 10000);
    const again = await says(page);
    check('back at the door within five minutes, the kick is said again', again.includes('five minutes') && !(await state(page)).inRoom, again);
    await page.tap('Escape');
    await sheetIs(page, 'lobby', 3000);
    await page.tap('Escape');
    await page.until(`${T} && window.__together().sheet === ''`, 3000);

    await killBoard();
    await page.evaluate("(() => { window.__ui.show('freestyle'); return 1; })()");
    await page.until("document.querySelector('.wp-rooms') !== null", 30000);
    await page.evaluate("(() => { window.__ui.picker.select('map:bardwell'); return 1; })()");
    await wait(200);
    await page.evaluate("(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Fly together').click(); return 1; })()");
    await sheetIs(page, 'host');
    await pressKey(page, 'open');
    await sheetIs(page, 'cant', 15000);
    const down = await says(page);
    check('with the board down, Open room says it cannot reach it', down.includes('Rooms need the internet'), down);
    check('and offers to try again', await page.evaluate("Boolean(document.querySelector('#tg [data-k=\"retry\"]'))"));
    await wait(300);
    await shot('board-down');
    await freshBoard();
    await pressKey(page, 'retry');
    const opened = await openedAndFlying(page).then(() => true, () => false);
    check('Try again opens the room once the board is back', opened && (await state(page)).inRoom, JSON.stringify(await state(page)));
    /* In a room of its own, the page asks before another room takes it
     * out of this one. */
    const own = (await state(page)).code;
    await until(() => keeper.s.inRoom, 10000);
    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'lobby');
    await page.until(`document.querySelector('#tg [data-k="room-${room.code}"]') !== null`, 10000);
    await pressKey(page, `room-${room.code}`);
    await sheetIs(page, 'switch', 5000);
    const asks = await says(page);
    check('another room\'s card in a room asks before leaving it', asks.includes('takes you out of this room') && (await state(page)).inRoom, asks);
    check('with Stay under the focus', await page.evaluate("document.activeElement && document.activeElement.dataset.k === 'switch-stay'"));
    await wait(300);
    await shot('switch');
    await pressKey(page, 'switch-stay');
    const stayed = await state(page);
    check('Stay keeps the pilot in their room, on the shelf', stayed.sheet === 'lobby' && stayed.inRoom && stayed.code === own, JSON.stringify(stayed));
    await pressKey(page, `room-${room.code}`);
    await sheetIs(page, 'switch', 5000);
    await pressKey(page, 'switch-go');
    await sheetIs(page, 'cant', 10000);
    const left = await state(page);
    check('Leave and go leaves it for the other room, here still a kick away', !left.inRoom && (await says(page)).includes('five minutes'), JSON.stringify(left));
    /* The board's 404 for the made up code is the answer asked for. */
    endChecks(page, /status of 404 .*\/api\/rooms\/ZZZZZ2\)$/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (board) board.kill('SIGCONT');
    keeper.s.leave();
    filler.s.leave();
    await page.close();
  }
}

async function sceneDrop() {
  console.log('\ndrop: the board lost and found, and a room lost while away');
  const keeper = bot('Night Owl', 151);
  const room = await hostRoom(keeper, {
    name: 'Late session', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  const u = new URL(roomUrl('http://127.0.0.1/index.html', room, { invite: keeper.s.invite }));
  u.searchParams.set('board', boardOrigin);
  const page = await open(`${u.pathname}${u.search}${u.hash}`, seedFor({ name: 'Drop Pilot', met: true }));
  const shot = shooter(page, 'drop');
  try {
    await sheetIs(page, 'join');
    await pressKey(page, 'join');
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight'", 30000);
    await settled(page, '#tg .tg-banner');
    const hello = await unseen(page, '#tg .tg-banner');
    check('the welcome banner is one the pilot can see', hello === '', hello);
    const helloOn = await overlaps(page, '#tg .tg-banner', BANNER_CLEAR_OF);
    check('and it covers no instrument, the flight\'s line included', !helloOn, helloOn);
    const pageId = (await state(page)).you;
    /* A new look from the room's page reaches the room. */
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, 'look');
    await sheetIs(page, 'editor');
    await pressKey(page, 'tab-Hair');
    const hair = await page.evaluate("JSON.parse(localStorage.getItem('webfpv.together.v1')).avatar.hair === 2 ? 3 : 2");
    await pressKey(page, `hair-${hair}`);
    await pressKey(page, 'done');
    await sheetIs(page, 'room');
    const seen = await until(() => {
      const p = keeper.s.link.pilots.get(pageId);
      return Boolean(p && p.avatar.hair === hair);
    }, 4000);
    check('a new look from the room\'s page reaches the other pilots', seen);
    await page.tap('Escape');
    await page.until(`${T} && window.__together().sheet === ''`, 3000);
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 10000);
    await wait(800);

    await killBoard();
    await page.until(`${T} && ['retrying', 'connecting'].includes(window.__together().link)`, 5000);
    await wait(150);
    const chip = await page.evaluate("(() => { const c = document.querySelector('#tg .roomchip'); return c && !c.hidden ? (c.querySelector('.bars.low') ? 'low' : 'shown') : 'hidden'; })()");
    check('while the board is gone the chip stays, its bars low', chip === 'low', chip);
    const lostSaid = await page.until(SEES('Lost the board for a moment'), 5000).then(() => true, () => false);
    check('and a banner says it is trying again', lostSaid);
    await settled(page, '#tg .tg-banner');
    const lostSeen = await unseen(page, '#tg .tg-banner');
    check('which the pilot can see', lostSeen === '', lostSeen);
    await page.tap('Digit1');
    await wait(150);
    check('a quick line meanwhile says it was not said, rather than nothing', await page.evaluate(SEES('Not said', '#tg .tg-toasts')), await toastText(page));
    await shot('reconnecting');
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-sheet'); return 1; })()");
    await wait(200);
    check('the room\'s page asked for meanwhile says to wait a moment', await page.evaluate(SEES('One moment', '#tg .tg-toasts')), await toastText(page));
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");

    await freshBoard();
    const back = await page.until(`${T} && window.__together().inRoom`, 15000).then(() => true, () => false);
    check('the board back: the page is back in from its ticket', back && (await state(page)).code === room.code, JSON.stringify(await state(page)));
    check('with a banner that says so', await page.until(SEES('Back in'), 3000).then(() => true, () => false));
    await settled(page, '#tg .tg-banner');
    const backSeen = await unseen(page, '#tg .tg-banner');
    check('which the pilot can see', backSeen === '', backSeen);
    const backOn = await overlaps(page, '#tg .tg-banner', BANNER_CLEAR_OF);
    check('and which covers nothing', !backOn, backOn);
    const stale = await toastText(page);
    check('and the toasts that said to wait are gone', !/getting back/i.test(stale), stale);
    await until(() => keeper.s.inRoom, 10000);
    await page.until(`${T} && window.__together().pilots === 2`, 10000).catch(() => {});
    check('and the other pilot is back beside it', (await state(page)).pilots === 2, JSON.stringify(await state(page)));
    const bars = await page.evaluate("Boolean(document.querySelector('#tg .roomchip .bars') && !document.querySelector('#tg .roomchip .bars.low'))");
    check('the bars full again', bars);
    await wait(300);
    await shot('back-in');

    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    await page.evaluate("(() => { window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    /* A drop with the room's page open: the page stays, says so, and
     * its buttons wait for the board rather than doing nothing. */
    await killBoard();
    await page.until(`${T} && ['retrying', 'connecting'].includes(window.__together().link)`, 5000);
    const tagged = await page.until(SEES('Getting back in', '#tg .tg-modal'), 4000).then(() => true, () => false);
    check('a drop with the room\'s page open keeps the page, and its tags say so', tagged && (await state(page)).sheet === 'room', JSON.stringify(await state(page)));
    await pressKey(page, 'talk');
    check('and Talk says to wait a moment', await page.evaluate(SEES('One moment', '#tg .tg-toasts')) && (await state(page)).sheet === 'room', await toastText(page));
    await wait(200);
    await shot('page-in-drop');
    await freshBoard();
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await wait(300);
    const untagged = await page.evaluate("!document.querySelector('#tg .tg-modal').textContent.includes('Getting back in')");
    check('back in, the page is drawn again without it', untagged && (await state(page)).sheet === 'room');
    /* A board with another secret cannot read the room's tickets: to the
     * page it is a room that closed while it was away. */
    await freshBoard({ secret: randomBytes(24).toString('hex') });
    const lost = await page.until(`${T} && !window.__together().inRoom && window.__together().link === ''`, 15000).then(() => true, () => false);
    check('a ticket the board cannot honour ends the room for the page', lost);
    check('it says so', await page.until(SEES('The room closed while you were away'), 3000).then(() => true, () => false));
    await wait(300);
    const st = await state(page);
    check('and the room\'s page closed with it', st.sheet === '', JSON.stringify(st));
    const rows = await pauseRows(page);
    check('the pause menu is a solo one again', !rows.includes('Room'), rows.join(', '));
    await shot('lost');
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    keeper.s.leave();
    await page.close();
  }
}

/*
 * The host's tools in the page's own hands, which no other scene puts
 * there: the room handed to the page, then a kick, a ban, a mute and an
 * unmute, quick lines faster than the board allows, and the room's size
 * from the settings.
 */
async function sceneTools() {
  console.log('\ntools: the host\'s tools in the page\'s hands');
  const first = bot('Kite Host', 211);
  const ann = bot('Rotor Ann', 223);
  const ben = bot('Prop Ben', 227);
  const room = await hostRoom(first, {
    name: 'Tool shed', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50, typedChat: true, max: 6,
  });
  await joinRoom(ann, room.code, first.s.invite);
  await joinRoom(ben, room.code, first.s.invite);
  const u = new URL(roomUrl('http://127.0.0.1/index.html', room, { invite: first.s.invite }));
  u.searchParams.set('board', boardOrigin);
  const page = await open(`${u.pathname}${u.search}${u.hash}`, seedFor({ name: 'Tool Pilot', met: true }));
  const shot = shooter(page, 'tools');
  const roomPage = async () => {
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
  };
  const toFlight = async () => {
    for (let i = 0; i < 4 && (await state(page)).sheet; i += 1) {
      await page.tap('Escape');
      await wait(150);
    }
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 10000);
  };
  try {
    await sheetIs(page, 'join');
    await pressKey(page, 'join');
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight'", 30000);
    await page.until(`${T} && window.__together().pilots === 4`, 8000).catch(() => {});
    const pageId = (await state(page)).you;
    await wait(4600);

    first.s.link.hostAction('makeHost', pageId);
    const made = await page.until(`${T} && window.__together().host === window.__together().you`, 5000).then(() => true, () => false);
    check('handed the room, the page is the host', made);
    check('and is told so, in words it can see', await page.until(SEES("You're the host now"), 3000).then(() => true, () => false));
    await settled(page, '#tg .tg-banner');
    const hostOn = await overlaps(page, '#tg .tg-banner', BANNER_CLEAR_OF);
    check('which cover nothing', !hostOn, hostOn);
    await shot('host-now');

    await roomPage();
    const annId = ann.s.you;
    const benId = ben.s.you;
    await pressKey(page, `pilot-${annId}`);
    await pressKey(page, `kick-${annId}`);
    await sheetIs(page, 'confirm');
    await shot('kick-confirm');
    await pressKey(page, 'yes');
    const annOut = await until(() => !ann.s.inRoom, 5000);
    check('Kick takes the pilot out', annOut, JSON.stringify(ann.heard.slice(-2).map((x) => x.name)));
    check('and the room page is the room again, three pilots', await page.until(`${T} && window.__together().sheet === 'room' && window.__together().pilots === 3`, 4000).then(() => true, () => false), JSON.stringify(await state(page)));
    check('and the pilots list on it says three', await page.until(SEES('3 of 6', '#tg .tg-modal'), 3000).then(() => true, () => false));

    await pressKey(page, `pilot-${benId}`);
    await pressKey(page, `ban-${benId}`);
    await sheetIs(page, 'confirm');
    await pressKey(page, 'yes');
    check('Ban takes the pilot out', await until(() => !ben.s.inRoom, 5000));
    ben.heard.length = 0;
    ben.s.join(room.code, { invite: first.s.invite });
    await until(() => ben.heard.some((x) => x.name === 'refused' || x.name === 'closed'), 5000);
    const refusal = ben.heard.find((x) => x.name === 'refused' || x.name === 'closed');
    check('and the banned browser is refused at the door, invite or not', !ben.s.inRoom && Boolean(refusal), JSON.stringify(refusal && refusal.data));

    await pressKey(page, `pilot-${first.s.you}`);
    await pressKey(page, `mute-${first.s.you}`);
    await toFlight();
    first.s.say('gg');
    await wait(900);
    check('a muted pilot\'s line is not shown', !(await page.evaluate(SEES('GG!'))));
    await roomPage();
    await pressKey(page, `pilot-${first.s.you}`);
    await pressKey(page, `mute-${first.s.you}`);
    await toFlight();
    first.s.say('nice');
    check('unmuted, the next one is', await page.until(SEES('Nice line!'), 4000).then(() => true, () => false));

    /* Faster than the board allows: three lines, then one every two
     * seconds. A line the board refused was never said, so the page must
     * not show it as said. */
    await wait(2600);
    for (const k of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5']) {
      await page.tap(k);
      await wait(60);
    }
    await wait(1200);
    const toast = await toastText(page);
    check('quick lines faster than the board allows are told to slow down', await page.evaluate(SEES('one line every two seconds', '#tg .tg-toasts')), toast);
    const heard = first.heard.filter((x) => x.name === 'say' && x.data.id === pageId).map((x) => x.data.line);
    const last = QUICK.find((q) => q.line === heard[heard.length - 1]);
    const box = await page.evaluate("(() => { const t = document.querySelector('#tg .talk'); return t && !t.hidden ? t.textContent : ''; })()");
    check('and the page\'s own last line is the last the room heard, not one it refused', heard.length > 0 && heard.length < 5 && last && box.includes(last.text) && !box.includes(QUICK[4].text),
      `room heard ${heard.join(', ')}; the page says "${box}"`);
    await shot('slow');

    await roomPage();
    await pressKey(page, 'settings');
    await sheetIs(page, 'roomSettings');
    for (let i = 0; i < 10; i += 1) await pressKey(page, 'fewer');
    const max = await page.evaluate("document.querySelector('#tg .stepper output').textContent");
    check('the room cannot be made smaller than the pilots in it', max === '2', max);
    await pressKey(page, 'save');
    check('and the smaller room reaches the others', await until(() => first.s.room && first.s.room.max === 2, 4000), String(first.s.room && first.s.room.max));
    await shot('settings');
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    for (const b of [first, ann, ben]) b.s.leave();
    await page.close();
  }
}

/*
 * A pilot who arrives while a race is on: not on the grid, not counted,
 * not false started, told what is happening, and in the next one.
 */
async function sceneLate() {
  console.log('\nlate: joining a room whose race is on');
  const bots = [bot('Early Bird', 307), bot('Slip Stream', 311)];
  const room = await hostRoom(bots[0], {
    name: 'Already going', way: '5inch', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  await joinRoom(bots[1], room.code, bots[0].s.invite);
  bots[0].s.link.raceSend({ t: 'laps', n: 2 });
  for (const b of bots) b.s.link.raceSend({ t: 'ready', on: true });
  const live = await until(() => bots[0].s.link.race && bots[0].s.link.race.phase === 'live', 12000);
  const u = new URL(roomUrl('http://127.0.0.1/index.html', room, { invite: bots[0].s.invite }));
  u.searchParams.set('board', boardOrigin);
  const page = await open(`${u.pathname}${u.search}${u.hash}`, seedFor({ name: 'Late Pilot', met: true }));
  const shot = shooter(page, 'late');
  try {
    check('the room\'s race is on before the page arrives', live, JSON.stringify(bots[0].s.link.race && bots[0].s.link.race.phase));
    await sheetIs(page, 'join');
    await shot('join-card');
    await pressKey(page, 'join');
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight'", 30000);
    await wait(1500);
    const st = await state(page);
    check('the page knows the race is on, and is not in it', st.race === 'live' && !st.racing, JSON.stringify(st));
    await shot('arrived');
    const pitShown = await page.evaluate("!document.querySelector('#tg .pit').hidden");
    const standShown = await page.evaluate("!document.querySelector('#tg .standings').hidden");
    check('it sees the race, not a pit for it', standShown && !pitShown, `pit ${pitShown}, standings ${standShown}`);
    check('and is told it is watching, and how to be in the next', await page.evaluate(SEES('One more to join next', '#tg .standings')));
    const panelsOn = await overlaps(page, '#tg .roomchip, #tg .standings, #tg .pit, #tg .tg-banner');
    check('and nothing of the room\'s covers the shell\'s instruments', !panelsOn, panelsOn);
    /* Flying about while the others race is not a false start. */
    const w = { code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 };
    await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...w }, page.sessionId);
    await wait(900);
    await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...w }, page.sessionId);
    await wait(400);
    const after = await page.evaluate('window.__mode');
    check('flying meanwhile is not a false start', after === 'flight' && !(await page.evaluate(SEES('False start', '#tg .tg-toasts'))), await toastText(page));
    await wait(1800);
    for (const b of bots) b.s.link.raceSend({ t: 'lap', n: 1, ms: 1800 });
    await wait(1700);
    for (const b of bots) b.s.link.raceSend({ t: 'lap', n: 2, ms: 1700 });
    const results = await page.until(`${T} && window.__together().race === 'results'`, 8000).then(() => true, () => false);
    check('the page sees the results', results, JSON.stringify(await state(page)));
    await wait(600);
    await shot('results');
    /* Two of three is a majority, so the countdown starts on the bots'
     * votes and the page's comes a moment after: it must still count. */
    for (const b of bots) b.s.link.raceSend({ t: 'again' });
    await page.until(`${T} && window.__together().race === 'count'`, 8000).catch(() => {});
    check('the others\' votes start the next without the page', !(await state(page)).racing, JSON.stringify(await state(page)));
    check('which is offered it, under the standings', await page.evaluate(SEES('G to join before GO', '#tg .standings')));
    await shot('offered');
    await page.tap('KeyG');
    const next = await page.until(`${T} && window.__together().racing`, 3000).then(() => true, () => false);
    check('and G a moment after the majority still puts it in the next race', next, JSON.stringify(await state(page)));
    check('on the grid', await page.evaluate(SEES('On the grid', '#tg .tg-toasts')), await toastText(page));
    await shot('next');
    /* A countdown somebody starts with Start, the page not ready: the race
     * page offers Join the race while there is time. */
    await page.until(`${T} && window.__together().race === 'live'`, 8000).catch(() => {});
    for (const b of bots) b.s.link.raceSend({ t: 'dnf' });
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    await page.evaluate("(() => { window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, 'race');
    await sheetIs(page, 'race');
    await pressKey(page, 'dnf');
    await page.until(`${T} && window.__together().race === 'results'`, 8000).catch(() => {});
    bots[0].s.link.raceSend({ t: 'pit' });
    await page.until(`${T} && window.__together().race === 'pit'`, 8000).catch(() => {});
    bots[0].s.link.raceSend({ t: 'start' });
    await page.until(`${T} && window.__together().race === 'count'`, 8000).catch(() => {});
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    await page.evaluate("(() => { window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, 'race');
    await sheetIs(page, 'race');
    const offered = await page.evaluate(SEES('Join the race'));
    check('a countdown started without the page offers Join the race on its page', offered);
    await shot('join-race');
    await pressKey(page, 'join-race');
    const joined = await page.until(`${T} && window.__together().racing && window.__ui.screen === 'flight'`, 4000).then(() => true, () => false);
    check('which puts it on the grid and back in the flight', joined, JSON.stringify(await state(page)));
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    for (const b of bots) b.s.leave();
    await page.close();
  }
}

/*
 * The window changing size under a room, and the same pilot opening the
 * room again in a second tab: the browser key is the same, so the board
 * takes the new tab and closes the old one, which must say why and must
 * not take the room back by itself.
 */
async function sceneTabs() {
  console.log('\ntabs: a resized window, and a second tab');
  const hostBot = bot('Tab Host', 401);
  const room = await hostRoom(hostBot, {
    name: 'Two windows', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  const u = new URL(roomUrl('http://127.0.0.1/index.html', room, { invite: hostBot.s.invite }));
  u.searchParams.set('board', boardOrigin);
  const page = await open(`${u.pathname}${u.search}${u.hash}`, seedFor({ name: 'Tab Pilot', met: true }));
  const shot = shooter(page, 'tabs');
  const size = (w, hgt) => page.cdp.send('Emulation.setDeviceMetricsOverride', {
    width: w, height: hgt, deviceScaleFactor: 1, mobile: false,
  }, page.sessionId);
  let twin = null;
  try {
    await sheetIs(page, 'join');
    await pressKey(page, 'join');
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight'", 30000);
    /* When the page was first flying: the welcome (BANNER_MS, 4200 ms in
     * src/net/together.js) went up before this, so by 4200 ms after it the
     * welcome has gone on its own, which is not the squeeze this checks. */
    const flyingAt = Date.now();
    for (const [w, hgt] of [[1024, 600], [800, 520], [1600, 900]]) {
      await size(w, hgt);
      await wait(700);
      const bw = await page.evaluate("(() => { const b = document.querySelector('#tg .tg-banner'); return b ? Math.round(b.getBoundingClientRect().width) : 0; })()");
      const over = Date.now() - flyingAt > 4200;
      const on = await overlaps(page, '#tg .roomchip, #tg .roster, #tg .tg-banner');
      check(`at ${w} by ${hgt}, nothing of the room's covers the shell's instruments`, !on, on);
      /* The welcome, while it is up, is wide enough to read, not a word a
       * line. It was 104 px wide at 800 by 520, squeezed between two copies
       * of the right hand column. Read before the overlap walk above it
       * took its time: on a slow machine the walk at 1024 by 600 alone took
       * the welcome past its 4.2 s, and 0 px read as a failure (2026-10-29,
       * the same on the tree of 2026-10-28). Gone is a pass only once its
       * time is up. */
      check(`and the welcome is wide enough to read (${bw} px)`, bw >= 300 || (bw === 0 && (over || w === 1600)), `${bw}${over ? ', its time was up' : ''}`);
      const bannerOn = await overlaps(page, '#tg .tg-banner', BANNER_CLEAR_OF);
      check('and keeps off the room\'s own panels', !bannerOn, bannerOn);
      await shot(`flight-${w}x${hgt}`);
    }
    await size(800, 520);
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await wait(500);
    const fits = await page.evaluate(`(() => {
      const top = [...document.querySelectorAll('#tg .sheet')].filter((e) => e.getBoundingClientRect().width > 0).pop();
      if (!top) return 'no sheet';
      const bad = [...top.querySelectorAll('button')].filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && (r.bottom > innerHeight || r.right > innerWidth || r.left < 0);
      });
      if (!bad.length) return '';
      let p = bad[0].parentElement;
      for (; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p).overflowY;
        if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return '';
      }
      return bad.map((b) => b.textContent.trim()).join(', ') + ' off the window, with nothing to scroll';
    })()`);
    check('at 800 by 520 the room\'s page fits, or scrolls to what does not', !fits, fits);
    await shot('room-800x520');
    await size(opts.w, opts.h);
    await page.tap('Escape');
    await wait(200);
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 10000).catch(() => {});

    const key = await page.evaluate("localStorage.getItem('webfpv.rater.v1')");
    check('the page has its browser key', /^[a-f0-9]{32}$/.test(key || ''), key);
    twin = { handle: 'Tab Pilot', heard: [] };
    twin.s = new RoomSession({
      url: wsUrl, key, handle: 'Tab Pilot', avatar: {}, onEvent: (name, data) => twin.heard.push({ name, data }),
    });
    await joinRoom(twin, room.code, hostBot.s.invite);
    const out = await page.until(`${T} && !window.__together().inRoom`, 6000).then(() => true, () => false);
    check('the same pilot in a second tab takes this one out of the room', out, JSON.stringify(await state(page)));
    check('which says why, in words it can see', await page.until(SEES('from another tab or window'), 3000).then(() => true, () => false));
    await wait(400);
    await shot('replaced');
    check('the host sees one of them, not two', hostBot.s.link.pilots.size === 2, String(hostBot.s.link.pilots.size));
    await wait(3500);
    check('and this tab does not take the room back by itself', twin.s.inRoom && !(await state(page)).inRoom);
    await pressKey(page, 'solo');
    await page.until(`${T} && window.__together().sheet === ''`, 4000).catch(() => {});
    const chip = await page.evaluate("document.querySelector('#tg .roomchip').hidden");
    check('Fly solo leaves no room chip behind', chip);
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (twin) twin.s.leave();
    hostBot.s.leave();
    await page.close();
  }
}

/*
 * A streamer room: the page hosts one from the host sheet, and a crowd of
 * viewers comes in by the code and flies in front of it. Bigger than any
 * other room, so the craft and the name tags must be built for it.
 */
async function sceneStream() {
  console.log('\nstream: a streamer room and its crowd');
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`, seedFor({ met: true, name: 'Stream Host' }));
  const shot = shooter(page, 'stream');
  const crowd = [];
  let flying = null;
  const N = 47;
  try {
    await page.evaluate("(() => { window.__ui.show('freestyle'); return 1; })()");
    await page.until("document.querySelector('.wp-rooms') !== null", 30000);
    await page.evaluate("(() => { window.__ui.picker.select('map:bardwell'); return 1; })()");
    await wait(200);
    await page.evaluate("(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Fly together').click(); return 1; })()");
    await sheetIs(page, 'host');
    await pressKey(page, 'streamer');
    await wait(200);
    const form = () => page.evaluate(`(() => ({
      max: document.querySelector('#tg .stepper output').textContent,
      listed: document.querySelector('#tg [data-k="listed"]').getAttribute('aria-checked'),
      chat: document.querySelector('#tg [data-k="sw-typedChat"]').getAttribute('aria-checked'),
      chatLocked: document.querySelector('#tg [data-k="sw-typedChat"]').getAttribute('aria-disabled'),
    }))()`);
    const f1 = await form();
    check('Streamer room makes the room 64, off the shelf, preset lines only',
      f1.max === '64' && f1.listed === 'false' && f1.chat === 'false' && f1.chatLocked === 'true', JSON.stringify(f1));
    const nameNow = () => page.evaluate("document.querySelector('#tg-rname').value");
    /* Own names in every room but a school safe one (the owner's word of
     * 2026-11-08), so the room keeps the name made from the pilot's. */
    check('and keeps the room named after the pilot, whose own name it shows', await nameNow() === "Stream Host's room", await nameNow());
    await pressKey(page, 'more');
    check('and no bigger', (await form()).max === '64');
    if (opts.w >= 1280 && opts.h >= 720) {
      const off = await offSheet(page);
      check('at 1280 by 720 the host sheet shows every control without scrolling', !off, off);
    }
    await shot('host-sheet');
    await pressKey(page, 'listed');
    const f2 = await form();
    check('Listed under Rooms turns it back into an ordinary room of at most 30', f2.max === '30' && f2.listed === 'true', JSON.stringify(f2));
    const one = await page.evaluate("[...document.querySelectorAll('#tg [role=radiogroup] [aria-checked=true]')].length");
    check('one of the three at a time', one === 1, String(one));
    check('as a listed room does', await nameNow() === "Stream Host's room", await nameNow());
    await pressKey(page, 'private');
    check('which comes back in an ordinary room', await nameNow() === "Stream Host's room", await nameNow());
    await pressKey(page, 'streamer');
    check('and Streamer room back again', (await form()).max === '64' && await nameNow() === "Stream Host's room");
    await pressKey(page, 'open');
    await sheetIs(page, 'share');
    const st = await state(page);
    await pressKey(page, 'fly');
    await page.until("window.__mode === 'flight'", 30000);
    await page.until(`${T} && window.__together().sheet === ''`, 10000);

    for (let i = 0; i < N; i += 1) {
      const b = bot(`Viewer ${i + 1}`, 500 + i * 7);
      crowd.push(b);
      b.s.join(st.code, {});
    }
    await until(() => crowd.every((b) => b.s.inRoom), 30000, 100);
    check(`${N} viewers join by the code`, crowd.every((b) => b.s.inRoom), String(crowd.filter((b) => b.s.inRoom).length));
    const room = crowd[0].s.room;
    check('a streamer room of 64, off the shelf, with own names and preset lines',
      room.streamer === true && room.max === 64 && !room.listed && room.ownNames && !room.typedChat && room.hide, JSON.stringify(room));
    check('named after the host', room.name === "Stream Host's room", room.name);
    await page.until(`${T} && window.__together().pilots === ${N + 1}`, 15000).catch(() => {});
    check(`the page sees all ${N + 1} pilots`, (await state(page)).pilots === N + 1, JSON.stringify(await state(page)));

    const me = (await state(page)).you;
    let c = null;
    await until(() => {
      crowd[0].s.eachRemote((id, pose) => { if (id === me) c = { ...pose }; });
      return Boolean(c);
    }, 10000, 100);
    check('the host\'s pose reaches the viewers', Boolean(c));
    let fx = -2 * (c.qx * c.qz + c.qw * c.qy);
    let fz = -(1 - 2 * (c.qx * c.qx + c.qy * c.qy));
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl;
    fz /= fl;
    const t0 = performance.now();
    let huddle = false;
    /* A grandstand of viewers in front of the host, rows going back. In a
     * huddle, the first ten crowd round the host, as a room starts. */
    flying = setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      crowd.forEach((b, k) => {
        if (huddle && k < 10) {
          const a = (k / 10) * Math.PI * 2;
          b.s.uplink(c.px + Math.cos(a) * 1.4, c.py + 0.5, c.pz + Math.sin(a) * 1.4, 0, 0, 0, 1, true, 0);
          return;
        }
        const row = Math.floor(k / 12);
        const side = (k % 12) - 5.5;
        const d = 5 + row * 2.5;
        const px = c.px + fx * d - fz * side * 0.9;
        const pz = c.pz + fz * d + fx * side * 0.9;
        b.s.uplink(px, c.py + 0.8 + row * 0.6 + Math.sin(t * 2 + k) * 0.08, pz, 0, 0, 0, 1, true, 0);
      });
    }, 1000 / 30);
    const drawn = await page.until(`window.__roomCraft && window.__roomCraft() && window.__roomCraft().drawn === ${N}`, 15000).then(() => true, () => false);
    const rc = await page.evaluate('window.__roomCraft && window.__roomCraft()');
    check(`the page draws all ${N} of them, on craft built for 64`, drawn && rc.size === 64, JSON.stringify(rc));
    await wait(800);
    await shot('crowd');
    const rc2 = await page.evaluate('window.__roomCraft()');
    check(`name tags on the nearest ${rc2.most}, not all ${N}`, rc2.most > 0 && rc2.tagged === rc2.most, JSON.stringify(rc2));
    huddle = true;
    const hi = await page.until("document.querySelector('#tg .hello') !== null", 6000).then(() => true, () => false);
    check('ten pilots round the host: a hello', hi);
    await wait(1200);
    huddle = false;
    await page.until("document.querySelector('#tg .hello') === null", 5000).catch(() => {});
    await wait(1500);
    const stale = await page.evaluate("(() => { const e = document.querySelector('#tg .hello .plate'); return e ? e.textContent : ''; })()");
    check('and once they have flown off, none for the rest of the queue', !stale, stale);
    await page.tap('Tab');
    await wait(500);
    const rosterOn = await overlaps(page, '#tg .roomchip, #tg .roster');
    check('the pilots list of 48 covers none of the shell\'s instruments', !rosterOn, rosterOn);
    const scrolls = await page.evaluate("(() => { const r = document.querySelector('#tg .roster'); return r.scrollHeight > r.clientHeight && getComputedStyle(r).overflowY === 'auto'; })()");
    check('and scrolls', scrolls);
    await shot('roster');
    await page.tap('Tab');
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await wait(400);
    check('the room\'s page says Streamer room', await page.evaluate(SEES('Streamer room')));
    await shot('room-page');
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    clearInterval(flying);
    for (const b of crowd) b.s.leave();
    await page.close();
  }
}

/*
 * Stream names: a streamer gives the room their stream, a viewer types a
 * code in its chat and flies under their name, the host takes one back,
 * and YouTube does the same. Twitch and YouTube are this script's stand
 * ins, so this is the board reading a chat for real, end to end.
 */
async function sceneNames() {
  console.log('\nnames: Twitch and YouTube names in a streamer room');
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`, seedFor({ met: true, name: 'Stream Host' }));
  const shot = shooter(page, 'names');
  const viewers = [];
  try {
    await page.evaluate("(() => { window.__ui.show('freestyle'); return 1; })()");
    await page.until("document.querySelector('.wp-rooms') !== null", 30000);
    await page.evaluate("(() => { window.__ui.picker.select('map:bardwell'); return 1; })()");
    await wait(200);
    await page.evaluate("(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Fly together').click(); return 1; })()");
    await sheetIs(page, 'host');
    await pressKey(page, 'streamer');
    /* A small streamer room: its craft is still built for 64, so a host
     * who raises the size later does not rebuild everybody's craft. */
    await page.evaluate("(() => { for (let i = 0; i < 54; i += 1) document.querySelector('#tg [data-k=\"fewer\"]').click(); return 1; })()");
    await pressKey(page, 'open');
    await sheetIs(page, 'share');
    check('the invite page asks a streamer for their stream', await page.evaluate("document.querySelector('#tg-st') !== null"));
    const typeStream = (sel, text) => page.evaluate(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); i.value = ${JSON.stringify(text)}; i.dispatchEvent(new Event('input')); return 1; })()`);
    await typeStream('#tg-st', 'https://www.youtube.com/@AndAgainFPV');
    await pressKey(page, 'stream-go');
    await page.until("document.querySelector('#tg-st.bad') !== null", 5000).catch(() => {});
    check('a YouTube channel page is refused, saying why', await page.evaluate(SEES('A channel page does not say which stream')));
    await typeStream('#tg-st', 'twitch.tv/AndAgainFPV');
    await pressKey(page, 'stream-go');
    await page.until(`${T} && window.__together().stream === 'twitch:andagainfpv'`, 5000).catch(() => {});
    const t1 = await toastText(page);
    check('a Twitch page is taken, and the host told', /fly as their Twitch name/.test(t1), t1);
    await wait(300);
    check('the invite page says where viewers type the code', await page.evaluate(SEES('the chat on twitch.tv/andagainfpv')));
    if (opts.w >= 1280 && opts.h >= 720) {
      const off = await offSheet(page);
      check('at 1280 by 720 the invite page shows every control without scrolling', !off, off);
    }
    await shot('invite-stream');
    const st = await state(page);
    await pressKey(page, 'fly');
    await page.until("window.__mode === 'flight'", 30000);
    await page.until(`${T} && window.__together().sheet === ''`, 10000);

    await page.until('window.__roomCraft && window.__roomCraft()', 10000).catch(() => {});
    const craft1 = await page.evaluate('window.__roomCraft && window.__roomCraft()');
    check('a streamer room of 10 builds its craft for 64 all the same', st.max === 10 && craft1 && craft1.size === 64, `${st.max} ${JSON.stringify(craft1)}`);

    const card = await (await fetch(`${boardOrigin}/api/rooms/${st.code}`)).json();
    check('the room\'s card says a viewer can fly as their Twitch name', card.streamVia === 'twitch', JSON.stringify(card));

    /* A viewer proves their name. */
    const v = bot('Viewer', 901);
    viewers.push(v);
    await joinRoom(v, st.code);
    const madeUp = v.s.link.pilots.get(v.s.you).handle;
    v.s.claim();
    await until(() => v.heard.some((x) => x.name === 'claim' && x.data.state === 'waiting'), 5000);
    const asked = v.heard.find((x) => x.name === 'claim' && x.data.state === 'waiting').data;
    await until(() => irc.joined.has('andagainfpv'), 5000);
    check('asking for a name has the board read the channel\'s chat, and only then', irc.joined.has('andagainfpv'));
    ircSay('andagainfpv', '4242', 'SkittlesFPV', `!fly ${asked.code}`);
    await until(() => v.heard.some((x) => x.name === 'claim' && x.data.state === 'done'), 5000);
    check('the code typed in chat names the viewer', v.s.link.pilots.get(v.s.you).handle === 'SkittlesFPV', v.s.link.pilots.get(v.s.you).handle);
    await until(() => !irc.joined.has('andagainfpv'), 5000);
    check('and the board stops reading the chat', !irc.joined.has('andagainfpv'));
    await page.until(`${T} && window.__together().pilots >= 2`, 5000).catch(() => {});
    const t0 = performance.now();
    const fly = setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      v.s.uplink(2 + Math.sin(t) * 0.2, 1.4, -4, 0, 0, 0, 1, true, 0);
    }, 1000 / 30);
    try {
      await page.until("window.__roomCraft && window.__roomCraft() && window.__roomCraft().drawn === 1", 10000).catch(() => {});
      await page.tap('Tab');
      await wait(400);
      check('the in flight list shows the Twitch name', await page.evaluate(SEES('SkittlesFPV', '#tg .roster')));
      await shot('flying-named');
      await page.tap('Tab');
    } finally {
      clearInterval(fly);
    }

    /* The host proves theirs, on the page. */
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    check('the room\'s page has the Twitch name button and tag', await page.evaluate("document.querySelector('#tg [data-k=\"claim\"]') !== null")
      && await page.evaluate(SEES('Twitch names')));
    check('and says which pilot flies under their Twitch name', await page.evaluate(SEES('Twitch name', '#tg .pane')));
    await pressKey(page, 'claim');
    await sheetIs(page, 'claim');
    await page.until("document.querySelector('#tg .code-big.claim') !== null", 5000);
    const code = await page.evaluate("document.querySelector('#tg .code-big.claim').getAttribute('aria-label').replace('!fly ', '')");
    check('the page shows the code to type, and where', /^[A-HJ-NP-Z2-9]{5}$/.test(code) && await page.evaluate(SEES('the chat on twitch.tv/andagainfpv')), code);
    if (opts.w >= 1280 && opts.h >= 720) {
      const off = await offSheet(page);
      check('at 1280 by 720 the code page shows every control', !off, off);
    }
    await shot('claim-waiting');
    await until(() => irc.joined.has('andagainfpv'), 5000);
    ircSay('andagainfpv', '1001', 'AndAgainFPV', `gg !fly ${code}`);
    await page.until(`document.querySelector('#tg') && ${SEES("THAT'S YOU")}`, 5000).catch(() => {});
    check('once it lands, the page says so', await page.evaluate(SEES('You are flying as AndAgainFPV')));
    await shot('claim-done');
    await pressKey(page, 'back');
    await sheetIs(page, 'room');

    /* The host gives the viewer their made up name back. */
    await pressKey(page, `pilot-${v.s.you}`);
    await pressKey(page, `un-${v.s.you}`);
    await sheetIs(page, 'confirm');
    await shot('confirm-unname');
    await pressKey(page, 'yes');
    await until(() => v.s.link.pilots.get(v.s.you).handle === madeUp, 5000);
    check('the host puts the viewer\'s made up name back', v.s.link.pilots.get(v.s.you).handle === madeUp, v.s.link.pilots.get(v.s.you).handle);
    check('and the viewer is told', v.heard.some((x) => x.name === 'claim' && x.data.state === 'dropped'));

    /* Room settings: a YouTube stream instead. */
    await pressKey(page, 'settings');
    await sheetIs(page, 'roomSettings');
    check('Room settings has the stream too', await page.evaluate("document.querySelector('#tg-st2').value") === 'twitch.tv/andagainfpv');
    await typeStream('#tg-st2', 'https://youtu.be/LIVEvideo01');
    await page.evaluate("(() => { for (let i = 0; i < 30; i += 1) document.querySelector('#tg [data-k=\"more\"]').click(); return 1; })()");
    if (opts.w >= 1280 && opts.h >= 720) {
      const off = await offSheet(page);
      check('at 1280 by 720 Room settings shows every control', !off, off);
    }
    await shot('settings-youtube');
    await pressKey(page, 'save');
    await sheetIs(page, 'room');
    await page.until(SEES('YouTube names'), 5000).catch(() => {});
    check('saving it makes them YouTube names, and takes the Twitch ones off', await page.evaluate(SEES('YouTube names'))
      && !(await page.evaluate(SEES('AndAgainFPV', '#tg .pane'))));
    await page.until(`${T} && window.__together().claim === 'moved'`, 5000).catch(() => {});
    check('and the host, whose own Twitch name went with it, is told why', (await state(page)).claim === 'moved', JSON.stringify(await state(page)));
    check('in words the host can see on the room\'s page, that say it can be proved again in the new chat', await page.evaluate(SEES('prove yours again in the new chat')));
    const craft2 = await page.evaluate('window.__roomCraft()');
    check('raising the room to 40 keeps the craft it had', (await state(page)).max === 40 && craft2.size === 64, `${(await state(page)).max} ${JSON.stringify(craft2)}`);
    const w = bot('Second Viewer', 902);
    viewers.push(w);
    await joinRoom(w, st.code);
    w.s.claim();
    await until(() => w.heard.some((x) => x.name === 'claim' && x.data.state === 'waiting'), 5000);
    const wc = w.heard.find((x) => x.name === 'claim' && x.data.state === 'waiting').data;
    yt.said.push({ snippet: { displayMessage: `!fly ${wc.code}` }, authorDetails: { channelId: 'UCdan', displayName: '@DanJudge' } });
    await until(() => w.heard.some((x) => x.name === 'claim' && x.data.state === 'done'), 15000);
    check('a viewer proves their YouTube name in its live chat', w.s.link.pilots.get(w.s.you).handle === 'DanJudge' && w.s.link.pilots.get(w.s.you).via === 'youtube',
      JSON.stringify(w.s.link.pilots.get(w.s.you)));

    /* A stream that is not live. */
    await pressKey(page, 'settings');
    await sheetIs(page, 'roomSettings');
    await typeStream('#tg-st2', 'https://youtu.be/DEADvideo01');
    await pressKey(page, 'save');
    await sheetIs(page, 'room');
    await wait(300);
    await pressKey(page, 'claim');
    await sheetIs(page, 'claim');
    await page.until(SEES('NOT LIVE?') + ' || ' + SEES('This works while the stream is live'), 8000).catch(() => {});
    check('a stream that is not live says so, with Try again', await page.evaluate(SEES('This works while the stream is live'))
      && await page.evaluate("document.querySelector('#tg [data-k=\"again\"]') !== null"));
    await shot('claim-not-live');
    await pressKey(page, 'back');

    /* A Twitch link with a typo: the viewer who asks is told, and so is
     * the host, who is the one who can fix it. */
    await sheetIs(page, 'room');
    await pressKey(page, 'settings');
    await sheetIs(page, 'roomSettings');
    await typeStream('#tg-st2', 'twitch.tv/nosuchchannel');
    await pressKey(page, 'save');
    await sheetIs(page, 'room');
    await wait(300);
    await pressKey(page, 'back');
    await wait(300);
    w.heard.length = 0;
    await wait(5100);
    w.s.claim();
    await until(() => w.heard.some((x) => x.name === 'claim' && x.data.state !== 'waiting'), 8000);
    check('a channel Twitch does not know tells the viewer who asked', w.heard.some((x) => x.name === 'claim' && x.data.state === 'noChannel'),
      JSON.stringify(w.heard.filter((x) => x.name === 'claim').map((x) => x.data.state)));
    await page.until(SEES('Twitch does not know twitch.tv/nosuchchannel'), 5000).catch(() => {});
    check('and the host, who can fix the link', await page.evaluate(SEES('Twitch does not know twitch.tv/nosuchchannel')));
    await shot('host-no-channel');

    /* The stream taken away altogether: a proved name goes, and the
     * words do not send anybody looking for a chat that is not there. */
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, 'settings');
    await sheetIs(page, 'roomSettings');
    await typeStream('#tg-st2', 'twitch.tv/andagainfpv');
    await pressKey(page, 'save');
    await sheetIs(page, 'room');
    await wait(5100);
    await pressKey(page, 'claim');
    await sheetIs(page, 'claim');
    await page.until("document.querySelector('#tg .code-big.claim') !== null", 5000);
    const code2 = await page.evaluate("document.querySelector('#tg .code-big.claim').getAttribute('aria-label').replace('!fly ', '')");
    await until(() => irc.joined.has('andagainfpv'), 5000);
    ircSay('andagainfpv', '1001', 'AndAgainFPV', `!fly ${code2}`);
    await page.until(SEES('You are flying as AndAgainFPV'), 5000).catch(() => {});
    await pressKey(page, 'back');
    await sheetIs(page, 'room');
    await pressKey(page, 'settings');
    await sheetIs(page, 'roomSettings');
    await typeStream('#tg-st2', '');
    await pressKey(page, 'save');
    await sheetIs(page, 'room');
    await page.until(`${T} && window.__together().claim === 'moved'`, 5000).catch(() => {});
    check('a stream taken away puts the host\'s made up name back and says the room reads no stream now',
      (await state(page)).claim === 'moved' && await page.evaluate(SEES('This room reads no stream now'))
      && !(await page.evaluate(SEES('prove yours again'))), JSON.stringify(await state(page)));
    await shot('stream-taken-away');
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    for (const b of viewers) b.s.leave();
    await page.close();
  }
}

/*
 * Where the keyboard's focus is: the data-k of the control, '' for one
 * without, and whether it is inside the room's layer and its keyboard.
 */
const focusOf = (page) => page.evaluate(`(() => {
  const a = document.activeElement;
  const tg = document.querySelector('#tg');
  return {
    k: a && a.dataset ? (a.dataset.k || a.id || a.textContent.trim().slice(0, 12)) : '',
    inTg: Boolean(a && tg && tg.contains(a) && a !== tg),
    inOsk: Boolean(a && a.closest && a.closest('#tg .osk')),
    tag: a ? a.tagName : '',
  };
})()`);
/* A key with the focus nowhere, as after a click on the scrim: the window
 * hears it, not the sheet. */
async function tapLoose(page, code) {
  await page.evaluate('(() => { if (document.activeElement) document.activeElement.blur(); return 1; })()');
  await page.tap(code);
  await wait(150);
}
/* A pad the page can read, with every button up, put in after boot so the
 * flight never meets it. */
const PAD_ON = `(() => {
  window.__pad = {
    index: 0, id: 'Shots pad (Vendor: 045e Product: 028e)', connected: true, mapping: 'standard', timestamp: 1,
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
  };
  navigator.getGamepads = () => [window.__pad, null, null, null];
  return 1;
})()`;
const PAD_OFF = '(() => { navigator.getGamepads = () => [null, null, null, null]; return 1; })()';
/* Held until what it should do is done, as a thumb is: on this machine's
 * software renderer a frame can take a fifth of a second, longer than a
 * quick press, and a press no frame saw was never made. */
async function padPress(page, button, done) {
  await page.evaluate(`(() => { const b = window.__pad.buttons[${button}]; b.pressed = true; b.value = 1; window.__pad.timestamp += 1; return 1; })()`);
  await page.until(done, 3000).catch(() => {});
  await page.evaluate(`(() => { const b = window.__pad.buttons[${button}]; b.pressed = false; b.value = 0; window.__pad.timestamp += 1; return 1; })()`);
  await wait(400);
}
const avatarOf = (page) => page.evaluate("(() => { try { return JSON.parse(localStorage.getItem('webfpv.together.v1')).avatar; } catch (e) { return null; } })()");

/*
 * The sheets without a mouse: the arrows, Tab that stays in the sheet,
 * Enter, Space and Escape, the keys a window hears when the focus is
 * nowhere, a pad's buttons, the game's own keyboard for a pad in a text
 * field, and Steam's keyboard in the desktop game. Then the sheets no
 * other scene opens: meeting your avatar properly, the look editor's
 * colours, the tags, how rooms keep you safe, Copy, the pause menu's room
 * rows, and the picker's Rooms tab by the keys.
 */
async function sceneKeys() {
  console.log('\nkeys: the sheets by keyboard and pad');
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`, seedFor({ name: 'Keys Pilot' }));
  const shot = shooter(page, 'keys');
  try {
    await page.evaluate("(() => { window.__ui.show('freestyle'); return 1; })()");
    await page.until("document.querySelector('.wp-rooms') !== null", 30000);
    await page.evaluate("(() => { window.__ui.picker.select('map:bardwell'); return 1; })()");
    await wait(200);
    await page.evaluate("(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Fly together').click(); return 1; })()");
    await sheetIs(page, 'meet');
    await wait(300);

    /* Meeting your avatar: a new one, a face, a name. */
    const first = await avatarOf(page);
    await pressKey(page, 'roll');
    const rolled = await avatarOf(page);
    check('Roll again gives a new avatar, kept as it is made', rolled && JSON.stringify(rolled) !== JSON.stringify(first), JSON.stringify(rolled));
    await pressKey(page, 'expr-laugh');
    check('a face is tried on', await page.evaluate("document.querySelector('#tg [data-k=\"expr-laugh\"]').getAttribute('aria-pressed') === 'true'"));
    await page.evaluate("(() => { const i = document.querySelector('#tg-handle'); i.value = 'Keyboard Kid'; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); return 1; })()");
    check('the name typed on the card is the pilot\'s name', (await page.evaluate("localStorage.getItem('webfpv.pilot.name')")) === 'Keyboard Kid');
    await page.evaluate("(() => { const i = document.querySelector('#tg-handle'); i.value = '!!'; i.dispatchEvent(new Event('input')); return 1; })()");
    check('one it cannot use is marked, and kept from the pilot', await page.evaluate("document.querySelector('#tg-handle').classList.contains('bad')")
      && (await page.evaluate("localStorage.getItem('webfpv.pilot.name')")) === 'Keyboard Kid');
    await page.evaluate("(() => { const i = document.querySelector('#tg-handle'); i.value = 'Keyboard Kid'; i.dispatchEvent(new Event('input')); return 1; })()");
    await shot('meet');

    /* The look editor's colours and quad, a face, and a new roll. */
    await pressKey(page, 'look');
    await sheetIs(page, 'editor');
    await pressKey(page, 'tab-Face');
    await pressKey(page, 'skin-2');
    await pressKey(page, 'tab-Hair');
    await pressKey(page, 'hairColour-3');
    await pressKey(page, 'tab-Eyes');
    await pressKey(page, 'eyeColour-1');
    await pressKey(page, 'tab-Quad');
    await pressKey(page, 'livery-4');
    await pressKey(page, 'ex-wow');
    const dressed = await avatarOf(page);
    check('skin, hair, eyes and livery are picked from their swatches', dressed && dressed.skin === 2 && dressed.hairColour === 3
      && dressed.eyeColour === 1 && dressed.livery === 5, JSON.stringify(dressed));
    await shot('editor-quad');
    /* The legends' parts, among the others: facial hair rides in the
     * eyes' number, so a beard keeps the eyes it is drawn under and other
     * eyes keep the beard. */
    await pressKey(page, 'tab-Eyes');
    await pressKey(page, 'eyes-4');
    await pressKey(page, 'tab-Face');
    await pressKey(page, 'beard-3');
    await pressKey(page, 'tab-Hair');
    await pressKey(page, 'hair-10');
    await pressKey(page, 'tab-Gear');
    await pressKey(page, 'acc-18');
    const legend = await avatarOf(page);
    check('a full beard keeps the eyes, and slicked back hair and thick specs are parts like any other',
      legend && legend.eyes === 4 + 6 * 3 && legend.hair === 10 && legend.acc === 18, JSON.stringify(legend));
    /* Tattoos and a ring ride in the skin's number the same way. */
    await pressKey(page, 'tab-Marks');
    await pressKey(page, 'ink-3');
    check('tattoos and a ring keep the skin they are drawn on', (await avatarOf(page)).skin === 2 + 8 * 3, JSON.stringify(await avatarOf(page)));
    await pressKey(page, 'tab-Face');
    await pressKey(page, 'skin-4');
    check('and another skin keeps them', (await avatarOf(page)).skin === 4 + 8 * 3, JSON.stringify(await avatarOf(page)));
    await pressKey(page, 'tab-Eyes');
    await pressKey(page, 'eyes-1');
    check('and other eyes keep the beard', (await avatarOf(page)).eyes === 1 + 6 * 3);
    await shot('editor-legend');
    await pressKey(page, 'reroll');
    check('and Roll again in the editor starts over', JSON.stringify(await avatarOf(page)) !== JSON.stringify(dressed));
    await pressKey(page, 'done');
    await sheetIs(page, 'meet');

    /* The keys inside a sheet. */
    await page.evaluate("(() => { document.querySelector('#tg [data-k=\"keep\"]').focus(); return 1; })()");
    await page.tap('ArrowRight');
    await wait(150);
    const right = await focusOf(page);
    check('Right moves the focus to the control beside it', right.inTg && right.k === 'roll', JSON.stringify(right));
    await page.tap('ArrowLeft');
    await wait(150);
    check('and Left back', (await focusOf(page)).k === 'keep');
    await page.tap('ArrowUp');
    await wait(150);
    check('Up leaves the row for the one above it', (await focusOf(page)).k !== 'keep' && (await focusOf(page)).inTg, JSON.stringify(await focusOf(page)));
    const stops = await page.evaluate("[...document.querySelector('#tg .tg-modal').querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex=\"0\"]')].filter((e) => e.offsetParent !== null).length");
    let strayed = '';
    for (let i = 0; i < stops + 3; i += 1) {
      await page.tap('Tab');
      await wait(60);
      const f = await focusOf(page);
      if (!f.inTg) strayed = JSON.stringify(f);
    }
    check(`Tab goes round the sheet's ${stops} controls and never out of it`, stops > 4 && !strayed, strayed);
    await page.evaluate("(() => { document.querySelector('#tg [data-k=\"keep\"]').focus(); return 1; })()");
    const shiftTab = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 };
    await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...shiftTab }, page.sessionId);
    await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...shiftTab }, page.sessionId);
    await wait(100);
    check('and Shift Tab goes the other way', (await focusOf(page)).inTg && (await focusOf(page)).k !== 'keep');
    await page.evaluate("(() => { document.querySelector('#tg [data-k=\"expr-calm\"]').focus(); return 1; })()");
    await page.tap('Space');
    await wait(150);
    check('Space presses the button with the focus', await page.evaluate("document.querySelector('#tg [data-k=\"expr-calm\"]').getAttribute('aria-pressed') === 'true'"));
    await page.evaluate("(() => { document.querySelector('#tg [data-k=\"keep\"]').focus(); return 1; })()");
    await page.tap('Enter');
    check('Enter on Keep goes on to the host sheet', await sheetIs(page, 'host', 5000).then(() => true, () => false));

    /* Tags are read on the Rooms shelf, so only a listed room has them. */
    check('a link only room has no tags to pick', !(await page.evaluate("Boolean(document.querySelector('#tg [data-k=\"tag-chill\"]'))")));
    await pressKey(page, 'listed');
    /* Tags: three at most, the newest kept. */
    for (const t of ['chill', 'club', 'beginners', 'racing']) await pressKey(page, `tag-${t}`);
    const tags = await page.evaluate("[...document.querySelectorAll('#tg [data-k^=\"tag-\"]')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.k)");
    check('a room takes three tags at most, the oldest going', tags.length === 3 && !tags.includes('tag-chill'), tags.join());
    await pressKey(page, 'tag-racing');
    check('and a pressed tag comes off again', !(await page.evaluate("document.querySelector('#tg [data-k=\"tag-racing\"]').getAttribute('aria-pressed') === 'true'")));
    await shot('host-tags');
    await page.evaluate("(() => { document.querySelector('#tg [data-k=\"open\"]').focus(); return 1; })()");
    await page.tap('Escape');
    check('Escape takes the sheet down', await sheetIs(page, '', 5000).then(() => true, () => false));

    /* The window's keys, with the focus on nothing: the scrim was clicked. */
    await page.evaluate("(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Fly together').click(); return 1; })()");
    await sheetIs(page, 'host');
    await tapLoose(page, 'ArrowDown');
    check('with the focus lost, an arrow puts it back on the sheet', (await focusOf(page)).inTg, JSON.stringify(await focusOf(page)));
    await tapLoose(page, 'KeyS');
    check('and so does S, the arrows\' other hand', (await focusOf(page)).inTg);
    await tapLoose(page, 'Tab');
    check('and Tab, which never reaches the page behind', (await focusOf(page)).inTg);
    await tapLoose(page, 'Enter');
    await wait(300);
    check('Enter with nothing chosen chooses the first control and presses nothing', (await focusOf(page)).inTg && (await state(page)).sheet === 'host',
      `${JSON.stringify(await focusOf(page))} ${(await state(page)).sheet}`);
    await tapLoose(page, 'Escape');
    check('and Escape still goes back', await sheetIs(page, '', 5000).then(() => true, () => false));

    /* A pad: its select on a text field opens the game's own keyboard. */
    await page.evaluate("(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Fly together').click(); return 1; })()");
    await sheetIs(page, 'host');
    await page.evaluate(PAD_ON);
    await wait(400);
    await page.evaluate("(() => { const i = document.querySelector('#tg-rname'); i.value = ''; i.dispatchEvent(new Event('input')); i.focus(); return 1; })()");
    await padPress(page, 0, "document.querySelector('#tg .osk') !== null");
    const osk = await page.until("document.querySelector('#tg .osk') !== null", 3000).then(() => true, () => false);
    check('a pad\'s select on a text field opens the game\'s own keyboard', osk && (await focusOf(page)).inOsk, JSON.stringify(await focusOf(page)));
    await shot('osk');
    await padPress(page, 0, "document.querySelector('#tg-rname').value === '1'");
    const typed = await page.evaluate("document.querySelector('#tg-rname').value");
    check('and select on a key types it', typed === '1', typed);
    await page.evaluate("(() => { [...document.querySelectorAll('#tg .osk button')].find((b) => b.textContent === 'W').focus(); return 1; })()");
    await padPress(page, 0, "document.querySelector('#tg-rname').value.length === 2");
    check('a letter goes in as a small one for a name', (await page.evaluate("document.querySelector('#tg-rname').value")) === '1w');
    let oskStray = '';
    for (let i = 0; i < 4; i += 1) {
      await page.tap('Tab');
      await wait(60);
      const f = await focusOf(page);
      if (!f.inOsk) oskStray = JSON.stringify(f);
    }
    check('Tab stays on the keyboard while it is up', !oskStray, oskStray);
    await page.evaluate("(() => { [...document.querySelectorAll('#tg .osk button')].find((b) => b.textContent === 'Delete').click(); return 1; })()");
    check('Delete takes the last letter off', (await page.evaluate("document.querySelector('#tg-rname').value")) === '1');
    await page.evaluate("(() => { [...document.querySelectorAll('#tg .osk button')].find((b) => b.textContent === 'Done').click(); return 1; })()");
    await wait(150);
    check('Done puts the keyboard away and the focus back in the field', !(await page.evaluate("document.querySelector('#tg .osk') !== null"))
      && (await focusOf(page)).k === 'rname', JSON.stringify(await focusOf(page)));
    await page.evaluate("(() => { document.querySelector('#tg [data-k=\"fewer\"]').focus(); return 1; })()");
    const was = await page.evaluate("document.querySelector('#tg .stepper output').textContent");
    await padPress(page, 0, `document.querySelector('#tg .stepper output').textContent !== '${was}'`);
    check('select on a button presses it', (await page.evaluate("document.querySelector('#tg .stepper output').textContent")) === String(Number(was) - 1));
    const behind = await page.evaluate('window.__ui.screen');
    await padPress(page, 1, `${T} && window.__together().sheet === ''`);
    check('and the pad\'s back takes the sheet down', await sheetIs(page, '', 5000).then(() => true, () => false));
    check('and only the sheet: the menu behind it stays where it was', (await page.evaluate('window.__ui.screen')) === behind,
      `${behind} became ${await page.evaluate('window.__ui.screen')}`);
    await page.evaluate(PAD_OFF);

    /* A key after the pad gives typing back to the keyboard: Enter in the
     * code field is the Join beside it, not the game's keyboard. */
    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'lobby');
    check('the pad had the hands', (await state(page)).hands === 'pad', JSON.stringify(await state(page)));
    await tapLoose(page, 'ArrowDown');
    check('and a key takes them back', (await state(page)).hands === 'keys', JSON.stringify(await state(page)));
    await page.evaluate("(() => { const i = document.querySelector('#tg-code'); i.value = 'AB'; i.dispatchEvent(new Event('input')); i.focus(); return 1; })()");
    check('and keeps them', (await state(page)).hands === 'keys', JSON.stringify(await state(page)));
    await page.tap('Enter');
    await page.until(SEES('A code is six letters and numbers', '#tg .tg-toasts'), 3000).catch(() => {});
    const codeBad = await page.evaluate("document.querySelector('#tg-code').classList.contains('bad')");
    const oskUp = await page.evaluate("document.querySelector('#tg .osk') !== null");
    check('Enter in the code field joins, and a code that is not one says so', await page.evaluate(SEES('A code is six letters and numbers', '#tg .tg-toasts'))
      && codeBad && !oskUp, `${await toastText(page)} bad ${codeBad} keyboard ${oskUp}`);
    await pressKey(page, 'privacy');
    check('How rooms keep you safe opens from the shelf', await sheetIs(page, 'privacy', 5000).then(() => true, () => false)
      && await page.evaluate(SEES('Nobody joins you uninvited')) && await page.evaluate(SEES('That is the only chat ever stored')));
    await shot('privacy');
    const privacyOff = await offSheet(page);
    check('with all of it on screen', !privacyOff, privacyOff);
    await page.tap('Escape');
    check('and goes back to the shelf', await sheetIs(page, 'lobby', 5000).then(() => true, () => false));
    await page.tap('Escape');
    await sheetIs(page, '', 5000);

    /* Copy, when the browser lets the page write the clipboard and when
     * it does not. */
    await page.evaluate("(() => { window.__ui.show('freestyle'); return 1; })()");
    await page.until("document.querySelector('.wp-rooms') !== null", 30000);
    await page.evaluate("(() => { window.__ui.picker.select('map:bardwell'); return 1; })()");
    await wait(200);
    await page.evaluate("(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Fly together').click(); return 1; })()");
    await sheetIs(page, 'host');
    await pressKey(page, 'open');
    await openedAndFlying(page);
    await invitePage(page);
    await page.evaluate("(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } } }); return 1; })()");
    await pressKey(page, 'copy');
    await wait(200);
    const link = await page.evaluate("document.querySelector('#tg input[aria-label=\"Room link\"]').value");
    check('Copy puts the room link on the clipboard and says so', (await page.evaluate('window.__copied')) === link
      && await page.evaluate(SEES('Link copied', '#tg .tg-toasts')), await toastText(page));
    await page.evaluate("(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); return 1; })()");
    await pressKey(page, 'copy');
    await wait(200);
    const sel = await page.evaluate(`(() => {
      const a = document.activeElement;
      return a && a.tagName === 'INPUT' ? { from: a.selectionStart, to: a.selectionEnd, n: a.value.length } : null;
    })()`);
    check('refused, it selects the words for the pilot to copy, and says so', sel && sel.from === 0 && sel.to === sel.n && sel.n > 0
      && await page.evaluate(SEES('Select the link and copy it', '#tg .tg-toasts')), JSON.stringify(sel));
    await shot('copy-refused');
    await page.evaluate("(() => { navigator.clipboard.writeText = () => { throw new Error('no clipboard here'); }; return 1; })()");
    await pressKey(page, 'copy');
    await wait(200);
    check('and a clipboard that throws is the same, not a crash', (await focusOf(page)).tag === 'INPUT');
    await page.tap('Escape');
    await page.until(`${T} && window.__together().sheet === ''`, 10000);

    /* The pause menu's room rows the other scenes do not press. */
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-invite'); return 1; })()");
    check('Invite on the pause menu is the invite sheet, with a way back', await sheetIs(page, 'share', 5000).then(() => true, () => false)
      && await page.evaluate("document.querySelector('#tg [data-k=\"back\"]') !== null"));
    await page.tap('Escape');
    await sheetIs(page, '', 5000);
    await page.evaluate("(() => { window.__ui.act('room-talk'); return 1; })()");
    check('Talk is the talk scene', await sheetIs(page, 'scene', 5000).then(() => true, () => false));
    await page.tap('Escape');
    await sheetIs(page, '', 5000);
    const code = (await state(page)).code;
    await page.evaluate("(() => { window.__ui.act('room-quit'); return 1; })()");
    await page.until(`${T} && !window.__together().inRoom`, 5000).catch(() => {});
    const gone = await (await fetch(`${boardOrigin}/api/rooms/${code}`)).status;
    check('Quit to title leaves the room, and the address with it', !(await state(page)).inRoom
      && !(await page.evaluate('location.href')).includes('room='), JSON.stringify(await state(page)));
    check('which the board knows', gone === 404 || gone === 200, String(gone));

    /* The picker's Rooms tab by the keys alone: up to the shelves, right
     * past the last one, and Enter. */
    await page.evaluate("(() => { window.__ui.show('freestyle'); return 1; })()");
    await page.until("document.querySelector('.wp-rooms') !== null", 30000);
    await wait(300);
    /* As many as it takes: the maps have grown past four rows of panels. */
    const zone = () => page.evaluate("(document.querySelector('[data-zone]') || { dataset: {} }).dataset.zone || ''");
    let ups = 0;
    for (; ups < 60 && await zone() !== 'rail'; ups += 1) { await page.tap('ArrowUp'); await wait(120); }
    check('Up gets to the shelves from the map that is up', await zone() === 'rail', `${ups} presses`);
    for (let i = 0; i < 6; i += 1) { await page.tap('ArrowRight'); await wait(120); }
    await shot('picker-rooms-key');
    check('Right past the last shelf is the Rooms tab', await page.evaluate("document.querySelector('.wp-rooms').classList.contains('is-focus')"));
    await page.tap('Enter');
    await wait(600);
    check('and Enter on it opens the shelf, and presses nothing on it', await sheetIs(page, 'lobby', 6000).then(() => true, () => false),
      `${JSON.stringify(await state(page))} ${await page.evaluate('window.__ui.screen')}`);
    await page.tap('Escape');
    await sheetIs(page, '', 5000);
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    await page.close();
  }

  /* The desktop game: Steam's keyboard for a pad in a name, never for a
   * password, and the game's own when Steam's says no. */
  const deck = await open(`/index.html?mp=1&edition=web&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`, `${seedFor({ name: 'Deck Pilot', met: true })}
window.__kbAsked = [];
window.__kbAnswer = { ok: true, text: 'Deck room' };
window.webfpvDesktop = { steam: { keyboard: async (o) => { window.__kbAsked.push(o); return window.__kbAnswer; } } };`);
  const deckShot = shooter(deck, 'keys');
  try {
    await deck.evaluate("(() => { window.__ui.show('freestyle'); return 1; })()");
    await deck.until("document.querySelector('.wp-rooms') !== null", 30000);
    await deck.evaluate("(() => { window.__ui.picker.select('map:bardwell'); [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Fly together').click(); return 1; })()");
    await sheetIs(deck, 'host');
    await deck.evaluate(PAD_ON);
    await wait(400);
    await deck.evaluate("(() => { document.querySelector('#tg-rname').focus(); return 1; })()");
    await padPress(deck, 0, "window.__kbAsked.length === 1");
    await deck.until("document.querySelector('#tg-rname').value === 'Deck room'", 3000).catch(() => {});
    const asked = await deck.evaluate('window.__kbAsked');
    check('in the desktop game a pad in a name opens Steam\'s keyboard, and its words land in the field', asked.length === 1 && asked[0].max === 32
      && (await deck.evaluate("document.querySelector('#tg-rname').value")) === 'Deck room' && !(await deck.evaluate("document.querySelector('#tg .osk') !== null")), JSON.stringify(asked));
    await deck.evaluate("(() => { document.querySelector('#tg-pw').focus(); return 1; })()");
    await padPress(deck, 0, "document.querySelector('#tg .osk') !== null");
    await deck.until("document.querySelector('#tg .osk') !== null", 3000).catch(() => {});
    check('a password never goes to Steam\'s keyboard, which shows what is typed: the game\'s own opens', (await deck.evaluate('window.__kbAsked.length')) === 1
      && await deck.evaluate("document.querySelector('#tg .osk') !== null"), `${JSON.stringify(await deck.evaluate('window.__kbAsked'))} ${JSON.stringify(await focusOf(deck))}`);
    await deckShot('osk-password');
    await deck.evaluate("(() => { [...document.querySelectorAll('#tg .osk button')].find((b) => b.textContent === 'Done').click(); return 1; })()");
    await deck.evaluate("(() => { window.__kbAnswer = { ok: false }; document.querySelector('#tg-rname').focus(); return 1; })()");
    await padPress(deck, 0, "document.querySelector('#tg .osk') !== null");
    check('and when Steam\'s keyboard cannot open, the game\'s own does', (await deck.evaluate('window.__kbAsked.length')) === 2
      && await deck.until("document.querySelector('#tg .osk') !== null", 3000).then(() => true, () => false));
    await deck.evaluate(PAD_OFF);
    endChecks(deck);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await deckShot('failed').catch(() => {});
  } finally {
    await deck.close();
  }
}

/* ------------------------------------------------------------------ */

/*
 * A freestyle map and a race track on the scene's board, published the way
 * the builders publish them, so a room can fly the board's own worlds and
 * its card can show their pictures. The board's file outlives a board, so
 * a world already there is left as it is.
 */
const BOARD_MAP = { id: 'trk-5eed2001', name: 'Shots yard' };
const BOARD_TRACK = { id: 'trk-0dd5a001', name: 'Shots loop' };
async function publishWorlds() {
  const gates = [0, 1, 2].map((i) => ({
    id: `el-${i + 1}`,
    type: 'gate',
    name: `Gate ${i + 1}`,
    position: { x: 5 + (i * 4), y: 8 + (i * 3), z: 0 },
    yaw: 0,
    pitch: 0,
    yawOverridden: false,
    dims: {
      clearW: 1.524, clearH: 1.524, sillH: 0, levels: 1,
    },
  }));
  const track = {
    schemaVersion: 1,
    id: BOARD_TRACK.id,
    name: BOARD_TRACK.name,
    createdUtc: '2026-01-01T00:00:00Z',
    modifiedUtc: '2026-01-01T00:00:00Z',
    field: { width: 60, depth: 40, gridSize: 1 },
    settings: { tangentScale: 0.4, minCurveRadius: 2, samplesPerSegment: 24 },
    branding: { logo: null, logoName: '' },
    elements: gates,
    sequence: gates.map((g, i) => ({ id: `sq-${i + 1}`, elementId: g.id })),
  };
  const worlds = [
    ['tracks', BOARD_TRACK.id, { author: 'Shots', document: track }],
    ['maps', BOARD_MAP.id, { author: 'Shots', document: { ...starterMap(), ...BOARD_MAP }, plan: null }],
  ];
  for (const [kind, id, body] of worlds) {
    if ((await fetch(`${boardOrigin}/api/${kind}/${id}`)).ok) continue;
    const res = await fetch(`${boardOrigin}/api/${kind}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`publishing ${id}: ${await res.text()}`);
  }
}

const ROOM_CRAFT_GROUPS = "(() => { let n = 0; window.__mapScene().traverse((o) => { if (o.name === 'room-craft') n += 1; }); return n; })()";

/* Into a room by its code, from the shelf's code box. */
async function joinByCode(page, code) {
  await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
  await sheetIs(page, 'lobby');
  await page.evaluate(`(() => { const i = document.querySelector('#tg-code'); i.value = ${JSON.stringify(code)}; i.dispatchEvent(new Event('input')); return 1; })()`);
  await pressKey(page, 'code-go');
}

/* A pilot in Node hovering beside whoever else is in its room, so the
 * page has somebody to draw. */
function hoverNear(b) {
  return setInterval(() => {
    let c = null;
    b.s.eachRemote((id, pose) => { c = c || pose; });
    if (c) b.s.uplink(c.px + 2, c.py + 0.8, c.pz + 2, 0, 0, 0, 1, true, 0);
  }, 1000 / 30);
}

/* Leave room lands on the Multiplayer page with no flight under it
 * (ui.roomLeft), and the next room is joined from there. */
async function leaveRoom(page) {
  await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-leave'); return 1; })()");
  await sheetIs(page, 'confirm');
  await pressKey(page, 'yes');
  await page.until(`${T} && !window.__together().inRoom && window.__ui.screen === 'title'`, 8000);
}

/* What the shelf says and shows: an empty shelf on each tab, the counts,
 * the board's own worlds with their pictures, a full room, the shelf
 * finding a new room by itself, the board gone and back, and the room's
 * own aircraft when a room on this map flies another. */
async function sceneShelf() {
  console.log('\nshelf: the Rooms shelf, empty, full, offline, and the room\'s aircraft');
  await publishWorlds();
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`, seedFor({ met: true, name: 'Shelf Pilot' }));
  const shot = shooter(page, 'shelf');
  let bots = [];
  try {
    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'lobby');
    check('an empty shelf says nobody is hosting, and how to', await page.until(SEES('No listed freestyle rooms right now'), 10000).then(() => true, () => false));
    await wait(400);
    await shot('empty');
    await pressKey(page, 'way-whoop');
    check('and says it of the tab it is on', await page.until(SEES('No listed whoop rooms right now'), 10000).then(() => true, () => false)
      && await page.evaluate("document.querySelector('#tg [data-k=\"way-whoop\"]').getAttribute('aria-selected') === 'true'"));
    bots = [bot('Yard Hand', 401), bot('Loop Racer', 409), bot('Two Up', 419), bot('Fourth Wheel', 421), bot('Late Comer', 431)];
    const onMap = await hostRoom(bots[0], {
      name: 'Board yard jam', way: 'freestyle', map: BOARD_MAP.id, mapName: BOARD_MAP.name, scale: 50, listed: true,
    });
    const onTrack = await hostRoom(bots[1], {
      name: 'Loop night', way: '5inch', map: BOARD_TRACK.id, mapName: BOARD_TRACK.name, scale: 50, listed: true,
    });
    const full = await hostRoom(bots[2], {
      name: 'Just two', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50, listed: true, max: 2,
    });
    await joinRoom(bots[3], full.code, '');
    await pressKey(page, 'way-freestyle');
    await page.until(`document.querySelector('#tg [data-k="room-${full.code}"]') !== null`, 10000);
    await wait(500);
    await shot('cards');
    const pic = (code) => page.evaluate(`(() => { const p = document.querySelector('#tg [data-k="room-${code}"] .pic'); return p ? p.style.backgroundImage : ''; })()`);
    const mapPic = await pic(onMap.code);
    check('a room on a board map shows the map\'s picture from the board', mapPic.includes(`${boardOrigin}/api/maps/${BOARD_MAP.id}/thumb`), mapPic);
    const kicker = await page.evaluate("document.querySelector('#tg .page-head .kicker').textContent");
    check('the shelf counts the tab\'s listed rooms and who is in them', kicker.includes('2 open · 3 flying'), kicker);
    check('a full room says so on its card', (await page.evaluate(`document.querySelector('#tg [data-k="room-${full.code}"] .count').textContent`)) === 'Full');
    await pressKey(page, `room-${full.code}`);
    await sheetIs(page, 'cant');
    check('and its card says why it cannot be joined, with the count', await page.evaluate(SEES('is full: 2 of 2')));
    await wait(300);
    await shot('full');
    await pressKey(page, 'lobby');
    check('Back to rooms is the shelf again', await sheetIs(page, 'lobby').then(() => true, () => false)
      && await page.until(`document.querySelector('#tg [data-k="room-${full.code}"]') !== null`, 10000).then(() => true, () => false));
    check('and nothing joined', !(await state(page)).inRoom);
    await pressKey(page, 'way-5inch');
    await page.until(`document.querySelector('#tg [data-k="room-${onTrack.code}"]') !== null`, 10000);
    const trackPic = await pic(onTrack.code);
    check('a race room on a board track shows the track\'s picture from the board', trackPic.includes(`${boardOrigin}/api/tracks/${BOARD_TRACK.id}/thumb`), trackPic);
    /* Left open, the shelf asks the board again by itself. */
    const later = await hostRoom(bots[4], {
      name: 'Turned up', way: '5inch', map: 'bardwell', mapName: "Bardwell's house", scale: 50, listed: true,
    });
    const found = await page.until(`document.querySelector('#tg [data-k="room-${later.code}"]') !== null`, 20000).then(() => true, () => false);
    check('a room listed while the shelf is open appears on it without a press', found);
    for (const b of bots) b.s.leave();
    bots = [];
    await killBoard();
    await pressKey(page, 'way-freestyle');
    check('the board gone, the shelf says rooms need the internet and the flight is fine', await page.until(SEES('Rooms need the internet'), 10000).then(() => true, () => false));
    await wait(300);
    await shot('offline');
    await freshBoard();
    await pressKey(page, 'retry');
    check('and Try again, once it is back, is the shelf again', await page.until(SEES('No listed freestyle rooms right now'), 10000).then(() => true, () => false)
      && !(await page.evaluate(SEES('Rooms need the internet'))));
    await pressKey(page, 'back');
    await page.until(`${T} && window.__together().sheet === ''`, 5000).catch(() => {});

    /* The room's own aircraft. A room on this map is joined where the
     * pilot is, but a room that flies whoops is flown on a whoop: the
     * page goes to it the way it goes to another map. And the other
     * pilots' craft are built again, once, for a room of another size. */
    bots = [bot('Same Map', 433), bot('Big Crowd', 439), bot('Tiny Quad', 443)];
    const near = await hostRoom(bots[0], {
      name: 'Pines by code', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
    });
    await page.evaluate("(() => { window.__notReloaded = true; return 1; })()");
    await joinByCode(page, near.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    let hover = hoverNear(bots[0]);
    const first = await page.until('window.__roomCraft() && window.__roomCraft().size === 30 && window.__roomCraft().drawn === 1', 10000).then(() => true, () => false);
    clearInterval(hover);
    check('a room on this map, on this aircraft, is joined where the pilot is', first && await page.evaluate('window.__notReloaded === true'), JSON.stringify(await page.evaluate('window.__roomCraft()')));
    await leaveRoom(page);
    const crowd = await hostRoom(bots[1], {
      name: 'Big crowd', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50, streamer: true,
    });
    await joinByCode(page, crowd.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    hover = hoverNear(bots[1]);
    const rebuilt = await page.until('window.__roomCraft() && window.__roomCraft().size === 64 && window.__roomCraft().drawn === 1', 10000).then(() => true, () => false);
    clearInterval(hover);
    const groups = await page.evaluate(ROOM_CRAFT_GROUPS);
    check('a streamer room builds the others\' craft again for 64, and the old ones are gone', rebuilt && groups === 1, `${JSON.stringify(await page.evaluate('window.__roomCraft()'))}, ${groups} in the scene`);
    check('still without a reload', await page.evaluate('window.__notReloaded === true'));
    await leaveRoom(page);
    const tiny = await hostRoom(bots[2], {
      name: 'Tiny quads', way: 'whoop', map: 'bardwell', mapName: "Bardwell's house", scale: 100,
    });
    /* By a link that names the room and not the aircraft, as a code
     * typed into the address would: the card says the quad changes, and
     * Join goes to the room's link. */
    await page.evaluate(`(() => { location.assign('/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&room=${tiny.code}'); return 1; })()`);
    await wait(1500);
    await page.until('window.__shellReady === true', 120000);
    await sheetIs(page, 'join');
    const swaps = await page.evaluate(SEES('This room flies whoops, so joining swaps your quad.'));
    check('a whoop room on this map, opened on a five inch, says joining swaps the quad', swaps && !(await page.evaluate(SEES('Joining loads'))));
    await shot('swap-card');
    await page.evaluate("(() => { window.__notReloaded = true; return 1; })()");
    await pressKey(page, 'join');
    await wait(1500);
    await page.until('window.__shellReady === true', 120000);
    await page.until(`${T} && window.__together().inRoom && window.__together().code === ${JSON.stringify(tiny.code)}`, 60000);
    await page.until("window.__mode === 'flight'", 30000).catch(() => {});
    const craft = await page.evaluate('window.__ui.settings.airframe');
    check('and Join goes to it on a whoop', craft === 'whoop65' && !(await page.evaluate('window.__notReloaded === true')), craft);
    hover = hoverNear(bots[2]);
    const drawn = await page.until('window.__roomCraft() && window.__roomCraft().size === 30 && window.__roomCraft().drawn === 1', 10000).then(() => true, () => false);
    clearInterval(hover);
    check('and the other pilot is drawn, in a room of 30', drawn && (await page.evaluate(ROOM_CRAFT_GROUPS)) === 1, JSON.stringify(await page.evaluate('window.__roomCraft()')));
    await wait(500);
    await shot('whoop-room');
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    for (const b of bots) b.s.leave();
    await page.close();
  }
}

/*
 * Through the race's next gate, as the sim's own race sees it: the craft
 * is put a little short of the gate and then a little past it, so the
 * frame's travel crosses it. The gate's opening is above its base, at a
 * height this reads by trying, and a gate this cannot cross says which
 * heights it tried.
 */
const CROSS = `(async () => {
  const r0 = window.__race();
  const k = r0.next;
  const g = r0.gates[k];
  const laps = r0.laps.length;
  const s = window.__gateScale ? window.__gateScale() : 1;
  const tried = [];
  for (const h of [0.762 * s, 0.762, 1.2, 0.5, 2]) {
    const d = 1.2;
    window.__placeCraft(g.x + g.az.x * d, g.y + h + g.az.y * d, g.z + g.az.z * d, g.x - g.az.x * d, g.y + h - g.az.y * d, g.z - g.az.z * d);
    const t = performance.now();
    while (performance.now() - t < 1500) {
      await new Promise((res) => { setTimeout(res, 40); });
      const r = window.__race();
      if (r.next !== k || r.laps.length !== laps) return { k, h, next: r.next, laps: r.laps.length };
    }
    tried.push(h);
  }
  return { k, tried };
})()`;

/* A room's race on a track from the board, in the host's hands: the laps,
 * Start, the page's own lap reaching the room from the sim's race, the
 * podium, Back to the pit, Call it off, and G too late to join. */
async function sceneTrack() {
  console.log('\ntrack: the host\'s race on a board track, and the page\'s own lap');
  await publishWorlds();
  const bots = [bot('Track Owner', 449), bot('Wing Mate', 457)];
  const room = await hostRoom(bots[0], {
    name: 'Loop racing', way: '5inch', map: BOARD_TRACK.id, mapName: BOARD_TRACK.name, scale: 50,
  });
  await joinRoom(bots[1], room.code, bots[0].s.invite);
  const u = new URL(roomUrl('http://127.0.0.1/index.html', room, { invite: bots[0].s.invite }));
  u.searchParams.set('board', boardOrigin);
  const page = await open(`${u.pathname}${u.search}${u.hash}`, seedFor({ name: 'Track Pilot', met: true }));
  const shot = shooter(page, 'track');
  const raceOf = () => bots[1].s.link.race;
  const racePage = async () => {
    await page.evaluate("(() => { if (window.__ui.screen === 'flight') { window.__ui.act('pause'); window.__ui.show('paused'); } window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, 'race');
    await sheetIs(page, 'race');
  };
  try {
    await sheetIs(page, 'join');
    await pressKey(page, 'join');
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight'", 30000);
    const world = await page.evaluate('window.__race().gates.length');
    check('the room\'s link flies the board\'s track', world === 3, `${world} gates`);
    const me = (await state(page)).you;
    bots[0].s.link.hostAction('makeHost', me);
    check('the host hands the room to the page', await page.until(`${T} && window.__together().host === ${me}`, 5000).then(() => true, () => false));
    /* The new host owes the room a picture of their own, and draws it at
     * the first moment off the sticks, never in flight. */
    await wait(1600);
    const inFlight = await (await fetch(`${boardOrigin}/api/rooms/${room.code}`)).json();
    check('made host in flight, the page draws no link picture while it flies', inFlight.hasCard === false && (await state(page)).inRoom,
      JSON.stringify(inFlight.hasCard));

    await racePage();
    const card = await roomCardOf(room.code, 'track-room-card.jpg');
    check('and draws it once paused', card && card.size === '1200x630' && card.bytes > 20000,
      JSON.stringify(card && { ...card, listing: undefined }));
    check('the race page gives the host the laps and Start', await page.evaluate("['lmore', 'lfewer', 'start'].every((k) => document.querySelector('#tg [data-k=\"' + k + '\"]'))"));
    await pressKey(page, 'lmore');
    check('more laps reaches the room', await until(() => raceOf() && raceOf().laps === 4, 4000), JSON.stringify(raceOf() && raceOf().laps));
    for (let i = 0; i < 4; i += 1) {
      await pressKey(page, 'lfewer');
      await wait(250);
    }
    check('and fewer, never under one', await until(() => raceOf() && raceOf().laps === 1, 4000), JSON.stringify(raceOf() && raceOf().laps));
    check('the race page says so', await page.until(SEES('Loop racing · Shots loop · 1 lap'), 4000).then(() => true, () => false));
    await wait(300);
    await shot('race-page-host');
    bots[1].s.link.raceSend({ t: 'ready', on: true });
    await until(() => raceOf() && raceOf().ready.includes(bots[1].s.you), 4000);
    await pressKey(page, 'start');
    const counting = await until(() => raceOf() && raceOf().phase === 'count', 4000);
    check('Start begins the countdown, with the page and the pilot who was ready', counting && raceOf().racers.includes(me) && raceOf().racers.includes(bots[1].s.you),
      JSON.stringify(raceOf() && raceOf().racers));
    check('and takes the page back to its flight', await page.until("window.__ui.screen === 'flight'", 4000).then(() => true, () => false));
    await page.until(`${T} && window.__together().race === 'live'`, 9000);
    /* The board takes no lap shorter than a second and a half, timed from
     * GO, so the gates are flown once that has passed. */
    await wait(1700);
    const flown = [];
    for (let i = 0; i < 8 && !(raceOf().rows || []).some((r) => r.id === me && r.laps >= 1); i += 1) {
      flown.push(await page.evaluate(CROSS));
      await until(() => (raceOf().rows || []).some((r) => r.id === me && r.laps >= 1), 600);
    }
    const mine = (raceOf().rows || []).find((r) => r.id === me);
    check('the page\'s own lap, flown through the gates, reaches the room\'s race', Boolean(mine && mine.laps === 1 && mine.done && mine.total >= 1500),
      `${JSON.stringify(mine)} after ${JSON.stringify(flown)}`);
    await shot('lap');
    bots[1].s.link.raceSend({ t: 'lap', n: 1, ms: 1600 });
    const results = await page.until(`${T} && window.__together().race === 'results'`, 8000).then(() => true, () => false);
    check('and with everybody home, results', results, JSON.stringify(raceOf()));
    await racePage();
    const pods = await page.evaluate("document.querySelectorAll('#tg .pod:not(.empty)').length");
    check('the results page has the podium, both pilots on it', pods === 2, `${pods} on it`);
    await wait(300);
    await shot('podium');
    await pressKey(page, 'pit');
    check('Back to the pit is the host\'s, and the room goes back', await until(() => raceOf().phase === 'pit', 4000), raceOf().phase);
    await racePage();
    await pressKey(page, 'start');
    await page.until(`${T} && window.__together().race === 'live'`, 9000);
    await racePage();
    check('while racing the host can call it off', await page.evaluate(SEES('Call it off')));
    await pressKey(page, 'pit');
    check('which puts the room back in the pit', await until(() => raceOf().phase === 'pit', 4000), raceOf().phase);

    /* A countdown the others start while the page is in the menus, and G
     * pressed once it is too late to be put on its grid. */
    await pressKey(page, 'back');
    await page.until(`${T} && window.__together().sheet === ''`, 3000);
    await page.evaluate("(() => { if (window.__ui.screen !== 'paused') { window.__ui.act('pause'); window.__ui.show('paused'); } return 1; })()");
    await until(() => Boolean(bots[1].s.link.pilots.get(me) && bots[1].s.link.pilots.get(me).away), 4000);
    for (const b of bots) b.s.link.raceSend({ t: 'ready', on: true });
    await until(() => raceOf().phase === 'count', 4000);
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    const watching = await page.until(SEES('Watching this one', '#tg .standings'), 6000).then(() => true, () => false);
    await page.tap('KeyG');
    const late = await page.until(SEES('Too late for this one', '#tg .tg-toasts'), 2000).then(() => true, () => false);
    check('G once the countdown is too far gone says too late, and how to be in the next', watching && late, `${await toastText(page)} ${JSON.stringify(await state(page))}`);
    await wait(200);
    await shot('too-late');
    check('and leaves the page out of it', !(await state(page)).racing && !raceOf().racers.includes(me), JSON.stringify(raceOf().racers));
    await until(() => raceOf().phase === 'live', 6000);
    for (const b of bots) b.s.link.raceSend({ t: 'dnf' });
    await page.until(`${T} && window.__together().race === 'results'`, 8000).catch(() => {});
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    for (const b of bots) b.s.leave();
    await page.close();
  }
}

/*
 * What a first-timer is told, found missing by a walk through every room
 * picture as somebody who had never seen one: the title had no word for
 * rooms, the shelf no way to host once a room was listed, the keys were
 * one line for four seconds, and a phone had no way to the room in flight.
 */
async function sceneGate() {
  console.log('\ngate: the front screen as a magazine, and hosting from it');
  const hostBot = bot('Gate Keeper', 171);
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}`, seedFor({ met: false, name: 'Cover Pilot' }));
  const shot = shooter(page, 'gate');
  const cards = "[...document.querySelectorAll('.screen-title .gate-card')].map((c) => c.querySelector('.gate-card-name').textContent).join()";
  const onPage = (n) => page.until(`document.querySelectorAll('.screen-title .gate-card').length === ${n}`, 8000);
  try {
    await page.until("window.__ui.screen === 'title' && window.__ui.onGate()", 20000);
    await wait(800);
    /* Three panels since the Mini games page (2026-10-29). */
    check('with rooms on, the front screen asks solo, multiplayer or mini games first', (await page.evaluate(cards)) === 'Fly solo,Multiplayer,Mini games,Builder', await page.evaluate(cards));
    check('and the multiplayer panel wears its NEW sticker', await page.evaluate("Boolean(document.querySelector('.gate-card-together .gp-sticker svg'))"));
    await shot('cover');
    await page.tap('ArrowRight');
    await wait(150);
    await page.tap('Enter');
    /* Multiplayer asks what to fly together first (the owner, 2026-11-11),
     * and the rooms page follows the answer. */
    await page.until("window.__ui.gatePageNow() === 'mpway'", 8000).catch(() => {});
    await onPage(5);
    check('Multiplayer asks five inch racing, whoop racing, freestyle or mini games first', (await page.evaluate(cards)) === 'Five inch racing,Whoop racing,Freestyle,Maps and Tracks,Mini games', await page.evaluate(cards));
    await page.evaluate("(() => { window.__ui.act('mpway:freestyle'); return 1; })()");
    await page.until("window.__ui.gatePageNow() === 'together'", 8000).catch(() => {});
    await onPage(4);
    check('Multiplayer turns to host, find, a code and your pilot', (await page.evaluate(cards)) === 'Host a room,Find a room,Join with a code,Your pilot', await page.evaluate(cards));
    check('a pilot with no face yet is asked who they are', await page.evaluate("Boolean(document.querySelector('.gate-card-mp-pilot .gp-stranger'))"));
    await wait(500);
    await shot('multiplayer');
    await page.tap('Escape');
    await page.until("window.__ui.gatePageNow() === 'mpway'", 8000).catch(() => {});
    await page.tap('Escape');
    await onPage(4);
    check('Escape turns back to the cover, through the question', true);
    await page.evaluate("(() => { window.__ui.act('gate-solo'); return 1; })()");
    await page.until("window.__ui.gatePageNow() === 'solo'", 8000).catch(() => {});
    await wait(300);
    /* The Mini games door joined the ways on 2026-11-01, and the track of
     * the week when the board names one; this line still said five. */
    check('Fly solo turns to the ways in', /^Career,Five inch racing,Whoop racing,Freestyle,Builder,Maps and Tracks,My times,Clubs,([^,]+,)?Mini games$/.test(await page.evaluate(cards)), await page.evaluate(cards));
    await wait(500);
    await shot('solo');
    await page.tap('Escape');
    await onPage(4);
    await page.evaluate("(() => { window.__ui.act('gate-together'); window.__ui.act('mpway:freestyle'); return 1; })()");
    await page.until("window.__ui.gatePageNow() === 'together'", 8000).catch(() => {});
    await onPage(4);

    /* Host a room: meet, then the maps hosting, then a double click. */
    await page.evaluate("(() => { window.__ui.act('mp-host'); return 1; })()");
    check('Host a room meets the pilot first', await sheetIs(page, 'meet').then(() => true, () => false));
    await pressKey(page, 'keep');
    const hosting = await page.until("window.__ui.screen === 'freestyle' && document.querySelector('.room-picker.is-hosting')", 15000).then(() => true, () => false);
    await page.until(SEES('Pick the map for your room', '.host-band'), 8000).catch(() => {});
    check('then the maps, hosting, with a band that says so', hosting && await page.evaluate(SEES('Pick the map for your room', '.host-band')),
      await page.evaluate("JSON.stringify(document.querySelector('.host-band').getBoundingClientRect())"));
    await shot('hosting-top');
    await page.until("document.querySelector('.wp-card')", 10000);
    await page.evaluate("(() => { window.__ui.picker.select('map:bardwell'); return 1; })()");
    await wait(300);
    /* The quad badge's Change button (2026-11-11) is also in the acts row; the map's own buttons are the rest. */
    check('and the map\'s one button is Host a room here', await page.evaluate("[...document.querySelectorAll('.wp-act:not(.wp-quad-change)')].map((b) => b.textContent).filter((t) => t !== 'Copy link').join() === 'Host a room here'"),
      await page.evaluate("[...document.querySelectorAll('.wp-act:not(.wp-quad-change)')].map((b) => b.textContent).join()"));
    check('the hint says a double click hosts', await page.evaluate(SEES('Host here', '.ui-root, body')));
    check('and the chosen map\'s panel, which never scrolls away, says Hosting a room', await page.evaluate(SEES('Hosting a room', '.wp-hero')));
    await wait(300);
    await shot('hosting');
    const own = await page.evaluate("(() => { const c = [...document.querySelectorAll('.wp-card')].find((b) => /Your map/.test(b.getAttribute('aria-label') || '')); if (!c) return 'none'; c.click(); return [...document.querySelectorAll('.wp-act:not(.wp-quad-change)')].map((b) => `${b.textContent}:${b.disabled}`).join(); })()");
    check('a map only this computer has cannot be hosted, and says why', own === 'none' || own === 'Only on this computer:true', own);
    await page.evaluate(`(() => {
      const c = [...document.querySelectorAll('.wp-card')].find((b) => /Bardwell/.test(b.getAttribute('aria-label') || ''));
      c.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      c.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      return 1;
    })()`);
    const named = await sheetIs(page, 'host').then(() => page.evaluate("document.querySelector('#tg .kicker').textContent"), () => '');
    check('a double click hosts that map: the room sheet names it', /Bardwell/.test(named), named);
    await wait(300);
    await shot('host-sheet');
    await pressKey(page, 'cancel');
    await page.until(`${T} && window.__together().sheet === ''`, 5000);
    check('Back to the maps is the maps, still hosting', await page.evaluate("Boolean(document.querySelector('.room-picker.is-hosting'))"));
    await page.tap('Escape');
    const back = await page.until("window.__ui.screen === 'title' && window.__ui.onGate() && window.__ui.gatePageNow() === 'together'", 8000).then(() => true, () => false);
    check('and Escape from the maps is the multiplayer page again', back, await page.evaluate("`${window.__ui.screen} ${window.__ui.gatePageNow()}`"));
    await page.until("document.querySelector('.gate-card-mp-pilot .gp-portrait canvas')", 8000).catch(() => {});
    check('where Your pilot shows the pilot they just met', await page.evaluate("Boolean(document.querySelector('.gate-card-mp-pilot .gp-portrait canvas')) && !document.querySelector('.gate-card-mp-pilot .gp-stranger')"));
    await wait(600);
    await shot('multiplayer-met');

    /* Your pilot: the look editor, and a colour in its own tab. */
    await page.evaluate("(() => { window.__ui.act('mp-pilot'); return 1; })()");
    await sheetIs(page, 'editor');
    await pressKey(page, 'tab-Eyes');
    await pressKey(page, 'eyeColour-2');
    check('Your pilot opens the look editor, with the eye colours under the eyes', await page.evaluate("JSON.parse(localStorage.getItem('webfpv.together.v1')).avatar.eyeColour === 2"));
    await wait(300);
    await shot('editor-eyes');
    await pressKey(page, 'tab-Quad');
    await wait(200);
    await shot('editor-quad');
    await pressKey(page, 'done');
    await page.until(`${T} && window.__together().sheet === ''`, 5000);

    /* Find a room: the Rooms shelf. */
    await page.evaluate("(() => { window.__ui.act('mp-find'); return 1; })()");
    check('Find a room opens the Rooms shelf', await sheetIs(page, 'lobby').then(() => true, () => false));
    await pressKey(page, 'back');
    await page.until(`${T} && window.__together().sheet === ''`, 5000);

    /* Join with a code: a wrong one is marked, the right one joins. */
    const room = await hostRoom(hostBot, {
      name: 'Cover story', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
    });
    await page.evaluate("(() => { window.__ui.act('mp-code'); return 1; })()");
    await sheetIs(page, 'code');
    await wait(300);
    await shot('code');
    await page.evaluate("(() => { const i = document.querySelector('#tg-code-only'); i.value = 'AB'; i.dispatchEvent(new Event('input')); return 1; })()");
    await pressKey(page, 'code-go');
    check('a code that is not six letters is marked', await page.evaluate("document.querySelector('#tg-code-only').classList.contains('bad')"));
    await page.evaluate(`(() => { const i = document.querySelector('#tg-code-only'); i.value = ${JSON.stringify(room.code)}; i.dispatchEvent(new Event('input')); return 1; })()`);
    await pressKey(page, 'code-go');
    const joined = await page.until(`${T} && window.__together().inRoom`, 20000).then(() => true, () => false);
    check('and the room\'s code joins it', joined, JSON.stringify(await state(page)));
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    hostBot.s.leave();
    await page.close();
  }
}

async function sceneTeach() {
  console.log('\nteach: what a first-timer is told');
  const hostBot = bot('Tutor Hawk', 151);
  const room = await hostRoom(hostBot, {
    name: 'First lesson', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50, listed: true,
  });
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`;
  let page = await open(at, seedFor({ met: true, name: 'New Pilot', taught: false }));
  let shot = shooter(page, 'teach');
  try {
    await page.until("window.__ui.screen === 'title'", 20000);
    const rows = await page.evaluate('window.__ui.items().map((r) => r.label)');
    check('the title has Fly together, under Fly', rows[0] === 'Fly' && rows[1] === 'Fly together', rows.join(' | '));
    await page.tap('ArrowDown');
    await wait(400);
    await shot('title-row');
    await page.tap('Enter');
    await sheetIs(page, 'lobby');
    const way = await page.evaluate("document.querySelector('#tg [data-k=\"way-freestyle\"]').getAttribute('aria-selected')");
    check('which opens the Rooms shelf on the pilot\'s own kind of room', way === 'true', way);
    await page.until(SEES('First lesson'), 10000);
    check('a shelf with a room on it still has Host a room', await page.evaluate(SEES('Host a room')));
    await wait(300);
    await shot('shelf-host');
    await pressKey(page, 'host-pick');
    const picked = await page.until("window.__ui.screen === 'freestyle'", 8000).then(() => true, () => false);
    await page.until(SEES('Pick the map for your room', '.host-band'), 8000).catch(() => {});
    check('Host a room goes to the maps, and says what is next', picked && (await state(page)).sheet === '' && await page.evaluate(SEES('Pick the map for your room', '.host-band')),
      `${await page.evaluate('window.__ui.screen')} ${await page.evaluate("document.querySelector('.host-band') ? document.querySelector('.host-band').textContent : 'no band'")}`);
    check('and the map\'s one button is Host a room here', await page.evaluate("(document.querySelector('.wp-act.is-primary') || {}).textContent === 'Host a room here'"));

    /* The first room: its controls, once, then the flight. */
    await joinByCode(page, room.code);
    await sheetIs(page, 'inroom', 15000);
    const card = await page.evaluate("document.querySelector('#tg .teach').textContent");
    check('the first room shows its controls before the flight', ['Say a line', 'Wave', 'See who is here', 'Talk', 'Invite friends'].every((w) => card.includes(w))
      && ['Tab', 'Enter', 'Q', '7'].every((k) => card.includes(k)), card);
    check('in the keys this pilot has', !card.includes('Tap the room card'), card);
    await wait(300);
    await shot('in-a-room');
    await pressKey(page, 'taught');
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 20000);
    const hello = await page.until(SEES('Welcome to First lesson', '#tg .tg-banner'), 5000).then(() => true, () => false);
    check('Got it flies, and the welcome follows', hello && (await state(page)).sheet === '');
    check('and the card is kept as seen', await page.evaluate("JSON.parse(localStorage.getItem('webfpv.together.v1')).taught === true"));

    /* The room's card is a door: a real click on it, where a pilot's
     * pointer lands, opens the room's page and pauses the flight. */
    await page.until("!document.querySelector('#tg .roomchip').hidden", 5000);
    /* The card moves under the shell's line while that shows and back up
     * when it goes, so it is clicked where it has come to rest. */
    const where = `(() => {
      const r = document.querySelector('#tg .roomchip').getBoundingClientRect();
      const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
      const hit = document.elementFromPoint(x, y);
      return { x, y, top: Boolean(hit && hit.closest('#tg .roomchip')) };
    })()`;
    let spot = await page.evaluate(where);
    for (let i = 0; i < 20; i += 1) {
      await wait(300);
      const again = await page.evaluate(where);
      if (again.x === spot.x && again.y === spot.y) break;
      spot = again;
    }
    check('nothing sits over the room card', spot.top, JSON.stringify(spot));
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await page.cdp.send('Input.dispatchMouseEvent', { type, x: spot.x, y: spot.y, button: 'left', clickCount: 1 }, page.sessionId);
    }
    const opened = await sheetIs(page, 'room', 5000).then(() => true, () => false);
    check('a click on the room card opens the room\'s page, the flight paused', opened && await page.evaluate("window.__ui.screen === 'paused'"),
      `${(await state(page)).sheet} ${await page.evaluate('window.__ui.screen')}`);
    await wait(300);
    await shot('chip-opens-room');
    await pressKey(page, 'back');
    const flyingAgain = await page.until("window.__ui.screen === 'flight'", 5000).then(() => true, () => false);
    check('and Back is the flight again', flyingAgain, await page.evaluate('window.__ui.screen'));

    /* Once is once: the next room goes straight to the flight, and a pad
     * in the hands gets the pad's way to say hi. */
    await leaveRoom(page);
    await page.evaluate(PAD_ON);
    await wait(400);
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until(SEES('Welcome to First lesson', '#tg .tg-banner'), 8000).catch(() => {});
    check('the second room shows no card', (await state(page)).sheet === '', JSON.stringify(await state(page)));
    const padHi = await page.evaluate("document.querySelector('#tg .tg-banner') ? document.querySelector('#tg .tg-banner').textContent : ''");
    check('and with a pad, hello says the pad\'s way to talk', /pause, then Room, then Talk/.test(padHi) && !/1 to 6/.test(padHi), padHi);
    await page.evaluate(PAD_OFF);
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    await page.close();
  }

  /* A phone: the card names a tap, not a key. Touch emulation gives the
   * points and the thumb sticks; the coarse pointer is a phone's. */
  const coarse = `(() => { const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } } : mm(q)); })();`;
  page = await open(at, `${seedFor({ met: true, name: 'Phone Pilot', taught: false })}\n${coarse}`, { touch: true });
  shot = shooter(page, 'teach');
  try {
    await joinByCode(page, room.code);
    await sheetIs(page, 'inroom', 15000);
    const card = await page.evaluate("document.querySelector('#tg .teach').textContent");
    check('on a phone the card says tap the room card, and names no keys', card.includes('Tap the room card') && !card.includes('Tab') && !card.includes('Enter'), card);
    await wait(300);
    await shot('in-a-room-touch');
    await pressKey(page, 'taught');
    await page.until(SEES('Welcome to First lesson', '#tg .tg-banner'), 20000).catch(() => {});
    const hi = await page.evaluate("document.querySelector('#tg .tg-banner') ? document.querySelector('#tg .tg-banner').textContent : ''");
    check('and hello says to tap the room card', /tap the room card/.test(hi), hi);
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    hostBot.s.leave();
    await page.close();
  }
}

/*
 * Two pilots in Node flying circles near the page's quad, whose pose c is:
 * Kite 14 m ahead of it at 7 m/s, two metres up; Moss a wider, slower
 * circle 40 m off to the side. Both bank into the turn and face along it,
 * as a quad flying a circle does. `on` stops and starts each.
 */
function circling(c, kite, moss) {
  const t0 = performance.now();
  const posed = (b, cx, cy, cz, r, w, phase, t) => {
    const a = phase + w * t;
    const px = cx + Math.cos(a) * r;
    const pz = cz + Math.sin(a) * r;
    /* The nose, Three's -z, yawed to face along the circle, then rolled
     * about it into the turn. */
    const hy = (w > 0 ? Math.PI - a : -a) / 2;
    const hb = (0.4 * Math.sign(w)) / 2;
    b.s.uplink(px, cy, pz,
      Math.sin(hy) * Math.sin(hb), Math.sin(hy) * Math.cos(hb), Math.cos(hy) * Math.sin(hb), Math.cos(hy) * Math.cos(hb),
      true, 0);
  };
  const kc = { x: c.px + c.fx * 14, y: c.py + 2, z: c.pz + c.fz * 14 };
  const mc = { x: c.px + c.fz * 40, y: c.py + 3, z: c.pz - c.fx * 40 };
  const on = { kite: true, moss: true };
  const timer = setInterval(() => {
    const t = (performance.now() - t0) / 1000;
    if (on.kite && kite.s.inRoom) posed(kite, kc.x, kc.y, kc.z, 6, 7 / 6, 0, t);
    if (on.moss && moss.s.inRoom) posed(moss, mc.x, mc.y, mc.z, 10, -5 / 10, 1, t);
  }, 1000 / 30);
  return { on, stop: () => clearInterval(timer) };
}

/* Whether the watching bar is over the quad watched, with a quad's width
 * of margin: '' when it is clear. */
async function barOverQuad(page) {
  return page.evaluate(`(() => {
    const w = window.__watch();
    const r = document.querySelector('#tg .watchbar').getBoundingClientRect();
    if (!w.onScreen) return 'no quad on screen';
    const [x, y] = w.onScreen;
    const m = 30;
    return x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m
      ? 'the quad at ' + x.toFixed(0) + ',' + y.toFixed(0) + ' is under the bar ' + r.left.toFixed(0) + '-' + r.right.toFixed(0) + ' x ' + r.top.toFixed(0) + '-' + r.bottom.toFixed(0) : '';
  })()`);
}

/* Whether a watching camera w (window.__watch()) rides behind and above
 * the quad it watches, looking at it. */
function behindOf(w) {
  if (!w.target) return { ok: false };
  const d = [w.target[0] - w.cam[0], w.target[1] - w.cam[1], w.target[2] - w.cam[2]];
  const dist = Math.hypot(...d);
  const along = (d[0] * w.look[0] + d[1] * w.look[1] + d[2] * w.look[2]) / dist;
  return { ok: dist > 0.8 && dist < 2.2 && along > 0.85 && w.cam[1] > w.target[1], dist: dist.toFixed(2), along: along.toFixed(3) };
}

/*
 * A tap on the element where it is on screen, as a thumb makes it: the
 * point's own touch, so an element under something else is not tapped.
 */
async function tapAt(page, sel) {
  const at = await page.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  if (!at) throw new Error(`no ${sel} to tap`);
  await page.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] }, page.sessionId);
  await page.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, page.sessionId);
  await wait(200);
}

/*
 * Watching at its edges, the bug sweep of 2026-10-27. The board lost and
 * rebuilt under a page that is watching, with the pilot watched the last
 * one back, so every number in the room changes hands: the camera waits
 * for that pilot and never follows whoever has their old number, and a
 * mute stays on the pilot it was meant for. A sheet opened while the
 * camera flies home, and a pilot watched who leaves while a sheet is up:
 * the flight never resumes behind a sheet. A racer watching from the pit
 * when the countdown starts is put home on the grid. Kicked on the
 * way home: the card that says why, over a flight that waits. And a phone,
 * where the bar is pressed with a thumb.
 */
async function sceneWatchEdges() {
  console.log('\nwatchedge: watching through a deploy, under sheets, into a race, kicked, on a phone');
  const kite = bot('Kite Runner', 211);
  const moss = bot('Moss Comet', 223);
  const room = await hostRoom(kite, {
    name: 'Spotters', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  await joinRoom(moss, room.code, room.invite || '');
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`;
  let page = await open(at, seedFor({ met: true, name: 'Edge Pilot' }));
  let shot = shooter(page, 'watchedge');
  let fly = null;
  const W = 'window.__watch()';
  const watchNow = () => page.evaluate(W);
  const flyingAgain = () => page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 5000).then(() => true, () => false);
  const riding = () => page.until(`${W}.phase === 'riding'`, 5000).then(() => true, () => false);
  try {
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 20000);
    const c = await poseOf(kite, 'Edge Pilot');
    fly = circling(c, kite, moss);
    await page.until(`${T} && window.__together().pilots === 3`, 10000);
    const kiteWas = kite.s.you;
    const mossWas = moss.s.you;

    /* Moss muted, Kite watched, from their rows. */
    await page.evaluate("(() => { document.querySelector('#tg .roomchip').click(); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, `pilot-${mossWas}`);
    await pressKey(page, `mute-${mossWas}`);
    await pressKey(page, `pilot-${kiteWas}`);
    await pressKey(page, `watch-${kiteWas}`);
    check('watching Kite, Moss muted', (await state(page)).watching === kiteWas && (await state(page)).muted.join() === String(mossWas),
      JSON.stringify((await state(page)).muted));
    await riding();

    /* THE BOARD LOST AND BACK, Kite the last one in. */
    await killBoard();
    await until(() => kite.s.link.state === 'retrying', 5000);
    kite.s.link.clearRetry();
    await page.until(`${T} && ['retrying', 'connecting'].includes(window.__together().link)`, 5000);
    await page.until(SEES('Getting back in', '#tg .watchbar'), 3000).catch(() => {});
    check('while the board is gone the bar says so, and the camera holds behind the quad', await page.evaluate(SEES('Getting back in', '#tg .watchbar'))
      && (await watchNow()).phase === 'riding', await page.evaluate("document.querySelector('#tg .watchbar').textContent"));
    await freshBoard();
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await until(() => moss.s.inRoom, 10000);
    await wait(600);
    const waiting = await state(page);
    const waitingCam = await watchNow();
    check('back in without Kite: the camera waits for Kite, following nobody else meanwhile', waiting.watching === -1 && waitingCam.id === -1
      && waitingCam.phase === 'riding' && await page.evaluate(SEES('Kite Runner', '#tg .watchbar')) && await page.evaluate(SEES('Getting back in', '#tg .watchbar')),
    JSON.stringify({ watching: waiting.watching, cam: waitingCam.id, phase: waitingCam.phase }));
    const said = await toastText(page);
    check('and says nobody left', !/ left\./.test(said), said);
    check(`the mute is on Moss under Moss's new number (${mossWas} then ${moss.s.you}), and nobody else`, waiting.muted.join() === String(moss.s.you),
      `${JSON.stringify(waiting.muted)} moss ${moss.s.you} page ${waiting.you}`);
    await shot('waiting-for-kite');
    kite.s.link.open({ t: 'resume', ticket: kite.s.link.ticket });
    await until(() => kite.s.inRoom, 10000);
    const found = await page.until(`${T} && window.__together().watching === ${kite.s.you}`, 6000).then(() => true, () => false);
    check(`Kite back under number ${kite.s.you} (was ${kiteWas}): the camera follows Kite again`, found && (await watchNow()).id === kite.s.you,
      JSON.stringify(await state(page).then((st) => st.watching)));
    await wait(1200);
    const b = behindOf(await watchNow());
    check(`and rides behind Kite (${b.dist} m)`, b.ok, JSON.stringify(b));
    await shot('kite-again');

    /* A SHEET ON THE WAY HOME: a tap on the room card while the camera
     * flies back. */
    await tapLoose(page, 'KeyV');
    check('V starts home', (await watchNow()).phase === 'leaving');
    await page.evaluate("(() => { document.querySelector('#tg .roomchip').click(); return 1; })()");
    await sheetIs(page, 'room');
    const under = await page.evaluate(`({ phase: ${W}.phase, classOn: ${W}.classOn, mode: window.__mode, screen: window.__ui.screen })`);
    check('a sheet opened on the way home puts the camera back at once, the flight paused under it', under.phase === '' && !under.classOn
      && under.mode === 'paused' && under.screen === 'paused', JSON.stringify(under));
    await wait(2600);
    check('and the flight is still paused when the camera would have landed', await page.evaluate("window.__mode === 'paused' && window.__together().sheet === 'room'"));
    await page.tap('Escape');
    check('closing the sheet flies on', await flyingAgain());

    /* A PILOT WATCHED WHO LEAVES WHILE A SHEET IS UP, nobody else in the
     * air: home at once under the sheet, and the sheet gives the flight
     * back. */
    moss.s.away(true);
    fly.on.moss = false;
    await wait(300);
    await tapLoose(page, 'KeyV');
    check('V watches the one pilot flying', (await state(page)).watching === kite.s.you);
    await riding();
    await tapLoose(page, 'Enter');
    await sheetIs(page, 'scene');
    fly.on.kite = false;
    kite.s.leave();
    await page.until(`${T} && window.__together().watching === 0`, 5000).catch(() => {});
    const gone = await page.evaluate(`({ phase: ${W}.phase, mode: window.__mode, sheet: window.__together().sheet })`);
    check('the pilot watched leaving under a sheet puts the camera home at once, the flight paused under the sheet', gone.phase === '' && gone.mode === 'paused'
      && gone.sheet === 'scene', JSON.stringify(gone));
    await wait(2600);
    check('still paused a while later', await page.evaluate("window.__mode === 'paused'"));
    await page.tap('Escape');
    check('closing it flies on', await flyingAgain());
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (fly) fly.stop();
    kite.s.leave();
    moss.s.leave();
    await page.close();
  }

  /* A RACE: the page readied in the pit, watching the one pilot not yet
   * ready; that pilot readies, the countdown starts, and the page is home
   * on the grid. */
  const boss = bot('Pit Boss', 83);
  const ghost = bot('Gate Ghost', 97);
  const race = await hostRoom(boss, {
    name: 'Spotter race', way: '5inch', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  await joinRoom(ghost, race.code, boss.s.invite);
  const raceAt = new URL(roomUrl('http://127.0.0.1/index.html', race, { invite: boss.s.invite }));
  raceAt.searchParams.set('board', boardOrigin);
  page = await open(`${raceAt.pathname}${raceAt.search}${raceAt.hash}`, seedFor({ met: true, name: 'Race Watcher' }));
  shot = shooter(page, 'watchedge');
  try {
    await sheetIs(page, 'join');
    await pressKey(page, 'join');
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 20000);
    const c = await poseOf(boss, 'Race Watcher');
    fly = circling(c, boss, ghost);
    await page.until(`${T} && window.__together().pilots === 3`, 10000);
    boss.s.link.raceSend({ t: 'laps', n: 2 });
    boss.s.link.raceSend({ t: 'ready', on: true });
    await wait(300);
    await tapLoose(page, 'KeyG');
    await page.until(`${T} && window.__together().race === 'pit'`, 3000).catch(() => {});
    await page.evaluate("(() => { document.querySelector('#tg .roomchip').click(); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, `pilot-${ghost.s.you}`);
    await pressKey(page, `watch-${ghost.s.you}`);
    check('readied in the pit, the page watches the pilot not yet ready', (await state(page)).watching === ghost.s.you);
    await riding();
    ghost.s.link.raceSend({ t: 'ready', on: true });
    const counted = await page.until(`${T} && window.__together().race === 'count'`, 8000).then(() => true, () => false);
    await page.until(`${T} && window.__together().watching === 0`, 3000).catch(() => {});
    const homeFor = await toastText(page);
    check('the countdown puts the racer home on the grid', counted && (await state(page)).watching === 0 && !(await watchNow()).classOn
      && homeFor.includes('On the grid'), homeFor);
    await shot('race-home');
    const raced = await page.until(`${T} && window.__together().race === 'live'`, 12000).then(() => true, () => false);
    check('and the page flies the race from the grid', raced && await page.evaluate("window.__mode === 'flight' && window.__ui.screen === 'flight' && !window.__watch().classOn"),
      await page.evaluate('window.__mode'));
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (fly) fly.stop();
    boss.s.leave();
    ghost.s.leave();
    await page.close();
  }

  /* KICKED ON THE WAY HOME, and a phone. */
  const keeper = bot('Kite Runner', 211);
  const other = bot('Moss Comet', 223);
  const third = await hostRoom(keeper, {
    name: 'Thumbs', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  await joinRoom(other, third.code, third.invite || '');
  const coarse = `(() => { const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } } : mm(q)); })();`;
  page = await open(at, `${seedFor({ met: true, name: 'Thumb Pilot' })}\n${coarse}`, { touch: true, width: 844, height: 390 });
  shot = shooter(page, 'watchedge');
  try {
    await joinByCode(page, third.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 20000);
    const c = await poseOf(keeper, 'Thumb Pilot');
    fly = circling(c, keeper, other);
    await page.until(`${T} && window.__together().pilots === 3`, 10000);
    await tapAt(page, '#tg .roomchip');
    await sheetIs(page, 'room');
    await wait(300);
    await shot('phone-room-page');
    await tapAt(page, '#tg [data-k="watch"]');
    check('on a phone, a thumb on Watch a pilot watches', (await state(page)).watching !== 0, JSON.stringify((await state(page)).watching));
    await riding();
    await wait(400);
    await shot('phone-riding');
    const layout = await page.evaluate(`(() => {
      const r = document.querySelector('#tg .watchbar').getBoundingClientRect();
      const sticks = document.querySelector('.touch-fly');
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: innerWidth, h: innerHeight,
        sticks: Boolean(sticks && !sticks.hidden && getComputedStyle(sticks).visibility !== 'hidden' && getComputedStyle(sticks).display !== 'none'),
        hint: (document.querySelector('#tg .watchbar .whint') || {}).textContent || '' };
    })()`);
    check('the bar fits the phone\'s screen, and names no keys', layout.left >= 0 && layout.right <= layout.w && layout.top >= 0 && layout.bottom <= layout.h && !layout.hint,
      JSON.stringify(layout));
    check('and the thumb sticks are put away', !layout.sticks, JSON.stringify(layout));
    const barOn = await overlaps(page, '#tg .watchbar', ['.music-dock', '.bug-chip', '.banner', '#tg .roomchip']);
    check('the bar covers nothing that stays on screen', !barOn, barOn);
    const overQuad = await barOverQuad(page);
    check('nor the quad watched', !overQuad, overQuad);
    const was = (await state(page)).watching;
    await tapAt(page, '#tg [data-k="watch-next"]');
    check('a thumb on ▶ goes to the other pilot', (await state(page)).watching !== was && (await state(page)).watching !== 0);
    await riding();
    await tapAt(page, '#tg [data-k="watch-stop"]');
    check('and on Back to my quad goes home', (await watchNow()).phase === 'leaving');
    check('and flies on', await flyingAgain());

    /* Kicked while the camera flies home. */
    await tapAt(page, '#tg .roomchip');
    await sheetIs(page, 'room');
    await tapAt(page, '#tg [data-k="watch"]');
    await riding();
    await tapAt(page, '#tg [data-k="watch-stop"]');
    const pageId = (await state(page)).you;
    keeper.s.link.hostAction('kick', pageId);
    await page.until(`${T} && !window.__together().inRoom`, 5000).catch(() => {});
    await wait(2800);
    const kicked = await page.evaluate(`({ phase: ${W}.phase, mode: window.__mode, sheet: window.__together().sheet, classOn: ${W}.classOn })`);
    check('kicked on the way home: the card that says why, over a flight that waits for it', kicked.mode === 'paused' && kicked.sheet !== '' && kicked.phase === ''
      && !kicked.classOn, JSON.stringify(kicked));
    await shot('phone-kicked');
    await page.tap('Escape');
    check('and closing the card flies on, solo', await flyingAgain());
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (fly) fly.stop();
    keeper.s.leave();
    other.s.leave();
    await page.close();
  }
}

/*
 * Watching another pilot. Two pilots in Node fly circles near the page, one
 * close and one across the field; the page is shown that they can be
 * watched, rides behind each in turn, follows one round its circle, is
 * moved on when one stops flying and when one leaves, and goes home into
 * its own goggles with its flight carrying on, by V, by the bar's button,
 * by Escape and by a pad.
 */
/*
 * The host moves the room by vote, the owner's ask of 27 October 2026.
 * First the page is a pilot asked: the banner, N to stay, the host and a
 * pilot who said go leaving, and the room left to the page as its host.
 * Then the page is that host: Change map on the room's page, the picker
 * saying what it is for, Move the room here, the tally while a pilot
 * answers, and everybody going, so the page reloads onto the new map and
 * comes back into the same room by its code.
 */
async function sceneVote() {
  console.log('\nvote: moving the room to another map');
  const kite = bot('Kite Runner', 311);
  const moss = bot('Moss Comet', 313);
  const room = await hostRoom(kite, {
    name: 'Movers', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  await joinRoom(moss, room.code, kite.s.invite);
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`;
  const page = await open(at, seedFor({ met: true, name: 'Vote Pilot' }));
  const shot = shooter(page, 'vote');
  const fern = bot('Fern Glider', 317);
  try {
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 20000);
    await page.until(`${T} && window.__together().pilots === 3`, 10000);
    await wait(5000);

    kite.s.link.mapVote('city', 'The town', 50);
    const asked = await page.until(SEES('Kite Runner is taking the room there', '#tg .tg-vote'), 10000).then(() => true, () => false);
    const words = await page.evaluate("(document.querySelector('#tg .tg-vote') || {}).textContent || ''");
    check('a pilot is asked across the middle of the screen, with the host and the map named, and the keys', asked && words.includes('The town') && words.includes('Press Y to follow, N to stay'), words);
    check('the question is lettered, Follow and the host', await page.evaluate("Boolean(document.querySelector('#tg .tg-vote canvas.lettered'))"));
    check('it has Follow and Stay for a mouse', await page.evaluate("Boolean(document.querySelector('#tg .tg-vote [data-k=\"vote-go\"]') && document.querySelector('#tg .tg-vote [data-k=\"vote-stay\"]'))"));
    check('and the flight carries on under it', await page.evaluate("window.__ui.screen === 'flight'"));
    await settled(page, '#tg .tg-vote .vsheet');
    const mid = await page.evaluate(`(() => { const r = document.querySelector('#tg .tg-vote .vsheet').getBoundingClientRect();
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      return Math.abs(cx - innerWidth / 2) < innerWidth * 0.1 && Math.abs(cy - innerHeight / 2) < innerHeight * 0.15; })()`);
    check('the panel sits in the middle of the screen', mid);
    const splashOn = await overlaps(page, '#tg .tg-vote .vsheet', CLEAR_OF);
    check('the panel covers none of the shell\'s instruments', !splashOn, splashOn);
    await shot('asked');
    await tapLoose(page, 'KeyN');
    check('N says stay', await page.until(SEES('You are staying here', '#tg .tg-banner'), 5000).then(() => true, () => false));
    check('and the panel goes', await page.evaluate("document.querySelector('#tg .tg-vote').hidden"));
    check('and the room hears it', await until(() => kite.s.link.vote && kite.s.link.vote.stay.includes(kite.s.link.pilots.size && [...kite.s.link.pilots.values()].find((p) => p.handle === 'Vote Pilot').id), 5000));
    moss.s.link.answerVote(true);
    check('everybody has answered, so the host and the one who said go are sent on', await until(() => kite.s.link.moved && moss.s.link.moved, 5000));
    const told = await page.until(SEES('2 pilots went to The town', '#tg'), 5000).then(() => true, () => false);
    check('the page is told how many went', told);
    check('and that it is the host now', await page.until(SEES("You're the host now", '#tg .tg-banner'), 5000).then(() => true, () => false));
    check('it stays in the room, its host, alone', await page.until(`${T} && window.__together().inRoom && window.__together().host === window.__together().you && window.__together().pilots === 1`, 10000).then(() => true, () => false));
    await shot('stayed');
    check('still on Bardwell\'s house', (await state(page)).map === 'bardwell');
    /* The board takes no new vote for ten seconds after the last. */
    await wait(10000);

    /* Now the page is the host: a pilot comes in, and the page moves the room. */
    await joinRoom(fern, room.code, '');
    await page.until(`${T} && window.__together().pilots === 2`, 10000);
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    check('the host\'s room page has Change map', await page.evaluate(SEES('Change map', '#tg .tg-menu')));
    await shot('room-page');
    await pressKey(page, 'move');
    const hosting = await page.until("document.querySelector('.room-picker.is-hosting')", 15000).then(() => true, () => false);
    check('Change map opens the maps, saying what it is for', hosting && await page.evaluate("(document.querySelector('.host-band') || {}).textContent.includes('Pick the room\\'s next map')"));
    await page.until("document.querySelector('.wp-card')", 10000);
    await page.evaluate("(() => { window.__ui.picker.select('map:city'); return 1; })()");
    await wait(300);
    check('beside Copy link the map\'s one button is Move the room here', await page.evaluate("[...document.querySelectorAll('.wp-act:not(.wp-quad-change)')].map((b) => b.textContent).filter((t) => t !== 'Copy link').join() === 'Move the room here'"),
      await page.evaluate("[...document.querySelectorAll('.wp-act:not(.wp-quad-change)')].map((b) => b.textContent).join()"));
    await shot('picker');
    await page.evaluate("(() => { [...document.querySelectorAll('.wp-act:not(.wp-quad-change)')].find((b) => b.textContent === 'Move the room here').click(); return 1; })()");
    check('the vote is asked and the picker gives way to the flight', await page.until(`${T} && window.__together().vote && window.__ui.screen === 'flight'`, 10000).then(() => true, () => false));
    check('the pilot in the room hears it', await until(() => fern.s.link.vote && fern.s.link.vote.mapName === 'The town', 5000));
    check('the host sees the tally', await page.until(SEES('Moving the room to The town', '#tg .tg-banner'), 5000).then(() => true, () => false));
    /* The flight's line fades back in under it: the banner moves down
     * out of its way once it is there. */
    await wait(1500);
    await settled(page, '#tg .tg-banner');
    const tallyOn = await overlaps(page, '#tg .tg-banner', CLEAR_OF);
    check('the tally covers none of the shell\'s instruments', !tallyOn, tallyOn);
    await shot('tally');
    const code = room.code;
    fern.s.link.answerVote(true);
    /* The address already names the room before the move, so what is
     * waited for is the town itself, on the page after its reload. */
    check('everybody going moves the whole room: the page loads the town', await page.until(`window.__map && window.__map().ready && location.search.includes('map=city') && ${T} && window.__together().map === 'city'`, 60000).then(() => true, () => false));
    check('and comes back into the same room, as its host', await page.until(`${T} && window.__together().inRoom && window.__together().code === ${JSON.stringify(code)} && window.__together().host === window.__together().you`, 60000).then(() => true, () => false));
    check('on the town', (await state(page)).map === 'city');
    await joinRoom(fern, code, fern.s.link.moved ? fern.s.link.moved.invite : '');
    check('the pilot who went comes in too', await page.until(`${T} && window.__together().pilots === 2`, 10000).then(() => true, () => false));
    await page.until("window.__mode === 'flight'", 30000).catch(() => {});
    await wait(500);
    await shot('moved');
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    for (const b of [kite, moss, fern]) b.s.leave();
    await page.close();
  }
}

/*
 * The host swapping quads, the owner's ask of 2026-10-28: everybody in the
 * room is moved onto the host's new quad with a splash across the middle
 * of the screen that says so. First the page is a pilot and a host in Node
 * swaps; then the page is the host and swaps from the room's page, and the
 * pilot in Node hears it. Nick's house is built at three and a half times
 * life size for the whoop, so the swap moves the world scale too.
 */
async function sceneSwap() {
  console.log('\nswap: the host swapping the room\'s quad');
  const kite = bot('Kite Runner', 331);
  const moss = bot('Moss Comet', 337);
  const room = await hostRoom(kite, {
    name: 'Swappers', way: 'freestyle', map: 'house', mapName: "Nick Burns' house", scale: 100,
  });
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=house&craft=whoop65`;
  const page = await open(at, seedFor({ met: true, name: 'Swap Pilot', map: 'house', airframe: 'whoop65' }));
  const shot = shooter(page, 'swap');
  const scaleNow = () => page.evaluate("import('/src/render/frame.js').then((f) => f.WORLD_SCALE)");
  const quadNow = () => page.evaluate('window.__ui.settings.airframe');
  let hover = null;
  try {
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 20000);
    check('a whoop room on Nick\'s house is flown on the whoop, at the house\'s own scale', await quadNow() === 'whoop65' && await scaleNow() === 1, `${await quadNow()} ${await scaleNow()}`);
    const youId = (await state(page)).you;
    await wait(1500);

    kite.s.link.settings({ scale: 50 });
    const splashed = await page.until(SEES('Kite Runner swapped quads', '#tg .tg-swap'), 10000).then(() => true, () => false);
    const words = await page.evaluate("(document.querySelector('#tg .tg-swap') || {}).textContent || ''");
    check('the host swapping to the five inch splashes across the middle of the screen, naming the host and the quad', splashed && words.includes('five inch'), words);
    check('the splash is lettered', await page.evaluate("Boolean(document.querySelector('#tg .tg-swap canvas.lettered'))"));
    check('the page is on the five inch now', await page.until("window.__ui.settings.airframe === '5inch'", 5000).then(() => true, () => false));
    const s5 = await scaleNow();
    check('and the house is life size to it', Math.abs(s5 - 1 / 3.5) < 1e-9, s5);
    check('and it is still flying, under the splash', await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 5000).then(() => true, () => false));
    const st = await state(page);
    check('the room says five inch, and the poses are in its unit', st.scale === 50 && st.units === 50, `${st.scale} ${st.units}`);
    check('the address carries the five inch, for a reload', await page.evaluate("location.search.includes('craft=5inch')"));
    await settled(page, '#tg .tg-swap .vsheet');
    const mid = await page.evaluate(`(() => { const r = document.querySelector('#tg .tg-swap .vsheet').getBoundingClientRect();
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      return Math.abs(cx - innerWidth / 2) < innerWidth * 0.1 && Math.abs(cy - innerHeight / 2) < innerHeight * 0.15; })()`);
    check('the splash sits in the middle of the screen', mid);
    const on = await overlaps(page, '#tg .tg-swap .vsheet', CLEAR_OF);
    check('the splash covers none of the shell\'s instruments', !on, on);
    await shot('pilot-splash');
    check('the host hears the page\'s quad again after the swap', await until(() => kite.s.remotes.has(youId), 5000));
    check('and the splash goes on its own', await page.until("document.querySelector('#tg .tg-swap').hidden", 8000).then(() => true, () => false));

    /* A pilot's Quad screen names the room's quad and who can swap it. */
    const AIRCRAFT_ROW = "(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.show('quad'); const it = window.__ui.items().find((x) => x && x.label === 'Aircraft'); return it ? { note: it.note, action: it.action } : null; })()";
    const row = await page.evaluate(AIRCRAFT_ROW);
    check('a pilot\'s Quad screen names the room\'s quad, says the host can swap it, and swaps nothing itself',
      row && row.action === 'noop' && row.note.includes('this room flies the five inch') && row.note.includes('The host can swap it for everybody'), JSON.stringify(row));
    /* The pause's Quad row (2026-11-11): the room's quad as a picture, a
     * readout for a pilot who is not the host. */
    await page.evaluate("(() => { window.__ui.show('paused'); return 1; })()");
    check('a pilot\'s pause shows the room\'s quad as a picture, and swaps nothing', await page.evaluate(`(() => {
      const it = window.__ui.items().find((i) => i.label === 'Quad');
      return Boolean(it) && it.info === true && it.action === 'noop' && (document.querySelector('.qp-mini-hover .qp-mini.is-chosen') || {}).dataset.craft === '5inch';
    })()`));
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 5000);

    /* The page is the host now, and swaps everybody back. */
    kite.s.leave();
    check('the page is the host once the host leaves', await page.until(`${T} && window.__together().host === window.__together().you`, 10000).then(() => true, () => false));
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    await page.until("window.__ui.screen === 'paused'", 5000).catch(() => {});
    await page.evaluate(`(() => { const b = document.querySelector('.qp-mini-hover .qp-mini[data-craft="whoop65"]'); if (b) b.click(); return 1; })()`);
    check('the host\'s press on the other quad on the pause asks the room\'s swap', await sheetIs(page, 'swapQuad').then(() => true, () => false), (await state(page)).sheet);
    await shot('host-pause-swap');
    await pressKey(page, 'no');
    await page.evaluate("(() => { window.__ui.show('paused'); window.__ui.act('resume'); return 1; })()");
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 5000);
    await joinRoom(moss, room.code, '');
    await page.until(`${T} && window.__together().pilots === 2`, 10000);
    /* Flying, so the page has Watch a pilot too: the host's longest list. */
    hover = hoverNear(moss);
    await wait(2000);
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-sheet'); return 1; })()");
    await sheetIs(page, 'room');
    check('the host\'s room page has Swap quads', await page.evaluate(SEES('Swap quads', '#tg .tg-menu')) && await page.evaluate(SEES('Everyone swaps', '#tg .tg-menu')));
    check('beside Watch a pilot, and every button of the page still on screen', await page.evaluate(SEES('Watch a pilot', '#tg .tg-menu')) && (await offSheet(page)) === '', await offSheet(page));
    await shot('host-room');
    await pressKey(page, 'swap-quad');
    await sheetIs(page, 'swapQuad');
    check('Swap quads asks first, with Cancel under the focus', await page.evaluate("document.activeElement && document.activeElement.dataset.k === 'no'"));
    check('every button of the card is on screen', (await offSheet(page)) === '', await offSheet(page));
    await shot('host-ask');
    await pressKey(page, 'yes');
    check('the pilot in the room hears the whoop', await until(() => moss.s.room && moss.s.room.scale === 100, 5000));
    check('the host is splashed too, as the one who swapped', await page.until(SEES('You swapped quads', '#tg .tg-swap'), 10000).then(() => true, () => false));
    check('and is back in the air with everybody, not left on the pause menu', await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 5000).then(() => true, () => false));
    check('and is on the whoop, at the house\'s own scale', await page.until("window.__ui.settings.airframe === 'whoop65'", 5000).then(() => true, () => false) && await scaleNow() === 1);
    await shot('host-splash');

    /* The host's Quad screen row opens the same card. */
    await page.until("document.querySelector('#tg .tg-swap').hidden", 8000).catch(() => {});
    const hostRow = await page.evaluate(AIRCRAFT_ROW);
    check('the host\'s Aircraft row says a swap there swaps everybody', hostRow && hostRow.action === 'room-quad' && hostRow.note.includes('swaps everybody in the room with you'), JSON.stringify(hostRow));
    await page.evaluate("(() => { const ui = window.__ui; ui.setCursor(ui.items().findIndex((x) => x && x.label === 'Aircraft')); ui.select(); return 1; })()");
    check('and pressing it opens the swap card', await sheetIs(page, 'swapQuad', 5000).then(() => true, () => false));
    await pressKey(page, 'no');
    check('and Cancel keeps the whoop', await quadNow() === 'whoop65' && (await state(page)).scale === 100);
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (hover) clearInterval(hover);
    for (const b of [kite, moss]) b.s.leave();
    await page.close();
  }
}

async function sceneWatch() {
  console.log('\nwatch: riding behind another pilot');
  const kite = bot('Kite Runner', 211);
  const moss = bot('Moss Comet', 223);
  const room = await hostRoom(kite, {
    name: 'Spotters', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  await joinRoom(moss, room.code, room.invite || '');
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`;
  const page = await open(at, seedFor({ met: true, name: 'Watch Pilot', watched: false }));
  const shot = shooter(page, 'watch');
  let fly = null;
  const W = 'window.__watch()';
  const watchNow = () => page.evaluate(W);
  const ids = {};
  try {
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 20000);
    const c = await poseOf(kite, 'Watch Pilot');
    check('the page flies in the room', Boolean(c));
    fly = circling(c, kite, moss);
    await page.until(`${T} && window.__together().pilots === 3`, 10000);
    ids.kite = kite.s.you;
    ids.moss = moss.s.you;

    /* The callout: once somebody else is flying, a few seconds into the
     * flight, with the one press for a mouse. */
    const offered = await page.until(SEES('fly', '#tg .tg-banner.offers'), 15000).then(() => true, () => false);
    const words = await page.evaluate("(document.querySelector('#tg .tg-banner') || {}).textContent || ''");
    check('the first flight with another pilot in the air says they can be watched, and how', offered && /Watch (Kite Runner|Moss Comet) fly/.test(words) && words.includes('Press V'), words);
    check('and it is kept as said, so it is said once', await page.evaluate("JSON.parse(localStorage.getItem('webfpv.together.v1')).watchTaught === true"));
    await shot('callout');
    const bannerOn = await overlaps(page, '#tg .tg-banner', CLEAR_OF);
    check('the callout covers none of the shell\'s instruments', !bannerOn, bannerOn);
    const craftBefore = (await watchNow()).craft;

    /* Its Watch button: out of the goggles and over to them. */
    await pressKey(page, 'watch-offer');
    const st = await state(page);
    check('Watch starts watching the pilot it named', st.watching === ids.kite || st.watching === ids.moss, JSON.stringify(st.watching));
    const first = st.watching;
    await wait(250);
    const early = await watchNow();
    await shot('going-early');
    await wait(450);
    await shot('going-mid');
    check('the camera is flying from the goggles to them', early.phase === 'going' && early.classOn && early.quadVisible, JSON.stringify(early));
    const hidden = await page.evaluate("(() => { const p = document.querySelector('.screen-paused'); return { menu: p ? getComputedStyle(p).visibility : 'none', osd: getComputedStyle(document.querySelector('.osd')).visibility, mode: window.__mode, screen: window.__ui.screen }; })()");
    check('the flight is paused under it, with the pause menu and the pilot\'s own instruments put away', hidden.mode === 'paused' && hidden.screen === 'paused'
      && hidden.menu === 'hidden' && hidden.osd === 'hidden', JSON.stringify(hidden));
    check('the first ride says what can be done while watching', await page.evaluate(SEES('Riding along', '#tg .tg-banner')));
    const rode = await page.until(`${W}.phase === 'riding'`, 4000).then(() => true, () => false);
    const ride = await watchNow();
    check('and lands behind their quad within the flight\'s time', rode, JSON.stringify(ride));
    const behind = behindOf;
    const b1 = behind(ride);
    check(`the camera rides behind and above the quad, looking at it (${b1.dist} m, ${b1.along})`, b1.ok, JSON.stringify(ride));
    await wait(300);
    await shot('riding');
    check('the bar says who is watched, in the pilot\'s own keys', await page.evaluate(SEES('Watching', '#tg .watchbar'))
      && await page.evaluate(SEES('V or Esc', '#tg .watchbar')) && await page.evaluate(SEES('Back to my quad', '#tg .watchbar')));
    const barOn = await overlaps(page, '#tg .watchbar', ['.music-dock', '.bug-chip', '.banner']);
    check('the bar covers none of what stays on screen', !barOn, barOn);
    const overQuad = await barOverQuad(page);
    check('nor the quad watched', !overQuad, overQuad);

    /* Following: a second later the camera has gone round with them, and
     * is still behind. */
    await wait(1200);
    const later = await watchNow();
    const moved = Math.hypot(later.cam[0] - ride.cam[0], later.cam[2] - ride.cam[2]);
    const b2 = behind(later);
    check(`it follows them round their line (${moved.toFixed(1)} m on, ${b2.dist} m behind)`, moved > 3 && b2.ok, JSON.stringify(later));
    await shot('following');
    const craftNow = (await watchNow()).craft;
    check('the pilot\'s own quad waits where it was left', Math.hypot(craftNow[0] - craftBefore[0], craftNow[1] - craftBefore[1], craftNow[2] - craftBefore[2]) < 0.05,
      `${craftBefore} -> ${craftNow}`);
    const away = await until(() => {
      const me = [...kite.s.link.pilots.values()].find((p) => p.handle === 'Watch Pilot');
      return me && me.away;
    }, 3000);
    check('the others see this pilot as in the menus, and get no poses from it', away);
    const ms = await page.evaluate('window.__watchBench(4000)');
    check(`a frame of the camera costs ${(ms * 1000).toFixed(1)} microseconds on this machine`, ms < 0.2, String(ms));

    /* The arrows: to the other pilot, across the field, and back. */
    await tapLoose(page, 'ArrowRight');
    const other = first === ids.kite ? ids.moss : ids.kite;
    check('→ flies the camera to the next pilot', (await state(page)).watching === other && (await watchNow()).phase === 'going');
    await wait(500);
    await shot('switching');
    await page.until(`${W}.phase === 'riding'`, 4000).catch(() => {});
    const b3 = behind(await watchNow());
    check('and rides behind them', b3.ok, JSON.stringify(b3));
    check('the bar counts them', await page.evaluate(SEES('of 2', '#tg .watchbar')));
    await shot('switched');
    await tapLoose(page, 'ArrowLeft');
    check('← goes back', (await state(page)).watching === first);
    await page.until(`${W}.phase === 'riding'`, 4000).catch(() => {});

    /* A pilot who stops flying: after a few seconds in the menus the camera
     * moves on to somebody who is flying. */
    const stopper = first === ids.kite ? kite : moss;
    stopper.s.away(true);
    fly.on[stopper === kite ? 'kite' : 'moss'] = false;
    const movedOn = await page.until(`${T} && window.__together().watching === ${other}`, 8000).then(() => true, () => false);
    check('a pilot watched who goes to the menus is left for one who is flying', movedOn, await toastText(page));
    stopper.s.away(false);
    fly.on[stopper === kite ? 'kite' : 'moss'] = true;
    await page.until(`${W}.phase === 'riding'`, 4000).catch(() => {});

    /* V: home into the goggles, and the flight carries on. */
    await tapLoose(page, 'KeyV');
    const leaving = await watchNow();
    check('V flies the camera home', leaving.phase === 'leaving' && (await state(page)).watching === 0, JSON.stringify(leaving));
    /* The pause menu is still under the camera, hidden, on the way: a key
     * then must not press a row nobody can see. */
    await tapLoose(page, 'ArrowDown');
    await tapLoose(page, 'Enter');
    const onWay = await page.evaluate(`({ phase: ${W}.phase, screen: window.__ui.screen, sheet: window.__together().sheet })`);
    check('a key on the way home presses nothing hidden', onWay.phase === 'leaving' && onWay.screen === 'paused' && onWay.sheet === '', JSON.stringify(onWay));
    await wait(200);
    await shot('going-home');
    const home = await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 4000).then(() => true, () => false);
    const back = await watchNow();
    const fromCraft = Math.hypot(back.cam[0] - back.craft[0], back.cam[1] - back.craft[1], back.cam[2] - back.craft[2]);
    check(`and lands in the goggles, the flight running again (${fromCraft.toFixed(2)} m from the quad)`, home && back.phase === '' && !back.classOn && !back.quadVisible
      && fromCraft < 0.4, JSON.stringify(back));
    check('with the bar gone', await page.evaluate("document.querySelector('#tg .watchbar').hidden"));
    await wait(300);
    await shot('home');

    /* The room's page: Watch a pilot, and the bar's own button home. */
    await page.evaluate("(() => { document.querySelector('#tg .roomchip').click(); return 1; })()");
    await sheetIs(page, 'room');
    check('the room\'s page has Watch a pilot, with how many are flying', await page.evaluate(SEES('Watch a pilot', '#tg')) && await page.evaluate(SEES('2 flying', '#tg')));
    await shot('room-page');
    await pressKey(page, 'watch');
    const fromPage = await state(page);
    check('which closes the page and watches, the flight staying paused', fromPage.sheet === '' && fromPage.watching !== 0
      && await page.evaluate("window.__mode === 'paused'"), JSON.stringify({ sheet: fromPage.sheet, watching: fromPage.watching }));
    await page.until(`${W}.phase === 'riding'`, 4000).catch(() => {});
    await pressKey(page, 'watch-stop');
    check('Back to my quad flies home and flies on', await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 4000).then(() => true, () => false));

    /* A pilot's own Watch, on their row, and Escape home. */
    await page.evaluate("(() => { document.querySelector('#tg .roomchip').click(); return 1; })()");
    await sheetIs(page, 'room');
    await pressKey(page, `pilot-${ids.moss}`);
    await wait(200);
    await shot('pilot-row');
    await pressKey(page, `watch-${ids.moss}`);
    check('a pilot\'s row watches that pilot', (await state(page)).watching === ids.moss);
    await page.until(`${W}.phase === 'riding'`, 5000).catch(() => {});
    await tapLoose(page, 'Escape');
    check('Escape goes home too', (await state(page)).watching === 0
      && await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 4000).then(() => true, () => false));

    /* A pilot who leaves the room: the camera moves on to who is left, and
     * home when nobody is. */
    await tapLoose(page, 'KeyV');
    await page.until(`${T} && window.__together().watching !== 0`, 3000);
    const watched = (await state(page)).watching;
    const leaver = watched === ids.kite ? kite : moss;
    const stayer = watched === ids.kite ? ids.moss : ids.kite;
    fly.on[leaver === kite ? 'kite' : 'moss'] = false;
    leaver.s.leave();
    const onTo = await page.until(`${T} && window.__together().watching === ${stayer}`, 6000).then(() => true, () => false);
    const said = await toastText(page);
    check('a pilot watched who leaves is left for who is still flying, and the toast says they left', onTo && said.includes(' left.'), said);
    await page.until(`${W}.phase === 'riding'`, 4000).catch(() => {});

    /* A pad: any button home, once the press that is held has come up. */
    await page.evaluate(PAD_ON);
    await wait(300);
    await padPress(page, 0, `${T} && window.__together().watching === 0`);
    check('a pad\'s button goes home', (await state(page)).watching === 0
      && await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 4000).then(() => true, () => false));
    await page.evaluate(PAD_OFF);
    check('and the callout never came back', await page.evaluate("document.querySelector('#tg .tg-banner.offers') === null"));
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (fly) fly.stop();
    kite.s.leave();
    moss.s.leave();
    await page.close();
  }
}

/* A key held down for ms and let go, as a pilot holds W. */
async function holdKey(page, code, ms) {
  await page.evaluate('(() => { if (document.activeElement) document.activeElement.blur(); return 1; })()');
  const info = { code, key: code.replace(/^Key/, '').toLowerCase(), windowsVirtualKeyCode: code.startsWith('Key') ? code.charCodeAt(3) : 0 };
  await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...info }, page.sessionId);
  await wait(ms);
  await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...info }, page.sessionId);
  await wait(100);
}

async function sceneOverview() {
  console.log('\noverview: the whole field from a free camera');
  const kite = bot('Kite Runner', 211);
  const moss = bot('Moss Comet', 223);
  const room = await hostRoom(kite, {
    name: 'Spotters', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50,
  });
  await joinRoom(moss, room.code, room.invite || '');
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell&craft=5inch`;
  const page = await open(at, seedFor({ met: true, name: 'Watch Pilot' }));
  const shot = shooter(page, 'overview');
  let fly = null;
  const W = 'window.__watch()';
  const watchNow = () => page.evaluate(W);
  try {
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 20000);
    const c = await poseOf(kite, 'Watch Pilot');
    fly = circling(c, kite, moss);
    await page.until(`${T} && window.__together().pilots === 3`, 10000);
    /* The trails are kept from the start: a few seconds of flying before
     * anybody opens the overview. */
    await wait(4000);
    const kept = (await watchNow()).overview.kept;
    check(`the field keeps both pilots' lines while this one flies (${kept.join(', ')} samples)`, kept.length === 2 && kept.every((n) => n > 10), JSON.stringify(kept));
    check('and draws nothing while it does', (await watchNow()).overview.steps === 0);
    const flyCalls = await page.evaluate('window.__renderStats().calls');

    await tapLoose(page, 'KeyO');
    check('O opens the overview, the flight paused under it', (await state(page)).overviewing === true && await page.evaluate("window.__mode === 'paused'"));
    const landed = await page.until(`${W}.phase === 'riding' && ${W}.overview.on`, 6000).then(() => true, () => false);
    const ov = await watchNow();
    check('the camera flies out of the goggles and up over the field', landed && ov.cam[1] > ov.craft[1] + 8, JSON.stringify({ cam: ov.cam, craft: ov.craft }));
    await wait(300);
    const drawn = await watchNow();
    check(`both trails are drawn (${drawn.overview.steps} steps, long trails by default)`, drawn.overview.steps > 20 && drawn.overview.trail === 2, JSON.stringify(drawn.overview));
    check('the first time says how the camera moves', await page.evaluate(SEES('Overview', '#tg .tg-banner')));
    check('the panels say what this is and who is flying', await page.evaluate(SEES('2 flying', '#tg .ovhud')) && await page.evaluate(SEES('Kite Runner', '#tg .ovboard'))
      && await page.evaluate(SEES('Moss Comet', '#tg .ovboard')));
    const ovCalls = await page.evaluate('window.__renderStats().calls');
    console.log(`        draw calls: ${flyCalls} flying, ${ovCalls} in the overview`);
    await shot('open');

    /* WASD and the wheel. */
    const before = (await watchNow()).cam;
    await holdKey(page, 'KeyW', 700);
    const after = (await watchNow()).cam;
    const went = Math.hypot(after[0] - before[0], after[2] - before[2]);
    check(`W slides the camera over the ground (${went.toFixed(1)} m)`, went > 3 && Math.abs(after[1] - before[1]) < 1, JSON.stringify({ before, after }));
    const h0 = (await watchNow()).cam[1];
    await page.cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: -300 }, page.sessionId);
    await wait(250);
    const h1 = (await watchNow()).cam[1];
    check(`the wheel zooms in toward the pointer (${h0.toFixed(1)} m up to ${h1.toFixed(1)} m)`, h1 < h0 - 1, `${h0} ${h1}`);
    await tapLoose(page, 'KeyR');
    await wait(200);
    await shot('whole');
    await tapLoose(page, 'KeyM');
    await wait(200);
    const top = await watchNow();
    check('M looks straight down', top.look[1] < -0.95, JSON.stringify(top.look));
    await shot('map');
    await tapLoose(page, 'KeyR');

    /* A name picked from the board, kept in view, followed. */
    const kiteId = kite.s.you;
    await pressKey(page, `ov-row-${kiteId}`);
    check('a row on the board picks that pilot, and the card says who', (await watchNow()).overview.pick === kiteId && await page.evaluate(SEES('Kite Runner', '#tg .ovcard')));
    await tapLoose(page, 'KeyK');
    await wait(900);
    const kept1 = await watchNow();
    await wait(800);
    const kept2 = await watchNow();
    const keptMoved = Math.hypot(kept2.cam[0] - kept1.cam[0], kept2.cam[2] - kept1.cam[2]);
    check(`K keeps them in view, the camera going round with them (${keptMoved.toFixed(1)} m)`, kept2.overview.keep && keptMoved > 1, JSON.stringify(kept2.overview));
    await shot('keep');
    await tapLoose(page, 'KeyT');
    check('T steps the trails', (await watchNow()).overview.trail === 3 && await page.evaluate(SEES('Trails: Whole lap', '#tg .tg-toasts')));
    await tapLoose(page, 'KeyT');
    check('and off draws none', (await watchNow()).overview.trail === 0 && (await watchNow()).overview.steps === 0);
    await tapLoose(page, 'KeyT');
    await tapLoose(page, 'KeyT');
    await tapLoose(page, 'KeyH');
    check('H puts the boards away for one strip along the foot', await page.evaluate("Boolean(document.querySelector('#tg .ovfeed')) && !document.querySelector('#tg .ovboard')"));
    await shot('clean');
    await tapLoose(page, 'KeyH');
    await tapLoose(page, 'KeyH');
    await tapLoose(page, 'Slash');
    check('? opens the keys sheet', await page.evaluate(SEES('Back to my quad', '#tg .ovkeys')));
    await shot('keys');
    await tapLoose(page, 'Escape');
    check('Esc puts the sheet away and stays in the overview', (await state(page)).overviewing && await page.evaluate("!document.querySelector('#tg .ovkeys')"));

    /* F down behind the pilot picked, and O back up. */
    await tapLoose(page, 'KeyF');
    check('F rides behind the pilot picked', (await state(page)).watching === kiteId && !(await state(page)).overviewing);
    await page.until(`${W}.phase === 'riding'`, 5000).catch(() => {});
    check('the trails are put away behind the quad', (await watchNow()).overview.steps === 0 || !(await watchNow()).overview.on);
    await shot('follow');
    check('the follow bar offers the overview', await page.evaluate("Boolean(document.querySelector('#tg [data-k=\"watch-overview\"]'))"));
    await tapLoose(page, 'KeyO');
    check('O from following lifts back to the overview, the pilot still picked', (await state(page)).overviewing && (await watchNow()).overview.pick === kiteId);
    await page.until(`${W}.phase === 'riding'`, 5000).catch(() => {});

    /* What a frame of it costs, the trails rebuilt every frame. */
    const cost = await page.evaluate(`(async () => {
      const t = [];
      let last = performance.now();
      for (let i = 0; i < 60; i += 1) {
        await new Promise((r) => requestAnimationFrame(r));
        const n = performance.now();
        t.push(n - last);
        last = n;
      }
      t.sort((a, b) => a - b);
      return t[30];
    })()`);
    console.log(`        median frame in the overview, software rasteriser: ${cost.toFixed(1)} ms`);

    /* Esc home, the flight running again. */
    await tapLoose(page, 'Escape');
    const home = await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 5000).then(() => true, () => false);
    const back = await watchNow();
    check('Esc flies home into the goggles and the flight carries on', home && !back.overview.on && !back.classOn, JSON.stringify(back.overview));
    check('with the panels gone', await page.evaluate("document.querySelector('#tg .ovhud').hidden"));
    endChecks(page);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (fly) fly.stop();
    kite.s.leave();
    moss.s.leave();
    await page.close();
  }
}

/*
 * RIBBON CUTTING IN A ROOM: a room that plays it from the moment it opens,
 * every pilot's ribbon drawn from the poses, the host's start, the board's
 * count and GO, a cut by the page sent to the board and heard back by the
 * host, and a cut by the host heard on the page.
 */
async function sceneRibbon() {
  console.log('\nribbon: ribbon cutting in a room');
  const kite = bot('Kite Runner', 341);
  const room = await hostRoom(kite, {
    name: 'Ribbons', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50, game: 'ribbon',
  });
  check('the board opens a ribbon cutting room', room.game === 'ribbon', String(room.game));
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell`;
  const page = await open(at, seedFor({ met: true, name: 'Ribbon Pilot', map: 'bardwell' }));
  const shot = shooter(page, 'ribbon');
  const G = 'window.__dogfight && window.__dogfight()';
  let hover = null;
  try {
    /* The Mini games menu's way in to a room of ribbons: the room picker,
     * titled for it. */
    const pick = await page.evaluate("(() => { window.__ui.pickRibbons({ room: true }); return window.__ui.hostPick; })()");
    check('pickRibbons with room opens the room picker for ribbon cutting', pick && pick.game === 'ribbon' && pick.way === 'freestyle', JSON.stringify(pick));
    check('titled for it', await page.until(SEES('Ribbon cutting room', '#ui'), 5000).then(() => true, () => false));
    await shot('pick');
    await page.evaluate("(() => { window.__ui.back(); return 1; })()");
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 20000);
    const youId = (await state(page)).you;
    /* The host hangs still a few metres off the page's quad, nose to -Z,
     * so its ribbon trails toward +Z. */
    const me = await poseOf(kite, 'Ribbon Pilot');
    const spot = { x: me.px + 6, y: me.py + 1.5, z: me.pz };
    hover = setInterval(() => kite.s.uplink(spot.x, spot.y, spot.z, 0, 0, 0, 1, true, 0), 1000 / 30);
    check('the page plays the room\'s ribbons', await page.until(`${G} && window.__dogfight().room === true`, 15000).then(() => true, () => false));
    const kiteSlot = () => page.evaluate(`(${G}) ? window.__dogfight().slotFor(${kite.s.you}) : -1`);
    check('the host flies a whole ribbon on the page', await page.until(`${G} && window.__dogfight().rCount[window.__dogfight().slotFor(${kite.s.you})] === 16`, 10000).then(() => true, () => false));
    /* Waited for, not read once: a pilot counts as here for 1.5 s after
     * the last frame that drew them, and the software rasteriser's first
     * frames over Bardwell's trees can take longer than that, so a single
     * read sometimes caught "needs two pilots" (2 of 4 runs). */
    await page.until(`${G} && window.__dogfight().banner.startsWith('Waiting for the host')`, 5000).catch(() => {});
    const banner = await page.evaluate(`${G}.banner`);
    check('the page is told the host starts a round', banner.startsWith('Waiting for the host'), banner);
    check('the HUD says it on screen', await page.evaluate(SEES('Waiting for the host', '#ui')));
    const drawn = await page.evaluate('window.__dogfightView().ribbons.geometry.drawRange.count');
    check('two ribbons are drawn, the page\'s and the host\'s', drawn === 2 * 15 * 6, String(drawn));
    await wait(600);
    await shot('pit');

    kite.s.link.raceSend({ t: 'rbStart' });
    check('the host\'s start counts down on the page', await page.until(`${G} && window.__dogfight().phase === 'count'`, 5000).then(() => true, () => false));
    const count = await page.evaluate(`${G}.banner`);
    check('with the seconds to GO', /^Ribbons out in [1-5]$/.test(count), count);
    await shot('count');
    check('and goes live', await page.until(`${G} && window.__dogfight().phase === 'live'`, 9000).then(() => true, () => false));
    check('cuts land once the grace is over', await page.until(`${G} && window.__dogfight().cutting`, 4000).then(() => true, () => false));

    /* The page's quad flown across the host's ribbon, two thirds down. */
    const across = await page.evaluate(`(async () => {
      const g = window.__dogfight();
      const s = g.slotFor(${kite.s.you});
      const j = s * 16 + 11;
      const x = g.rx[j], y = g.ry[j], z = g.rz[j];
      const k = g.k;
      for (let n = -8; n <= 8; n += 1) {
        window.__placeCraft(x + n * 0.25 * k, y, z);
        for (let f = 0; f < 3; f += 1) await new Promise((r) => requestAnimationFrame(r));
      }
      return { x, y, z, k };
    })()`);
    const heard = await until(() => kite.heard.some((h) => h.name === 'rbCut' && h.data.by === youId && h.data.to === kite.s.you), 5000);
    check('the page\'s cut reaches the board and the host hears it', heard, JSON.stringify(across));
    const left = await page.evaluate(`${G}.rCount[${await kiteSlot()}]`);
    check('and the host\'s ribbon is shorter on the page', left > 0 && left < 16, String(left));
    await shot('cut');

    /* The host cuts the page's ribbon off at the knot: the page is out. */
    await wait(500);
    const n = await page.evaluate(`${G}.state.n`);
    kite.s.link.raceSend({ t: 'rbCut', n, to: youId, s: 5 });
    check('the host\'s cut puts the page out', await page.until(`${G} && window.__dogfight().alive[0] === 0`, 5000).then(() => true, () => false));
    check('which the board calls the end of a two pilot round', await page.until(`${G} && window.__dogfight().over`, 5000).then(() => true, () => false));
    const title = await page.evaluate("(document.querySelector('.rb-hud h2') || {}).textContent || ''");
    check('the results name the host as the winner', title.includes('KITE RUNNER WINS'), title);
    check('and the page is told the host starts the next', await page.evaluate(SEES('The host starts the next round', '#ui')));
    await shot('results');
    await page.evaluate("(() => { const b = [...document.querySelectorAll('.rb-hud .df-btn')].find((x) => x.textContent === 'Fly on'); b.click(); return 1; })()");
    check('Fly on puts the table away, and everybody has a whole ribbon again', await page.until(`${G} && !window.__dogfight().over && window.__dogfight().rCount[0] === 16`, 3000).then(() => true, () => false));

    /* The pause rows. */
    const rows = await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return window.__ui.items().filter(Boolean).map((x) => x.label); })()");
    check('the pause menu says who starts a round', rows.includes('Ribbon cutting'), rows.join(', '));
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");

    /* The host goes, the page is host, and fills the room with bots. */
    clearInterval(hover);
    hover = null;
    kite.s.leave();
    check('the page is host once the host goes', await page.until(`${T} && window.__together().host === window.__together().you`, 10000).then(() => true, () => false));
    const botRows = await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return window.__ui.items().filter(Boolean).map((x) => x.label); })()");
    check('the host\'s pause menu has Start a ribbon round and Fill the roster', botRows.includes('Start a ribbon round') && botRows.includes('Fill the roster'), botRows.join(', '));
    await page.evaluate("(() => { window.__ui.act('room-roster'); return 1; })()");
    const rosterUp = await page.until("!!document.querySelector('#tg .botroster')", 3000).then(() => true, () => false);
    check('Fill the roster opens the roster sheet', rosterUp);
    await page.evaluate("(() => { document.querySelector('#tg .botroster [data-k=\\'add-0\\']').click(); return 1; })()");
    await wait(400);
    await page.evaluate("(() => { document.querySelector('#tg .botroster [data-k=\\'add-0\\']').click(); return 1; })()");
    const seated = await page.until(`${G} && window.__dogfight().isBot[1] === 1 && window.__dogfight().isBot[2] === 1`, 5000).then(() => true, () => false);
    check('two presses seat two bots, flown by the page', seated);
    const seatsShown = await page.evaluate("document.querySelectorAll('#tg .botroster .rseat.is-bot').length");
    check('and the roster shows them', seatsShown === 2, String(seatsShown));
    await shot('roster');
    await page.evaluate("(() => { document.querySelector('#tg .botroster [data-k=\\'done\\']').click(); return 1; })()");
    const row = await page.evaluate("(() => { const it = window.__ui.items().find((x) => x && x.label === 'Fill the roster'); return it ? it.value : ''; })()");
    check('and the row says so', row === '2 bots', row);
    /* Aces, so a bot's cut comes inside the check's minute on a software
     * rasteriser. */
    await page.evaluate("(() => { const b = window.__roomBots(); b.skill(201, 'ace'); b.skill(202, 'ace'); return 1; })()");
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    const moss = bot('Moss Comet', 343);
    await joinRoom(moss, room.code, '');
    const sees = await until(() => {
      let n = 0;
      moss.s.eachRemote((id, pose, p) => { if (p.bot) n += 1; });
      return n === 2;
    }, 8000);
    check('a pilot who joins sees both bots fly, as pilots', sees);
    let named = '';
    moss.s.eachRemote((id, pose, p) => { if (p.bot && !named) named = p.handle; });
    check('named from the board\'s list', named === 'MOCHI' || named === 'GIZMO', named);
    await shot('bots');
    /* One bot for the round, and the joiner hanging still a few metres off
     * it. Two aces pick each other, as the nearest ribbons, and can circle
     * for minutes without either getting through, which is the game but
     * not this check: 2 of 4 runs saw no cut in the minute and a half,
     * the probe showing the pair locked 30 m from everyone else. */
    await page.evaluate("(() => { window.__roomBots().drop(202); return 1; })()");
    await page.until(`${G} && window.__dogfight().isBot[2] === 0`, 5000).catch(() => {});
    const b1 = await page.evaluate(`(() => { const g = window.__dogfight(); return { x: g.x[1], y: g.y[1], z: g.z[1] }; })()`);
    const perch = { x: b1.x + 4, y: Math.max(b1.y, 3), z: b1.z };
    hover = setInterval(() => moss.s.uplink(perch.x, perch.y, perch.z, 0, 0, 0, 1, true, 0), 1000 / 30);
    await wait(500);
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-ribbon-start'); return 1; })()");
    const started = await until(() => {
      const r = moss.heard.filter((h) => h.name === 'ribbon').pop();
      return r && r.data.ribbon.phase === 'count' && r.data.ribbon.rows.length === 3;
    }, 5000);
    check('the host\'s start puts the bot in the round', started);
    check('the start puts the host back in the air', await page.until("window.__ui.screen === 'flight'", 3000).then(() => true, () => false));
    /* The host goes into the pause menu in a live round: the bots fly on,
     * not hang in the air for the room to shoot. */
    await page.until(`${G} && window.__dogfight().state.phase === 'live'`, 9000).catch(() => {});
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    const botAt = '(() => { const g = window.__dogfight(); for (let i = 1; i < g.cap; i += 1) if (g.isBot[i] && g.botFlies(i) && g.alive[i]) return [g.x[i], g.y[i], g.z[i]]; return null; })()';
    const before = await page.evaluate(botAt);
    await wait(1500);
    const after = await page.evaluate(botAt);
    const moved = before && after ? Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2]) : 0;
    check('the bots fly on while the host is in the pause menu', moved > 0.5, `${moved.toFixed(2)} m in 1.5 s`);
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    const botCut = await until(() => moss.heard.some((h) => h.name === 'rbCut' && h.data.by > 200), 90000, 200);
    check('a bot cuts somebody\'s ribbon, and the room hears it', botCut);
    await shot('bots-live');
    /* Moss joined after Kite left and the board gave Moss Kite's id: the
     * slot is named for who has the id now, though Moss never flew. */
    const mossName = await page.evaluate(`(() => { const g = window.__dogfight(); return g.nameOf(g.slotFor(${moss.s.you})); })()`);
    check('a pilot who takes a leaver\'s id is named as themselves', mossName === 'Moss Comet', mossName);
    clearInterval(hover);
    hover = null;
    moss.s.leave();
    /* The picker asks for Drift Matsuri's picture, which main does not
     * have yet (PROGRESS.md, the swap scene's entry). */
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (hover) clearInterval(hover);
    kite.s.leave();
    await page.close();
  }
}

/*
 * A DOGFIGHT IN A ROOM: the owner's ask of 2026-10-29, "multiplayer you
 * can fill the roster with bots". A room that plays a dogfight from the
 * moment it opens, the host's start, the board's count and GO, a hit by
 * the host believed by the board and drawn on the page, then the page as
 * host filling the room with bots it flies, and a bot's hit heard by a
 * pilot who joined.
 */
async function sceneDogfight() {
  console.log('\ndogfight: a dogfight in a room');
  const kite = bot('Kite Runner', 351);
  const room = await hostRoom(kite, {
    name: 'Dogfight', way: 'freestyle', map: 'bardwell', mapName: "Bardwell's house", scale: 50, game: 'dogfight',
  });
  check('the board opens a dogfight room', room.game === 'dogfight', String(room.game));
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=bardwell`;
  const page = await open(at, seedFor({ met: true, name: 'Dogfight Pilot', map: 'bardwell' }));
  const shot = shooter(page, 'dogfight');
  const G = 'window.__dogfight && window.__dogfight()';
  let hover = null;
  try {
    const pick = await page.evaluate("(() => { window.__ui.pickDogfightRoom(); return window.__ui.hostPick; })()");
    check('pickDogfightRoom opens the room picker for a dogfight', pick && pick.game === 'dogfight' && pick.way === 'freestyle', JSON.stringify(pick));
    check('titled for it', await page.until(SEES('Dogfight room', '#ui'), 5000).then(() => true, () => false));
    await shot('pick');
    await page.evaluate("(() => { window.__ui.back(); return 1; })()");
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 20000);
    const youId = (await state(page)).you;
    const me = await poseOf(kite, 'Dogfight Pilot');
    const spot = { x: me.px + 6, y: me.py + 1.5, z: me.pz };
    hover = setInterval(() => kite.s.uplink(spot.x, spot.y, spot.z, 0, 0, 0, 1, true, 0), 1000 / 30);
    check('the page plays the room\'s dogfight', await page.until(`${G} && window.__dogfight().room === true && window.__dogfight().cap === 64`, 15000).then(() => true, () => false));
    check('the host is drawn as a puppet, never flown here', await page.until(`${G} && window.__dogfight().puppet[window.__dogfight().slotFor(${kite.s.you})] === 1`, 10000).then(() => true, () => false));
    const rows = await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return window.__ui.items().filter(Boolean).map((x) => x.label + '=' + (x.value || '')); })()");
    check('the pause menu says the host starts a round', rows.includes('Dogfight=Waiting'), rows.join(', '));
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    await shot('pit');

    kite.s.link.raceSend({ t: 'dfStart' });
    check('the host\'s start counts down on the page', await page.until(`${G} && window.__dogfight().state.phase === 'count'`, 5000).then(() => true, () => false));
    await shot('count');
    check('and goes live', await page.until(`${G} && window.__dogfight().state.phase === 'live'`, 9000).then(() => true, () => false));
    /* Past the board's shield, the host's gun hits the page. */
    await wait(2300);
    const n = await page.evaluate(`${G}.state.n`);
    kite.s.link.raceSend({ t: 'dfHit', n, to: youId, w: 'gun', d: 14 });
    check('the board believes the host\'s hit and the page takes it', await page.until(`${G} && window.__dogfight().hp[0] === 86`, 5000).then(() => true, () => false));
    const lied = kite.heard.filter((h) => h.name === 'dfHit').length;
    kite.s.link.raceSend({ t: 'dfHit', n, to: youId, w: 'gun', d: 99 });
    await wait(500);
    check('and refuses more damage than a gun does', kite.heard.filter((h) => h.name === 'dfHit').length === lied);
    await shot('hit');

    /* The host goes, the page is host, and fills the room with bots. */
    clearInterval(hover);
    hover = null;
    kite.s.leave();
    check('the page is host once the host goes', await page.until(`${T} && window.__together().host === window.__together().you`, 10000).then(() => true, () => false));
    check('and the round ends with one pilot left', await page.until(`${G} && window.__dogfight().state.phase === 'results'`, 10000).then(() => true, () => false));
    /* The room's table: the host's Again and Fly on, never the solo fight's
     * Change the fight and Leave, and Fly on puts it away. */
    const table = await page.until("!document.querySelector('.df-result').classList.contains('is-off')", 5000).then(() => true, () => false);
    const tableButtons = await page.evaluate("[...document.querySelectorAll('.df-result .df-btn')].map((b) => b.textContent)");
    check('the host\'s results table offers Again and Fly on', table && tableButtons.join(',') === 'Again,Fly on', tableButtons.join(', '));
    await page.evaluate("(() => { [...document.querySelectorAll('.df-result .df-btn')].find((b) => b.textContent === 'Fly on').click(); return 1; })()");
    check('Fly on puts the table away', await page.until("document.querySelector('.df-result').classList.contains('is-off')", 3000).then(() => true, () => false));
    const hostRows = await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return window.__ui.items().filter(Boolean).map((x) => x.label); })()");
    check('the host\'s pause menu has Start a dogfight round, Fill the roster, Hits and Round', ['Start a dogfight round', 'Fill the roster', 'Hits', 'Round'].every((x) => hostRows.includes(x)), hostRows.join(', '));
    await page.evaluate("(() => { window.__ui.act('room-roster'); return 1; })()");
    const rosterUp = await page.until("!!document.querySelector('#tg .botroster')", 3000).then(() => true, () => false);
    check('Fill the roster opens the roster sheet', rosterUp);
    await page.evaluate("(() => { document.querySelector('#tg .botroster [data-k=\\'add-0\\']').click(); return 1; })()");
    await wait(400);
    await page.evaluate("(() => { document.querySelector('#tg .botroster [data-k=\\'add-0\\']').click(); return 1; })()");
    const seated = await page.until(`${G} && (() => { const g = window.__dogfight(); let k = 0; for (let i = 1; i < g.cap; i += 1) if (g.isBot[i] && !g.puppet[i]) k += 1; return k === 2; })()`, 5000).then(() => true, () => false);
    check('two presses seat two bots, flown by the page', seated);
    await page.evaluate("(() => { const b = window.__roomBots(); b.skill(201, 'ace'); b.skill(202, 'ace'); return 1; })()");
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    const moss = bot('Moss Comet', 353);
    await joinRoom(moss, room.code, '');
    const sees = await until(() => {
      let k = 0;
      moss.s.eachRemote((id, pose, p) => { if (p.bot) k += 1; });
      return k === 2;
    }, 8000);
    check('a pilot who joins sees both bots fly, as pilots', sees);
    await shot('bots');
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-df-start'); return 1; })()");
    const started = await until(() => {
      const r = moss.heard.filter((h) => h.name === 'dogfight').pop();
      return r && r.data.dogfight.phase === 'count' && r.data.dogfight.rows.length === 4;
    }, 5000);
    check('the host\'s start puts the bots in the round', started);
    check('the start puts the host back in the air', await page.until("window.__ui.screen === 'flight'", 3000).then(() => true, () => false));
    /* The host goes into the pause menu in a live round: the bots fly on,
     * not hang in the air for the room to shoot. */
    await page.until(`${G} && window.__dogfight().state.phase === 'live'`, 9000).catch(() => {});
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    const botAt = '(() => { const g = window.__dogfight(); for (let i = 1; i < g.cap; i += 1) if (g.isBot[i] && !g.puppet[i] && g.alive[i]) return [g.x[i], g.y[i], g.z[i]]; return null; })()';
    const before = await page.evaluate(botAt);
    await wait(1500);
    const after = await page.evaluate(botAt);
    const moved = before && after ? Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2]) : 0;
    check('the bots fly on while the host is in the pause menu', moved > 0.5, `${moved.toFixed(2)} m in 1.5 s`);
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    const botHit = await until(() => moss.heard.some((h) => h.name === 'dfHit' && h.data.by > 200), 90000, 200);
    check('a bot hits somebody, and the room hears it', botHit);
    await shot('bots-live');
    /* Moss joined after Kite left and the board gave Moss Kite's id: the
     * slot is named for who has the id now, though Moss never flew. */
    const mossName = await page.evaluate(`(() => { const g = window.__dogfight(); return g.nameOf(g.slotOf(${moss.s.you})); })()`);
    check('a pilot who takes a leaver\'s id is named as themselves', mossName === 'Moss Comet', mossName);
    moss.s.leave();
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (hover) clearInterval(hover);
    kite.s.leave();
    await page.close();
  }
}

/*
 * GOAT HERDING IN A ROOM: the owner's ask of 2026-10-29, "Every map should
 * be available with friends", with his pick of the same day, "Most goats
 * wins". A room on the goat map that plays goat herding from the moment it
 * opens; the page as host seats two bots and starts a round; a pilot who
 * joined hears the round, the host's herd and, once the bots have got one
 * in, a goat home with a bot's name on it.
 */
async function sceneGoats() {
  console.log('\ngoats: goat herding in a room');
  const kite = bot('Kite Runner', 361);
  const room = await hostRoom(kite, {
    name: 'Goats', way: 'freestyle', map: 'goats', mapName: 'Goat herding', scale: 50, game: 'goats',
  });
  check('the board opens a goat herding room', room.game === 'goats', String(room.game));
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=goats`;
  const page = await open(at, seedFor({ met: true, name: 'Goat Pilot', map: 'goats' }));
  const shot = shooter(page, 'goats');
  const G = 'window.__dogfight && window.__dogfight()';
  let moss = null;
  try {
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 60000);
    check('the page plays the room\'s goat herding on the map\'s herd', await page.until(`${G} && window.__dogfight().room === true && window.__dogfight().cap === 64 && !!window.__dogfight().herd`, 20000).then(() => true, () => false));
    const rows = await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return window.__ui.items().filter(Boolean).map((x) => x.label + '=' + (x.value || '')); })()");
    check('the pause menu says the host starts a round', rows.includes('Goat herding=Waiting'), rows.join(', '));
    check('and has no Let the goats out, which would let out this page\'s goats alone', !rows.some((r) => r.startsWith('Let the goats out')));
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    kite.s.leave();
    check('the page is host once the host goes', await page.until(`${T} && window.__together().host === window.__together().you`, 10000).then(() => true, () => false));
    const hostRows = await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return window.__ui.items().filter(Boolean).map((x) => x.label); })()");
    check('the host\'s pause menu has Start a goat round, Fill the roster and Round', ['Start a goat round', 'Fill the roster', 'Round'].every((x) => hostRows.includes(x)), hostRows.join(', '));
    await page.evaluate("(() => { window.__ui.act('room-gt-round'); return 1; })()");
    check('Round steps the round\'s length', await page.until("window.__ui.roomInfo && window.__ui.roomInfo.goats && window.__ui.roomInfo.goats.round === '5m'", 3000).then(() => true, () => false));
    /* All home: the board's clock is the wall's, and a headless page flies
     * at a fifth of it, so a five minute round is a minute of herding. */
    await page.evaluate("(() => { window.__ui.act('room-gt-round'); return 1; })()");
    await page.until("window.__ui.roomInfo.goats.round === 'all'", 3000).catch(() => {});
    await page.evaluate("(() => { window.__ui.act('room-roster'); return 1; })()");
    await page.until("!!document.querySelector('#tg .botroster')", 3000).catch(() => {});
    await page.evaluate("(() => { document.querySelector('#tg .botroster [data-k=\\'add-0\\']').click(); return 1; })()");
    await wait(400);
    await page.evaluate("(() => { document.querySelector('#tg .botroster [data-k=\\'add-0\\']').click(); return 1; })()");
    const seated = await page.until(`${G} && (() => { const g = window.__dogfight(); let k = 0; for (let i = 1; i < g.cap; i += 1) if (g.isBot[i] && !g.puppet[i]) k += 1; return k === 2; })()`, 5000).then(() => true, () => false);
    check('two presses seat two bots, flown by the page', seated);
    await page.evaluate("(() => { const b = window.__roomBots(); for (const s of b.seats()) b.skill(s.id, 'ace'); window.__ui.act('resume'); return 1; })()");
    moss = bot('Moss Comet', 363);
    await joinRoom(moss, room.code, '');
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-gt-start'); return 1; })()");
    const started = await until(() => {
      const r = moss.heard.filter((h) => h.name === 'goats').pop();
      return r && r.data.goats.phase === 'count' && r.data.goats.rows.length === 4 && r.data.goats.total > 90;
    }, 5000);
    check('the host\'s start puts both pilots and both bots in, with the map\'s herd', started,
      JSON.stringify((moss.heard.filter((h) => h.name === 'goats').pop() || {}).data));
    check('and puts the host back in the air', await page.until("window.__ui.screen === 'flight'", 3000).then(() => true, () => false));
    check('the round goes live', await page.until(`${G} && window.__dogfight().state.phase === 'live'`, 30000).then(() => true, () => false));
    /* A headless page flies at about a fifth of the wall clock, and a
     * grazing goat is sent only once it has wandered a metre: a minute. */
    const herds = await until(() => moss.heard.filter((h) => h.name === 'gtHerd').length >= 3, 60000, 500);
    check('a pilot who joined hears the host\'s herd', herds, `${moss.heard.filter((h) => h.name === 'gtHerd').length}`);
    await shot('live');
    /* On the round's own clock: the solo round's bots get their first in
     * 40 to 60 s of it. Three minutes of it, or fifteen of the wall. */
    let roundMs = 0;
    const home = await until(async () => {
      if (moss.heard.some((h) => h.name === 'gtHome' && h.data.by > 200)) return true;
      roundMs = await page.evaluate(`${G} ? window.__dogfight().clockMs - window.__dogfight().startedMs : 0`);
      if (roundMs > 180000) throw new Error(`no bot goat home in ${Math.round(roundMs / 1000)} s of the round`);
      return false;
    }, 900000, 2000).catch((e) => { console.log(`  note  ${e.message}`); return false; });
    const probe = await page.evaluate(`(() => { const g = window.__dogfight(); if (!g) return ''; const out = []; for (let i = 1; i < g.cap; i += 1) if (g.isBot[i] && !g.puppet[i]) out.push(i + ':goat ' + g.gTarget[i] + ' h' + (g.y[i] / 3.5).toFixed(1)); return out.join(' ') + ' nOthers ' + g.pen.nOthers + ' round ' + Math.round((g.clockMs - g.startedMs) / 1000) + ' s'; })()`);
    check('a bot gets a goat home, and the room hears whose it was', home, probe);
    const hud = await page.evaluate("document.querySelector('.rb-hud') ? document.querySelector('.rb-hud').textContent : ''");
    check('the host\'s HUD counts the herd', /HOME [1-9]\d*\//.test(hud), hud.slice(0, 120));
    await shot('home');
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    if (moss) moss.s.leave();
    kite.s.leave();
    await page.close();
  }
}

/*
 * LIVE NOW (the owner, 2026-12-23: "see current live races in the lobby and
 * jump into any of them as a fpv quad pilot to film, but not race the car, if
 * there is a race underway"). A listed room with a round on is in the Rooms
 * shelf's band, and pressing it puts the page in the room as a quad. B does
 * not put it in a car until the round is over, and does after.
 */
async function sceneLive() {
  console.log('\nlive: a round on, in the lobby, filmed from a quad and not driven');
  const map = 'dhsteps';
  const kite = bot('Kite Runner', 371);
  const mate = bot('Mint Ranger', 41);
  const room = await hostRoom(kite, {
    name: 'Live downhill', way: 'freestyle', map, mapName: 'Sakamichi Steps', scale: 50, game: 'drift', listed: true,
  });
  await joinRoom(mate, room.code, '');
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=${map}`, seedFor({ met: true, name: 'Film Pilot', map }));
  const shot = shooter(page, 'live');
  const R = 'window.__ride && window.__ride()';
  try {
    await page.evaluate("(() => { window.__ui.onRooms('freestyle'); return 1; })()");
    await sheetIs(page, 'lobby');
    await page.until(`document.querySelector('#tg [data-k="room-${room.code}"]') !== null`, 10000);
    check('between rounds there is no Live now band', await page.evaluate("document.querySelector('#tg .live-band') === null"));
    kite.s.link.raceSend({ t: 'drStart' });
    await until(() => kite.heard.some((x) => x.name === 'drift' || (x.data && x.data.t === 'drift')) || true, 500);
    check('a round on puts the room in the band', await page.until(`document.querySelector('#tg .live-band [data-k="live-${room.code}"]') !== null`, 25000).then(() => true, () => false));
    await wait(500);
    const band = await page.evaluate(`(() => { const c = document.querySelector('#tg .live-band [data-k="live-${room.code}"]'); return { tag: (c.querySelector('.tg-live') || {}).textContent, film: (c.querySelector('.film') || {}).textContent }; })()`);
    check('with Starting or Live on it, and Film it', /^(Starting|Live)$/.test(band.tag) && /Film it/.test(band.film), JSON.stringify(band));
    await shot('band');
    await pressKey(page, `live-${room.code}`);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 90000);
    check('the press puts the page in the room, on a quad and not in a car', !(await page.evaluate(`Boolean(${R})`)));
    await page.until(SEES('A race is on', 'body'), 12000).catch(() => {});
    check('it says so: a race is on, film it', await page.until(SEES('A race is on', 'body'), 3000).then(() => true, () => false));
    await wait(5200);
    await page.tap('KeyB');
    await wait(1200);
    check('and B puts it in no car while the round runs', !(await page.evaluate(`Boolean(${R})`)));
    await shot('filming');
    kite.s.link.raceSend({ t: 'drPit' });
    await page.until("window.__dogfight && window.__dogfight().state && window.__dogfight().state.phase === 'pit'", 15000).catch(() => {});
    await page.tap('KeyB');
    check('once the round is over B gets it a car', await page.until(`Boolean(${R})`, 30000).then(() => true, () => false));
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    kite.s.leave();
    mate.s.leave();
    await page.close();
  }
}

/*
 * RIDE, AND YOUR FRIEND FILMS (the owner, 2026-12-22: "you can ride and be
 * filmed either on by a bot flying or in multi player, you friend can film
 * while you ride"). One friend in Node, who first rides while the page
 * flies, then flies behind the page's bike as a filmer would.
 */
async function sceneDownhill() {
  console.log('\ndownhill: ride, film, and be filmed by a friend');
  const map = 'dhsteps';
  const course = courseOf(map);
  const kite = bot('Kite Runner', 371);
  const room = await hostRoom(kite, {
    name: 'Downhill', way: 'freestyle', map, mapName: 'Sakamichi Steps', scale: 50, game: 'drift',
  });
  const page = await open(`/index.html?mp=1&unlock=1&board=${encodeURIComponent(boardOrigin)}&map=${map}`, seedFor({ met: true, name: 'Trail Pilot', map }));
  const shot = shooter(page, 'downhill');
  const R = 'window.__ride && window.__ride()';
  const DH = 'window.__downhill()';
  let me = null;
  const hearing = () => {
    kite.s.eachRemote((id, pose) => {
      me = { ...pose, id };
    });
    return me;
  };
  /* The friend's hands: on a bike down the hill, or on a quad behind the
   * page's bike, looking at it. */
  let hands = null;
  let s = 20;
  const timer = setInterval(() => {
    if (!kite.s.inRoom) return;
    if (hands === 'ride') {
      s = s > course.finishS + 4 ? course.finishS + 4.1 : s + 0.35;
      const p = pointAt(course, s, {});
      const yaw = Math.atan2(-p.hz, p.hx);
      kite.s.uplink(p.x, course.rideH(s), p.z, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2), false, 0, 0x20);
    } else if (hands === 'film' && hearing()) {
      const v = [2 * (me.qx * me.qz - me.qw * me.qy), 1 - 2 * (me.qy * me.qy + me.qz * me.qz)];
      const l = Math.hypot(v[0], v[1]) || 1;
      const hz = v[0] / l;
      const hx = v[1] / l;
      const yaw = Math.atan2(-hx, -hz);
      kite.s.uplink(me.px - hx * 6, me.py + 3, me.pz - hz * 6, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2), true, 0, 0);
    }
  }, 50);
  try {
    hands = 'ride';
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 90000);
    await landsIn(page);
    check('the friend on a bike is drawn on one, and not as a quad', await page.until(`${DH}.bikes.guests.some((g) => g.on && g.name === 'Kite Runner')`, 30000).then(() => true, () => false));
    /* waited for, here and below: a page beside two others can take seconds
     * over a frame, and what is asked is that it comes, not that it is quick */
    await page.until(`${DH}.bikes.guests[0].dist > 0.5`, 20000).catch(() => {});
    const wheels = await page.evaluate(`JSON.stringify((() => { const b = ${DH}.bikes; const g = b.guests[0]; return { on: b.bikes[g.k].on, seen: b.bikes[g.k].mesh.visible, y: g.y, vx: g.vx, vz: g.vz, dist: g.dist }; })())`);
    check('standing on the course with their wheels rolling', JSON.parse(wheels).seen && JSON.parse(wheels).dist > 0.5, wheels);
    check('and the page\'s judge has them as a subject', await page.until(`(() => { const g = window.__dogfight && window.__dogfight(); if (!g || !g.pen) return false; const p = g.pen.poses(); return g.film.cars.some((c) => c.friend && p[c.slot] && p[c.slot].on); })()`, 60000).then(() => true, () => false));
    const look = await page.evaluate(`(() => { const g = ${DH}.bikes.guests[0]; const f = (window.__rideShot = setInterval(() => { window.__setCam(g.x - g.hx * 4 + g.hz * 2, g.y + 1.9, g.z - g.hz * 4 - g.hx * 2, g.x + g.hx, g.y + 0.9, g.z + g.hz); }, 16)); return Boolean(f); })()`);
    await wait(1500);
    await shot('friend-rides');
    await page.evaluate('(() => { clearInterval(window.__rideShot); window.__setCam(null); return 1; })()');
    check('looked at from behind', look);

    hands = 'film';
    await page.tap('KeyB');
    check('B puts the page on a bike', await page.until(`Boolean(${R})`, 30000).then(() => true, () => false));
    check('and the friend hears a bike', await until(() => hearing() && (me.ride & 0x20) === 0x20, 40000));
    await until(() => Math.abs(me.py - course.rideH(0.5)) < 1.5, 20000);
    check('the page\'s own quad is no longer said', Math.abs(me.py - course.rideH(0.5)) < 1.5, `${me.py.toFixed(2)} by ${course.rideH(0.5).toFixed(2)}`);
    check('the friend is a camera on the ride', await page.until(`${R}.live().some((f) => f.name === 'Kite Runner' && !f.bot)`, 10000).then(() => true, () => false));
    await shot('at-the-gate');
    kite.s.link.raceSend({ t: 'drStart' });
    check('a round holds the rider at the gate', await page.until(`${R}.gateUntil > 0 && ${R}.state === 'wait'`, 10000).then(() => true, () => false));
    await page.evaluate("(() => { window.__hold = 1; const k = window.__input.keys; k.add('KeyW'); return 1; })()");
    await wait(900);
    check('whatever the feet do', await page.evaluate(`${R}.gateMs() <= 0 || ${R}.state === 'wait'`));
    await shot('count');
    check('and lets them go at GO', await page.until(`${R}.state === 'run'`, 30000).then(() => true, () => false));
    await page.until(`${R}.model.s > 60`, 90000).catch(() => {});
    await shot('behind');
    await page.tap('KeyV');
    check('V is the friend\'s camera, from behind the rider', await page.until(`${R}.camMode === 'friend'`, 10000).then(() => true, () => false));
    await wait(1200);
    await shot('friends-camera');
    await page.tap('KeyV');
    check('and once more the helmet', await page.until(`${R}.camMode === 'helmet'`, 10000).then(() => true, () => false));
    await page.until(`${R}.model.s > 110`, 90000).catch(() => {});
    const took = await page.evaluate(`JSON.stringify((() => { const t = ${R}.take; return { n: t.length, f: t.filter((q) => q.f).length, s: ${R}.model.s }; })())`);
    check('the run keeps what the friend\'s camera saw', JSON.parse(took).f > JSON.parse(took).n / 3, took);
    await page.evaluate(`(() => { const m = ${R}.model; m.s = ${course.finishS - 12}; return 1; })()`);
    check('over the line, the edit is cut from it', await page.until(`${R}.edit && ${R}.edit.by.has('Kite Runner')`, 60000).then(() => true, () => false));
    await page.evaluate("(() => { window.__input.keys.delete('KeyW'); return 1; })()");
    await page.until("document.querySelector('.ride-credit').textContent === 'Filmed by Kite Runner'", 30000).catch(() => {});
    await shot('edit');
    check('and says so', /Filmed by Kite Runner/.test(await page.evaluate("document.querySelector('.ride-done').textContent")));
    /* One on the track at a time: the friend rides, and this gate waits. */
    s = 90;
    hands = 'ride';
    await page.evaluate(`(() => { ${R}.restart(); return 1; })()`);
    check('a friend on the way down holds this page at the gate, and says who', await page.until(`${R}.turns.held === 'Kite Runner' && /Kite Runner is on the track. Your turn is next./.test(document.querySelector('.ride-tip').textContent)`, 10000).then(() => true, () => false));
    await page.evaluate("(() => { window.__input.keys.add('KeyW'); return 1; })()");
    await wait(1500);
    check('whatever the feet do about it', await page.evaluate(`${R}.state === 'wait' && ${R}.model.s < 2`));
    await page.evaluate("(() => { window.__input.keys.delete('KeyW'); return 1; })()");
    await page.tap('KeyV');
    await wait(1800);
    const from = await page.evaluate(`JSON.stringify((() => { const g = ${DH}.bikes.guests[0]; const r = window.__ride(); return { g: [g.x, g.y, g.z], c: [...r.cam].slice(0, 3), w: r.watching }; })())`);
    const seen = JSON.parse(from);
    check('V is behind the friend while they ride', seen.w === true && Math.hypot(seen.g[0] - seen.c[0], seen.g[1] - seen.c[1], seen.g[2] - seen.c[2]) < 14, from);
    await shot('your-turn-next');
    s = course.finishS - 6;
    check('over the line, the track is this page\'s', await page.until(`(() => { const r = window.__ride(); return r.turns.held === '' && !r.watching && !/on the track/.test(document.querySelector('.ride-tip').textContent); })()`, 20000).then(() => true, () => false));
    hands = 'film';
    await page.evaluate("(() => { window.__input.keys.add('KeyW'); return 1; })()");
    check('and the gate opens', await page.until(`${R}.state === 'run'`, 15000).then(() => true, () => false));
    await page.evaluate("(() => { window.__input.keys.delete('KeyW'); return 1; })()");
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    const rows = await page.evaluate("window.__ui.items().filter(Boolean).map((x) => x.label)");
    check('the pause menu is a rider\'s in a room', ['Start again', 'Camera', 'Assists', 'Film it', 'Next start'].every((x) => rows.includes(x)), rows.join(', '));
    await shot('pause');
    await page.evaluate("(() => { window.__ui.act('ride-stop'); return 1; })()");
    check('off the bike, the friend hears a quad again', await until(() => hearing() && !me.ride, 20000));
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    clearInterval(timer);
    kite.s.leave();
    await page.close();
  }
}

/*
 * A PAD ALONE, IN A ROOM, in each of the four games on the ground: Start
 * pauses and carries on, B goes back, and Leave is out of the room and on
 * the Mini games page. Alone it is minigames-check.js --only=hands.
 */
async function sceneGroundPad(map, mapName) {
  console.log(`\ngroundpad: ${map} in a room, by a pad alone`);
  const kite = bot('Kite Runner', 371);
  const room = await hostRoom(kite, {
    name: 'Pads', way: 'freestyle', map, mapName, scale: 50, game: 'drift',
  });
  const page = await open(`/index.html?mp=1&unlock=1&board=${encodeURIComponent(boardOrigin)}&map=${map}`, seedFor({ met: true, name: 'Pad Pilot', map }));
  const shot = shooter(page, `groundpad-${map}`);
  const U = 'window.__ui';
  const SHEET = "Boolean([...document.querySelectorAll('.gs.is-setup')].find((e) => e.offsetParent))";
  const FLYING = `${U}.screen === 'flight'`;
  const PAUSED = `${U}.screen === 'paused'`;
  const row = () => page.evaluate(`(() => { const i = ${U}.items()[${U}.cursor]; return i ? i.label : ''; })()`);
  const is = (what) => page.evaluate(`Boolean(${what})`);
  const heeds = () => page.until(`!${U}.padGate.hot || !${U}.padGate.settling`, 8000).catch(() => {});
  try {
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until(`window.__mode === 'flight' && ${FLYING}`, 90000);
    await page.evaluate(PAD_ON);
    await wait(500);
    if (map === 'drift') {
      /* The drift cars' room lands a friend in a car only once its host is
       * driving (rideLanding in main.js), and this host is a bot on a quad. */
      await page.tap('KeyB');
    }
    check('the page is in the game', await page.until('Boolean(window.__ride && window.__ride())', 60000).then(() => true, () => false));
    await wait(1500);
    if (map === 'surf' && await is(SHEET)) {
      /* the room's sea does not wait for a page: B is back out on it */
      await padPress(page, 1, `!${SHEET}`);
      check('B on its set up page is back out on the sea, and the room is kept', await is(`${FLYING} && !${SHEET} && window.__ride() && window.__together().inRoom`));
    } else if (await is(SHEET)) {
      await padPress(page, 1, PAUSED);
      check('B on its set up page is the pause, and the room is kept', await is(`${PAUSED} && window.__together().inRoom`));
      await heeds();
      await padPress(page, 9, FLYING);
      check('Start is back on the set up page', await is(`${FLYING} && ${SHEET}`));
      await padPress(page, 0, `!${SHEET}`);
      check('and A begins', await is(`${FLYING} && !${SHEET}`));
    }
    await padPress(page, 9, PAUSED);
    check('Start pauses it, on Resume', await is(PAUSED) && await row() === 'Resume', await row());
    await padPress(page, 9, FLYING);
    check('and Start carries it on', await is(`${FLYING} && window.__ride()`));
    await padPress(page, 9, PAUSED);
    await heeds();
    await padPress(page, 1, FLYING);
    check('and so does B', await is(`${FLYING} && window.__ride() && window.__together().inRoom`));
    await padPress(page, 9, PAUSED);
    await heeds();
    for (let i = 0; i < 12 && await row() !== 'Leave'; i += 1) {
      const from = await page.evaluate(`${U}.cursor`);
      await padPress(page, 13, `${U}.cursor !== ${from}`);
    }
    check('the D-pad walks to Leave', await row() === 'Leave', await row());
    await shot('leave');
    await padPress(page, 0, '!window.__together().inRoom');
    check('which is out of the room and on the Mini games page', await page.until(`!window.__together().inRoom && ${U}.onGate() && ${U}.gatePageNow() === 'games' && !window.__ride()`, 20000).then(() => true, () => false), JSON.stringify(await page.evaluate(`({ room: window.__together().inRoom, screen: ${U}.screen, page: ${U}.gatePageNow() })`)));
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    kite.s.leave();
    await page.close();
  }
}

/*
 * A FRIEND LANDS IN THE GAME THE ROOM IS ON, on its set up page, and not
 * beside it on a quad; and B is back to the quad, where these scenes begin.
 */
async function landsIn(page) {
  check('a friend who joins lands in the game, not on a quad', await page.until("Boolean(window.__ride && window.__ride()) && document.body.classList.contains('is-riding')", 60000).then(() => true, () => false));
  await wait(400);
  await page.tap('KeyB');
  check('and B is the quad, to film from', await page.until('!window.__ride()', 15000).then(() => true, () => false));
}

/*
 * A PILOT IN NODE WHO SURFS, OR FILMS. A room's sea is a function of the
 * board's clock, so all they know is that clock and the same wave: they ride
 * it with the surfer's own model, and if the pages' sea were not that one they
 * would be standing in the air. `hands` is what they are doing.
 */
function onTheSea(b, map, { skill = 0.8, seed = 3, size = 'heavy' } = {}) {
  const clock = new RoomRace({ send: (m) => b.s.link.raceSend(m), you: () => b.s.you });
  const it = {
    hands: null, me: null, said: [], brk: null, k: null, rides: 0,
  };
  let model;
  const surfer = new SurfBot(skill, seed);
  let t = 0;
  it.goes = (to) => {
    it.brk = makeBreak(size, SPOTS[to]);
    model = new SurfModel(it.brk, 'assist');
    it.k = null;
  };
  it.goes(map);
  const round = () => 60 * it.brk.period * it.brk.set.length;
  it.sea = () => (clock.clock.toBoard(performance.now()) / 1000) % round();
  /* how far the sea of a page that says `its` is from this one, seconds */
  it.off = (its, late) => Math.abs(((it.sea() - late - its + round() * 1.5) % round()) - round() / 2);
  it.hearing = (only = null) => {
    b.s.eachRemote((id, pose) => {
      if (only === null || id === only) it.me = { ...pose, id };
    });
    return it.me;
  };
  const timer = setInterval(() => {
    for (const h of b.heard.splice(0)) {
      if (h.name === 'pong') clock.pong(h.data, performance.now());
      else it.said.push(h);
    }
    if (!b.s.inRoom) return;
    clock.frame();
    if (!clock.clock.known) return;
    const { brk } = it;
    const now = it.sea();
    if (it.hands === 'surf') {
      if (it.k === null || model.state === 'down' || model.state === 'out' || Math.abs(now - t) > 2) {
        it.k = Math.ceil((now - startOf(brk, 0)) / brk.period);
        t = startOf(brk, it.k);
        model.reset(it.k, t);
        it.rides += 1;
      }
      while (t < now) {
        model.step(SURF_STEP, surfer.think(model, SURF_STEP, t), t);
        model.tricks.length = 0;
        t += SURF_STEP;
      }
      /* the model rides a left as the right it is in a mirror */
      const d = brk.dir;
      const [fx, fy, fz, nx, ny, nz] = [model.fx, model.fy, model.fz * d, model.nx, model.ny, model.nz * d];
      const zx = fy * nz - fz * ny;
      const zy = fz * nx - fx * nz;
      const zz = fx * ny - fy * nx;
      /* the turn whose columns are ahead, up and right */
      const w = Math.sqrt(Math.max(1e-6, 1 + fx + ny + zz)) / 2;
      b.s.uplink(toWire(brk, model.k, model.x, now), model.y, model.z * d, (nz - zy) / (4 * w), (zx - fz) / (4 * w), (fy - nx) / (4 * w), w, false, 0, 0x20 | (model.state === 'air' ? 0x40 : 0));
    } else if (it.hands === 'film' && it.hearing() && it.me.ride) {
      const p = unwire({ ...it.me }, brk, now);
      const yaw = Math.atan2(-(-9), -(-5));
      b.s.uplink(p.px + 9, p.py + 1.5, p.pz + 5, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2), true, 0, 0);
    }
  }, 40);
  it.stop = () => clearInterval(timer);
  return it;
}

/* How far apart the page's sea and this pilot's are. The page's is written
 * down as it is set, with the time it was, and held to what the sea should have
 * been then: how long a page with no graphics card takes to draw a frame, or to
 * answer, is not in it. The closest of a dozen, for the readings the machine
 * held up between the two. Whose clock is out is said beside it (whose()): the
 * board is on this machine too, so its time is known to all three. */
const whose = async (page, it) => {
  const R = 60 * it.brk.period * it.brk.set.length;
  const out = (sea, at) => ((sea - at / 1000 + R * 1.5) % R + R) % R - R / 2;
  const [its, at, c] = await page.evaluate('[window.__downhill().clock.share ? window.__downhill().clock.share() : -1, Date.now(), window.__together().clock]');
  return `the page has the board's time ${out(its, at).toFixed(3)} s out and knows it to ${c[0]} ms, its quickest answer ${c[1]} ms of ${c[2]}, the friend ${out(it.sea(), Date.now()).toFixed(3)}`;
};
async function seasApart(page, it) {
  let off = 9;
  for (let i = 0; i < 12; i += 1) {
    const [its, at] = await page.evaluate(`new Promise((done) => {
      const c = window.__downhill().clock;
      let t = c.t;
      Object.defineProperty(c, 't', {
        configurable: true,
        get: () => t,
        set: (v) => {
          Object.defineProperty(c, 't', { value: v, writable: true, configurable: true, enumerable: true });
          done([v, Date.now()]);
        },
      });
    })`);
    off = Math.min(off, it.off(its, (Date.now() - at) / 1000));
    await wait(130);
  }
  return off;
}

/* THE SAME SEA, AND YOUR FRIEND FILMS, at any of the waves. */
async function sceneSurf(map = 'surf') {
  const place = placeOf(map);
  console.log(`\nsurf: one sea, surfed and filmed by two, ${place}`);
  const kite = bot('Kite Runner', 377);
  const room = await hostRoom(kite, {
    name: 'Big wave', way: 'freestyle', map, mapName: place, scale: 50, game: 'drift',
  });
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=${map}${map === 'surf' ? '' : '&unlock=1'}`, seedFor({ met: true, name: 'Tube Pilot', map }));
  const shot = shooter(page, map);
  const R = 'window.__ride && window.__ride()';
  const DH = 'window.__downhill()';
  const them = onTheSea(kite, map);
  const { brk, said, hearing } = them;
  const D = brk.dir;
  try {
    them.hands = 'surf';
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 90000);
    const guest = `${DH}.bikes.guests.find((g) => g.on && g.name === 'Kite Runner')`;
    await landsIn(page);
    check('the friend on a board is drawn on one, and not as a quad', await page.until(`Boolean(${guest})`, 60000).then(() => true, () => false));
    const off = await seasApart(page, them);
    check('and the two seas are one sea', off < 0.3, `${off.toFixed(3)} s apart; ${await whose(page, them)}`);
    /* A rider is on the wave for half of its time and is out between. */
    const seen = await page.until(`(() => { const g = ${guest}; if (!g) return false; const w = ${DH}.wet; return g.z * ${D} > -120 && g.z * ${D} < 60 && w(g.x, g.y - 0.9, g.z) && !w(g.x, g.y + 1.6, g.z); })()`, 60000).then(() => true, () => false);
    check('they stand on its water, not in it and not over it', seen, JSON.stringify(await page.evaluate(`(() => { const g = ${guest}; return g ? { x: g.x, y: g.y, z: g.z } : null; })()`)));
    check('and the page\'s judge has them as a subject', await page.until(`(() => { const g = window.__dogfight && window.__dogfight(); if (!g || !g.pen) return false; const p = g.pen.poses(); return g.film.cars.some((c) => c.friend && p[c.slot] && p[c.slot].on); })()`, 20000).then(() => true, () => false));
    await page.evaluate(`(() => { window.__rideShot = setInterval(() => { const g = ${guest}; if (g) window.__setCam(g.x + 11, g.y + 0.5, g.z + ${8 * D}, g.x - 1, g.y + 1.5, g.z); }, 16); return 1; })()`);
    await page.until(`(() => { const g = ${guest}; return Boolean(g) && g.z * ${D} > -90 && g.z * ${D} < 90; })()`, 40000).catch(() => {});
    await shot('friend-surfs');
    kite.s.link.raceSend({ t: 'drMark', marks: [74], kit: 4 });
    check('a friend is in the suit they picked', await page.until(`(() => { const g = ${guest}; return Boolean(g) && ${DH}.bikes.all[g.i].kit === 4; })()`, 60000).then(() => true, () => false));
    await page.evaluate('(() => { clearInterval(window.__rideShot); window.__setCam(null); return 1; })()');

    them.hands = 'film';
    await page.tap('KeyB');
    check('B puts the page on a board', await page.until(`Boolean(${R})`, 30000).then(() => true, () => false));
    check('and the friend hears a surfer', await until(() => hearing() && (them.me.ride & 0x20) === 0x20, 20000), `${JSON.stringify(them.me)} of ${JSON.stringify(await page.evaluate('window.__ride().wire()'))}`);
    check('on the wave the page says they are on', await until(async () => {
      const at = await page.evaluate(`(() => { const r = window.__ride(); return [r.state, r.model.x, r.model.z * ${D}]; })()`);
      if (!hearing() || at[0] === 'wait') return false;
      const p = unwire({ ...them.me }, brk, them.sea());
      return Math.hypot(p.px - at[1], p.pz - at[2]) < 12;
    }, 40000, 200));
    check('and hears what the judges gave the page, and its suit', await until(() => said.some((h) => h.name === 'drMark' && Array.isArray(h.data.marks) && h.data.kit === 0), 20000), said.map((h) => h.name).join());
    check('the friend is a camera on the ride', await page.until(`${R}.live().some((f) => f.name === 'Kite Runner' && !f.bot)`, 20000).then(() => true, () => false));
    kite.s.link.raceSend({ t: 'drStart' });
    check('a round holds the surfer for the next wave', await page.until(`${R}.gateUntil > 0`, 10000).then(() => true, () => false));
    check('and tows them in after GO', await page.until(`['tow', 'ride'].includes(${R}.state) && performance.now() > window.__ride().gateUntil - 6000`, 60000).then(() => true, () => false), JSON.stringify(await page.evaluate(`(() => { const r = ${R}; return { state: r.state, model: r.model.state, go: r.gateUntil - performance.now(), t: r.t, startAt: r.startAt, k: r.k, wave: r.wave }; })()`)));
    await page.tap('KeyV');
    await page.tap('KeyV');
    check('V twice is the friend\'s camera', await page.evaluate(`${R}.camMode`) === 'friend');
    await page.evaluate("(() => { window.__input.keys.add('KeyW'); return 1; })()");
    check('W lets go of the rope', await page.until(`${R}.model.state === 'ride' || ${R}.model.state === 'down'`, 30000).then(() => true, () => false));
    await wait(1500);
    await shot('friends-camera');
    await page.evaluate("(() => { window.__input.keys.delete('KeyW'); return 1; })()");
    /* and the friend on a board as well: one heat between them */
    them.hands = 'surf';
    kite.s.link.raceSend({ t: 'drMark', marks: [74, 31], kit: 4 });
    check('a friend surfing is in the page\'s heat, with their marks', await page.until(`${R}.standings().some((q) => q.name === 'Kite Runner' && q.marks.join() === '7.4,3.1' && !q.me)`, 60000).then(() => true, () => false), JSON.stringify(await page.evaluate(`${R}.standings()`)));
    await wait(1300);
    kite.s.link.raceSend({ t: 'drMark', marks: [74, 31, 88], kit: 4 });
    check('and a new one is called out', await page.until(`/Kite Runner: 8.8/.test(${R}.note)`, 20000).then(() => true, () => false), await page.evaluate(`${R}.note`));
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    const rows = await page.evaluate("window.__ui.items().filter(Boolean).map((x) => x.label)");
    check('the pause menu is a surfer\'s in a room', ['Start again', 'Camera', 'Assists', 'Film it'].every((x) => rows.includes(x)) && !rows.includes('Waves'), rows.join(', '));
    await shot('pause');
    await page.evaluate("(() => { window.__ui.act('ride-stop'); return 1; })()");
    check('off the board, the friend hears a quad again', await until(() => hearing() && !them.me.ride, 20000));
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    them.stop();
    kite.s.leave();
    await page.close();
  }
}

/*
 * A DAY AT THE STEAM SPOTS WITH FRIENDS. One friend surfs, one films, and the
 * page comes in when a heat is on already: told so, on the same sea, seeing
 * them both. Then a round is counted in for all of them, the board is gone for
 * ten seconds and the sea goes on under everybody, the host takes the room to
 * another wave, one that breaks the other way, and a friend on the web, who
 * has neither, is told where it is at the door and when the room moves.
 */
async function sceneSurfRoom() {
  const [one, two] = ['surfniho', 'surfbanshee'];
  console.log(`\nsurfroom: ${placeOf(one)} with a surfer and a filmer, then ${placeOf(two)}`);
  const kite = bot('Kite Runner', 577);
  const moss = bot('Moss Comet', 579);
  const room = await hostRoom(kite, {
    name: 'Big wave', way: 'freestyle', map: one, mapName: placeOf(one), scale: 50, game: 'drift',
  });
  const surfer = onTheSea(kite, one, { skill: 0.9, seed: 5 });
  const filmer = onTheSea(moss, one);
  const seed = (name, map) => seedFor({ met: true, name, map });
  let page = null;
  let web = null;
  const yes = (e, ms = 20000, p = page) => p.until(e, ms).then(() => true, () => false);
  const R = '(window.__ride && window.__ride())';
  const DH = 'window.__downhill()';
  const guest = `${DH}.bikes.guests.find((g) => g.on && g.name === 'Kite Runner')`;
  const nice = (p) => p.evaluate("(document.querySelector('#tg') || {}).innerText || ''");
  try {
    await joinRoom(moss, room.code, kite.s.invite);
    surfer.hands = 'surf';
    filmer.hands = 'film';
    await until(() => surfer.k !== null, 8000);
    kite.s.link.raceSend({ t: 'drStart', kind: 'race', ms: 480000 });
    await wait(4000);

    page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=${one}&unlock=1`, seed('Tube Pilot', one));
    const shot = shooter(page, 'surfroom');
    await joinByCode(page, room.code);
    check('somebody who comes in while a heat is on is in the room', await yes(`${T} && window.__together().inRoom`, 30000));
    check('they are told so, and what they can do meanwhile', await yes("/A heat is on[^]*gets you a board/.test(document.body.innerText)", 60000));
    check('with nothing of the room\'s over it', !(await overlaps(page, '#tg .tg-banner', ['.banner'])));
    await shot('late');
    await page.tap('KeyB');
    await wait(900);
    check('and B puts nobody on a board in the middle of it', !(await page.evaluate(`Boolean(${R})`)));
    let off = await seasApart(page, surfer);
    check('one sea', off < 0.3, `${off.toFixed(3)} s apart; ${await whose(page, surfer)}`);
    check('the other surfer is on it, on a wave they can both see', await yes(`Boolean(${guest})`, 60000));
    kite.s.link.raceSend({ t: 'drPit' });
    await page.until('window.__dogfight && window.__dogfight().state && window.__dogfight().state.phase === \'pit\'', 15000).catch(() => {});
    await page.tap('KeyB');
    check('once it is over B gets them a board', await yes(`Boolean(${R})`, 30000));
    await page.evaluate("(() => { const b = document.querySelector('.gs.is-setup .gs-go'); if (b) b.click(); return 1; })()");
    check('and the third is a camera on this page\'s ride', await yes(`${R}.live().some((f) => f.name === 'Moss Comet' && !f.bot)`, 60000));
    check('and not a surfer', await page.evaluate(`!${DH}.bikes.guests.some((g) => g.on && g.name === 'Moss Comet')`));

    const goes = surfer.rides;
    kite.s.link.raceSend({ t: 'drStart', kind: 'race', ms: 480000 });
    check('a round is counted in for them too', await yes(`${R}.gateUntil > performance.now()`, 15000));
    await shot('counted');
    check('and the page is towed in off it', await yes(`['tow', 'ride'].includes(${R}.state) && performance.now() > ${R}.gateUntil - 6000`, 60000));
    kite.s.link.raceSend({ t: 'drMark', marks: [74, 31], kit: 4 });
    check('the table has the two of them, best first', await yes(`(() => { const q = ${R}.standings(); return q.length === 2 && q[0].name === 'Kite Runner' && q[0].marks.join() === '7.4,3.1' && q[1].me; })()`), JSON.stringify(await page.evaluate(`${R}.standings()`)));
    check('and nobody who only films', await page.evaluate(`!${R}.standings().some((q) => q.name === 'Moss Comet')`));
    check('the other one keeps surfing', await until(() => surfer.rides > goes, 60000));

    /* THE BOARD IS GONE for ten seconds, and the sea is not. */
    /* asked twice in the same way: the sea of a picture, and when it was made */
    const sea = `new Promise((r) => requestAnimationFrame(() => r([${DH}.clock.t, Date.now()])))`;
    const [at, then] = await page.evaluate(sea);
    await killBoard();
    await page.until(`${T} && ['retrying', 'connecting'].includes(window.__together().link)`, 8000);
    await wait(10000);
    const during = await page.evaluate(sea);
    check('the sea goes on while the board is gone', Math.abs((during[0] - at) - (during[1] - then) / 1000) < 0.4, `${((during[0] - at) - (during[1] - then) / 1000).toFixed(2)} s off in ten`);
    check('and the page is still on the wave', await page.evaluate(`Boolean(${R}) && document.body.classList.contains('is-riding')`));
    await shot('board-gone');
    await freshBoard();
    check('back in when it is', await yes(`${T} && window.__together().inRoom`, 30000) && await until(() => kite.s.inRoom && moss.s.inRoom, 20000));
    check('still surfing', await page.evaluate(`Boolean(${R}) && document.body.classList.contains('is-riding')`));
    await wait(5000);
    off = await seasApart(page, surfer);
    check('and it is one sea again', off < 0.3, `${off.toFixed(3)} s apart; ${await whose(page, surfer)}`);
    check('with the friend on it', await yes(`Boolean(${guest})`, 60000));

    /* A FRIEND ON THE WEB, who has neither of these waves. */
    web = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=surf`, seed('Web Pilot', 'surf'));
    const webShot = shooter(web, 'surfroom');
    await joinByCode(web, room.code);
    check('a friend on the web is told where that wave is', await sheetIs(web, 'cant').then(() => true, () => false) && new RegExp(`${placeOf(one)}, which is in webFPV on Steam`).test(await nice(web)), (await nice(web)).replace(/\s+/g, ' ').slice(0, 260));
    await wait(700);
    await webShot('web-door');
    await web.close();
    web = null;

    /* THE HOST TAKES THE ROOM to a wave that breaks the other way. */
    await wait(3000);
    kite.s.link.mapVote(two, placeOf(two), 50);
    check('the room is asked to follow to another wave', await yes(SEES(`Kite Runner is taking the room there`, '#tg .tg-vote'), 15000));
    await shot('asked');
    await tapLoose(page, 'KeyY');
    moss.s.link.answerVote(true);
    check('the page goes there', await yes(`window.__map && window.__map().ready && window.__map().id === '${two}' && ${T} && window.__together().inRoom`, 120000));
    for (const [b, it] of [[kite, surfer], [moss, filmer]]) {
      it.goes(two);
      if (b.s.link.moved) await joinRoom(b, room.code, b.s.link.moved.invite);
    }
    check('and they are on a board there', await yes(`Boolean(${R}) && document.body.classList.contains('is-riding')`, 60000));
    await page.evaluate("(() => { const b = document.querySelector('.gs.is-setup .gs-go'); if (b) b.click(); return 1; })()");
    check('with the friend', await yes(`Boolean(${guest})`, 60000));
    off = await seasApart(page, surfer);
    check('on one sea', off < 0.3, `${off.toFixed(3)} s apart; ${await whose(page, surfer)}`);
    check('that they stand on', await yes(`(() => { const g = ${guest}; if (!g) return false; const w = ${DH}.wet; return Math.abs(g.z) < 120 && w(g.x, g.y - 0.9, g.z) && !w(g.x, g.y + 1.6, g.z); })()`, 60000));
    await wait(1500);
    await shot('moved');
    endChecks(page, /thumbs\/drift\.jpg|assets\/cover|ERR_CONNECTION/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    if (page) await shooter(page, 'surfroom')('failed').catch(() => {});
  } finally {
    surfer.stop();
    filmer.stop();
    for (const b of [kite, moss]) b.s.leave();
    if (page) await page.close();
    if (web) await web.close();
  }
}

/*
 * RACE YOUR FRIENDS (the owner, 2026-12-22: "a gt3 race track where i can
 * race the cars vs bots or real people or chase all the same as the bikes").
 * The friend is a race of its own in Node (src/game/gt/race.js), a driver
 * at its wheel, saying where its car is as a page would and hearing the
 * page's: two pages' races, which have to come to the same order. The page
 * is given the room half way, seats bots, and its bots have to race on the
 * friend's side too.
 */
async function sceneGt() {
  console.log('\ngt: a grid of friends and bots, one set of lights, one order home');
  const map = 'gtring';
  const kite = bot('Kite Runner', 371);
  const room = await hostRoom(kite, {
    name: 'GT', way: 'freestyle', map, mapName: 'Ryusei Ring', scale: 50, game: 'drift',
  });
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=${map}&unlock=1`, seedFor({ met: true, name: 'Track Pilot', map }));
  const shot = shooter(page, 'gt');
  const R = 'window.__ride && window.__ride()';
  let race = null;
  let last = Date.now();
  let on = false;
  const heard = new Map();
  /* A driver who is not stopped by what a first gear start does to one put
   * in by hand: the driver's own car is the car. */
  let n = 0;
  let you = -1;
  let told = 0;
  const flown = new Set();
  /* the third car's second paint, and what its page says of its finish */
  const teller = new Teller((marks, kit) => kite.s.link.raceSend({ t: 'drMark', marks, kit }));
  const ears = new Heard();
  /* and then one they mixed themselves, for a car that is in the race */
  let mixed = [];
  const grid = (goIn, slot) => {
    const r = new Race({
      laps: goIn === null ? 9 : 1, level: 1, bots: 0, seed: 3, practice: goIn === null, you: kite.s.you, ...(goIn === null ? null : { goIn }), player: { car: 'raiko', slot: 0 },
    });
    const c = r.player;
    const d = new Driver(c.spec, { ...DRIVERS[0], name: 'Kite' }, 0.93, 5);
    c.slot = slot;
    c.model = d.car;
    c.bot = d;
    r.toGrid(c);
    return r;
  };
  const timer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(5, (now - last) / 1000);
    last = now;
    if (!kite.s.inRoom || !on || !race) return;
    for (let t = dt; t > 0; t -= 0.05) {
      race.step(Math.min(0.05, t), null);
    }
    for (const e of race.events) {
      if (e.kind === 'finish' && e.car === race.player && !race.practice) teller.finish(n, 0, 1, e.car);
    }
    race.events.length = 0;
    teller.frame(dt * 1000, 7, mixed);
    for (; told < kite.heard.length; told += 1) {
      const { name, data } = kite.heard[told];
      const f = name === 'drMark' && !race.practice ? ears.hear(data.by, data.marks, n) : null;
      if (f) race.told(f.who ? 200 + f.who : data.by, 1 - f.down, f.time, f.penalty);
    }
    kite.s.eachRemote((id, p) => {
      if (!(p.ride & 0x20)) return;
      /* (the props turning are a drift car's, and it is not in the race) */
      if (p.spinning) flown.add(id);
      heard.set(id, p.ride);
      const yaw = Math.atan2(2 * (p.qw * p.qy + p.qx * p.qz), 1 - 2 * (p.qy * p.qy + p.qz * p.qz));
      const was = heard.get(`at${id}`) || { x: p.px, z: p.pz, t: now - 50 };
      const k = 1000 / Math.max(1, now - was.t);
      race.guest(id, {
        x: p.px, y: p.py, z: p.pz, hx: Math.cos(yaw), hz: -Math.sin(yaw), vx: (p.px - was.x) * k, vz: (p.pz - was.z) * k, k: id, car: 'shiden', name: String(id),
      });
      heard.set(`at${id}`, { x: p.px, z: p.pz, t: now });
    });
    const m = race.player.model;
    const yaw = Math.atan2(-m.hz, m.hx);
    /* the raiko is the third car: the second of the last two bits */
    kite.s.uplink(m.x, m.y, m.z, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2), false, 0, 0x20 | 0x80);
  }, 40);
  const order = (list) => list.join(' ');
  try {
    race = grid(null, 0);
    on = true;
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 90000);
    await landsIn(page);
    check('the friend is out in the car they picked, not on a quad', await page.until("window.__downhill().guests.some((g) => g.on && g.name === 'Kite Runner' && window.__downhill().bikes.bikes[g.k].entry.car === 'raiko')", 30000).then(() => true, () => false));
    check('and in the paint they picked', await page.until("window.__downhill().guests.some((g) => g.on && g.name === 'Kite Runner' && g.want === 2 && g.car === 'raiko' && g.paint === 1)", 15000).then(() => true, () => false), JSON.stringify(await page.evaluate("window.__downhill().guests.filter((g) => g.on).map((g) => [g.name, g.car, g.paint, g.want, g.k])")));
    await page.tap('KeyB');
    check('B puts the page in the garage', await page.until(`Boolean(${R} && (${R}).state === 'garage')`, 60000).then(() => true, () => false));
    /* (the whole page: most of the race cars' rows are behind More) */
    const page1 = "(() => { const m = document.querySelector('.gs.is-setup .is-more button'); if (m && /^More/.test(m.textContent)) m.click(); const s = document.querySelector('.gs.is-setup'); return [...s.querySelectorAll('.gs-row > span'), ...s.querySelectorAll('.gs-acts button')].map((e) => e.textContent).join(', '); })()";
    const rows = await page.evaluate(page1);
    check('whose page is a guest\'s: no laps, no rivals, no start that is the host\'s', rows === 'Car, Paint, Light, Assists, Gears, Controls, Driver\u2019s view, How to play, Get on the road, Drift cars, Leaderboard, Film it, Leave', rows);
    await wait(700);
    await shot('garage');
    check('nobody in the garage is a car on the road to anybody else', !heard.size, [...heard.keys()].join(', '));
    await page.evaluate("(() => { document.querySelector('.gs.is-setup .gs-go').click(); return 1; })()");
    mixed = saidPaint(3, { a: 10, b: 8, style: 5, num: 41 });
    check('on the road, the friend sees a car', await until(() => heard.size > 0, 10000));
    check('and is one in the page\'s own practice', await page.until(`(${R}).race.cars.some((c) => c.guest && c.name === 'Kite Runner' && c.on)`, 10000).then(() => true, () => false));

    you = await page.evaluate('window.__together().you');
    kite.s.link.sendJson({ t: 'makeHost', id: you });
    check('the page is given the room', await page.until('window.__roomBots().mine()', 10000).then(() => true, () => false));
    for (let i = 0; i < 3; i += 1) {
      await page.evaluate("window.__roomBots().add('pilot').then((x) => x)");
    }
    check('and seats three bots', await page.until('window.__roomBots().seats().length === 3', 10000).then(() => true, () => false));
    await page.evaluate(`(() => { (${R}).garage(); return 1; })()`);
    const mine = await page.evaluate(page1);
    check('the host\'s garage starts everybody\'s race', mine.includes('Race, everybody'), mine);
    const wears = `(() => { const D = window.__downhill(); const g = D.guests.find((q) => q.on && q.name === 'Kite Runner'); const b = g && D.bikes.bikes[g.k]; return b ? [b.mine || '', b.livery.num, b.car.material.map === b.car.map, b.car.material.map !== b.asMade].join() : ''; })()`;
    check('a friend in a paint of their own is in it by the next race, painted while nobody is driving', await page.until(`${wears} === '3.10.8.5.41,41,true,true'`, 5000).then(() => true, () => false), await page.evaluate(wears));
    await wait(500);
    await shot('host-garage');
    heard.clear();
    await page.evaluate("(() => { document.querySelector('.gs.is-setup .gs-go').click(); return 1; })()");
    const counted = await page.until(`(${R}).state === 'race' && (${R}).inRoom && (${R}).race.phase === 'grid'`, 15000).then(() => true, () => false);
    check('the board counts it in and the page is on the grid', counted);
    const g = JSON.parse(await page.evaluate(`JSON.stringify({ left: -(${R}).race.clock, slot: (${R}).player.slot, bots: (${R}).race.cars.filter((c) => c.bot).length, n: window.__dogfight().state.n })`));
    check('three bots in front of it', g.bots === 3 && g.slot >= 3, JSON.stringify(g));
    n = g.n;
    const ids = [kite.s.you, 203, 201, you, 202];
    check('in the place every page works out for it, and not the friend\'s', g.slot === slotIn(ids, you, n) && g.slot !== slotIn(ids, kite.s.you, n), JSON.stringify(ids));
    race = grid(g.left, slotIn(ids, kite.s.you, n));
    await page.evaluate(`(() => { const g = window.__ride(); g.laps = 1; g.race.laps = 1; return 1; })()`);
    check('the bots are cars to the friend', await until(() => [201, 202, 203].every((id) => (heard.get(id) & 0x20) === 0x20), 10000), [...heard.keys()].join(', '));
    check('and none of them one of the drift cars, who are not in the race', ![201, 202, 203].some((id) => flown.has(id)), [...flown].join(', '));
    await page.until(`(${R}).race.lights >= 3`, 20000).catch(() => {});
    await shot('lights');
    check('the two people have a grid slot each', await page.evaluate(`(() => { const c = (${R}).race.cars.filter((q) => !q.bot); return c.length === 2 && Math.abs(c[0].dist - c[1].dist) > 4; })()`));
    check('out they go', await page.until(`(${R}).race.phase === 'race'`, 20000).then(() => true, () => false));
    /* somebody to drive the page's */
    await page.evaluate(`import('/src/game/gt/driver.js').then((m) => { const G = ${R}; const c = G.player; const d = new m.Driver(c.spec, { ...m.DRIVERS[0], name: 'x' }, 0.9, 5); d.put(c.s, c.d, c.speed); c.model = d.car; c.bot = d; return 1; })`);
    await wait(9000);
    await shot('race');
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    const at = await page.evaluate(`(${R}).race.clock`);
    await wait(1500);
    check('the race does not stop for a menu', await page.evaluate(`(${R}).race.clock`) > at + 0.4);
    const pause = await page.evaluate("window.__ui.items().filter(Boolean).map((x) => x.label)");
    check('and the menu is a driver\'s, in a room', ['Camera', 'Assists', 'Film it'].every((x) => pause.includes(x)), pause.join(', '));
    await shot('pause');
    await page.evaluate("(() => { window.__ui.act('resume'); return 1; })()");
    check('over the line, the table', await page.until(`(${R}).table === true`, 180000).then(() => true, () => false));
    await page.until(`(${R}).race.finished()`, 60000).catch(() => {});
    await wait(1300);
    const there = JSON.parse(await page.evaluate(`JSON.stringify((${R}).result.list.map((c) => (c.player ? 'page' : (c.guest ? 'kite' : c.id))))`));
    const here = race.rank().map((c) => (c.player ? 'kite' : (c.id === you ? 'page' : c.id)));
    const times = (list) => list.map((c) => `${c.name}:${c.done ? c.time.toFixed(2) : `out ${c.dist.toFixed(0)}`}`).join(' ');
    console.log(`        page ${await page.evaluate(`(${times})((${R}).result.list)`)}\n        friend ${times(race.rank())}`);
    check('everybody comes home in the same order on both sides', order(there.map(String)) === order(here.map(String)), `${order(there)} / ${order(here)}`);
    const own = [await page.evaluate(`(${R}).player.time`), await page.evaluate(`(${R}).race.cars.find((c) => c.guest).time`), race.player.time, race.cars.find((c) => c.id === you).time];
    check('and the two people\'s times are the same on both, to the last figure', Math.abs(own[0] - own[3]) < 1e-6 && Math.abs(own[1] - own[2]) < 1e-6, own.map((t) => t.toFixed(3)).join(', '));
    const bots = async () => JSON.parse(await page.evaluate(`JSON.stringify((${R}).race.cars.filter((c) => c.bot && !c.player).map((c) => [c.id, c.time]))`)).map(([id, t]) => [id, t - race.cars.find((c) => c.id === id).time]);
    let apart = [];
    await until(async () => {
      apart = await bots();
      return apart.every((q) => Math.abs(q[1]) < 1e-6);
    }, 15000);
    check('and the bots\' as well', apart.length === 3 && apart.every((q) => Math.abs(q[1]) < 1e-6), apart.map((q) => `${q[0]} ${q[1].toFixed(3)}`).join(', '));
    await shot('table');
    check('no points for the room after one race', await page.evaluate("document.querySelector('.gt-night').hidden"));
    /* the same race told as another is a second one */
    await page.evaluate(`(() => { const g = ${R}; const was = g.race; g.race = Object.assign(Object.create(Object.getPrototypeOf(was)), was); g.tonight(); g.race = was; return 1; })()`);
    const night = await page.evaluate("[...document.querySelectorAll('.gt-night:not([hidden]) p')].map((p) => `${p.textContent}${p.className ? ' me' : ''}`).join(', ')");
    check('and after two, everybody\'s, the most first', /^1 {2}\D+\d*50/.test(night) && night.split(' me').length === 2 && /36/.test(night), night);
    await shot('night');
    /* The friend is home, and says so as a page does (DriftRoom.tell), or the
     * host would be asked whether to start over the top of them. */
    kite.s.link.raceSend({ t: 'drReel', n: await page.evaluate('window.__dogfight().state.n'), score: 0, done: true });
    await wait(600);
    await page.evaluate(`(() => { (${R}).again(); return 1; })()`);
    check('the host\'s Race again is everybody\'s, or the road to themselves till it can be', await page.until(`(${R}).state === 'race' && !(${R}).table`, 20000).then(() => true, () => false));
    on = false;
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    clearInterval(timer);
    kite.s.leave();
    await page.close();
  }
}

/*
 * DRIVE WITH FRIENDS (the owner, 2026-12-22: "i want the same treatment for
 * the drift cars": drive it, or film it, with bots or with people). One
 * friend in Node, who first drives round while the page looks on, then
 * drives in front of the page's own car, then films it from a quad.
 */
async function sceneDrive() {
  console.log('\ndrive: a friend in a car, driving with them, and being filmed by them');
  const map = 'drift';
  const C = driftCourse(trafficOf(driftDocument()), { id: map });
  const kite = bot('Kite Runner', 377);
  const room = await hostRoom(kite, {
    name: 'Sideways', way: 'freestyle', map, mapName: 'Drift Matsuri', scale: 50, game: 'drift',
  });
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=${map}`, seedFor({ met: true, name: 'Side Pilot', map }));
  const shot = shooter(page, 'drive');
  const R = 'window.__ride && window.__ride()';
  const DH = 'window.__downhill()';
  let me = null;
  const hearing = () => {
    kite.s.eachRemote((id, pose) => {
      me = { ...pose, id };
    });
    return me;
  };
  let hands = null;
  let s = C.startS;
  let clock = Date.now();
  const p = {};
  const here = { i: -1, s: 0, d: 0 };
  const drive = (dt, slip, side) => {
    s = (s + dt * 13) % C.length;
    roadAt(C, s, side, p);
    const yaw = Math.atan2(-p.hz, p.hx) + slip;
    kite.s.uplink(p.x, 0, p.z, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2), false, 0, 0x20 | (slip ? 0x40 : 0));
  };
  const timer = setInterval(() => {
    const now = Date.now();
    const dt = (now - clock) / 1000;
    clock = now;
    if (!kite.s.inRoom) return;
    if (hands === 'drive') {
      drive(dt, 0.5, 0);
    } else if (hands === 'lead' && hearing()) {
      /* sideways, eight metres up the road from the page's car, and going as
       * it goes */
      roadFind(C, me.px, me.pz, here, true);
      s = here.s + 8;
      drive(0, 0.5, 0);
    } else if (hands === 'film' && hearing()) {
      /* six metres off its nose side, up a little, looking at it */
      const x = me.px + 5;
      const z = me.pz + 4;
      const yaw = Math.atan2(x - me.px, z - me.pz);
      kite.s.uplink(x, me.py + 2.4, z, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2), true, 0, 0);
    }
  }, 33);
  try {
    hands = 'drive';
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 90000);
    const G = `${DH}.guests.list`;
    await landsIn(page);
    check('the friend is drawn as a car', await page.until(`${G}.some((g) => g.on && g.car.visible && g.name === 'Kite Runner')`, 30000).then(() => true, () => false));
    /* their own car in their own paint: the third one, the second paint */
    const [theirs, ...wanted] = JSON.parse(await page.evaluate("import('/src/car/cars-drift.js').then((m) => JSON.stringify([m.kitOf('v8', 1), m.DRIFT_BODIES.v8.id, m.DRIFT_BODIES.v8.liveries[1].name]))"));
    const wants = JSON.stringify(wanted);
    /* (and in the third number's hundreds, violet smoke) */
    kite.s.link.raceSend({ t: 'drMark', marks: [71, 64, 400], kit: theirs });
    check('and in the car and the paint they are in', await page.until(`JSON.stringify([${G}[0].car.body.id, ${G}[0].car.livery.name]) === ${JSON.stringify(wants)} && ${G}[0].body === ${G}[0].car.body && Boolean(${G}[0].car.root.parent)`, 15000).then(() => true, () => false), wants);
    check('with their smoke the colour they chose', await page.until(`Boolean(${G}[0].dye) && ${G}[0].dye.b > ${G}[0].dye.g`, 15000).then(() => true, () => false));
    // Until it is so, as on the circuit below: a busy machine's guest is still
    // getting up to speed when a set wait ends.
    const see = async () => JSON.parse(await page.evaluate(`JSON.stringify((() => { const g = ${G}[0]; const q = g.car.pose; return { y: g.y, v: q[21], slip: q[20], smoke: q[22], dist: g.dist }; })())`));
    const slides = (q) => Math.abs(q.slip) > 0.3 && q.smoke > 0.2 && q.dist > 2 && q.v > 5;
    let seen = await see();
    for (let n = 0; n < 40 && !slides(seen); n += 1) {
      await wait(300);
      seen = await see();
    }
    check('sliding, smoking and with its wheels turning', slides(seen), JSON.stringify(seen));
    await page.evaluate(`(() => { const g = ${G}[0]; window.__rideShot = setInterval(() => { window.__setCam(g.x + g.hx * 6 + g.hz * 4, 1.4, g.z + g.hz * 6 - g.hx * 4, g.x, 0.7, g.z); }, 16); return 1; })()`);
    await wait(1500);
    await shot('friend-drives');
    await page.evaluate('(() => { clearInterval(window.__rideShot); window.__setCam(null); return 1; })()');

    await page.tap('KeyB');
    check('B puts the page in a car', await page.until(`Boolean(${R}) && ${R}.state === 'garage'`, 60000).then(() => true, () => false));
    check('and there is no bot to battle in a room', !(await page.evaluate(`${R}.modes().some((m) => m[0] === 'battle')`)));
    await shot('garage');
    check('the friend is told which car this is', await until(() => kite.heard.some((x) => x.name === 'drMark' && x.data.kit === 0 && x.data.marks.length === 0), 15000), JSON.stringify(kite.heard.filter((x) => x.name === 'drMark').map((x) => x.data)));
    /* a car with nobody driving it yet is on nobody's road (drive.js wire) */
    check('and not that it stands on the line while its driver is in the garage', await until(() => hearing() && (me.ride & 0x20) === 0, 10000));
    await page.evaluate(`(() => { ${R}.begin('free'); return 1; })()`);
    check('the friend hears a car', await until(() => hearing() && (me.ride & 0x20) === 0x20, 10000));
    /* the page's car goes where the friend is going, a little behind */
    await page.evaluate(`(() => { const r = ${R}; const me = r.me; me.seat(${G}[0] ? r.C.startS : 0, 0, 0); return 1; })()`);
    s = C.startS + 14;
    await page.evaluate("(() => { window.__input.keys.add('KeyW'); return 1; })()");
    check('a drive with them in it is kept', await page.until(`${R}.take.n > 60`, 90000).then(() => true, () => false));
    const kept = JSON.parse(await page.evaluate(`JSON.stringify((() => { const t = ${R}.take; return { n: t.n, g: t.g.filter((q) => q && q.length === 1).length }; })())`));
    check('with the friend\'s car in the film', kept.g > kept.n * 0.8, JSON.stringify(kept));
    await shot('together');
    hands = 'lead';
    check('close behind them is a tandem, and says so', await page.until(`${R}.mate && ${R}.mate.name === 'Kite Runner' && ${R}.hud.vs.hidden === false && ${R}.lead.gap < 9 && Math.abs(${R}.lead.slip) > 0.3`, 20000).then(() => true, () => false), await page.evaluate(`JSON.stringify([${R}.lead, ${R}.hud.vs.innerText])`));
    check('off the room\'s own chip', await page.evaluate("(() => { const a = document.querySelector('.dr-vs').getBoundingClientRect(); const b = document.querySelector('#tg .roomchip').getBoundingClientRect(); return a.top >= b.bottom || a.right <= b.left; })()"));
    await shot('tandem');
    /* a horn each way, in the numbers a room passes on already (smokes.js) */
    const blown = `${G}[0].honks`;
    const before = await page.evaluate(blown);
    kite.s.link.raceSend({ t: 'drMark', marks: [71 + 200, 64, 400], kit: theirs });
    check('a friend\'s horn is heard, once, and their smoke is the colour it was', await page.until(`${blown} === ${before} + 1 && ${R}.honkBy === ${G}[0].id && ${G}[0].dye.b > ${G}[0].dye.g`, 10000).then(() => true, () => false), await page.evaluate(`JSON.stringify([${blown}, ${R}.honkBy, ${R}.honkMs])`));
    await page.tap('KeyH');
    check('and they hear the page\'s', await until(() => kite.heard.some((x) => x.name === 'drMark' && x.data.marks.join() === '0,1'), 10000), JSON.stringify(kite.heard.filter((x) => x.name === 'drMark').map((x) => x.data.marks)));
    hands = 'drive';
    await page.evaluate("(() => { window.__input.keys.delete('KeyW'); return 1; })()");
    await page.tap('KeyF');
    check('F plays it', await page.until(`${R}.state === 'film' && ${R}.take.screen`, 10000).then(() => true, () => false));
    await wait(1500);
    const film = JSON.parse(await page.evaluate(`JSON.stringify((() => { const t = ${R}.take; const e = t.edit; const g = ${G}[0]; const a = t.friendAt(e.i, 0); return { at: a && [a[0], a[2]], car: [g.car.pose[0], g.car.pose[2]], live: [g.x, g.z], seen: g.car.visible }; })())`));
    check('and the friend is where they were, not where they are', film.at && film.seen && Math.hypot(film.at[0] - film.car[0], film.at[1] - film.car[1]) < 2.5, JSON.stringify(film));
    await shot('film-together');
    await page.tap('Escape');
    check('closed, the friend is live again', await page.until(`${R}.state !== 'film' && !${DH}.guests.held && ${G}.some((g) => g.on && g.car.visible)`, 10000).then(() => true, () => false));

    hands = 'film';
    check('on a quad, the friend is no longer a car', await page.until(`!${G}.some((g) => g.on)`, 15000).then(() => true, () => false));
    check('and is a camera on the page\'s car', await page.until(`${R}.live().some((f) => f.name === 'Kite Runner' && !f.bot)`, 15000).then(() => true, () => false));
    kite.s.link.raceSend({ t: 'drStart' });
    check('a round holds the car on the line', await page.until(`${R}.gateUntil > 0 && ${R}.state === 'wait' && ${R}.mode === 'run'`, 15000).then(() => true, () => false));
    await page.evaluate("(() => { window.__input.keys.add('KeyW'); return 1; })()");
    await wait(900);
    check('whatever the driver does', await page.evaluate(`!(${R}.gateUntil > 0) || (${R}.state === 'wait' && ${R}.me.car.speed < 0.5)`));
    await shot('count');
    check('and lets it go at GO', await page.until(`${R}.state === 'run' && ${R}.me.car.speed > 3`, 40000).then(() => true, () => false));
    await page.evaluate(`(() => { const r = ${R}; r.camFriend = true; r.friend = r.live()[0] ? r.live()[0].id : 0; return 1; })()`);
    await wait(1200);
    await shot('friends-camera');
    await page.until(`${R}.take.n > 70`, 60000).catch(() => {});
    const took = JSON.parse(await page.evaluate(`JSON.stringify((() => { const t = ${R}.take; return { n: t.n, f: t.f.filter(Boolean).length }; })())`));
    check('the run keeps what the friend\'s camera saw', took.f > took.n / 3, JSON.stringify(took));
    await page.evaluate(`(() => { const r = ${R}; r.me.went = r.C.runLength; return 1; })()`);
    check('over the line, the film is cut from it', await page.until(`${R}.state === 'done' && ${R}.take.by.has('Kite Runner')`, 60000).then(() => true, () => false));
    await page.evaluate("(() => { window.__input.keys.delete('KeyW'); return 1; })()");
    const board = () => page.evaluate("[...document.querySelectorAll('.dr-room > div')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim()).join(' / ')");
    const total = await page.evaluate(`${R}.result.v.total`);
    check('the verdict has everybody in the room, the friend on their quad too', await page.until("document.querySelectorAll('.dr-room > div').length === 2", 5000).then(() => true, () => false), await board());
    check('and the friend is told what this run came to, and that it had help', await until(() => kite.heard.some((x) => x.name === 'drMark' && [total, total + 200].includes(x.data.marks[0]) && x.data.marks.slice(1).join() === [total, 50].join()), 9000), `${total}`);
    kite.s.link.raceSend({ t: 'drMark', marks: [93, 93, 0], kit: theirs });
    check('a friend\'s better run goes to the top as it comes in', await page.until("/Kite Runner/.test(document.querySelector('.dr-room > div').innerText) && /93/.test(document.querySelector('.dr-room > div').innerText)", 5000).then(() => true, () => false), await board());
    await shot('verdict');
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
    const rows = await page.evaluate("window.__ui.items().filter(Boolean).map((x) => x.label)");
    check('the pause menu is a driver\'s', rows.some((x) => /film/i.test(x)) && !rows.some((x) => /rider|bike|hill/i.test(x)), rows.join(', '));
    await shot('pause');
    await page.evaluate("(() => { window.__ui.act('ride-stop'); return 1; })()");
    check('out of the car, the friend hears a quad again', await until(() => hearing() && !me.ride, 20000));
    /* and a friend who is gone from one second to the next, in the middle of a
     * tandem: their car, their card and their camera go with them, and the
     * driving goes on */
    await page.evaluate("(() => { window.__ui.onRide('start'); return 1; })()");
    await page.until(`${R} && ${R}.state`, 20000);
    await page.evaluate(`(() => { const r = ${R}; r.begin('free'); r.me.seat(r.C.startS, 0, 0); r.held = false; return 1; })()`);
    s = C.startS + 14;
    hands = 'lead';
    await page.evaluate("(() => { window.__input.keys.add('KeyW'); return 1; })()");
    const paired = await page.until(`${R}.mate && ${R}.hud.vs.hidden === false`, 30000).then(() => true, () => false);
    await page.evaluate(`(() => { const r = ${R}; r.camFriend = true; r.friend = r.mate ? r.mate.id : 0; return 1; })()`);
    clearInterval(timer);
    kite.s.leave();
    const gone = await page.until(`!(${R}.mate) && ${R}.hud.vs.hidden && ${R}.live().length === 0 && ${G}.every((g) => !g.on && !g.car.visible)`, 20000).then(() => true, () => false);
    const on = await page.evaluate(`(() => { const r = ${R}; return new Promise((f) => { const a = r.runMs; setTimeout(() => f(JSON.stringify({ state: r.state, ms: r.runMs - a, speed: r.me.car.speed, mate: Boolean(r.mate), card: !r.hud.vs.hidden, live: r.live().length, cars: ${G}.filter((g) => g.on || g.car.visible).length, cam: r.cams.cam.every(Number.isFinite), near: Math.hypot(r.cams.cam[0] - r.me.car.x, r.cams.cam[2] - r.me.car.z) })), 1500); }); })()`).then(JSON.parse);
    check('a friend gone in the middle of a tandem takes their card, their car and their camera along, and the driving goes on', paired && gone && on.state === 'run' && on.ms > 200 && on.cam && on.near < 14, JSON.stringify([paired, gone, on]));
    await page.evaluate("(() => { window.__input.keys.delete('KeyW'); return 1; })()");
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    clearInterval(timer);
    kite.s.leave();
    await page.close();
  }
}

/*
 * DRIFT CARS AND RACE CARS IN ONE ROOM ON A CIRCUIT: which of the two a
 * friend is in is a bit of the pose they send, and either is drawn as what it
 * is by a page in either. One friend in Node, who changes cars.
 */
async function sceneDriveCircuit() {
  console.log('\ndrivecircuit: a friend in a drift car on a circuit, and then in a race car');
  const map = 'gtring';
  const kite = bot('Kite Runner', 379);
  const room = await hostRoom(kite, {
    name: 'Both', way: 'freestyle', map, mapName: 'Ryusei Ring', scale: 50, game: 'drift',
  });
  const page = await open(`/index.html?mp=1&unlock=1&board=${encodeURIComponent(boardOrigin)}&map=${map}`, seedFor({ met: true, name: 'Side Pilot', map }));
  const shot = shooter(page, 'drivecircuit');
  const R = '(window.__ride && window.__ride())';
  const DH = 'window.__downhill()';
  const yes = (p) => p.then(() => true, () => false);
  pick('gtring');
  const C = circuitCourse('gtring', 'Ryusei Ring', 0);
  const ground = circuitGround();
  let me = null;
  let sideways = true;
  let s = 20;
  let speed = 11;
  let clock = Date.now();
  const p = {};
  const timer = setInterval(() => {
    const now = Date.now();
    const dt = (now - clock) / 1000;
    clock = now;
    if (!kite.s.inRoom) return;
    kite.s.eachRemote((id, pose) => {
      me = { ...pose, id };
    });
    s += dt * speed;
    s = s > C.length - 20 ? 20 : s;
    roadAt(C, s, 0, p);
    const yaw = Math.atan2(-p.hz, p.hx) + (sideways ? 0.5 : 0);
    kite.s.uplink(p.x, ground.floor(p.x, p.z), p.z, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2), sideways, 0, 0x20 | (sideways ? 0x40 : 0x80));
  }, 33);
  try {
    await joinByCode(page, room.code);
    await page.until(`${T} && window.__together().inRoom`, 15000);
    await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 90000);
    const G = `(${DH}.drifters ? ${DH}.drifters.guests.list : [])`;
    const raced = `${DH}.guests.some((g) => g.on && g.name === 'Kite Runner')`;
    await landsIn(page);
    check('the friend is drawn as a drift car', await yes(page.until(`${G}.some((g) => g.on && g.car.visible && g.name === 'Kite Runner')`, 30000)));
    check('and not as a race car too', !(await page.evaluate(raced)));
    // Looked at until it is so, not once after a set wait: with other browsers
    // on the machine the guest's car was still turning into the slide at 1.2 s.
    const see = async () => JSON.parse(await page.evaluate(`JSON.stringify((() => { const g = ${G}[0]; const q = g.car.pose; return { off: +(g.y - ${DH}.ground.floor(g.x, g.z)).toFixed(2), slip: +q[20].toFixed(2), smoke: q[22] }; })())`));
    const slides = (q) => Math.abs(q.off) < 0.4 && Math.abs(q.slip) > 0.3 && q.smoke > 0.2;
    let seen = await see();
    for (let n = 0; n < 40 && !slides(seen); n += 1) {
      await wait(300);
      seen = await see();
    }
    check('on the road, sliding and smoking', slides(seen), JSON.stringify(seen));
    await page.evaluate(`(() => { const g = ${G}[0]; window.__rideShot = setInterval(() => { window.__setCam(g.x + g.hx * 6 + g.hz * 4, g.y + 1.4, g.z + g.hz * 6 - g.hx * 4, g.x, g.y + 0.7, g.z); }, 16); return 1; })()`);
    await wait(1200);
    await shot('friend-drifts');
    await page.evaluate('(() => { clearInterval(window.__rideShot); window.__setCam(null); return 1; })()');
    sideways = false;
    check('in the other car they are a race car', await yes(page.until(raced, 15000)));
    check('and the drift car is gone', await yes(page.until(`!${G}.some((g) => g.on)`, 5000)));
    sideways = true;
    await page.tap('KeyB');
    check('B is the race cars\' garage', await yes(page.until(`Boolean(${R}) && ${R}.state === 'garage' && !${R}.parts`, 60000)));
    await page.evaluate("(() => { [...document.querySelectorAll('.gs button')].find((b) => b.textContent === 'Drift cars').click(); return 1; })()");
    check('and Drift cars is theirs, with a friend about', await yes(page.until(`Boolean(${R}) && ${R}.parts && ${R}.state === 'garage'`, 40000)));
    check('with no bot to battle in a room', !(await page.evaluate(`${R}.modes().some((m) => m[0] === 'battle')`)));
    await page.evaluate(`(() => { const r = ${R}; r.begin('run'); return 1; })()`);
    check('the friend hears a drift car', await until(() => me && (me.ride & 0x20) === 0x20 && me.spinning === true, 15000), JSON.stringify(me && { ride: me.ride, spinning: me.spinning }));
    speed = 0;
    s = C.startS + 9;
    check('and is a car on the road with the page\'s own', await yes(page.until(`${G}.some((g) => g.on && g.car.visible && Math.hypot(g.x - ${R}.me.car.x, g.z - ${R}.me.car.z) < 16)`, 15000)), await page.evaluate(`JSON.stringify(${G}.map((g) => [g.on, Math.round(Math.hypot(g.x - ${R}.me.car.x, g.z - ${R}.me.car.z))]))`));
    await wait(600);
    await shot('together');
    await page.evaluate(`(() => { ${R}.toGarage(); return 1; })()`);
    await page.evaluate("(() => { [...document.querySelectorAll('.gs button')].find((b) => b.textContent === 'Race cars').click(); return 1; })()");
    check('Race cars is the race car again, and the friend still drawn', await yes(page.until(`Boolean(${R}) && !${R}.parts && ${R}.state === 'garage' && ${G}.some((g) => g.on && g.car.visible)`, 40000)));
    await page.evaluate("(() => { document.querySelector('.gs.is-setup .gs-go').click(); return 1; })()");
    check('and that is what the friend hears', await until(() => me && (me.ride & 0x20) === 0x20 && !me.spinning, 15000));
    endChecks(page, /thumbs\/drift\.jpg|assets\/cover/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    clearInterval(timer);
    kite.s.leave();
    await page.close();
  }
}

/*
 * HOSTING A MINI GAME IS SET UP AS THE SOLO GAME IS. The owner,
 * 2026-10-29 09:52Z: a double click on a map picking an arena flew it
 * with no bots and no buttons, "entering a mini game should be fool proof
 * in solo or multi player modes". With friends, a double click on the
 * room picker opened the room on a bare map. Now it asks Set the fight
 * (or Set the ribbons) and Arm up first, and the room opens with the bots
 * seated and the first round under way once the host is flying.
 */
async function sceneGameHost(game) {
  console.log(`\ngamehost: hosting ${game} from a double click`);
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=city`;
  const page = await open(at, seedFor({ met: true, name: 'Game Host', map: 'city' }));
  const shot = shooter(page, `gamehost-${game}`);
  const G = 'window.__dogfight && window.__dogfight()';
  try {
    await page.evaluate(`(() => { ${game === 'ribbon' ? "window.__ui.pickRibbons({ room: true })" : 'window.__ui.pickDogfightRoom()'}; return 1; })()`);
    await page.until("window.__ui.hostPick && document.querySelectorAll('.wp-card').length > 0", 15000);
    await wait(1500);
    const r = await page.evaluate(`(() => {
      const c = document.querySelector('.wp-card');
      c.scrollIntoView({ block: 'center', inline: 'center' });
      return 1;
    })()`);
    await wait(1500);
    const xy = await page.evaluate(`(() => {
      const b = document.querySelector('.wp-card').getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 3 };
    })()`);
    const mouse = (type, clickCount) => page.cdp.send('Input.dispatchMouseEvent', {
      type, x: xy.x, y: xy.y, button: 'left', clickCount,
    }, page.sessionId);
    await mouse('mouseMoved', 0);
    await mouse('mousePressed', 1);
    await mouse('mouseReleased', 1);
    await wait(80);
    await mouse('mousePressed', 2);
    await mouse('mouseReleased', 2);
    check('a double click on a map opens the game\'s own page first', await page.until("Boolean(document.querySelector('.df-page'))", 8000).then(() => true, () => false), String(r));
    await shot('set');
    for (let i = 0; i < 6; i += 1) {
      if (await page.evaluate("Boolean(document.querySelector('#tg .sheet') && [...document.querySelectorAll('#tg .sheet')].some((e) => e.getBoundingClientRect().width > 0))")) break;
      if (await page.evaluate("Boolean(document.querySelector('.df-page'))")) await page.tap('Enter');
      await wait(700);
    }
    check('then the room\'s own sheet', await sheetIs(page, 'host').then(() => true, () => false));
    await pressKey(page, 'open');
    check('the room opens, and is flown with no invite page between', await page.until(`${T} && window.__together().inRoom`, 20000).then(() => true, () => false));
    const seated = await page.until(`${G} && (() => { const g = window.__dogfight(); let k = 0; for (let i = 1; i < g.cap; i += 1) if (g.isBot[i] && !(g.puppet && g.puppet[i])) k += 1; return k >= 1; })()`, 15000).then(() => true, () => false);
    check('the bots picked on the page are seated, flown by the host', seated);
    const phase = game === 'ribbon' ? `${G} && window.__dogfight().state && ['count', 'live'].includes(window.__dogfight().state.phase)` : `${G} && ['count', 'live'].includes(window.__dogfight().state.phase)`;
    check('and the first round starts with them, no other press needed', await page.until(phase, 70000).then(() => true, () => false));
    await shot('round');
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    await page.close();
  }
}

/*
 * HOSTING GOAT HERDING OR DRIFT MATSURI IS SET UP AS THE SOLO GAME IS, as
 * sceneGameHost holds for the dogfight and ribbons: the Mini games page's
 * panel with friends asks Set the herd or Set the shoot first, and the
 * room opens on the map with those bots seated and the first round under
 * way once the host is flying.
 */
async function sceneMapGameHost(game) {
  console.log(`\ngamehost: hosting ${game} from the Mini games page`);
  const at = `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=city`;
  const page = await open(at, seedFor({ met: true, name: 'Game Host', map: 'city' }));
  const shot = shooter(page, `gamehost-${game}`);
  const G = 'window.__dogfight && window.__dogfight()';
  try {
    await page.until("window.__ui && window.__ui.screen", 15000);
    await page.evaluate(`(() => { window.__ui.act('gate-${game}-room'); return 1; })()`);
    check('the panel with friends opens the game\'s own page first', await page.until("Boolean(document.querySelector('.df-page'))", 30000).then(() => true, () => false));
    await shot('set');
    for (let i = 0; i < 6; i += 1) {
      if (await page.evaluate("Boolean(document.querySelector('#tg .sheet') && [...document.querySelectorAll('#tg .sheet')].some((e) => e.getBoundingClientRect().width > 0))")) break;
      if (await page.evaluate("Boolean(document.querySelector('.df-page'))")) await page.tap('Enter');
      await wait(700);
    }
    check('then the room\'s own sheet', await sheetIs(page, 'host').then(() => true, () => false));
    await pressKey(page, 'open');
    check('the room opens, and is flown with no invite page between', await page.until(`${T} && window.__together().inRoom`, 20000).then(() => true, () => false));
    check('as the game\'s room, on its map', await page.until(`${G} && window.__dogfight().room === true && (${game === 'goats' ? '!!window.__dogfight().herd' : game === 'ball' ? '!!window.__dogfight().ball' : game === 'infected' ? '!!window.__dogfight().infRules' : '!!window.__dogfight().film'})`, 120000).then(() => true, () => false));
    if (game === 'infected') {
      /* Midori Gakuen is whoops only (2026-11-08); the owner, 2026-11-11,
       * hosted Infected and flew a five inch. */
      const seat = await page.evaluate("JSON.stringify({ air: window.__ui.settings.airframe, map: window.__ui.settings.map, run: window.__craft().run })");
      check('Infected\'s room flies the whoop', JSON.parse(seat).air === 'whoop65' && JSON.parse(seat).run === 'whoop65', seat);
    }
    const seated = await page.until(`${G} && (() => { const g = window.__dogfight(); let k = 0; for (let i = 1; i < g.cap; i += 1) if (g.isBot[i] && !g.puppet[i]) k += 1; return k >= 1; })()`, 120000).then(() => true, () => false);
    check('the bots picked on the page are seated, flown by the host', seated);
    const begun = await page.until(`${G} && ['count', 'live'].includes(window.__dogfight().state.phase)`, 120000).then(() => true, () => false);
    const why = begun ? '' : await page.evaluate(`JSON.stringify({ phase: ${G} && window.__dogfight().state.phase, last: ${T} && window.__together().${game}Last ? window.__together().${game}Last() : null, screen: window.__ui.screen, seats: window.__roomBots && window.__roomBots() ? window.__roomBots().seats().length : -1 })`);
    check('and the first round starts with them, no other press needed', begun, why);
    await shot('round');
    if (game === 'infected') {
      await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()");
      await page.until("window.__ui.screen === 'paused'", 5000).catch(() => {});
      check('the room\'s pause shows the whoop as a picture, whoops only', await page.evaluate(`(() => {
        const it = window.__ui.items().find((i) => i.label === 'Quad');
        return Boolean(it) && it.info === true && /whoops only/.test(it.note) && (document.querySelector('.qp-mini-hover .qp-mini.is-chosen') || {}).dataset.craft === 'whoop65';
      })()`));
      await shot('pause');
    }
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    await page.close();
  }
}

/*
 * TWO PAGES, TWO ROOMS, THE FIRST RACE OF EACH. For a day the second room of
 * an evening never started: a page kept the number of the last race it was
 * counted into, and every room's first is one. And a race was over after a
 * film take's minute, so one more press put everybody back on the grid. The
 * board's clock is moved on rather than waited for, and nothing is drawn but
 * the pictures, which is what lets two pages share this machine.
 */
const NODRAW = "for (const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) { const real = WebGL2RenderingContext.prototype[k]; WebGL2RenderingContext.prototype[k] = function (...a) { if (window.__draw) real.apply(this, a); }; }";
async function sceneRounds() {
  console.log('\nrounds: a GT room from its card, a friend in it, and the next room after');
  const url = (map) => `/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=${map}`;
  const host = await open(url('gtring'), [seedFor({ met: true, name: 'Grid Host', map: 'gtring' }), NODRAW].join('\n'), { width: 960, height: 540 });
  let friend = null;
  const R = '(window.__ride && window.__ride())';
  const yes = (page, e, ms) => page.until(e, ms).then(() => true, () => false);
  const racing = `Boolean(${R}) && ${R}.state === 'race' && ${R}.inRoom === true && !${R}.race.practice`;
  const st = '(window.__dogfight && window.__dogfight() && window.__dogfight().state) || {}';
  const press = (page, sel) => page.evaluate(`(() => { const b = document.querySelector('${sel}'); if (b) b.click(); return Boolean(b); })()`);
  const picture = async (page, name) => {
    await page.evaluate('window.__draw = 1');
    await wait(900);
    await shooter(page, 'rounds')(name);
    await page.evaluate('window.__draw = 0');
  };
  const fromCard = async () => {
    await host.until("window.__ui && window.__ui.roomsOn && window.__ui.onFlyTogether", 60000);
    await host.evaluate("(() => { const u = window.__ui; u.settings.airframeAsked = true; u.act('gate-games'); u.gameDoor('mg-gtring'); return 1; })()");
    await host.until("Boolean(document.querySelector('.df-page'))", 30000);
    await wait(500);
    await host.evaluate("(() => { const b = [...document.querySelectorAll('.df-page button')].find((e) => /^Make a game$|with friends$/i.test(e.textContent.trim())); b.click(); return 1; })()");
    for (let i = 0; i < 8 && !(await host.evaluate("[...document.querySelectorAll('#tg .sheet')].some((e) => e.getBoundingClientRect().width > 0)")); i += 1) {
      if (await host.evaluate("Boolean(document.querySelector('.df-page'))")) await host.tap('Enter');
      await wait(700);
    }
    await sheetIs(host, 'host');
    await pressKey(host, 'open');
    await host.until(`${T} && window.__together().inRoom && Boolean(${R}) && ${R}.state === 'garage'`, 100000);
    return host.evaluate('window.__together().code');
  };
  const leave = async (page) => {
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-leave'); return 1; })()");
    await sheetIs(page, 'confirm');
    await pressKey(page, 'yes');
    await page.until('!window.__together().inRoom', 8000);
  };
  const firstRace = async (which, alone = false) => {
    const code = await fromCard();
    if (alone) {
      await press(host, '.gs.is-setup .gs-go');
      check(`${which}: with nobody else here yet, the yellow button puts the host on the road to practise`, await yes(host, `${R}.state === 'race' && ${R}.race.practice`, 8000) && /Nobody else is here yet/.test(await host.evaluate("(document.querySelector('#tg .toast') || {}).textContent || ''")));
    }
    await joinByCode(friend, code);
    check(`${which}: the friend lands in the garage, with the choice to film`, await yes(friend, `Boolean(${R}) && ${R}.state === 'garage' && [...document.querySelectorAll('.gs button')].some((b) => b.textContent === 'Film it')`, 90000));
    await wait(600);
    if (alone) {
      await host.tap('KeyG');
    } else {
      check(`${which}: the host's yellow button starts it`, await press(host, '.gs.is-setup .gs-go'));
    }
    check(`${which}: its first race starts for the host`, await yes(host, racing, 12000), JSON.stringify(await host.evaluate(st)));
    check(`${which}: and for the friend`, await yes(friend, racing, 12000), JSON.stringify(await friend.evaluate(st)));
  };
  try {
    friend = await open(url('gtring'), [seedFor({ met: true, name: 'Grid Friend', map: 'gtring' }), NODRAW].join('\n'), { width: 960, height: 540 });
    await firstRace('room one', true);
    check('it is a race to the board, and not a film take', await yes(host, `(${st}).phase === 'live' && (${st}).kind === 'race'`, 12000), JSON.stringify(await host.evaluate(st)));
    /* Eighty seconds, in steps no page is taken for gone in: the board shuts
     * a line that has said nothing for seventy. */
    for (let i = 0; i < 4; i += 1) {
      board.kill('SIGUSR2');
      await wait(1000);
    }
    check('and is still on more than a minute later', await host.evaluate(`(${st}).phase`) === 'live' && await friend.evaluate(racing), JSON.stringify(await host.evaluate(st)));
    await host.tap('KeyG');
    check('G asks the host before it starts it again', await yes(host, "/Friends are still racing. Start again/.test((document.querySelector('#tg .tg-banner') || {}).textContent || '')", 4000));
    await wait(300);
    check('and has not started anything', await friend.evaluate(`(${st}).n`) === 1 && await friend.evaluate(`${R}.race.phase`) === 'race');
    await picture(host, 'asked');
    await wait(5200);
    await friend.tap('KeyG');
    check('G starts nothing for a friend, the ghost least of all', await friend.evaluate(`(${st}).n`) === 1 && await yes(friend, "/starts the next one/.test((document.querySelector('#tg .toast') || {}).textContent || '')", 3000));

    await host.evaluate(`(() => { window.__ui.act('pause'); window.__ui.show('paused'); return 1; })()`);
    const cars = 'window.__downhill().guests.filter((g) => g.on).length';
    check('a driver in the menu comes to rest and is off the road', await yes(friend, `${cars} === 0`, 25000), String(await friend.evaluate(cars)));
    check('and out of the other\'s race', await yes(friend, `!${R}.race.cars.some((c) => c.guest && c.on)`, 3000));
    const rows = await host.evaluate("window.__ui.items().filter(Boolean).map((x) => x.label)");
    check('whose pause can start it again', rows.includes('Start again, everybody'), rows.join(', '));
    await host.evaluate("(() => { window.__ui.act('room-dr-start'); return 1; })()");
    check('and asks there too', await sheetIs(host, 'confirm').then(() => true, () => false) && /still racing/.test(await host.evaluate("document.querySelector('#tg').textContent")));
    await pressKey(host, 'yes');
    check('and on a yes, everybody is back on the grid', await yes(friend, `(${st}).n === 2 && ${racing} && ${R}.race.phase === 'grid'`, 12000) && await yes(host, `(${st}).n === 2 && ${racing}`, 5000), JSON.stringify(await friend.evaluate(st)));
    await friend.until(`(${st}).phase === 'live'`, 12000).catch(() => {});

    await friend.tap('KeyB');
    await friend.until(`!${R}`, 10000);
    await friend.tap('KeyB');
    check('somebody who gets in while it is on is told so', await yes(friend, "/A race is on/.test((document.querySelector('#tg .tg-banner') || {}).textContent || '')", 25000));
    await picture(friend, 'late');
    check('and with nobody else in it, the host starts the next at one press', await (async () => {
      await host.until(`(window.__ui.roomInfo || {}).drift && window.__ui.roomInfo.drift.racing === false`, 8000).catch(() => {});
      await host.tap('KeyG');
      return yes(friend, `(${st}).n === 3`, 8000);
    })());

    await leave(friend);
    await leave(host);
    await firstRace('room two');
    await picture(friend, 'room-two');
    endChecks(host, /thumbs\/drift\.jpg|assets\/cover/);
    endChecks(friend, /thumbs\/drift\.jpg|assets\/cover/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await picture(host, 'failed-host').catch(() => {});
    if (friend) await picture(friend, 'failed-friend').catch(() => {});
  } finally {
    await host.close();
    if (friend) await friend.close();
  }
}

/*
 * WHAT A ROOM CARRIES OF A GAME ON THE GROUND. The host moves the room to
 * another of its tracks: whoever was driving is in the game there too, and was
 * put down on a quad for a while. And a room with a game of its own on the
 * same map has nothing to get into: its B took a player out of the match.
 */
async function sceneRideMove() {
  console.log('\nridemove: a room moves from the circuit to the break, and a room of Ribbon at the break');
  const kite = bot('Kite Runner', 397);
  const room = await hostRoom(kite, {
    name: 'Track Hoppers', way: 'freestyle', game: 'drift', map: 'gtring', mapName: 'Ryusei Ring', scale: 100,
  });
  const page = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=gtring`, [seedFor({ met: true, name: 'Hop Pilot', map: 'gtring' }), NODRAW].join('\n'), { width: 960, height: 540 });
  const yes = (e, ms) => page.until(e, ms).then(() => true, () => false);
  const moss = bot('Moss Comet', 401);
  try {
    await joinByCode(page, room.code);
    check('a friend lands in the garage', await yes("Boolean(window.__ride && window.__ride()) && window.__ride().state === 'garage'", 90000));
    await wait(1500);
    kite.s.link.mapVote('surf', 'Ryujin Point', 100);
    check('and is asked to follow, there', await yes(SEES('Kite Runner is taking the room there', '#tg .tg-vote'), 10000));
    await tapLoose(page, 'KeyY');
    kite.s.link.answerVote(true);
    check('the page goes to the break', await yes(`window.__map && window.__map().ready && window.__map().id === 'surf' && ${T} && window.__together().inRoom`, 90000));
    check('and they are on a board there, not on a quad', await yes("Boolean(window.__ride && window.__ride()) && document.body.classList.contains('is-riding')", 60000));
    await page.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-leave'); return 1; })()");
    await sheetIs(page, 'confirm');
    await pressKey(page, 'yes');
    await page.until('!window.__together().inRoom', 8000);
    await freshBoard();
    const other = await hostRoom(moss, {
      name: 'Ribbon Bay', way: 'freestyle', game: 'ribbon', map: 'surf', mapName: 'Ryujin Point', scale: 100,
    });
    await joinByCode(page, other.code);
    await page.until(`${T} && window.__together().inRoom && window.__mode === 'flight' && window.__ui.screen === 'flight'`, 30000);
    await wait(2500);
    await tapLoose(page, 'KeyB');
    await wait(1500);
    check('in a room of Ribbon there, B takes nobody out of it', await page.evaluate('!window.__ride() && !window.__ui.riding'));
    endChecks(page, /thumbs\/drift\.jpg|assets\/cover/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shooter(page, 'ridemove')('failed').catch(() => {});
  } finally {
    for (const b of [kite, moss]) b.s.leave();
    await page.close();
  }
}

/*
 * A GAME ON THE GROUND WITH FRIENDS, FROM ITS OWN CARD: the first question's
 * "with friends", the room's own sheet, and the host is
 * in the game (a race car in its garage, the others straight out, since a
 * round may be about to start), with no quad and no invite page on
 * the way, and a friend who comes in by the code sees them.
 */
async function sceneCards(id, map) {
  console.log(`\ncards: ${map} with friends from the Mini games page`);
  const page = await open(`/index.html?mp=1&unlock=1&board=${encodeURIComponent(boardOrigin)}&map=city`, seedFor({ met: true, name: 'Card Host', map: 'city' }));
  const shot = shooter(page, `cards-${map}`);
  const kite = bot('Kite Runner', 379);
  const seen = new Map();
  let timer = 0;
  try {
    await page.until("window.__ui && window.__ui.screen && window.__ui.roomsOn && window.__ui.onFlyTogether", 30000);
    await page.evaluate(`(() => { const u = window.__ui; u.settings.airframeAsked = true; u.act('gate-games'); u.gameDoor('${id}'); return 1; })()`);
    await page.until("Boolean(document.querySelector('.df-page'))", 30000);
    await wait(600);
    await shot('door');
    await page.evaluate("(() => { const b = [...document.querySelectorAll('.df-page button')].find((e) => /^(Make a game|(Race|Drive|Ride|Surf) with friends)$/i.test(e.textContent.trim())); b.click(); return 1; })()");
    for (let i = 0; i < 8; i += 1) {
      if (await page.evaluate("[...document.querySelectorAll('#tg .sheet')].some((e) => e.getBoundingClientRect().width > 0)")) break;
      if (await page.evaluate("Boolean(document.querySelector('.df-page'))")) await page.tap('Enter');
      await wait(800);
    }
    check('with friends is the room\'s own sheet', await sheetIs(page, 'host').then(() => true, () => false));
    await shot('sheet');
    await pressKey(page, 'open');
    check('the room opens', await page.until(`${T} && window.__together().inRoom`, 30000).then(() => true, () => false));
    const up = await page.until("Boolean(window.__ride && window.__ride() && document.body.classList.contains('is-riding'))", 150000).then(() => true, () => false);
    check('and the host is in the game, not on a quad', up, up ? '' : JSON.stringify(await state(page)));
    /* a card opens its game's free track, on the web, and which one that is
     * is the list's to say: drifting's is not the car park it began in */
    const card = map === 'drift' ? FREE.drift : map;
    const on = await page.evaluate('window.__map().id');
    check('on the map of the card', on === card, on);
    await wait(2500);
    await shot('setup');
    kite.s.join(await page.evaluate('window.__together().code'), { invite: await page.evaluate('window.__together().invite || undefined') });
    timer = setInterval(() => {
      if (kite.s.inRoom) {
        kite.s.eachRemote((k, p) => seen.set(k, p.ride));
      }
    }, 50);
    await page.evaluate("(() => { const b = document.querySelector('.gs.is-setup .gs-go'); if (b) b.click(); return 1; })()");
    check('and out in it at one press or none', await page.until("!document.querySelector('.gs.is-setup')", 20000).then(() => true, () => false));
    check('and a friend who joins by the code sees them in it', await until(() => [...seen.values()].some((r) => (r & 0x20) === 0x20), 20000), [...seen].join(' '));
    /* The start a host presses has to reach the friend: for a day no room
     * opened from a card had a game, so nobody's race began but the host's. */
    check('the room is the game\'s, and not a free flight', Boolean(kite.s.room) && kite.s.room.game === 'drift', JSON.stringify(kite.s.room && kite.s.room.game));
    await wait(1500);
    check('with nothing laid over the whole of it', await page.evaluate("[...document.querySelectorAll('.surf-wipe')].every((e) => e.hidden || Number(e.style.getPropertyValue('--w')) < 0.9)"));
    await shot('out');
    endChecks(page, /thumbs\/drift\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shot('failed').catch(() => {});
  } finally {
    clearInterval(timer);
    kite.s.leave();
    await page.close();
  }
}

/*
 * QUAD BALL'S DOOR, two real pilots (the owner, 2026-10-30: "you go into a
 * match up, with bots to play with until you are matched with a IRL
 * player"). The first pilot's Quick match finds nothing, opens a listed
 * room sized for the match, goes straight into the air and kicks off with
 * a bot in every other seat. The second pilot's Quick match finds that
 * room and joins it: the newest bot gives up its seat and its side, and
 * the second pilot plays at once, two a side.
 */
async function sceneQuickBall() {
  console.log('\nquickball: two pilots meet in a Quad Ball quick match');
  const G = 'window.__dogfight && window.__dogfight()';
  const quick = async (page) => {
    /* Through the cover's Fly solo and its Freestyle maps, as a pilot
     * reaches the cards: the gate answered, then the shelf. A shelf opened
     * straight off the cover leaves the gate up, and the room's flight
     * into the stadium then waits on the cover for an answer. Marked as a
     * mini game's pick first, as the Mini games page's Quad Ball panel
     * does (ui.playMapGame): the Maps shelf has not listed Quad Ball
     * since it moved to that page, and this scene looked for its card
     * and found none, so quick match went unchecked from then on. */
    await page.evaluate("(() => { const u = window.__ui; if (u.onGate()) { u.craftGate = false; u.settings.airframeAsked = true; } u.mapGamePick = true; u.pickerShelfChosen('maps'); return 1; })()");
    await page.until('window.__ui.pickerLib', 60000);
    await wait(600);
    await page.evaluate("(() => { const u = window.__ui; u.pickerAction('fly', u.pickerEntries().find((e) => e.item && e.item.action === 'map:ball')); return 1; })()");
    await page.until("Boolean(document.querySelector('.df-door'))", 20000);
    await wait(500);
    await page.evaluate("(() => { document.querySelectorAll('.df-doorcard')[2].click(); return 1; })()");
    await page.until("Boolean(document.querySelector('.df-rows'))", 10000);
    await wait(500);
    await page.evaluate("(() => { document.querySelector('.df-page .qp-fly').click(); return 1; })()");
  };
  /* The first pilot starts in the town, so the room's own flight into the
   * stadium is part of the walk (it opened the door a second time). */
  const a = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=city`, seedFor({ met: true, name: 'First Pilot', map: 'city' }));
  const shotA = shooter(a, 'quickball-a');
  let b = null;
  try {
    await quick(a);
    check('the first quick match opens a room and flies straight in, no sheet to send a link from',
      await a.until(`${T} && window.__together().inRoom && window.__mode === 'flight' && !window.__together().sheet && window.__map && window.__map().ready && window.__ui.settings.map === 'ball'`, 150000).then(() => true, () => false), JSON.stringify(await state(a)));
    check('and the door is not asked a second time on the way in', await a.evaluate("!document.querySelector('.df-door')"));
    const st = await state(a);
    const listed = await (await fetch(`${boardOrigin}/api/rooms?way=freestyle`)).json();
    const mine = listed.rooms.find((r) => r.code === st.code);
    check('it is a listed Quad Ball room sized two a side', Boolean(mine) && mine.game === 'ball' && mine.max === 4 && mine.name === 'Quick match', JSON.stringify(mine));
    check('three bots take the other seats', await a.until('window.__roomBots && window.__roomBots() && window.__roomBots().seats().length === 3', 30000).then(() => true, () => false));
    check('and the match kicks off with no other press', await a.until(`${G} && ['count', 'live'].includes(window.__dogfight().state.phase)`, 90000).then(() => true, () => false),
      await a.evaluate(`JSON.stringify(${G} && window.__dogfight().state)`));
    await shotA('kicked-off');
    b = await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=ball`, seedFor({ met: true, name: 'Second Pilot', map: 'ball' }));
    const shotB = shooter(b, 'quickball-b');
    await quick(b);
    check('the second quick match joins the first pilot\'s room',
      await b.until(`${T} && window.__together().inRoom && window.__together().code === ${JSON.stringify(st.code)}`, 60000).then(() => true, () => false), JSON.stringify(await state(b)));
    check('a bot gives up its seat for them', await a.until('window.__roomBots().seats().length === 2', 20000).then(() => true, () => false));
    const you = (await state(b)).you;
    const rows = async (pg) => pg.evaluate(`(() => { const g = ${G}; return g && g.state ? JSON.stringify(g.state.rows) : '[]'; })()`);
    const playing = await b.until(`(() => { const g = ${G}; return Boolean(g && g.state && g.state.rows.some((r) => r.id === ${you})); })()`, 30000).then(() => true, () => false);
    check('and they play now, dealt a side', playing, await rows(b));
    /* The round began on the board before either page built its game, so
     * a page clock that started at 0 put its start below zero, and the
     * match sat frozen on both pages: the clock on 3:00, the ball held in
     * the air (2026-10-31, the owner: "quad ball has many bugs, in multi
     * player"). */
    const runs = (pg) => pg.until(`(() => { const g = ${G}; return Boolean(g && g.running && g.leftMs() > 0); })()`, 20000).then(() => true, () => false);
    check('the match runs on the joiner\'s page, not frozen', await runs(b), await b.evaluate(`JSON.stringify((() => { const g = ${G}; return g && { started: g.startedMs, clock: g.clockMs, phase: g.state.phase }; })())`));
    check('and on the host\'s', await runs(a));
    /* Each pilot starts at their own end: mint's place is pink's pad
     * mirrored, so a joiner dealt mint is not put on top of the host. */
    const end = await b.until(`(() => { const g = ${G}; const t = g.team[0]; return Math.abs(g.x[0]) > 10 && (t === 1 ? g.x[0] > 0 : g.x[0] < 0); })()`, 20000).then(() => true, () => false);
    check('the joiner is seated at their own side\'s end', end, await b.evaluate(`JSON.stringify((() => { const g = ${G}; return { team: g.team[0], x: g.x[0] }; })())`));
    const sides = JSON.parse(await rows(a));
    const count = [0, 1].map((t) => sides.filter((r) => r.team === t).length).join();
    check('two a side on the host\'s page', count === '2,2', JSON.stringify(sides));
    await wait(1500);
    await shotB('joined');
    /* The end of a match (the owner, 2026-11-01: "Once a game is over, do
     * we see a leader board? ... Do we get a rematch option? What about
     * when one leaves and the other wants to play?"). The host's page puts
     * the room on first to five and scores five, as its ball would. */
    const send = (msg) => a.evaluate(`(() => { window.__ballSend(${JSON.stringify(msg)}); return 1; })()`);
    await send({ t: 'blPit' });
    await send({ t: 'blSet', round: 'first5' });
    await send({ t: 'blStart' });
    await a.until(`(() => { const g = ${G}; return g && g.state.phase === 'live'; })()`, 20000);
    /* Each goal is sent until the board has counted it: the board holds
     * the ball for the kickoff after every goal, and refuses one inside it. */
    for (let k = 1; k <= 5; k += 1) {
      for (let tries = 0; tries < 20; tries += 1) {
        const n = await a.evaluate(`${G}.state.n`);
        await send({ t: 'blGoal', n, team: 0, by: -1 });
        await wait(700);
        if (await a.evaluate(`${G}.state.score[0] >= ${k}`)) break;
      }
    }
    const results = (pg) => pg.until("(() => { const r = document.querySelector('.df-result:not(.is-off)'); return Boolean(r && r.querySelectorAll('tr').length >= 5); })()", 20000).then(() => true, () => false);
    check('the match over, both pages show the results table with all four seats', await results(a) && await results(b), await a.evaluate(`JSON.stringify({ st: ${G}.state, over: ${G}.over, dis: ${G}.dismissed, res: [...document.querySelectorAll('.df-result')].map((r) => r.className + ':' + r.querySelectorAll('tr').length), screen: window.__ui.screen })`));
    const buttons = (pg) => pg.evaluate("[...document.querySelectorAll('.df-result:not(.is-off) .df-row button')].map((x) => x.textContent).join(',')");
    check('the joiner gets Rematch, Fly on and Leave, not only Fly on', (await buttons(b)) === 'Rematch,Fly on,Leave', await buttons(b));
    await shotB('results');
    await b.evaluate("(() => { document.querySelector('.df-result:not(.is-off) .df-btn.is-go').click(); return 1; })()");
    const line = (pg) => pg.evaluate("(document.querySelector('.df-result:not(.is-off) .df-keys') || {}).textContent || ''");
    check('one Rematch of two waits, and the host sees it', await a.until("(document.querySelector('.df-result:not(.is-off) .df-keys') || {}).textContent.startsWith('Rematch: 1 of 2')", 10000).then(() => true, () => false), await line(a));
    check('and the joiner\'s button says it is asked', await b.evaluate("document.querySelector('.df-result:not(.is-off) .df-btn.is-go').textContent === 'Rematch asked'"));
    await shotA('rematch-asked');
    await a.evaluate("(() => { document.querySelector('.df-result:not(.is-off) .df-btn.is-go').click(); return 1; })()");
    check('both asking starts the rematch on both pages',
      await a.until(`(() => { const g = ${G}; return g && ['count', 'live'].includes(g.state.phase) && !g.over; })()`, 15000).then(() => true, () => false)
      && await b.until(`(() => { const g = ${G}; return g && ['count', 'live'].includes(g.state.phase) && !g.over; })()`, 15000).then(() => true, () => false));
    await a.until(`(() => { const g = ${G}; return g && g.state.phase === 'live'; })()`, 20000);
    /* The joiner leaves mid match from the pause's Quit to title. */
    await b.evaluate("(() => { window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('room-title'); return 1; })()");
    check('the pilot who leaves lands on the Mini games page, on Quad Ball',
      await b.until("window.__ui.gatePage === 'games' && window.__ui.gameLast === 'mg-ball'", 20000).then(() => true, () => false),
      await b.evaluate("JSON.stringify({ page: window.__ui.gatePage, last: window.__ui.gameLast, screen: window.__ui.screen })"));
    check('and a bot takes their seat, so the one left still has a full match',
      await a.until(`(() => { const g = ${G}; const rows = g && g.state.rows; return window.__roomBots().seats().length === 3 && rows.length === 4 && !rows.some((r) => r.id === ${you}) && g.state.phase === 'live'; })()`, 15000).then(() => true, () => false),
      await rows(a));
    endChecks(a, /thumbs\/ball\.jpg/);
    endChecks(b, /thumbs\/ball\.jpg/);
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message}`);
    await shotA('failed').catch(() => {});
  } finally {
    await a.close();
    if (b) await b.close();
  }
}

/*
 * TWO PLAYERS WHO PRESS EVERYTHING, IN ONE ROOM (scripts/ride-monkey.js, with
 * company). One has the room and two bots in it, and starts a round now and
 * then; both press keys, buttons and pause rows out of a seed. Nothing may
 * throw or put a frame out, both have to be in the same round when it is
 * over, and each has to be able to walk out to a clean menu (2026-12-26).
 */
async function sceneRoomMonkey(map, mapName) {
  const seed = Number(opts.seed || 1);
  console.log(`\nroommonkey: ${mapName}, seed ${seed}`);
  let a = (seed * 7919 + map.length * 31 + map.charCodeAt(2)) >>> 0;
  const roll = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const any = (list) => list[Math.floor(roll() * list.length)];
  const kite = bot('Kite Runner', 371);
  const room = await hostRoom(kite, {
    name: 'Everything', way: 'freestyle', map, mapName, scale: 50, game: 'drift',
  });
  const near = hoverNear(kite);
  const low = "localStorage.setItem('webfpv.settings.v3', JSON.stringify({ ...JSON.parse(localStorage.getItem('webfpv.settings.v3') || '{}'), graphics: 'low', graphicsAuto: false })); window.open = () => null;";
  const pages = [];
  for (const name of ['Page One', 'Page Two']) {
    pages.push(await open(`/index.html?mp=1&board=${encodeURIComponent(boardOrigin)}&map=${map}&unlock=1`, `${seedFor({ met: true, name, map })}; ${low}`));
  }
  const did = pages.map(() => []);
  const press = async (i) => {
    const page = pages[i];
    const at = roll();
    if (at < 0.35) {
      const k = any(['KeyW', 'KeyA', 'KeyD', 'KeyS', 'Space', 'KeyQ', 'KeyE']);
      did[i].push(`${k}~`);
      await holdKey(page, k, 120 + Math.floor(roll() * 900));
    } else if (at < 0.62) {
      const k = any(['KeyV', 'KeyM', 'KeyN', 'KeyL', 'KeyC', 'KeyG', 'KeyR', 'KeyT', 'KeyB', 'KeyB', 'KeyH', 'Enter', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Escape', 'Escape']);
      did[i].push(k);
      await page.tap(k);
    } else {
      const [p, q] = [roll(), roll()];
      const what = await page.evaluate(`(() => { const u = window.__ui; const no = /leave|title|steam|bug|report|kick|ban|close|menu|quit|builder|feedback|change|map/i;
        if (u.screen === 'paused' && ${p} < 0.7) { const L = u.items().filter((x) => x && x.action && !no.test(x.action + ' ' + (x.label || ''))); const it = L[Math.floor(${q} * L.length)]; if (it) { u.act(it.action); return 'row ' + it.action; } }
        const B = [...document.querySelectorAll('button')].filter((b) => { if (b.disabled || no.test(b.textContent)) return false; const r = b.getBoundingClientRect(); if (r.width < 8 || r.height < 8) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(t && (t === b || b.contains(t))); });
        const b = B[Math.floor(${q} * B.length)]; if (!b) return ''; const says = b.textContent.trim().slice(0, 24); b.click(); return 'button ' + says; })()`);
      if (what) did[i].push(what);
      await wait(120);
    }
  };
  const wrong = (page) => page.evaluate("(() => { const f = window.__frameFault; const r = window.__ride && window.__ride(); const odd = r ? Object.keys(r).filter((k) => r[k] !== r[k]) : []; return f ? f.message + ' ' + (f.stack || '').split('\\n').slice(0, 5).join(' ') : odd.length ? 'not a number any more: ' + odd.join(' ') : !window.__together().inRoom && !window.__walked && !/retrying|connecting/.test(window.__together().link) ? 'out of the room: ' + JSON.stringify([window.__together().link, window.__together().sheet, document.querySelector('#tg').textContent.slice(0, 120)]) : ''; })()");
  const faults = (page) => page.errors.filter((e) => !/api\/|thumbs\/|ERR_|Failed to load resource/.test(e));
  const round = (page) => page.evaluate("(() => { const g = window.__dogfight && window.__dogfight(); return g && g.state ? `${g.state.phase} ${g.state.n}` : 'none'; })()");
  try {
    for (const page of pages) {
      await joinByCode(page, room.code);
      await page.until(`${T} && window.__together().inRoom`, 20000);
      await page.until("window.__mode === 'flight' && window.__ui.screen === 'flight'", 90000);
    }
    /* Leave room can be come upon by Down and Enter, as a player can: that
     * one is let back in by its code. */
    for (const page of pages) {
      await page.evaluate("(() => { const u = window.__ui; const was = u.roomLeft; u.roomLeft = function roomLeft(...a) { window.__walked = true; return was.apply(this, a); }; return 1; })()");
    }
    kite.s.link.sendJson({ t: 'makeHost', id: await pages[0].evaluate('window.__together().you') });
    await pages[0].until('window.__roomBots().mine()', 10000);
    for (let i = 0; i < 2; i += 1) {
      await pages[0].evaluate("window.__roomBots().add('pilot').then((x) => x)");
    }
    let bad = '';
    let rounds = 0;
    const end = Date.now() + Number(opts.secs || 90) * 1000;
    let next = Date.now() + 8000;
    while (Date.now() < end && !bad) {
      if (Date.now() > next) {
        next = Date.now() + 24000;
        did[0].push('(round)');
        rounds += await pages[0].evaluate("(() => { const u = window.__ui; if (u.screen === 'flight') { u.act('pause'); u.show('paused'); } if (u.screen !== 'paused' || !u.items().some((r) => r.action === 'room-dr-start')) return 0; u.act('room-dr-start'); const yes = document.querySelector('#tg [data-k=\"yes\"]'); if (yes) yes.click(); return 1; })()");
      }
      await Promise.all([press(0), press(1)]);
      for (const [i, page] of pages.entries()) {
        if (await page.evaluate('Boolean(window.__walked)')) {
          did[i].push('(left, and back in)');
          await page.until("window.__ui.screen === 'title'", 8000);
          await joinByCode(page, room.code);
          await page.until(`window.__together().inRoom && window.__mode === 'flight' && window.__ui.screen === 'flight'`, 60000);
          await page.evaluate('window.__walked = false');
        }
      }
      for (let i = 0; i < 2 && !bad; i += 1) {
        const w = await wrong(pages[i]);
        const e = faults(pages[i]);
        if (w || e.length) bad = `page ${i + 1}: ${w || e.slice(0, 2).join(' | ')} AFTER ${did[i].slice(-20).join(', ')}`;
      }
    }
    check(`${did[0].length} and ${did[1].length} presses and nothing broke`, !bad, bad || `${rounds} rounds started`);
    if (!bad) {
      check('both are in the same round', await until(async () => await round(pages[0]) === await round(pages[1]), 15000), `${await round(pages[0])} / ${await round(pages[1])}`);
      for (const [i, page] of pages.entries()) {
        for (let k = 0; k < 8 && await page.evaluate("window.__ui.screen !== 'paused' || Boolean(document.querySelector('.ct, .gl, .fs, .tp-page, .mp-wrap'))"); k += 1) {
          await page.tap('Escape');
          await wait(500);
        }
        check(`page ${i + 1}: Escape comes to the pause`, await page.evaluate("window.__ui.screen === 'paused'"), await page.evaluate("window.__ui.screen + ' ' + document.body.className"));
        await leaveRoom(page).catch(async (e) => check(`page ${i + 1} leaves the room`, false, `${e.message}: ${await page.evaluate("JSON.stringify([window.__ui.screen, window.__mode, window.__walked, window.__together().inRoom, window.__together().sheet, Boolean(window.__ride()), (document.querySelector('#tg') || {}).textContent.slice(0, 80)])")} AFTER ${did[i].slice(-20).join(', ')}`));
        await wait(1500);
        const left = await page.evaluate("JSON.stringify([window.__ui.screen, Boolean(window.__ride()), document.body.className.split(' ').filter((c) => /^is-(riding|gt|driving|film|lists)$/.test(c)).join(' '), document.querySelectorAll('.ct, .gl, .fs, .gs').length])");
        check(`page ${i + 1}: and out to a clean menu`, left === '["title",false,"",0]', left);
        check(`page ${i + 1}: and still no error`, !faults(page).length, faults(page).slice(0, 2).join(' | '));
      }
    }
  } catch (e) {
    failures += 1;
    console.log(`  FAIL  ${e.message} AFTER ${did[0].slice(-12).join(', ')} / ${did[1].slice(-12).join(', ')}`);
  } finally {
    clearInterval(near);
    await Promise.all(pages.map((page) => page.close()));
  }
}

try {
  if (wanted('host')) { await freshBoard(); await sceneHost(); }
  if (wanted('lobby')) { await freshBoard(); await sceneLobby(); }
  if (wanted('link')) { await freshBoard(); await sceneLink(); }
  if (wanted('race')) { await freshBoard(); await sceneRace(); }
  if (wanted('direct')) { await freshBoard(); await sceneDirect(); }
  if (wanted('steam')) { await freshBoard(); await sceneSteam(); }
  if (wanted('door')) { await freshBoard(); await sceneDoor(); }
  if (wanted('drop')) { await freshBoard(); await sceneDrop(); }
  if (wanted('tools')) { await freshBoard(); await sceneTools(); }
  if (wanted('late')) { await freshBoard(); await sceneLate(); }
  if (wanted('tabs')) { await freshBoard(); await sceneTabs(); }
  if (wanted('stream')) { await freshBoard(); await sceneStream(); }
  if (wanted('names')) { await freshBoard(); await sceneNames(); }
  if (wanted('keys')) { await freshBoard(); await sceneKeys(); }
  if (wanted('shelf')) { await freshBoard(); await sceneShelf(); }
  if (wanted('track')) { await freshBoard(); await sceneTrack(); }
  if (wanted('teach')) { await freshBoard(); await sceneTeach(); }
  if (wanted('gate')) { await freshBoard(); await sceneGate(); }
  if (wanted('watch')) { await freshBoard(); await sceneWatch(); }
  if (wanted('watchedge')) { await freshBoard(); await sceneWatchEdges(); }
  if (wanted('vote')) { await freshBoard(); await sceneVote(); }
  if (wanted('swap')) { await freshBoard(); await sceneSwap(); }
  if (wanted('overview')) { await freshBoard(); await sceneOverview(); }
  if (wanted('ribbon')) { await freshBoard(); await sceneRibbon(); }
  if (wanted('dogfight')) { await freshBoard(); await sceneDogfight(); }
  if (wanted('goats')) { await freshBoard(); await sceneGoats(); }
  if (wanted('downhill')) { await freshBoard(); await sceneDownhill(); }
  if (wanted('live')) { await freshBoard(); await sceneLive(); }
  for (const map of ['surf', ...Object.keys(SPOTS)]) {
    if (map === 'surf' ? wanted(map) : only.has(map)) { await freshBoard(); await sceneSurf(map); }
  }
  if (wanted('surfroom')) { await freshBoard(); await sceneSurfRoom(); }
  if (wanted('gt')) { await freshBoard(); await sceneGt(); }
  for (const [map, name] of [['dhsteps', 'Sakamichi Steps'], ['surf', 'Ryujin Point'], ['drift', 'Drift Matsuri'], ['gtring', 'Ryusei Ring']]) {
    if (wanted('groundpad') || only.has(`groundpad-${map}`)) { await freshBoard(); await sceneGroundPad(map, name); }
  }
  if (wanted('drive')) { await freshBoard(); await sceneDrive(); }
  if (wanted('drivecircuit')) { await freshBoard(); await sceneDriveCircuit(); }
  if (wanted('rounds')) { await freshBoard({ clock: true }); await sceneRounds(); }
  if (wanted('ridemove')) { await freshBoard(); await sceneRideMove(); }
  for (const [id, map] of [['mg-dhsteps', 'dhsteps'], ['mg-surf', 'surf'], ['mg-drive', 'drhoshi'], ['mg-gtring', 'gtring']]) {
    if (wanted('cards') || only.has(`cards-${map}`)) { await freshBoard(); await sceneCards(id, map); }
  }
  if (wanted('gamehost')) { await freshBoard(); await sceneGameHost('dogfight'); await freshBoard(); await sceneGameHost('ribbon'); }
  if (wanted('gamehostmaps')) { await freshBoard(); await sceneMapGameHost('goats'); await freshBoard(); await sceneMapGameHost('drift'); await freshBoard(); await sceneMapGameHost('infected'); }
  if (wanted('gamehostdrift')) { await freshBoard(); await sceneMapGameHost('drift'); await freshBoard(); await sceneMapGameHost('infected'); }
  if (wanted('gamehostinfected')) { await freshBoard(); await sceneMapGameHost('infected'); }
  for (const [map, name] of [['dhsteps', 'Sakamichi Steps'], ['surf', 'Ryujin Point'], ['drhoshi', 'Hoshizaka'], ['gtring', 'Ryusei Ring']]) {
    if (only.has('roommonkey') || only.has(`roommonkey-${map}`)) { await freshBoard(); await sceneRoomMonkey(map, name); }
  }
  if (wanted('gamehostball')) { await freshBoard(); await sceneMapGameHost('ball'); }
  if (wanted('quickball')) { await freshBoard(); await sceneQuickBall(); }
} finally {
  if (board) board.kill('SIGKILL');
  rmSync(scratch, { recursive: true, force: true });
}
console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exit(failures);
