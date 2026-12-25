/*
 * WHAT IS ON THE GLASS in the GT3 game: the garage page, the race's own
 * instruments and the results. Paper and ink like the rest of the shell, but
 * a car at two hundred and forty is looked past and not at, so in a race
 * there is as little of it as will do: the place and the lap top left, who
 * is round you under it, the time in the middle, the gear and the speed low
 * right, the lap's shape low left.
 *
 * Nothing is written to the page that has not changed since the last frame,
 * and nothing here is measured: every number is set and forgotten.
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

import { ring } from '../../maps/gtring/course.js';
import { PLANS } from './plans.js';
import { tr } from '../../i18n/i18n.js';
import { uiScale } from '../../ui/uiscale.js';

const CSS = `
.gt { --k: #17131f; --p: #fbf3e2; --ri: var(--k); position: absolute; inset: 0; z-index: 6; overflow: hidden; pointer-events: none; font-family: var(--ui-font); color: var(--p); user-select: none; -webkit-user-select: none; }
.gt [hidden] { display: none !important; }
.gt.is-paused > :not(.gt-black) { visibility: hidden; }
.gt.is-film > * { display: none !important; }
.is-riding .osd, .is-riding .banner, .is-riding .film-hud, .is-riding .touch-fly > :not(.touch-pause) { display: none !important; }
body.is-gt .df-hud { display: none !important; }
.gt-out { -webkit-text-stroke: 7px var(--k); paint-order: stroke fill; }
.gt-row { display: flex; align-items: center; height: 24px; background: var(--p); color: var(--k); margin-bottom: 2px; font: 900 13px/1 var(--ui-font); }
.gt-row:last-child { margin-bottom: 0; }
.gt-row i { font: 900 italic 14px/24px var(--ui-font); width: 27px; text-align: center; color: var(--p); background: var(--k); }
.gt-row u { width: 9px; align-self: stretch; }
.gt-row b { flex: 1; padding-left: 7px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.gt-row em { font: 800 12px/1 var(--ui-font); padding-right: 7px; font-variant-numeric: tabular-nums; opacity: .8; }
.gt-row.is-me { background: var(--amber); }
.gt-row.is-foe i { background: var(--red, #e8433f); }
.gt-tower.is-cut .gt-row:first-child { margin-bottom: 7px; }
.gt-dash { position: absolute; right: 30px; bottom: 26px; width: 274px; height: 128px; transform: rotate(-2.5deg); }
.gt-gear { position: absolute; left: 0; bottom: 6px; width: 92px; height: 104px; background: var(--k); border: 4px solid var(--p); box-shadow: 0 0 0 4px var(--k), 7px 7px 0 4px var(--k); font: 900 italic 88px/104px var(--ui-font); text-align: center; color: var(--p); }
.gt-dash.is-red .gt-gear { background: #e8433f; }
/* going backwards: an R in a box of its own colour, for the R that is a key
   is on this page too */
