/*
 * career-demos.test.js: the Show me pictures on a lesson's briefing.
 *
 * Every lesson that names a picture names a lesson that exists and a kind
 * that draws; every picture is well formed (no NaN in a turn or a path) and
 * has words under it; and the words, the button and the briefing lines
 * reworded for clearer goals are all in the English the nine languages are
 * keyed to, so a pilot in another language never reads English in a hole.
 *
 * This file is part of WebFPV.
 *
 * WebFPV is free software: you can redistribute it and/or modify it under
 * the terms of the GNU General Public License as published by the Free
 * Software Foundation, either version 3 of the License, or (at your option)
 * any later version.
 *
 * WebFPV is distributed in the hope that it will be useful, but WITHOUT ANY
 * WARRANTY, without even the implied warranty of MERCHANTABILITY or FITNESS
 * FOR A PARTICULAR PURPOSE. See the GNU General Public License for more
 * details.
 *
 * You should have received a copy of the GNU General Public License along
 * with WebFPV. If not, see <https://www.gnu.org/licenses/>.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { DEMO_OF, demoCaption, demoKindOf, demoSvg } from '../../src/career/demos.js';
import { CHAPTERS, lessonById } from '../../src/career/curriculum.js';
import { keyOf, fold } from '../../src/i18n/i18n.js';

const source = JSON.parse(fs.readFileSync(new URL('../../scripts/i18n/source.json', import.meta.url), 'utf8'));
const inSource = (s) => keyOf(fold(s)) in source;

test('every lesson with a picture is a lesson, and its kind draws', () => {
  for (const [id, kind] of Object.entries(DEMO_OF)) {
    assert.ok(lessonById(id), `lesson ${id} exists`);
    assert.equal(demoKindOf(id), kind);
    const svg = demoSvg(kind);
    assert.ok(svg.startsWith('<svg'), `${kind} draws`);
    assert.ok(svg.endsWith('</svg>'), `${kind} is closed`);
    assert.ok(!/NaN|undefined|null/.test(svg), `${kind} has no bad number`);
    assert.ok(demoCaption(kind).length > 20, `${kind} has words`);
  }
  assert.equal(demoKindOf('1-2'), null);
});

test('the tricks of chapters five and six all have a picture', () => {
  for (const id of ['5-1', '5-2', '5-3', '5-4', '5-5', '6-1', '6-2', '6-3', '6-4', '6-5']) {
    assert.ok(demoKindOf(id), `${id} has a picture`);
  }
});

test('the pictures\' words and the Show me button are translated', () => {
  for (const kind of new Set(Object.values(DEMO_OF))) {
    assert.ok(inSource(demoCaption(kind)), `caption of ${kind} is in the source`);
  }
  assert.ok(inSource('Show me'));
  assert.ok(inSource('Hide'));
});

test('a lesson with two jobs says which comes first, and "inverted" is never the only word for upside down', () => {
  const two = ['px-3', 'px-5'];
  for (const id of two) {
    const l = lessonById(id);
    assert.ok(/^First/.test(l.objectives[0].text), `${id} names its first job`);
    assert.ok(/^Then/.test(l.objectives[1].text), `${id} names its second job`);
    assert.ok(inSource(l.objectives[0].text) && inSource(l.objectives[1].text));
  }
  const all = JSON.stringify(CHAPTERS);
  assert.ok(!/Hang inverted|Thread two trees/.test(all), 'the old wordings are gone');
  assert.ok(/upside down/.test(lessonById('6-2').objectives[1].text));
});
