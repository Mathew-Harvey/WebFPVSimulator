/*
 * feelform-check.js: a flight feel ticket carries its tune whichever door
 * it leaves by.
 *
 * THE TICKETS. bug-05bb711f (2026-11-28, "Open up more variables for user
 * tweaking for feel") was filed through the bug form with its Kind set to
 * Flight feel, and reached the board with the bug context alone: no tune,
 * no PID adjustment, no PIDs the module was flying, no best lap. Two tune
 * reports from the same radio, browser and course that morning had flown a
 * custom tune at P 250, and the feel note could not be read beside them.
 * bug-bc2f82fb (2026-11-23) and bug-57f79cfb (2026-09-27) were the same.
 * The feel dialog sends those five keys (Ui.feelSnapshot); the bug form
 * sent the context it snapshotted as it opened, whatever the Kind said.
 *
 * WHAT IT DOES, in headless Chromium on the real shell, with the board's
 * POST /api/bugs answered in the page so nothing leaves the machine and the
 * body is read exactly as it would have been sent:
 *
 *   - a feel ticket from the bug form carries the feel dialog's tune keys,
 *     each equal to what the feel dialog would have sent, with a tune that
 *     is not stock so the values say something;
 *   - a ticket of any other kind carries the bug context's keys and no
 *     more, so the board's 32 key cap is spent as it was;
 *   - the feel dialog itself still sends the same five, as the control;
 *   - every ticket sent is inside the board's caps (32 keys, 8000
 *     characters of context);
 *   - the Ui class defines no method name twice, and the Tunes library's
 *     own snapshot (Ui.tuneSnapshot, what Share this tune sends) still has
 *     its shape. See ONE NAME, ONE METHOD below for why.
 *
 * Usage: node scripts/feelform-check.js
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
import { fileURLToPath } from 'node:url';
import { openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* The board's caps on a ticket's context: BUG_CONTEXT_KEYS and
 * BUG_CONTEXT_CHARS in WebFPVSimulator-LeaderBoard's src/validate.js. */
const MAX_KEYS = 32;
const MAX_CHARS = 8000;
const BEST_LAP_MS = 31234.5;