.gt-dash.is-back .gt-gear { background: #2f6fe0; }
.gt-speed { position: absolute; right: 0; bottom: 22px; text-align: right; }
.gt-speed b { font: 900 italic 76px/.8 var(--ui-font); -webkit-text-stroke: 9px var(--k); paint-order: stroke fill; font-variant-numeric: tabular-nums; }
.gt-speed span { position: absolute; right: 2px; bottom: -24px; font: 900 italic 15px/1 var(--ui-font); -webkit-text-stroke: 5px var(--k); paint-order: stroke fill; }
.gt-revs { position: absolute; left: 110px; right: 0; top: 0; height: 13px; display: flex; gap: 3px; }
.gt-revs i { flex: 1; background: #17131fbb; border: 2px solid var(--k); transform: skewX(-14deg); }
.gt-revs i.on { background: var(--mint); } .gt-revs i.on:nth-child(n+7) { background: var(--amber); } .gt-revs i.on:nth-child(n+10) { background: #ff5a48; }
.gt-dash.is-red .gt-revs i.on { background: #7fd0ff; }
.gt-pedals { position: absolute; left: 110px; bottom: 6px; width: 74px; display: grid; gap: 4px; }
.gt-pedals i { height: 6px; background: #17131faa; position: relative; } .gt-pedals i::after { content: ''; position: absolute; inset: 0; background: var(--mint); transform-origin: 0 50%; transform: scaleX(var(--v, 0)); } .gt-pedals i + i::after { background: #ff5a48; }
.gt-tyres { position: absolute; left: -76px; bottom: 6px; width: 60px; height: 84px; padding: 7px 5px; display: grid; grid-template-columns: 12px 12px; justify-content: space-between; gap: 18px 0; background: var(--k); border: 3px solid var(--p); box-shadow: 0 0 0 4px var(--k); box-sizing: border-box; }
.gt-tyres::before, .gt-tyres::after { content: ''; position: absolute; z-index: 1; left: 50%; transform: translateX(-50%); }
.gt-tyres::before { top: 4px; bottom: 4px; width: 14px; background: var(--p); clip-path: polygon(28% 0, 72% 0, 100% 14%, 100% 22%, 84% 34%, 84% 58%, 100% 70%, 100% 90%, 125% 90%, 125% 100%, -25% 100%, -25% 90%, 0 90%, 0 70%, 16% 58%, 16% 34%, 0 22%, 0 14%); }
.gt-tyres::after { top: 28px; width: 7px; height: 17px; background: var(--k); clip-path: polygon(0 0, 100% 0, 82% 28%, 82% 76%, 100% 100%, 0 100%, 18% 76%, 18% 28%); }
.gt-tyres i { position: relative; background: #4a4458; border-radius: 3px; overflow: hidden; } .gt-tyres i::before { content: ''; position: absolute; inset: 0; background: var(--mint); transform-origin: 50% 100%; transform: scaleY(var(--w, 1)); } .gt-tyres i.is-cold::before { background: #7fd0ff; } .gt-tyres i.is-warm::before { background: var(--amber); } .gt-tyres i.is-hot::before { background: #ff5a48; }
.gt-tyres b { --c: #b9b2c8; position: absolute; left: 17px; right: 17px; height: 14px; background: linear-gradient(90deg, var(--c) 0 3px, #0000 3px calc(100% - 3px), var(--c) calc(100% - 3px)); } .gt-tyres b.is-f { top: 14px; } .gt-tyres b.is-b { bottom: 14px; } .gt-tyres b.is-cold { --c: #7fd0ff; } .gt-tyres b.is-hot { --c: #ff5a48; }
.gt-fuel { position: absolute; left: -76px; bottom: 94px; width: 60px; text-align: center; font: 900 italic 15px/20px var(--face, Arial, sans-serif); color: var(--p); background: var(--k); box-shadow: 0 0 0 4px var(--k); }
.gt:not(.has-touch) .gt-dash.is-seat { transform: rotate(-2.5deg) scale(.6); transform-origin: 100% 100%; } .gt:not(.has-touch) .gt-dash.is-seat :is(.gt-gear, .gt-speed, .gt-revs, .gt-pedals) { display: none; } .gt:not(.has-touch) .gt-dash.is-seat :is(.gt-tyres, .gt-fuel) { left: auto; right: 0; transform: scale(1.5); transform-origin: 100% 100%; } .gt:not(.has-touch) .gt-dash.is-seat .gt-fuel { bottom: 138px; }
.is-watched > :is(.gt-dash, .gt-map, .gt-where, .gt-side) { visibility: hidden; }
.gt-map { position: absolute; left: 26px; bottom: 24px; width: 214px; height: 150px; overflow: visible; }
.gt-map path { fill: none; stroke-linejoin: round; stroke-linecap: round; }
.gt-map circle { stroke: var(--k); stroke-width: 2.5; }
.gt-call { position: absolute; left: 0; right: 0; top: 23%; text-align: center; font: 900 italic clamp(34px, 6vw, 84px)/1 var(--ui-font); color: var(--amber); -webkit-text-stroke: 12px var(--k); paint-order: stroke fill; text-shadow: 6px 6px 0 var(--k); transform: rotate(-3deg) scale(.7); opacity: 0; }
.gt-call.on { opacity: 1; transform: rotate(-3deg); transition: transform .12s cubic-bezier(.2,1.8,.4,1); }
@media (min-height: 481px) { .gt-call { top: max(23%, 184px); } }
.gt-call.is-bad { color: #ff7a62; } .gt-call.is-good { color: var(--mint); }
/* THE FLAG: a band of ink across the road behind the word, chequered along
 * both edges, in from the left; and for the first three, paper in the air.
 * Only once the car is nobody's to drive, and only ever moved, never drawn
 * again. */
.gt-band { position: absolute; left: -6%; right: -6%; top: calc(23% - clamp(14px, 2vw, 29px)); height: clamp(64px, 10vw, 142px); transform: rotate(-3deg); overflow: hidden; }
.gt-band canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; animation: gt-band .34s cubic-bezier(.2,.9,.3,1) both; }
.gt-band.is-off canvas { animation: gt-band-off .3s ease-in both; }
@keyframes gt-band { from { transform: translateX(-101%); } } @keyframes gt-band-off { to { transform: translateX(101%); } }
.gt-paper { position: absolute; inset: 0; overflow: hidden; } .gt-paper i { position: absolute; top: -26px; width: 13px; height: 20px; border: 2px solid var(--k); animation: gt-paper 3.4s linear both; }
@keyframes gt-paper { to { transform: translate3d(var(--x), 112vh, 0) rotate3d(1, .6, .3, var(--r)); } }
@media (prefers-reduced-motion: reduce) { .gt-band canvas { animation: none; } .gt-paper { display: none; } }
/* What race this is, along the bottom of the first look at the car. */
.gt-plate { position: absolute; left: 0; bottom: 44px; padding: 12px 34px 13px 26px; background: var(--p); color: var(--k); border: 5px solid var(--k); border-left: 0; box-shadow: 7px 7px 0 var(--k); transform: rotate(-1.5deg); transform-origin: 0 100%; visibility: hidden; }
.gt-plate b { display: block; font: 900 italic clamp(26px, 3.4vw, 50px)/1.05 var(--ui-font); } .gt-plate span { display: inline-block; margin: 7px 6px 0 0; padding: 3px 10px; background: var(--red, #e8433f); color: var(--p); font: 800 italic clamp(12px, 1.2vw, 17px)/1.2 var(--ui-font); }
/* (what to press is read from the seat, and not over this) */
.is-watched:has(> .gt-plate.on) ~ .gt-tip, .gt-tip.is-under { visibility: hidden; }
.is-watched > .gt-plate.on { visibility: visible; animation: gt-plate .3s cubic-bezier(.2,.9,.3,1) both; } @keyframes gt-plate { from { transform: rotate(-1.5deg) translateX(-104%); } }
/* and not over a pause in the first seconds: a child that asks to be visible is shown whatever hides its page */
.gt.is-paused .gt-plate.on { visibility: hidden; }
.gt.has-touch .gt-plate { bottom: 14px; } @media (max-width: 1100px) { .gt-plate { bottom: 18px; padding: 8px 20px 9px 16px; border-width: 4px; border-left: 0; } }
.gt-note { position: absolute; left: 50%; top: 128px; transform: translateX(-50%); padding: 8px 15px; background: var(--p); color: var(--k); border: 4px solid var(--k); font: 900 15px/1.2 var(--ui-font); white-space: nowrap; }
.gt-note.is-bad { background: #ff8d78; }
/* read from a chair with the eyes on the road, and from a sofa: what is wrong
   is as large as the gap is. A long word is set smaller where a card at the
   right would lie over its end: a newcomer's first lap wins one */
@media (min-width: 1101px) and (min-height: 621px) { .gt-note { font-size: 19px; } .gt-note.is-bad { font: 900 italic 25px/1.1 var(--ui-font); padding: 9px 18px 10px; box-shadow: 5px 5px 0 var(--k); } .gt .gt-tip { font-size: 17px; } .gt-flag { font-size: 20px; } .gt-note { top: 134px; } }
/* from the seat it is on the dark over the screen: lower it lay on the mirror,
   and what it says is often to look in it */
.gt:not(.has-touch) .is-inside:not(:has(> .gt-flag:not([hidden]))) > .gt-note { top: 74px; }
@media (min-width: 1101px) and (max-width: 1600px) { .gt-note.is-long:not(.is-bad) { font-size: 15px; } }
/* and under the lights while they are up: it was behind them */
.gt:has(> .gt-lights:not([hidden])) .gt-note { top: calc(15% + clamp(34px, 4.4vw, 60px) + 62px) !important; }
.gt-side { position: absolute; top: calc(52% - 66px); height: 132px; width: 58px; background: var(--k); clip-path: polygon(0 0, 44% 0, 100% 50%, 44% 100%, 0 100%, 52% 50%); opacity: 0; }
.gt-side::after { content: ''; position: absolute; inset: 7px 9px 7px 11px; background: var(--amber); clip-path: polygon(0 0, 36% 0, 100% 50%, 36% 100%, 0 100%, 62% 50%); }
/* (from the seat, under the door's mirror: it lay over the one thing that shows
   who it is) */
.gt:not(.has-touch) .is-inside > .gt-side { top: calc(70% - 66px); }
.gt-side.on { opacity: .95; } .gt-side.is-l { left: 256px; transform: scaleX(-1); } .gt-side.is-r { right: 40px; }
.gt-lights { position: absolute; left: 50%; top: 15%; transform: translateX(-50%) rotate(-1deg); display: flex; gap: 12px; padding: 14px 18px; background: var(--k); border: 5px solid var(--p); box-shadow: 0 0 0 5px var(--k); }
.gt-lights i { width: clamp(34px, 4.4vw, 60px); aspect-ratio: 1; border-radius: 50%; background: #3a2030; border: 4px solid #000; }
.gt-lights i { position: relative; } .gt-lights i.on { background: #ff3a2c; box-shadow: 0 0 26px #ff3a2caa; } .gt-lights i.on::after { content: ''; position: absolute; left: 20%; top: 16%; width: 30%; height: 24%; border-radius: 50%; background: #ffd2c0; transform: rotate(-24deg); }
.gt-tip { position: absolute; left: 50%; bottom: 40px; transform: translateX(-50%); max-width: 62vw; width: max-content; padding: 11px 17px; background: var(--p); color: var(--k); border: 4px solid var(--k); box-shadow: 6px 6px 0 var(--k); font: 800 15px/1.5 var(--ui-font); text-align: center; white-space: pre-line; }
.gt-rush { position: absolute; inset: 0; opacity: 0; }
.gt-rush canvas { position: absolute; width: 100%; height: 100%; animation: gt-rush .16s steps(1) infinite; }
@keyframes gt-rush { 50% { transform: scaleX(-1); } }
.gt.is-dry .gt-rush { display: block !important; opacity: .012 !important; } .gt.is-dry :is(.gt-delta, .gt-flag, .gt-note)[hidden] { display: block !important; opacity: .012; } .gt.is-dry :is(.gt-where, .gt-side) { opacity: .012; } .gt.is-dry :is(.gt-rush, .gt-delta, .gt-flag, .gt-note, .gt-where, .gt-side) { will-change: transform, opacity; }
.gt-black { position: absolute; inset: 0; background: var(--k); opacity: 0; transition: opacity .22s; } .gt-black.on { opacity: 1; transition: none; }
.gt-slip { position: absolute; left: 24px; top: 58px; display: flex; align-items: stretch; gap: 0; background: var(--cream, #fbf3e2); color: var(--k); border: 4px solid var(--k); box-shadow: 6px 6px 0 var(--k); transform: rotate(-1.5deg); }
.gt-pos { display: grid; place-items: center; min-width: 66px; padding: 0 9px; background: var(--k); color: var(--amber); font: 900 italic 40px/1 var(--ui-font); font-variant-numeric: tabular-nums; }
.gt-pos.is-up { color: var(--mint); } .gt-pos.is-down { color: #ff7a62; }
.gt-time { padding: 9px 18px 9px 14px; min-width: 132px; }
.gt-time b { display: block; font: 900 italic 38px/1 var(--ui-font); font-variant-numeric: tabular-nums; }
.gt-time.is-void b { color: #d9302c; }
.gt-time span { display: block; font: 800 13px/1.5 var(--ui-font); letter-spacing: .03em; font-variant-numeric: tabular-nums; }
.gt-time span:has(+ .gt-cupn:not(:empty)), .gt-time .gt-cupn { display: inline-block; } .gt-time .gt-cupn:empty { display: none; } .gt-time .gt-cupn:not(:empty) { margin-left: 9px; padding: 0 6px; background: var(--k); color: var(--p); } .gt-time .gt-cupn.is-first { color: var(--amber); }
.gt-time .gt-goal:not(:empty)::before { content: ''; display: inline-block; width: .62em; height: .62em; margin-right: .4em; border: 2px solid var(--k); border-radius: 50%; background: var(--medal, transparent); }
.gt-tower { position: absolute; left: 24px; top: 170px; width: 216px; background: var(--k); border: 3px solid var(--k); box-shadow: 4px 4px 0 #17131f66; }
.gt-delta { position: absolute; left: 50%; top: 24px; transform: translateX(-50%) rotate(-2deg); padding: 7px 14px; font: 900 italic 24px/1 var(--ui-font); color: var(--k); background: var(--mint); border: 4px solid var(--k); font-variant-numeric: tabular-nums; }
.gt-delta.is-slow { background: #ff8d78; }
/* and against whom, in the colour of the car that is them */
.gt-delta[data-who]:not([data-who=''])::after { content: attr(data-who); position: absolute; left: 50%; top: calc(100% + 1px); transform: translateX(-50%); padding: 4px 9px 5px; font: 800 13px/1 var(--ui-font); letter-spacing: .02em; white-space: nowrap; color: var(--who, var(--cream)); background: var(--k); }
.gt-where { position: absolute; left: 26px; bottom: 184px; font: 900 italic 24px/1 var(--ui-font); -webkit-text-stroke: 7px var(--k); paint-order: stroke fill; opacity: 0; transition: opacity .3s; }
.gt-where.on { opacity: 1; transition: none; }
.gt-res .ride-medals { --ri: var(--k); }
.gt-res .gt-page:not(.is-pick) { background: var(--mint); }
.gs.gt-res .gs-foot.is-results .gs-more:has(> button:nth-child(5)) { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 7px; } @media (max-width: 520px) { .gs.gt-res .gs-foot.is-results .gs-more:has(> button:nth-child(5)) { gap: 5px; grid-template-columns: repeat(3, minmax(0, 1fr)); } .gs.gt-res .gs-foot.is-results .gs-more button { font-size: 11.5px; line-height: 1.15; padding: 5px 1px; } }
/* a phone on its side with no next step beside it: this sheet is narrow, and
 * seven buttons in one line cut their words, so Ride again is over the rest */
@media (max-height: 480px) { .gs.gt-res .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(5)) { grid-template-columns: minmax(0, 1fr); gap: 6px; } .gs.gt-res .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(5)) .gs-first { grid-template-columns: minmax(0, 2fr) minmax(max-content, 1fr); } .gs.gt-res .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(5)) .gs-more button { font-size: 12px; padding-inline: 2px; letter-spacing: 0; } }
.gt-find { margin-top: 14px; padding: 8px 12px 9px; border: 3px solid var(--k); background: #fff; box-shadow: 4px 4px 0 var(--k); }
.gt-bend { all: unset; box-sizing: border-box; cursor: pointer; display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; align-items: baseline; color: var(--k); } .gt-bend b { font: 900 italic 17px/1.15 var(--ui-font); overflow-wrap: anywhere; } .gt-bend i { font: 900 italic 17px/1.15 var(--ui-font); font-variant-numeric: tabular-nums; } .gt-bend span { grid-column: 1 / span 2; font: 700 12.5px/1.25 var(--ui-font); text-wrap: balance; }
.gt-find .gt-bend { width: 100%; margin: 6px 0 0; padding: 4px 8px 5px; border: 2px solid var(--k); background: var(--cream); } .gt-find .gt-bend i { color: #d9302c; } .gt-bend:is(:hover, :focus-visible, .is-pad) { background: var(--amber); box-shadow: 0 0 0 3px var(--k); }
.gt-laps .gs-facts { gap: 4px 12px; } .gt-laps .gs-facts b { font-size: 19px; }
.gt-one { margin-top: 10px; min-width: 0; } .gt-one .gs-line { margin: 0 0 4px; }
.gt-bends { display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 6px; max-height: min(30vh, 210px); overflow-y: auto; padding: 4px 10px 6px 4px; } .gt-bends .gt-bend { grid-template-columns: 12px minmax(0, 1fr) auto; column-gap: 7px; align-items: center; min-height: 34px; padding: 3px 8px; background: #fff; border: 3px solid var(--k); } .gt-bends .gt-bend :is(b, i) { font-size: 13.5px; } .gt-bends .gt-bend u { width: 11px; height: 11px; border: 2px solid var(--k); border-radius: 50%; box-sizing: border-box; } .gt-bends .is-whole { display: block; grid-column: 1 / -1; background: var(--mint); font: 900 italic 15px/24px var(--ui-font); text-align: center; }
.gt-night[hidden] { display: none; } .gt-night p { padding: 0 6px; } .gt-night p + p { margin-top: 2px; } .gt-night p.is-me { background: var(--amber); }
.gt-find > b { display: block; font: 800 12px/1.3 var(--ui-font); }
.gt-find p { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; margin: 4px 0 0; }
.gt-find p b { font: 900 italic 17px/1.15 var(--ui-font); } .gt-find p i { font: 900 italic 17px/1.15 var(--ui-font); font-variant-numeric: tabular-nums; } .gt-find p span { grid-column: 1 / span 2; font: 700 12.5px/1.25 var(--ui-font); text-wrap: balance; }
@media (min-width: 1101px) and (min-height: 681px) { .gt-find { padding: 10px 16px 12px; border-width: 4px; } .gt-find > b { font: 900 italic 16px/1.2 var(--ui-font); } .gt-find p { margin-top: 7px; } .gt-find p b, .gt-find p i { font-size: 21px; line-height: 1.05; } .gt-find p i { color: #d9302c; } .gt-find p span { font-size: 15px; } }
@media (min-width: 1101px) and (min-height: 811px) { .gt-find p b, .gt-find p i { font-size: 25px; } .gt-find p span { font-size: 16.5px; } }
@media (min-width: 521px) and (min-height: 811px) { .gt-res .gt-table div { height: 25px; } }
@media (max-height: 480px), (max-width: 520px) { .gt-find { margin-top: 6px; padding: 4px 8px 5px; box-shadow: none; } .gt-find > b { font-size: 10.5px; } .gt-find p + p:not(.is-me) { display: none; } .gt-find p { margin: 0; } .gt-find p b, .gt-find p i { font-size: 14px; } .gt-find p span { font-size: 11px; } }
@media (max-height: 480px) { .gt-find .gt-bend { margin-top: 3px; padding: 1px 6px; min-height: 34px; align-content: center; } .gt-find .gt-bend + .gt-bend, .gt-find .gt-bend span { display: none; } .gt-find .gt-bend :is(b, i) { font-size: 14px; } }
@media (max-width: 520px) { .gt-find p { grid-template-columns: auto minmax(0, 1fr) auto; align-items: baseline; } .gt-find p span { grid-area: 1 / 2; } .gt-find p i { grid-area: 1 / 3; } }
@media (max-width: 480px) { .gt-res .gs-facts { display: grid; grid-template-columns: repeat(4, auto); justify-content: space-between; gap: 4px; font-size: 11px; } .gt-res .gs-facts b { font-size: 17px; white-space: nowrap; } }
.gt-table { margin: 6px 0 4px; font: 800 14px/1 var(--ui-font); font-variant-numeric: tabular-nums; }
.gt-table div { display: grid; grid-template-columns: 26px 9px 1fr 76px 84px; gap: 9px; align-items: center; height: 22.5px; border-top: 2px solid #17131f22; padding-right: 6px; }
.gt-table u { align-self: stretch; margin: 3px 0; box-shadow: 0 0 0 1px var(--k); } .gt-table i { font: 900 italic 15px/1 var(--ui-font); text-align: right; } .gt-table b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .gt-table span { text-align: right; }
.gs-title.has-cup { display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 14px; } .has-cup .gs-badge { justify-self: start; } .gt-trophy { width: auto; height: 92px; grid-row: span 2; transform: rotate(-5deg); } @media (max-height: 811px) { .gt-trophy { height: 66px; } }
.gt-shelf { display: flex; justify-content: center; gap: 22px; margin-top: 14px; padding: 0 12px; border-bottom: 9px solid #6b4a2b; } .gt-shelf div { display: flex; align-items: flex-end; gap: 5px; } .gt-shelf:empty { display: none; } .gt-shelf .gt-trophy { height: 84px; transform: none; } .gt-shelf b { font: 900 italic 22px/1.3 var(--ui-font); } @media (max-height: 811px) { .gt-shelf { display: none; } }
.gt-rounds { display: flex; gap: 6px; margin-top: 9px; } .gt-rounds div { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; padding: 5px 4px; border: 2px solid #17131f44; }
.gt-rounds svg { width: 100%; height: 30px; fill: none; stroke: #17131f66; stroke-width: 7; stroke-linejoin: round; } .gt-rounds b { font: 900 italic 14px/1 var(--ui-font); color: #17131f99; max-width: 100%; text-align: center; }
.gt-rounds .is-run { border-color: var(--k); } .gt-rounds .is-run svg { stroke: var(--k); } .gt-rounds .is-run b { color: var(--k); } .gt-rounds .is-next { flex-grow: 1.9; background: var(--amber); border-color: var(--k); } .gt-rounds .is-next svg { stroke: var(--k); } .gt-rounds .is-next b { color: var(--k); }
@media (max-height: 480px) { .gt-rounds svg { height: 22px; } }
.gt-ran { display: flex; flex-wrap: wrap; align-items: baseline; gap: 3px 12px; margin: 0; padding: 6px 4px 0; border-top: 2px solid #17131f22; font: 800 12px/1.3 var(--ui-font); font-variant-numeric: tabular-nums; } .gt-ran b { overflow: visible; } .gt-ran i { font: 900 italic 12px/1 var(--ui-font); margin-left: 4px; opacity: .7; } .gt-ran .is-best { color: #7b2fc4; } .gt-ran .is-void { text-decoration: line-through; opacity: .6; }
@media (max-height: 640px), (max-width: 520px) { .gt-ran { display: none; } }
.gt-table .is-me { background: var(--amber); } .gt-table .is-fast span:last-child { color: #7b2fc4; font-weight: 900; }
.gt-plan { position: absolute; right: 24px; top: 104px; padding: 12px 18px 14px; color: var(--k); background: var(--cream, #fbf3e2); border: 5px solid var(--k); box-shadow: 8px 8px 0 var(--k); transform: rotate(1deg); }
.gt-plan svg { display: block; width: 264px; height: 172px; overflow: visible; } .gt-plan path { fill: none; stroke-linejoin: round; }
.gt-plan b { display: block; margin-top: 10px; font: 900 italic 24px/1 var(--ui-font); } .gt-plan span { display: block; margin-top: 5px; font: 800 13px/1.35 var(--ui-font); }
.gt-touch { position: absolute; inset: 0; } .gt-touch > * { position: absolute; pointer-events: auto; touch-action: none; }
.gt-wheel { left: 0; bottom: 0; width: 46%; height: 66%; } .gt-wheel i { position: absolute; left: 34%; bottom: 46px; width: 66px; height: 66px; margin-left: -33px; border-radius: 50%; background: rgba(255,250,235,.55); border: 4px solid var(--k); }
.gt-touch button { font: 900 italic 15px/1 var(--ui-font); color: var(--k); background: rgba(255,250,235,.8); border: 4px solid var(--k); border-radius: 50%; box-shadow: 3px 3px 0 var(--k); user-select: none; -webkit-user-select: none; }
.gt-t-gas { right: 20px; bottom: 26px; width: 108px; height: 108px; } .gt-t-brake { right: 140px; bottom: 20px; width: 78px; height: 78px; }
.gt-touch :is(.gt-t-cam, .gt-t-back) { top: 12px; right: 104px; height: 44px; border-radius: 0; border-width: 3px; font-style: normal; padding: 0 13px; background: var(--cream, #fbf3e2); } .gt-touch .gt-t-back { right: 206px; }
.gt.has-touch .gt-map, .gt.has-touch .gt-where { display: none; } .gt.has-touch .gt-dash { right: 50%; margin-right: -106px; bottom: 6px; transform: scale(.66); transform-origin: 50% 100%; } .gt.has-touch .gt-tip { bottom: auto; top: 90px; box-sizing: border-box; max-width: min(62vw, 520px); }
/* (under the lamps while they are up: it covered them) */
.gt.has-touch .gt-lights:not([hidden]) ~ .gt-tip { top: calc(15% + clamp(34px, 4.4vw, 60px) + 54px); }
/* The marshals' flag, under where the gap comes up. */
.gt-flag { position: absolute; left: 50%; top: 76px; transform: translateX(-50%) skewX(-8deg); padding: 8px 16px; background: #ffd21f; color: var(--k); border: 4px solid var(--k); font: 900 italic 17px/1.1 var(--ui-font); white-space: nowrap; }
.gt-flag.is-blue { background: #2f6fe0; color: var(--p); }
/* A page over the pause, which hides everything else of the game's. */
.gt.gt-over { z-index: 62; pointer-events: auto; background: #17131fb8; overflow: auto; }
.gt-which { margin: 7px 0 6px; font: 800 13px/1.3 var(--ui-font); } .gt-which b { margin-right: 8px; padding: 1px 7px; background: var(--mint); }
.gt-list:has(> .ride-b-tabs button:first-child.is-on) > .gt-which { display: none; } .gt-laps .gt-list > .gt-which { display: block; }
/* twelve cars and the Post button under them, all in sight in the window a
   laptop's browser leaves: Post stood under the yellow button, half of it at
   768 high and the whole of it at 657 (2026-12-23). Closer first, then the
   table beside the numbers. */
@media (max-height: 800px) { .gt-table div { height: 22px; }
  /* a board that is not answering says so beside the button and not under it:
     the line under it pushed the page past the fold (2026-12-24) */
  .gt-list .ride-b-post ~ p { flex: 1 1 150px; margin: 0; font-size: 11.5px; line-height: 1.2; } }
@media (max-height: 810px) { .gt-plan { padding: 8px 14px 10px; } .gt-plan svg { width: 190px; height: 124px; } .gt-plan b { margin-top: 6px; font-size: 20px; } }
@media (max-height: 760px) { .gt-table div { height: 20px; } }
@media (min-width: 521px) { .gt-res { width: min(860px, calc(100vw - 36px)); display: grid; grid-template: 'said list' 1fr 'acts acts' auto / 1fr 1.35fr; column-gap: 24px; } .gt-said { grid-area: said; } .gt-list { grid-area: list; min-width: 0; } .gt-acts { grid-area: acts; } .gt-res .ride-b-tabs { margin-top: 0; } .gt-table div { height: 19px; grid-template-columns: 22px 8px minmax(0, 1fr) 54px 66px; gap: 7px; } .gt-list .ride-b-post ~ p { flex-basis: 100%; font-size: 11px; } }
/* A low window on a laptop: all a race can say was fifty pixels taller than it.
   There is width to spare, so the tag, the title with its badge and the four
   numbers are a line each. */
@media (min-width: 1000px) and (max-height: 680px) { .gs.gt-res:not(.gt-laps) { width: 790px; grid-template-columns: 1.3fr 1fr; } }
@media (max-height: 380px) { .gs.gt-res:lang(ja) .gs-foot.is-results.is-results .gs-more.gs-more > button:nth-child(n) { font-size: 11px; letter-spacing: -.04em; padding-inline: 0; } }
/* and a phone held upright: three buttons in a row, in languages with long words */
@media (max-width: 520px) { .gs.gt-res .gs-foot.is-results .gs-first:has(.gs-next):has(> button:nth-child(3)) { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1.1fr) minmax(max-content, .8fr); } .gs.gt-res .gs-first:has(.gs-next) button:not(.gs-go) { font-size: 12.5px; padding-inline: 3px; letter-spacing: -.02em; } }
@media (max-width: 400px) { .gs.gt-res .gs-foot.is-results .gs-first:has(.gs-next):has(> button:nth-child(3)) { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); } .gs.gt-res .gs-foot.is-results .gs-first:has(.gs-next) .gs-go { grid-column: 1 / -1; } }
@media (min-width: 521px) { .gt-res.gt-laps { grid-template: 'said list' auto 'one one' 1fr 'acts acts' auto / 1fr 1.35fr; } .gt-one { grid-area: one; } }
@media (max-height: 640px) and (min-width: 521px) {
  .gt-map { width: 150px; height: 106px; } .gt-where { bottom: 140px; } .gt-plan { display: none; } }
@media (max-width: 520px) { .gt-table div { grid-template-columns: 20px 7px minmax(0, 1fr) 54px 66px; gap: 6px; font-size: 12.5px; } }
@media (max-height: 480px) { .gt .gs.is-setup .gs-row { grid-template-columns: 74px 44px minmax(0, 1fr) 44px; } .gt-res { width: min(740px, 86vw); } .gt-res .gs-facts { display: grid; grid-template-columns: repeat(2, auto); justify-content: start; gap: 2px 20px; margin: 4px 0 5px; font-size: 10.5px; line-height: 1.15; } .gt-res .gs-facts b { font-size: 17px; white-space: nowrap; } .gt-res .gs-title { font-size: 24px; margin: 2px 0 0; } .gt-res .gs-acts { margin-top: 6px; } .gt-res .gs-acts button { padding: 3px; min-height: 38px; font-size: 12.5px; word-break: keep-all; } .gt-res .gs-acts button.gs-go { min-height: 42px; font-size: 19px; } .gt-acts { position: sticky; bottom: 0; background: var(--cream); } .gt-table div { height: 19px; font-size: 13px; grid-template-columns: 22px 7px 1fr 62px 72px; gap: 7px; }
  .gt-slip { left: 16px; top: 52px; border-width: 3px; box-shadow: 4px 4px 0 var(--k); } .gt-pos { min-width: 46px; font-size: 27px; } .gt-time { padding: 5px 12px 5px 9px; min-width: 96px; } .gt-time b { font-size: 25px; } .gt-time span { font-size: 11px; line-height: 1.35; } .gt-tower { left: 16px; top: 128px; width: 160px; } .gt-map { width: 128px; height: 90px; bottom: 12px; } .gt-where { left: 168px; bottom: 26px; font-size: 18px; } }
@media (max-height: 480px) and (max-width: 660px) { .gt .gs.is-setup .gs-row { grid-template-columns: 65px 40px minmax(0, 1fr) 40px; } }
@media (max-width: 1100px) { .gt-plan { display: none; } .gt:not(.has-touch) .gt-tip { left: auto; right: 312px; bottom: 26px; transform: none; max-width: calc(100vw - 500px); padding: 6px 12px; font-size: 12px; line-height: 1.42; border-width: 3px; } }
@media (max-width: 900px) { .gt-side.is-l { left: 208px; } }
/* (upright, clear of the table: past it is the middle of the road) */
@media (max-width: 520px) { .gt-side { top: calc(52% - 44px); height: 88px; width: 38px; } .gt-side.is-l { left: 6px; } .gt-side.is-r { right: 6px; } }
/* A phone held upright: the pedals have the bottom to themselves, and the
 * speed is over them. */
@media (orientation: portrait) and (max-width: 700px) { .gt.has-touch .gt-slip { top: 68px; } .gt.has-touch .gt-tower { top: 172px; } .gt.has-touch .gt-lights { top: 324px; } .gt.has-touch .gt-dash { right: 14px; margin-right: 0; bottom: 152px; transform-origin: 100% 100%; } .gt.has-touch .gt-tip { max-width: calc(100vw - 32px); width: calc(100vw - 32px); padding: 9px 12px; font-size: 14px; } .gt.has-touch .gt-tip { top: auto !important; bottom: 250px; } .gt-note { white-space: normal; width: max-content; max-width: calc(100vw - 40px); box-sizing: border-box; text-align: center; }
  /* upright there is one column, and what is said goes down it: the clock, the
   * order, then a flag or the word in the middle, then a line of advice. The
   * gap to the time to beat is beside the order, and the chip for the help
   * over the dash and not on the gear. */
  .gt.has-touch { --said: 320px; }
  .gt.has-touch :is(.gt-flag, .gt-call) { top: var(--said); } .gt.has-touch .gt-note { top: calc(var(--said) + 46px); } .gt.has-touch:has(> .gt-lights:not([hidden])) .gt-note { top: calc(var(--said) + 96px) !important; }
  .gt.has-touch .gt-delta { left: auto; right: 24px; top: 176px; transform: rotate(-2deg); }
  .gt.has-touch .ac { bottom: 252px; } .gt.has-touch:has(> .gt-tip:not([hidden])) .ac { visibility: hidden; } }
/* A tablet held upright has the phone's column and not its rules: the first
 * tip lay on the clock and on the minus of the help. It goes over the pedals,
 * the lamps beside the order and what is said under it. */
@media (orientation: portrait) and (min-width: 701px) and (max-width: 960px) {
  .gt.has-touch .gt-lights { left: auto; right: 24px; top: 176px; transform: none; }
  .gt.has-touch .gt-tip { top: auto !important; bottom: 196px; max-width: calc(100vw - 48px); }
  .gt.has-touch :is(.gt-flag, .gt-call) { top: 350px; } .gt.has-touch .gt-call { font-size: 52px; }
  .gt.has-touch .gt-note { top: 416px !important; } .gt.has-touch .gt-delta { left: auto; right: 24px; top: 176px; transform: rotate(-2deg); }
}
/* A window half a screen wide, on keys: the lamps stood on the clock, what is
 * said on the order, and the first tip beside the dash had room for one word a
 * line. The lamps go beside the order, what is said under it, and the tip
 * along the whole of it over the dash. */
@media (max-width: 900px) and (min-height: 521px) {
  .gt:not(.has-touch) .gt-lights { left: auto; right: 16px; top: 268px; margin: 0; transform: none; zoom: .72; }
  .gt:not(.has-touch) :is(.gt-flag, .gt-call) { top: 346px; } .gt:not(.has-touch) .gt-call { font-size: 34px; } .gt:not(.has-touch) .gt-note { top: 394px !important; white-space: normal; width: max-content; max-width: calc(100vw - 40px); box-sizing: border-box; text-align: center; }
  .gt:not(.has-touch) .gt-tip { left: 16px; right: 16px; bottom: 172px; max-width: none; margin-inline: auto; }
  .gt:not(.has-touch):has(> .gt-tip:not([hidden])) .ac { visibility: hidden; } .gt:not(.has-touch) .gt-call.on ~ .gt-tip { visibility: hidden; }
}
@media (min-width: 901px) and (min-height: 521px) { .gt:not(.has-touch) .gt-call { top: max(23%, 212px); } }
@media (min-width: 901px) and (max-width: 1100px) and (min-height: 521px) { .gt:not(.has-touch) .gt-call { font-size: 46px; } .gt:not(.has-touch) .gt-note { margin-left: 14px; } }
@media (max-width: 1100px) and (max-height: 520px) { .gt:not(.has-touch) .gt-call { top: 100px; font-size: 38px; } }
@media (min-width: 640px) and (max-width: 900px) and (min-height: 521px) and (max-height: 640px) { .gt:not(.has-touch) .gt-note { left: 256px; top: 290px !important; transform: none; max-width: calc(100vw - 280px); } }
/* and clear of the picture of the tyres, which only some of the help has */
@media (min-width: 901px) and (max-width: 1100px), (max-width: 1100px) and (max-height: 520px) { .gt:not(.has-touch):has(.gt-tyres:not([hidden])) .gt-tip { right: 402px; max-width: calc(100vw - 590px); } }
@media (min-width: 1101px) and (max-width: 1400px) { .gt:not(.has-touch):has(.gt-tyres:not([hidden])) .gt-tip { max-width: calc(100vw - 840px); } }
@media (max-width: 560px) { .gt:not(.has-touch) .gt-map { display: none; } .gt:not(.has-touch) .gt-lights { top: 198px; } .gt:not(.has-touch) .gt-delta { left: auto; right: 24px; top: 100px; transform: rotate(-2deg); } }
@media (orientation: portrait) and (max-width: 700px) and (max-height: 719px) { .gt.has-touch { --said: 264px; } .gt.has-touch .gt-lights { top: 262px; } .gt.has-touch .gt-note { top: 304px; font-size: 13.5px; padding-block: 6px; } .gt.has-touch .gt-call { font-size: 28px; top: 269px; } .gt.has-touch:has(.gt-note:not([hidden])) .gt-tip { visibility: hidden; } }
/* how to steer waits for the word in the middle, and goes under the line that
 * says when the car is one's own: it lay on both */
.gt.has-touch .gt-call.on ~ .gt-tip { visibility: hidden; }
.gt.has-touch:has(.gt-note:not([hidden])) .gt-lights ~ .gt-tip { top: 182px; }
@media (max-height: 480px) { .gt.has-touch:has(.gt-note:not([hidden])) .gt-lights ~ .gt-tip { top: 208px; } }
/* and in the longest of the languages it all keeps between what is down either
 * side: the order and the clock, and the chip for the help */
@media (orientation: landscape) { .gt.has-touch .gt-call { font-size: clamp(28px, 4.7vw, 84px); } .gt.has-touch .gt-tip { max-width: min(62vw, 490px); } }
@media (min-height: 481px) and (orientation: landscape) { .gt.has-touch .gt-call { top: max(24%, 198px); } }
@media (orientation: landscape) and (max-width: 760px) and (max-height: 480px) { .gt.has-touch .gt-lights { zoom: .74; } .gt.has-touch .gt-call { font-size: 27px; } .gt.has-touch .gt-tip { max-width: 276px; padding: 7px 10px; font-size: 13px; } .gt.has-touch .gt-note { box-sizing: border-box; width: max-content; max-width: 290px; white-space: normal; text-align: center; font-size: 13.5px; } }
/* (under the word in the middle, which is as far down a low window as that) */
@media (max-height: 480px) { .gt-note { top: 164px; } .gt-flag { top: 58px; padding: 5px 12px; border-width: 3px; font-size: 14px; } .gt-which span { display: none; }
  /* (and clear of the notch at either end: Pause steps in from it, on to Camera) */
  .gt-touch { left: env(safe-area-inset-left); right: env(safe-area-inset-right); } .gt-slip, .gt-tower { left: max(16px, env(safe-area-inset-left)); } .gt-side.is-l { left: calc(192px + max(16px, env(safe-area-inset-left))); } .gt-side.is-r { right: max(60px, env(safe-area-inset-right)); } }
/* what is read at a glance is 1.17 times on a 1080p window, and taller than
   1080 the whole HUD grows with the window on top of that (src/ui/uiscale.js);
   the sheets grow by their own --z (src/ui/gamesheet.js) */
.gt { --gt-read: 1; }
@media (min-width: 1800px) and (min-height: 940px) { .gt { --gt-read: 1.17; } }
.gt :is(.surf-learn, .gt-slip, .gt-tower, .gt-delta, .gt-flag, .gt-dash, .gt-map, .gt-where, .gt-note, .gt-tip, .gt-side, .gt-lights, .gt-call) { zoom: calc(var(--gt-read) * var(--ui-k, 1)); }
.gt :is(.gt-plate, .gt-plan, .ac) { zoom: var(--ui-k, 1); }
.gt .gt-tip { max-width: calc(62vw / var(--ui-k, 1)); }
@media (prefers-reduced-motion: reduce) { .gt-rush { display: none; } }
`;

export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) {
    e.className = cls;
  }
  if (text !== undefined) {
    e.textContent = text;
  }
  return e;
};

/* What is said while driving, in the driver's own language. The page's own
 * watcher (src/i18n/i18n.js) rests in flight, so every word here goes through
 * this one, a line at a time because the breaks are kept. */
export const says = (text) => (text.includes('\n') ? text.split('\n').map(tr).join('\n') : tr(text));

/* Rewritten where it stands: a number that changes many times a second makes
 * no new node. */
const write = (node, text) => {
  const t = node.firstChild;
  if (t && t.nodeType === 3 && !t.nextSibling) {
    t.data = says(text);
  } else {
    node.textContent = says(text);
  }
};

export function fmt(t, places = 3) {
  if (!(t < 1e6)) {
    return '-';
  }
  const v = Math.max(0, t);
  let m = Math.floor(v / 60);
  let s = (v - m * 60).toFixed(places);
  if (Number(s) >= 60) {
    m += 1;
    s = (0).toFixed(places);
  }
  return `${m}:${s.length < places + 3 ? '0' : ''}${s}`;
}
export const signed = (v, places = 2) => `${v < 0 ? '-' : '+'}${Math.abs(v).toFixed(places)}`;
export const colourOf = (n) => `#${(n >>> 0).toString(16).padStart(6, '0')}`;

const NS = 'http://www.w3.org/2000/svg';
/* The lines of a car at speed, one picture of them drawn once. They were a
 * gradient round a middle, four thousand points wide, behind a mask: the page
 * worked out how to paint one the first time a car was quick enough to have
 * them, in the middle of a lap, and drew all of it again every time after. */
function rays() {
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 540;
  const g = c.getContext('2d');
  g.translate(480, 238);
  g.fillStyle = '#fffdf4';
  for (let i = 0; i < 74; i += 1) {
    const a = ((i + 0.62 * Math.sin(i * 7.3)) / 74) * Math.PI * 2;
    const w = 0.0026 + 0.0042 * (0.5 + 0.5 * Math.sin(i * 12.9 + 2));
    const from = 300 + 110 * Math.sin(i * 4.7);
    g.globalAlpha = 0.6 + 0.35 * Math.sin(i * 3.1);
    g.beginPath();
    g.moveTo(Math.cos(a) * from, Math.sin(a) * from * 0.62);
    g.lineTo(Math.cos(a - w) * 700, Math.sin(a - w) * 700);
    g.lineTo(Math.cos(a + w) * 700, Math.sin(a + w) * 700);
    g.fill();
  }
  /* none in the middle, where the road is */
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-in';
  g.scale(576, 346);
  const f = g.createRadialGradient(0, 0, 0.64, 0, 0, 1.18);
  f.addColorStop(0, 'rgba(0,0,0,0)');
  f.addColorStop(1, '#000');
  g.fillStyle = f;
  g.fillRect(-2, -2, 4, 4);
  return c;
}

const svg = (tag, set) => {
  const e = document.createElementNS(NS, tag);
  for (const k of Object.keys(set)) {
    e.setAttribute(k, set[k]);
  }
  return e;
};

/* The band the flag is, drawn the once: ink, and two rows of squares along the
 * top of it and along the bottom. */
function chequers() {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#17131f';
  g.fillRect(0, 0, 1600, 200);
  g.fillStyle = '#fbf3e2';
  g.fillRect(0, 5, 1600, 38);
  g.fillRect(0, 157, 1600, 38);
  g.fillStyle = '#17131f';
  for (let i = 0; i < 64; i += 1) {
    for (const y of [5, 157]) {
      g.fillRect(i * 25, y + (i % 2) * 19, 25, 19);
    }
  }
  return c;
}
const PAPER = ['#ffc83d', '#7fe3c4', '#ff7a62', '#fbf3e2', '#f39ac0', '#5db8ff'];

/* How many rows of the running order are on the glass at once. */
const ROWS = 6;

export class Hud {
  constructor(root) {
    if (!document.getElementById('gt-css')) {
      const s = el('style');
      s.id = 'gt-css';
      s.textContent = CSS;
      document.head.append(s);
    }
    this.last = {};
    this.shown = 0;
    this.drying = 0;
    this.seat = false;
    this.fitting = () => this.fit();
    window.addEventListener('resize', this.fitting);
    this.root = root;
    const box = el('div', 'gt');
    this.box = box;
    this.rush = el('div', 'gt-rush');
    this.rush.append(rays());
    this.race = el('div');
    /* the time and the place on the one slip, where every game has them */
    this.slip = el('div', 'gt-slip');
    this.pos = el('b', 'gt-pos');
    this.tower = el('div', 'gt-tower');
    this.rows = [];
    this.time = el('div', 'gt-time');
    this.timeN = el('b');
    this.posOf = el('span');
    this.timeB = el('span');
    this.timeC = el('span', 'gt-goal');
    /* where this would leave you in the cup, beside the lap */
    this.timeD = el('span', 'gt-cupn');
    this.delta = el('div', 'gt-delta');
    this.delta.hidden = true;
    this.time.append(this.timeN, this.posOf, this.timeD, this.timeB, this.timeC);
    this.slip.append(this.pos, this.time);
    this.corner = el('div', 'gt-where');
    this.cornerMs = 0;
    this.dash = el('div', 'gt-dash');
    this.gear = el('div', 'gt-gear');
    const sp = el('div', 'gt-speed');
    this.speed = el('b');
    sp.append(this.speed, el('span', '', 'km/h'));
    const revs = el('div', 'gt-revs');
    this.leds = Array.from({ length: 12 }, () => revs.appendChild(el('i')));
    const ped = el('div', 'gt-pedals');
    this.gas = ped.appendChild(el('i'));
    this.stop = ped.appendChild(el('i'));
    /* the four tyres from above, by how warm they are */
    this.tyres = el('div', 'gt-tyres');
    this.tyreAt = Array.from({ length: 4 }, () => this.tyres.appendChild(el('i')));
    /* and in Manual what is left of them, how hot the brakes are, and the fuel */
    this.discs = ['is-f', 'is-b'].map((c) => {
      const b = this.tyres.appendChild(el('b', c));
      b.hidden = true;
      return b;
    });
    this.fuel = el('div', 'gt-fuel');
    this.fuel.hidden = true;
    this.dash.append(this.gear, sp, revs, ped, this.tyres, this.fuel);
    this.sideL = el('div', 'gt-side is-l');
    this.sideR = el('div', 'gt-side is-r');
    this.note = el('div', 'gt-note');
    this.note.hidden = true;
    this.flagAt = el('div', 'gt-flag');
    this.flagAt.hidden = true;
    this.waved = '';
    this.map = this.drawMap();
    this.plate = el('div', 'gt-plate');
    this.plateB = this.plate.appendChild(el('b'));
    this.plateN = this.plate.appendChild(el('div'));
    this.band = null;
    this.bandMs = 0;
    this.paper = null;
    this.race.append(this.plate, this.slip, this.tower, this.delta, this.flagAt, this.dash, this.map, this.corner, this.sideL, this.sideR, this.note);
    this.lights = el('div', 'gt-lights');
    this.lamps = Array.from({ length: 5 }, () => this.lights.appendChild(el('i')));
    this.lights.hidden = true;
    this.call = el('div', 'gt-call');
    this.tip = el('div', 'gt-tip');
    this.tip.hidden = true;
    this.black = el('div', 'gt-black');
    this.page = null;
    box.append(this.rush, this.race, this.lights, this.call, this.tip, this.black);
    this.callMs = 0;
    this.noteMs = 0;
    root.append(box);
  }

  put(key, node, text) {
    if (this.last[key] !== text) {
      this.last[key] = text;
      write(node, text);
    }
  }

  /* the time a lap is for, with its medal beside it: { name, colour, t } */
  goal(q) {
    if (this.last.goal !== q) {
      this.last.goal = q;
      write(this.timeC, q ? `${q.name}: ${fmt(q.t, 1)}` : '');
      this.timeC.style.setProperty('--medal', q ? q.colour : 'transparent');
    }
  }

  flag(key, node, cls, on) {
    if (this.last[key] !== on) {
      this.last[key] = on;
      node.classList.toggle(cls, on);
    }
  }

  /* The lap from above, in ink with paper on it, and a spot a car. */
  drawMap() {
    const R = ring();
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < R.n; i += 1) {
      x0 = Math.min(x0, R.x[i]);
      x1 = Math.max(x1, R.x[i]);
      z0 = Math.min(z0, R.z[i]);
      z1 = Math.max(z1, R.z[i]);
    }
    const w = 214;
    const h = 150;
    const k = Math.min((w - 20) / (x1 - x0), (h - 20) / (z1 - z0));
    this.mx = (x) => 10 + (x - x0) * k;
    this.mz = (z) => h - 10 - (z1 - z) * k;
    let d = '';
    for (let i = 0; i < R.n; i += R.n > 360 ? 6 : 3) {
      d += `${d ? 'L' : 'M'}${this.mx(R.x[i]).toFixed(1)} ${this.mz(R.z[i]).toFixed(1)}`;
    }
    d += 'Z';
    const s = svg('svg', { class: 'gt-map', viewBox: `0 0 ${w} ${h}` });
    s.append(svg('path', { d, stroke: '#17131f', 'stroke-width': 11 }), svg('path', { d, stroke: '#fbf3e2', 'stroke-width': 5 }));
    const i = Math.round(R.startS / R.step);
    const out = Math.min(26, 8 / k);
    const ax = this.mx(R.x[i] - R.hz[i] * out);
    const az = this.mz(R.z[i] + R.hx[i] * out);
    s.append(svg('path', { d: `M${ax} ${az}L${this.mx(R.x[i] + R.hz[i] * out)} ${this.mz(R.z[i] - R.hx[i] * out)}`, stroke: '#e8433f', 'stroke-width': 4 }));
    this.spots = [];
    this.spotsOf = s;
    return s;
  }

  setField(list) {
    for (const s of this.spots) {
      s.remove();
    }
    this.spots = list.map((c) => {
      const s = svg('circle', { r: c.player ? 7 : 5, fill: c.player ? '#ffc83d' : colourOf(c.colour) });
      if (!c.off) {
        this.spotsOf.append(s);
      }
      return s;
    });
    /* the player's own on top */
    list.forEach((c, i) => c.player && this.spotsOf.append(this.spots[i]));
    this.tower.replaceChildren();
    this.rows = list.map(() => {
      const r = el('div', 'gt-row');
      const at = {
        r, n: el('i'), c: el('u'), b: el('b'), g: el('em'),
      };
      r.append(at.n, at.c, at.b, at.g);
      this.tower.append(r);
      return at;
    });
    this.tower.hidden = list.length < 2;
    this.fit();
    this.pos.hidden = list.length < 2;
    this.last = {};
  }

  /* From the driver's seat, with its own screen lit, or from anywhere else. */
  /* A shot nobody is driving in has no use for a rev counter. */
  watched(on) {
    if (this.away !== on) {
      this.away = on;
      this.race.classList.toggle('is-watched', on);
    }
  }

  seated(on) {
    if (this.seat !== on) {
      this.seat = on;
      this.dash.classList.toggle('is-seat', on);
      this.race.classList.toggle('is-inside', on);
      this.fit();
    }
  }

  /* How many rows of the order there is the height for. */
  fit() {
    const h = window.innerHeight;
    /* (a phone held upright has the lamps under the first five, or three; one on
     * its side has the thumb that steers under four) */
    const most = this.box.classList.contains('has-touch') && window.innerWidth < Math.min(701, h) ? (h < 720 ? 3 : 5) : h < 480 ? 4 : (h < 640 ? 7 : 99);
    /* from the seat it ends over the mirror on that side, which has whoever is
     * behind in it: all twelve on a tall screen, and those round you on a laptop's */
    this.shown = Math.min(this.rows.length, most, this.seat ? Math.max(4, Math.floor(((h / (uiScale() * (window.innerWidth >= 1800 && h >= 940 ? 1.17 : 1))) * 0.48 - 180) / 26)) : 99);
    /* whoever leads and those round you: twelve rows of names were a wall over
     * the very road they are raced on. The table at the end has everybody. */
    this.shown = Math.min(this.shown, ROWS);
    this.rows.forEach((r, i) => {
      r.r.hidden = i >= this.shown;
    });
  }

  spot(i, x, z) {
    const s = this.spots[i];
    if (s) {
      s.setAttribute('cx', this.mx(x).toFixed(1));
      s.setAttribute('cy', this.mz(z).toFixed(1));
    }
  }

  row(i, n, name, colour, gap, me, foe = false) {
    const r = this.rows[i];
    if (!r) {
      return;
    }
    this.put(`n${i}`, r.n, String(n));
    this.put(`b${i}`, r.b, name);
    this.put(`g${i}`, r.g, gap);
    if (this.last[`c${i}`] !== colour) {
      this.last[`c${i}`] = colour;
      r.c.style.background = colourOf(colour);
    }
    this.flag(`m${i}`, r.r, 'is-me', me);
    this.flag(`f${i}`, r.r, 'is-foe', foe);
  }

  /* What was being said, not said over the next page or the next race. */
  hush() {
    this.clear();
    this.callMs = Math.min(this.callMs, 1);
    this.noteMs = Math.min(this.noteMs, 1);
    this.deltaMs = Math.min(this.deltaMs, 1);
  }

  say(text, ms = 1300, tone = '') {
    write(this.call, text);
    this.call.className = `gt-call on${tone ? ` is-${tone}` : ''}`;
    this.callMs = ms;
  }

  /* What race this is, for the look at the car before it; '' and it is gone. */
  named(name, what) {
    write(this.plateB, name);
    this.plateN.replaceChildren(...what.map((w) => el('span', '', w)));
    this.plate.classList.toggle('on', Boolean(name));
  }

  /* The flag is out: the band behind the word, and paper in the air for one of
   * the first three. */
  flagged(place) {
    this.clear();
    this.bandMs = 3300;
    this.band = el('div', 'gt-band');
    this.band.append(chequers());
    /* (behind the running order, which everybody looks for then) */
    this.box.insertBefore(this.band, this.race);
    if (place > 0 && place <= 3) {
      this.paper = el('div', 'gt-paper');
      for (let i = 0; i < 44; i += 1) {
        const p = el('i');
        const r = (k) => (Math.sin(i * k) + 1) / 2;
        p.style.cssText = `left:${(r(12.9) * 104 - 2).toFixed(1)}%;background:${PAPER[i % PAPER.length]};--x:${Math.round(r(4.7) * 240 - 120)}px;--r:${Math.round(500 + r(7.1) * 900)}deg;animation-delay:${(r(3.3) * 1.5).toFixed(2)}s`;
        this.paper.append(p);
      }
      this.box.insertBefore(this.paper, this.call);
    }
  }

  clear() {
    for (const k of ['band', 'paper']) {
      if (this[k]) {
        this[k].remove();
        this[k] = null;
      }
    }
  }

  tell(text, ms = 2200, bad = false) {
    write(this.note, text);
    this.note.classList.toggle('is-bad', bad);
    this.note.classList.toggle('is-long', text.length > 40);
    this.note.hidden = false;
    this.noteMs = ms;
    this.under();
  }

  /* What to press is put aside while there is something the matter, or a flag
   * out: on a phone the three of them have one place. */
  under() {
    this.flag('under', this.tip, 'is-under', (!this.note.hidden && this.note.classList.contains('is-bad')) || !this.flagAt.hidden);
  }

  /* 'blue' for one coming by who is a lap up, 'yellow' for somebody stopped
   * in the road ahead, or '' and it is put away. */
  wave(kind) {
    if (this.waved === kind) {
      return;
    }
    this.waved = kind;
    this.flagAt.hidden = !kind;
    if (kind) {
      write(this.flagAt, kind === 'blue' ? 'Blue flag: a lap ahead, let them by' : 'Yellow flag: car stopped ahead');
      this.flagAt.classList.toggle('is-blue', kind === 'blue');
    }
    this.under();
  }

  /* `who` it is to, in words that are read already, and their colour */
  gapTo(v, ms = 3000, who = '', tint = '') {
    write(this.delta, signed(v));
    if (this.gapWho !== who) {
      this.gapWho = who;
      this.delta.dataset.who = who;
      this.delta.style.setProperty('--who', tint);
    }
    this.delta.classList.toggle('is-slow', v >= 0);
    this.delta.hidden = false;
    this.deltaMs = ms;
  }

  /* Everything a race may have to show in the middle of a lap, painted once,
   * too faint to see, while the cars stand on the grid: a browser works out how
   * to paint a new kind of thing the first time it has to, and the picture
   * waits for it. (`will-change`: each has to be a layer, or the faintness is
   * laid on in the painting and it is another thing that has been learnt:
   * ../../ui/rehearse.js.) */
  dry() {
    this.rush.style.display = '';
    this.box.classList.add('is-dry');
    this.drying = 10;
  }

  tick(dt) {
    if (this.drying > 0) {
      this.drying -= 1;
      if (!this.drying) {
        this.box.classList.remove('is-dry');
        this.last.hurry = -1;
      }
    }
    if (this.callMs > 0) {
      this.callMs -= dt;
      if (this.callMs <= 0) {
        this.call.className = 'gt-call';
      }
    }
    if (this.bandMs > 0) {
      this.bandMs -= dt;
      if (this.bandMs <= 0 && this.band) {
        this.band.classList.add('is-off');
      }
    }
    if (this.noteMs > 0) {
      this.noteMs -= dt;
      this.note.hidden = this.noteMs <= 0;
      this.under();
    }
    if (this.cornerMs > 0) {
      this.cornerMs -= dt;
      this.corner.classList.toggle('on', this.cornerMs > 0);
    }
    if (this.deltaMs > 0) {
      this.deltaMs -= dt;
      this.delta.hidden = this.deltaMs <= 0;
    }
  }

  gauges(m, input) {
    const kmh = Math.round(m.speed * 3.6);
    this.put('v', this.speed, String(kmh));
    this.put('g', this.gear, m.gear < 0 ? 'R' : (m.gear === 0 ? 'N' : String(m.gear)));
    const r = m.rpm / m.spec.redline;
    const n = Math.max(0, Math.min(12, Math.round((r - 0.5) * 25)));
    if (this.last.leds !== n) {
      this.last.leds = n;
      this.leds.forEach((l, i) => l.classList.toggle('on', i < n));
    }
    this.flag('red', this.dash, 'is-red', r > 0.955);
    this.flag('back', this.dash, 'is-back', m.gear < 0);
    const a = Math.round(input.throttle * 20) / 20;
    const b = Math.round(input.brake * 20) / 20;
    if (this.last.gas !== a) {
      this.last.gas = a;
      this.gas.style.setProperty('--v', a);
    }
    if (this.last.stop !== b) {
      this.last.stop = b;
      this.stop.style.setProperty('--v', b);
    }
  }

  /* `heat` is ./tyres.js's, or null for nobody to be bothered with it, and
   * `wear` ./wear.js's, the same. */
  warmth(heat, wear = null) {
    if (this.last.wears !== Boolean(wear)) {
      this.last.wears = Boolean(wear);
      this.fuel.hidden = !wear;
      this.discs.forEach((b) => {
        b.hidden = !wear;
      });
      if (!wear) {
        this.tyreAt.forEach((e, i) => {
          e.style.removeProperty('--w');
          this.last[`w${i}`] = 0;
        });
      }
    }
    if (wear) {
      for (let i = 0; i < 4; i += 1) {
        const w = Math.max(0.05, Math.round(wear.tread(i) * 20) / 20);
        if (this.last[`w${i}`] !== w) {
          this.last[`w${i}`] = w;
          this.tyreAt[i].style.setProperty('--w', w);
        }
      }
      for (let i = 0; i < 2; i += 1) {
        const n = wear.hot(i === 0);
        if (this.last[`d${i}`] !== n) {
          this.last[`d${i}`] = n;
          this.discs[i].className = `${i ? 'is-b' : 'is-f'}${n === 1 ? '' : (n ? ' is-hot' : ' is-cold')}`;
        }
      }
      this.put('fl', this.fuel, `${Math.round(wear.litres)} L`);
    }
    if (this.last.heat !== Boolean(heat)) {
      this.last.heat = Boolean(heat);
      this.tyres.hidden = !heat;
    }
    for (let i = 0; heat && i < 4; i += 1) {
      const n = heat.state(i);
      if (this.last[`h${i}`] !== n) {
        this.last[`h${i}`] = n;
        this.tyreAt[i].className = n < 0 ? 'is-cold' : (n === 0 ? '' : (n === 1 ? 'is-warm' : 'is-hot'));
      }
    }
  }

  /* The corner that is coming, by its name, over the map of the lap. */
  where(name) {
    write(this.corner, name);
    this.corner.classList.add('on');
    this.cornerMs = 2600;
  }

  hurry(v) {
    const o = Math.round(20 * Math.max(0, Math.min(1, v))) / 20;
    if (this.last.hurry !== o) {
      this.last.hurry = o;
      this.rush.style.opacity = String(o * 0.6);
      this.rush.style.display = o ? '' : 'none';
    }
  }

  /* n lit, or none and the box away */
  lamp(n) {
    this.lights.hidden = n < 0;
    this.lamps.forEach((l, i) => l.classList.toggle('on', i < n));
  }

  showPage(node) {
    if (this.page) {
      this.page.remove();
    }
    this.page = node;
    if (node) {
      this.box.append(node);
    }
  }

  dispose() {
    window.removeEventListener('resize', this.fitting);
    this.box.remove();
  }
}

/* How long a lap is, and how many corners there are in it. */
export const lapLong = (p) => `${p.km < 1 ? `${Math.round(p.km * 100) * 10} m` : `${p.km.toFixed(1)} km`}, ${p.turns} ${p.turns === 1 ? 'corner' : 'corners'}`;

/* The races of a cup, each its circuit from above: the place you came in the
 * ones that are run, and the one that is next by name. */
export function roundsOf(cup) {
  const box = el('div', 'gt-rounds');
  cup.races.forEach((r, i) => {
    const p = PLANS[r.id];
    const d = el('div', i < cup.at ? 'is-run' : (i === cup.at ? 'is-next' : ''));
    const s = svg('svg', { viewBox: `-8 -8 ${p.w + 16} ${p.h + 16}`, 'aria-hidden': 'true' });
    s.append(svg('path', { d: p.d }));
    d.append(s, el('b', '', i < cup.at ? (r.place ? `P${r.place}` : '') : (i === cup.at ? p.name : String(i + 1))));
    box.append(d);
  });
  return box;
}

/* The circuit that is picked, from above, beside the car in the garage. */
export class Plan {
  constructor(host) {
    this.box = el('div', 'gt-plan');
    this.box.hidden = true;
    this.name = el('b');
    this.line = el('span');
    host.append(this.box);
  }

  show(id, best) {
    /* a lap of a map somebody made comes with a plan of its own */
    const p = typeof id === 'string' ? PLANS[id] : id;
    this.box.hidden = false;
    if (this.id !== id) {
      this.id = id;
      const s = svg('svg', { viewBox: `${-(200 - p.w) / 2} ${-(130 - p.h) / 2} 200 130` });
      const to = p.d.slice(1).split('L').slice(0, 2).map((q) => q.split(' ').map(Number));
      const l = Math.hypot(to[1][0] - to[0][0], to[1][1] - to[0][1]) || 1;
      const nx = (-(to[1][1] - to[0][1]) / l) * 6;
      const ny = ((to[1][0] - to[0][0]) / l) * 6;
      s.append(svg('path', { d: p.d, stroke: '#17131f', 'stroke-width': 6 }), svg('path', { d: p.d, stroke: '#ffc83d', 'stroke-width': 2.6 }),
        svg('path', { d: `M${to[0][0] - nx} ${to[0][1] - ny}L${to[0][0] + nx} ${to[0][1] + ny}`, stroke: '#d9302c', 'stroke-width': 3 }));
      this.box.replaceChildren(s, this.name, this.line);
      this.name.textContent = p.name;
    }
    this.line.textContent = `${lapLong(p)}${best ? `. Your best ${fmt(best)}` : ''}`;
  }

  hide() {
    this.box.hidden = true;
  }
}