const rows = [];
let failed = 0;
function check(name, ok, detail) {
  rows.push(`  ${ok ? 'pass' : 'FAIL'}  ${name}${detail !== undefined ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
  if (!ok) {
    failed += 1;
  }
  console.log(rows[rows.length - 1]);
}

const page = await openPage({ root: ROOT, width: 1280, height: 800, url: '/index.html' });
const ev = async (expr) => {
  const res = await page.cdp.send('Runtime.evaluate', {
    expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true,
  }, page.sessionId);
  if (res.exceptionDetails) {
    throw new Error(JSON.stringify(res.exceptionDetails).slice(0, 900));
  }
  return res.result.value;
};

/* Every ticket the page sends, answered as the board answers one. */
const CATCH = `
  if (!window.__posted) {
    window.__posted = [];
    const real = window.fetch;
    window.fetch = async (url, opts) => {
      if (/\\/api\\/bugs$/.test(String(url)) && opts && opts.method === 'POST') {
        window.__posted.push(JSON.parse(opts.body));
        const id = 'bug-' + String(window.__posted.length).padStart(8, '0');
        return new Response(JSON.stringify({ id }), { status: 201, headers: { 'content-type': 'application/json' } });
      }
      return real(url, opts);
    };
  }
  return 1;`;

const DIALOG_UP = '(() => { const d = window.__ui.nameDialog; return Boolean(d && !d.hidden); })()';

/* The bug form, filled in and sent as a pilot sends it. */
async function sendBugForm(kindId) {
  await ev('window.__ui.bugFiling = false; window.__ui.openBugReport(); return 1;');
  await page.until(`${DIALOG_UP} && document.querySelector('.name-dialog-box.bug select')`, 10000);
  const before = await ev('return window.__posted.length;');
  await ev(`const box = document.querySelector('.name-dialog-box.bug');
    const sel = box.querySelector('select');
    sel.value = ${JSON.stringify(kindId)};
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const [title] = box.querySelectorAll('input[type=text]');
    title.value = 'A ticket of kind ${kindId} from the check';
    box.querySelector('textarea').value = 'Written by scripts/feelform-check.js, which reads the body the form sends.';
    [...box.querySelectorAll('button')].find((b) => b.textContent === 'Send').click();
    return 1;`);
  await page.until(`window.__posted.length > ${before}`, 10000);
  const sent = await ev('return window.__posted[window.__posted.length - 1];');
  await page.until("[...document.querySelectorAll('.name-dialog-box button')].some((b) => b.textContent === 'Close')", 10000);
  await ev("[...document.querySelectorAll('.name-dialog-box button')].find((b) => b.textContent === 'Close').click(); return 1;");
  await page.until(`!${DIALOG_UP}`, 10000);
  return sent;
}

/* The feel dialog, one word picked and sent. */
async function sendFeelDialog() {
  await ev('window.__ui.bugFiling = false; window.__ui.openFeelReport(); return 1;');
  await page.until("document.querySelector('.name-dialog-box.feel')", 10000);
  const before = await ev('return window.__posted.length;');
  await ev(`const box = document.querySelector('.name-dialog-box.feel');
    [...box.querySelectorAll('.feel-chips button')].find((b) => b.textContent === 'Soft').click();
    [...box.querySelectorAll('button')].find((b) => b.textContent === 'Send').click();
    return 1;`);
  await page.until(`window.__posted.length > ${before}`, 10000);
  const sent = await ev('return window.__posted[window.__posted.length - 1];');
  await page.until("[...document.querySelectorAll('.name-dialog-box button')].some((b) => b.textContent === 'Close')", 10000);
  await ev("[...document.querySelectorAll('.name-dialog-box button')].find((b) => b.textContent === 'Close').click(); return 1;");
  await page.until(`!${DIALOG_UP}`, 10000);
  return sent;
}

const within = (ctx) => Object.keys(ctx).length <= MAX_KEYS && JSON.stringify(ctx).length <= MAX_CHARS;
const size = (ctx) => `${Object.keys(ctx).length} keys, ${JSON.stringify(ctx).length} characters`;

/*
 * ONE NAME, ONE METHOD, in the Ui class. The first draft of this fix named
 * its new method tuneSnapshot, which the Ui already had: the Tunes library's
 * Share this tune reads it (src/ui/tunesdialog.js). A class takes the
 * second definition of a name and drops the first without a word, so the
 * feel ticket was right and the tune a pilot shares would have gone up as a
 * feel context. A live probe of production found the name taken before
 * anything was pushed. Read from the source, members at the class's own
 * indent, a getter and a setter of one name being one pair.
 */
{
  const src = readFileSync(join(ROOT, 'src/ui/ui.js'), 'utf8');
  const start = src.indexOf('\nexport class Ui {');
  const end = src.indexOf('\n}\n', start);
  const body = src.slice(start, end);
  const re = /^ {2}(?:static\s+)?(?:async\s+)?(?:(get|set)\s+)?([A-Za-z_$][\w$]*)\s*\([^)\n]*\)\s*\{/gm;
  const lines = new Map();
  let m;
  while ((m = re.exec(body))) {
    const key = `${m[1] ? `${m[1]} ` : ''}${m[2]}`;
    const line = src.slice(0, start + m.index).split('\n').length;
    lines.set(key, [...(lines.get(key) || []), line]);
  }
  const twice = [...lines].filter(([, at]) => at.length > 1);
  check('the Ui class defines no method name twice', start > 0 && end > start && lines.size > 100 && twice.length === 0,
    twice.length ? twice.map(([k, at]) => `${k} at src/ui/ui.js:${at.join(', ')}`).join('; ') : `${lines.size} methods`);
}

try {
  await page.until('!!window.__shellReady', 180000);
  await ev(CATCH);
  /* A tune that is not the one that ships, and a lap on the clock, so the
   * five keys carry values a reader would act on. */
  await ev(`const ui = window.__ui;
    ui.settings.pids = { [ui.settings.tune]: { sliders: { master: 120 } } };
    ui.resultsFastest = ${BEST_LAP_MS};
    return 1;`);
  const want = await ev(`const ui = window.__ui; const bug = ui.bugSnapshot(); const feel = ui.feelSnapshot();
    const extra = Object.keys(feel).filter((k) => !(k in bug));
    return { bugKeys: Object.keys(bug), extra, values: Object.fromEntries(extra.map((k) => [k, feel[k]])) };`);
  check('the feel dialog adds the tune keys to the bug context', ['tune', 'tuneName', 'pids', 'pidsLive', 'bestLapMs'].every((k) => want.extra.includes(k)), want.extra);
  check('with a tune that is not stock', want.values.pids === 'Master 120%' && want.values.bestLapMs === BEST_LAP_MS, want.values);

  console.log('\n the bug form, Kind: Flight feel');
  const feelForm = await sendBugForm('feel');
  check('is sent as a feel ticket', feelForm.kind === 'feel', feelForm.kind);
  const missing = want.extra.filter((k) => !(k in feelForm.context));
  check('carries every tune key the feel dialog sends', missing.length === 0, missing.length ? `missing ${missing.join(', ')}` : want.extra.join(', '));
  const differ = want.extra.filter((k) => k in feelForm.context
    && JSON.stringify(feelForm.context[k]) !== JSON.stringify(want.values[k]));
  check('each with the value the feel dialog would send', missing.length === 0 && differ.length === 0,
    differ.length ? differ.map((k) => `${k} ${JSON.stringify(feelForm.context[k])} not ${JSON.stringify(want.values[k])}`).join('; ') : undefined);
  check('and the bug context as well', want.bugKeys.every((k) => k in feelForm.context));
  check('inside the board\'s caps', within(feelForm.context), size(feelForm.context));

  for (const kindId of ['wrong', 'crash', 'other']) {
    console.log(`\n the bug form, Kind: ${kindId}`);
    const t = await sendBugForm(kindId);
    const keys = Object.keys(t.context);
    const extra = keys.filter((k) => !want.bugKeys.includes(k));
    check(`is sent as ${kindId}`, t.kind === kindId, t.kind);
    check('carries the bug context and no tune keys', extra.length === 0 && want.bugKeys.every((k) => k in t.context),
      extra.length ? `extra ${extra.join(', ')}` : size(t.context));
  }

  console.log('\n the feel dialog, the control');
  const dialog = await sendFeelDialog();
  check('is sent as a feel ticket', dialog.kind === 'feel', dialog.kind);
  const dialogDiffer = want.extra.filter((k) => JSON.stringify(dialog.context[k]) !== JSON.stringify(want.values[k]));
  check('with the same tune keys and values', dialogDiffer.length === 0, dialogDiffer.length ? dialogDiffer.join(', ') : undefined);
  check('inside the board\'s caps', within(dialog.context), size(dialog.context));
  const formKeys = Object.keys(feelForm.context).sort().join(',');
  const dialogKeys = Object.keys(dialog.context).sort().join(',');
  check('and the two doors send one set of keys', formKeys === dialogKeys,
    formKeys === dialogKeys ? undefined : `form only: ${Object.keys(feelForm.context).filter((k) => !(k in dialog.context)).join(', ') || 'none'}; dialog only: ${Object.keys(dialog.context).filter((k) => !(k in feelForm.context)).join(', ') || 'none'}`);

  console.log('\n the Tunes library\'s snapshot, beside it');
  const share = await ev(`const s = window.__ui.tuneSnapshot();
    return { keys: Object.keys(s).sort(), setup: s.setup ? Object.keys(s.setup).sort() : null, base: s.setup && s.setup.base, tune: window.__ui.settings.tune };`);
  check('Share this tune still reads the tune as it goes up, not a feel context',
    share.keys.join(',') === 'airframe,setup' && Array.isArray(share.setup) && ['base', 'rates', 'weight', 'airGrip', 'motorKv'].every((k) => share.setup.includes(k))
    && share.base === share.tune, share);

  const errs = page.errors.filter((e) => !/ERR_CONNECTION_REFUSED|favicon/.test(e));
  check('no page error', errs.length === 0, errs.slice(0, 4));
} catch (e) {
  check('the run completes', false, e.message);
} finally {
  await page.close();
}

console.log(`\n${rows.length - failed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
