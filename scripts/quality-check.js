/*
 * quality-check.js: the graphics presets, against the machines they name.
 *
 * WHY THIS EXISTS.
 *
 * quality.js is a table of numbers with a comment above it saying which
 * machine each row is for, and nothing checked that the numbers still meant
 * what the comment said. Three defects lived in there at once and all three
 * were found by reading, not by a check:
 *
 *   - The race field had no pixel budget at all, so a 1440 by 900 laptop
 *     with a 2x panel rendered 5.2 Mpx through three full resolution passes,
 *     about twice the project's own render target ceiling.
 *   - Detection returned High for every machine that was not a Steam Deck,
 *     a phone or an iPad, including the integrated laptop chips the Medium
 *     row explicitly names.
 *   - The Settings notes promised "thinned planting" on a map that has no
 *     planting lever.
 *
 * These are not opinions about how the world should look. They are
 * arithmetic on the table, so they are checkable, and this checks them on
 * every run rather than on the next time somebody reads the file.
 *
 * WHAT IT DOES NOT DO. It does not measure a frame, because a frame needs a
 * GPU and this has to run on a laptop with no browser open. Everything here
 * is the table's own numbers and the functions that read them.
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

import { GRAPHICS_IDS, autoMinPixels, bootGuessGraphics, qualityFor, pixelRatioFor, internalScale, setPictureSize, pictureSizeNow } from '../src/render/quality.js';
import { PACING_MODES, pacingTimerOn } from '../src/ui/ui.js';
import { isIntegratedGpu } from '../src/render/gpuinfo.js';

const rows = [];
let failed = 0;

function check(name, ok, detail) {
  rows.push([name, ok ? 'ok' : 'FAIL', detail]);
  if (!ok) {
    failed += 1;
  }
}

/*
 * The screens this product actually meets, with the pixel ratio the browser
 * reports on each. Every one of them is a real configuration: the 1440 by
 * 900 at 2x is the MacBook Air, the 1366 by 768 is still the commonest
 * laptop panel in the world, and the 430 by 932 at 3x is an iPhone.
 */
const SCREENS = [
  { name: 'MacBook Air 1440x900', w: 1440, h: 900, dpr: 2 },
  { name: 'laptop 1366x768', w: 1366, h: 768, dpr: 1 },
  { name: 'desktop 1920x1080', w: 1920, h: 1080, dpr: 1 },
  { name: 'desktop 2560x1440', w: 2560, h: 1440, dpr: 1 },
  { name: 'desktop 3840x2160', w: 3840, h: 2160, dpr: 1 },
  { name: 'Steam Deck 1280x800', w: 1280, h: 800, dpr: 1 },
  { name: 'iPhone 430x932', w: 430, h: 932, dpr: 3 },
];

/*
 * The ceiling this project sets itself for resolution dependent render
 * targets, from tests/thresholds.json's own P5 budget. The field's chain at
 * 1600 by 900 measured 90.2 MB of which 33.6 MB is the fixed shadow map, so
 * 56.6 MB is carried by 1.44 Mpx: 39 bytes a pixel across two RGBA16F
 * composer targets, the normal target and the bloom ladder. That ratio is
 * what turns a pixel count into megabytes here.
 */
const TARGET_BYTES_PER_PIXEL = 56.6e6 / 1.44e6;
const TARGET_BUDGET_MB = 120;

/* The shadow map is fixed size and does not scale with the window, so it is
 * added separately. Eight bytes a texel, which is what makes the measured
 * 2048 map 33.6 MB. */
const SHADOW_BYTES_PER_TEXEL = 8;

/* Every preset has a field pixel budget, and it is a number. */
for (const id of GRAPHICS_IDS) {
  const q = qualityFor(id);
  const b = q.field && q.field.pixelBudget;
  check(
    `${id}: field has a pixel budget`,
    Number.isFinite(b) && b > 0,
    Number.isFinite(b) ? `${(b / 1e6).toFixed(2)} Mpx` : 'MISSING, so a dense panel renders unbounded',
  );
}

/*
 * No screen renders more than the project's own render target budget.
 *
 * This is the check that would have caught the 5.2 Mpx MacBook: at 39 bytes
 * a pixel it is 237 MB of targets against a 120 MB ceiling.
 */
for (const id of GRAPHICS_IDS) {
  for (const s of SCREENS) {
    global.window = { devicePixelRatio: s.dpr, innerWidth: s.w, innerHeight: s.h };
    const pr = pixelRatioFor(id, 1);
    const mpx = (s.w * s.h * pr * pr) / 1e6;
    const shadowMb = ((q0(id).field.shadowMap ** 2) * SHADOW_BYTES_PER_TEXEL) / 1e6;
    const mb = (mpx * 1e6 * TARGET_BYTES_PER_PIXEL) / 1e6 + shadowMb;
    check(
      `${id}: ${s.name}`,
      mb <= TARGET_BUDGET_MB,
      `ratio ${pr.toFixed(2)}, ${mpx.toFixed(2)} Mpx, about ${mb.toFixed(0)} MB of targets${mb > TARGET_BUDGET_MB ? `  <-- over the ${TARGET_BUDGET_MB} MB budget` : ''}`,
    );
  }
}

function q0(id) {
  return qualityFor(id);
}

/*
 * NOTHING AT OR BELOW 1080p IS TOUCHED, ON MEDIUM AND HIGH.
 *
 * Their budgets are the 1080p pixel count the render target ceiling was
 * measured at, so every screen at or under it renders exactly what the
 * table authors. This is the check that says the fix for the dense panels
 * did not quietly change the frame everything else was measured on. Low
 * left this club on 2026-09-28: the owner capped it at 1.0 Mpx outright
 * (the note at its pixelBudget), so on Low the authored ratio holds only
 * under the cap, and the expected ratio is the smaller of the two. The
 * rows below assert exactly that, so the cap moving or vanishing fails
 * here in a second.
 */
for (const id of GRAPHICS_IDS) {
  const q = qualityFor(id);
  for (const s of SCREENS.filter((x) => x.dpr === 1 && x.w * x.h <= 2.074e6)) {
    global.window = { devicePixelRatio: 1, innerWidth: s.w, innerHeight: s.h };
    const pr = pixelRatioFor(id, 1);
    /* Low authors its own 0.85 downscale, which is a choice in the table
     * rather than a budget clamping a screen. */
    const authored = Math.min(1, q.pixelRatioCap) * q.resolutionScale;
    const want = Math.min(authored, Math.sqrt(q.field.pixelBudget / (s.w * s.h)));
    /* "Capped" means the budget really moved the ratio, not that a budget
     * written as a round 2.07e6 sits a thousandth under an exact 1080p:
     * Low's cap moves its 1080p ratio by 0.155, and the tolerance above
     * already holds every ratio to 0.001 either way. */
    const capped = want < authored - 0.01;
    check(
      `${id}: ${s.name} ${capped ? 'caps at its field budget' : 'keeps its authored ratio'}`,
      Math.abs(pr - want) < 0.001 && (id === 'low' || !capped),
      `${pr.toFixed(3)} against ${capped ? `the budget's ${want.toFixed(3)}` : `the table's ${authored.toFixed(3)}`}`,
    );
  }
}

/* The two ends of the owner's Low cap, pinned by number: a 1080p window
 * draws exactly the budget, and the Deck keeps its authored frame. */
{
  global.window = { devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080 };
  const pr = pixelRatioFor('low', 1);
  const mpx = 1920 * 1080 * pr * pr;
  check('low: a 1080p window draws exactly the 1.0 Mpx cap',
    Math.abs(mpx - qualityFor('low').field.pixelBudget) < 1e3,
    `ratio ${pr.toFixed(3)}, ${(mpx / 1e6).toFixed(3)} Mpx`);
  global.window = { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800 };
  const deck = pixelRatioFor('low', 1);
  check('low: the Deck keeps its authored 0.85 under the cap',
    Math.abs(deck - 0.85) < 0.001, `ratio ${deck.toFixed(3)}`);
}

/* The Render scale slider still multiplies through, at every preset. */
for (const id of GRAPHICS_IDS) {
  global.window = { devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080 };
  const full = pixelRatioFor(id, 1);
  const half = pixelRatioFor(id, 0.5);
  check(
    `${id}: Render scale still scales`,
    half < full,
    `100 percent gives ${full.toFixed(3)}, 50 percent gives ${half.toFixed(3)}`,
  );
}

/*
 * The Settings notes describe what the preset does. A note that names a
 * lever the preset does not pull is worse than no note: it sends a pilot
 * looking for a change that will not come.
 *
 * The field reads shadowMap and shadowHalf and nothing else, so only the
 * city may be described as thinning anything.
 */
for (const id of GRAPHICS_IDS) {
  const q = qualityFor(id);
  const note = String(q.note || '');
  const plantingWords = /plant|foliage|tree|grass/i.test(note);
  const namesTheTown = /town|city/i.test(note);
  check(
    `${id}: note does not promise a lever the field lacks`,
    !plantingWords || namesTheTown,
    plantingWords
      ? (namesTheTown ? 'planting named, and attributed to the town' : 'promises planting without saying it is the town, and the field has no planting lever')
      : 'no planting claim',
  );
}

/*
 * Detection, by GPU name.
 *
 * The strings are real ones, as a browser reports them. The discrete parts
 * are here because the patterns share words with the integrated ones and a
 * careless pattern matches both: "Radeon Graphics" is an APU and "Radeon RX
 * 7900" is not, "Iris Xe" is integrated and "Arc A770" is not.
 */
const INTEGRATED = [
  'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
  'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A6) Direct3D11 vs_5_0 ps_5_0, D3D11)',
  'ANGLE (Intel, Intel(R) HD Graphics 520, D3D11)',
  'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)',
  'ANGLE (AMD, AMD Radeon RX Vega 8 Graphics, D3D11)',
  'Mali-G78',
  'Adreno (TM) 650',
  'PowerVR Rogue GE8320',
];
const NOT_INTEGRATED = [
  'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
  'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650, D3D11)',
  'ANGLE (AMD, AMD Radeon RX 7900 XTX Direct3D11 vs_5_0 ps_5_0, D3D11)',
  'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics, D3D11)',
  'ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)',
  'Apple GPU',
  'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)',
];
for (const raw of INTEGRATED) {
  check(`integrated: ${raw.slice(0, 54)}`, isIntegratedGpu(raw), 'recognised, so a detected High comes down to Medium');
}
for (const raw of NOT_INTEGRATED) {
  check(`discrete:   ${raw.slice(0, 54)}`, !isIntegratedGpu(raw), 'left alone, so it keeps the authored look');
}

/*
 * The boot guess, as main.js applies it. Review finding F5 (2026-09-27):
 * the guess from an integrated GPU's name used to undo, at every boot, the
 * preset Auto had measured its way to, so a promoted iGPU rebuilt its world
 * on the title every session. A software rasteriser still always comes
 * down: nothing above Low runs there, whatever was measured another day.
 */
{
  const soft = { software: true, integrated: false };
  const igpu = { software: false, integrated: true };
  const dgpu = { software: false, integrated: false };
  const auto = (graphics, measured = false) => ({ graphics, graphicsAuto: true, graphicsAutoMeasured: measured });
  const rows = [
    ['software, High, never measured', soft, auto('high'), 'low'],
    ['software, High, measured another day', soft, auto('high', true), 'low'],
    ['software, already Low', soft, auto('low'), null],
    ['integrated, High, never measured', igpu, auto('high'), 'medium'],
    ['integrated, High that Auto measured its way to', igpu, auto('high', true), null],
    ['integrated, Medium', igpu, auto('medium'), null],
    ['discrete, High', dgpu, auto('high'), null],
    ['integrated, High picked by hand', igpu, { graphics: 'high', graphicsAuto: false, graphicsAutoMeasured: false }, null],
  ];
  for (const [what, info, s, want] of rows) {
    const got = bootGuessGraphics(info, s);
    check(`boot guess: ${what}`, got === want, `${got} (want ${want})`);
  }
}

/*
 * What Low leaves out of the field's frame for fill rate, 2026-09-28: the
 * cloud shading (three octaves of noise per ground fragment, read at scene
 * build) goes with the shadows it imitates, and the composer target drops
 * to 8 bit sRGB in post.js because neither the outline nor bloom is there
 * to need linear kept past one. The other presets keep both. This row pins
 * the table's half of that; the target's half is derived in post.js from
 * outline and bloom, which the rows above already pin per preset.
 */
{
  const got = GRAPHICS_IDS.map((id) => `${id} ${qualityFor(id).field.clouds === false ? 'off' : 'on'}`).join(', ');
  check('field: Low turns the cloud shading off, Medium and High keep it',
    qualityFor('low').field.clouds === false
    && qualityFor('medium').field.clouds !== false
    && qualityFor('high').field.clouds !== false, got);
}

/*
 * Frame pacing follows the preset: the timer exactly on Low, the owner's
 * ask of 2026-09-28 after flying the A against B (bug-c7fb5247), and the
 * pilot's explicit choice outranks the preset both ways. The derivation is
 * ui.js's pacingTimerOn, which main.js, the Settings row and this check
 * all ask, so the rule cannot drift apart from the row that describes it.
 */
{
  const t = (pacing, graphics) => pacingTimerOn({ pacing, graphics });
  check('pacing: auto is the timer exactly on Low',
    t('auto', 'low') === true && t('auto', 'medium') === false && t('auto', 'high') === false,
    `low ${t('auto', 'low')}, medium ${t('auto', 'medium')}, high ${t('auto', 'high')}`);
  check('pacing: the pilot\'s explicit choice outranks the preset',
    t('timer', 'high') === true && t('display', 'low') === false,
    `timer on High ${t('timer', 'high')}, display on Low ${t('display', 'low')}`);
  check('pacing: the modes are auto, timer, display',
    PACING_MODES.length === 3 && PACING_MODES[0] === 'auto' && PACING_MODES.includes('timer') && PACING_MODES.includes('display'),
    PACING_MODES.join(', '));
}

/*
 * Where Auto graphics may take the picture on its own: the owner's decision
 * of 2026-09-28 (review finding F6), autoMinPixels in quality.js. Low is the
 * one exception to the rubric's 1,200,000 pixels, because it has no preset
 * under it to demote to; Medium and High keep them. lint:scale checks the
 * running page against the same rule; this is the rule itself, so a change
 * to it fails here in a second rather than there in minutes.
 */
{
  const got = GRAPHICS_IDS.map((id) => `${id} ${autoMinPixels(id)}`).join(', ');
  check('Auto: no pixel floor on Low, the rubric\'s 1.2 Mpx on Medium and High',
    autoMinPixels('low') === 0 && autoMinPixels('medium') === 1.2e6 && autoMinPixels('high') === 1.2e6, got);
}

/*
 * The city's internal scale still answers with the map's own numbers. This
 * is the function the pipeline and the harness both read, and they disagreed
 * once: the formula said 1.0 where the pipeline rendered 1.34.
 */
{
  const cityHigh = qualityFor('high').city;
  const s = internalScale(1600, 900, cityHigh, null, 1);
  const px = 1600 * 900 * s * s;
  check(
    'city: High at 1600x900 stays inside its own budget',
    px <= cityHigh.pixelBudget * 1.001,
    `scale ${s.toFixed(4)}, ${(px / 1e6).toFixed(2)} Mpx against a ${(cityHigh.pixelBudget / 1e6).toFixed(2)} Mpx budget`,
  );
  const half = internalScale(1600, 900, cityHigh, null, 0.5);
  check(
    'city: the Render scale slider reaches the internal buffer',
    half < s,
    `100 percent gives ${s.toFixed(3)}, 50 percent gives ${half.toFixed(3)}`,
  );
}

/* PICTURE SIZE (Settings, Screen, Picture size, 2026-12-24): Standard is
 * exactly what shipped, Sharp and Full only ever raise a ceiling, and Full on
 * a 4K screen draws the screen's own pixels and no more. */
{
  const saved = globalThis.window;
  globalThis.window = { devicePixelRatio: 1, innerWidth: 3840, innerHeight: 2160 };
  const vp = { w: 3840, h: 2160 };
  const mpx = (id) => {
    const pr = pixelRatioFor(id, 1, vp);
    return vp.w * vp.h * pr * pr;
  };
  setPictureSize('standard');
  const std = mpx('high');
  check('picture size: Standard on 4K High is still the 2.07 Mpx ceiling', Math.abs(std - 2.0736e6) < 2e3, `${(std / 1e6).toFixed(2)} Mpx, which is 1080p drawn for a 4K screen`);
  setPictureSize('sharp');
  const sharp = mpx('high');
  check('picture size: Sharp on 4K is 1440p', Math.abs(sharp - 3.6864e6) < 2e3, `${(sharp / 1e6).toFixed(2)} Mpx`);
  setPictureSize('full');
  const full = mpx('high');
  check('picture size: Full on 4K is every pixel of the screen', Math.abs(full - 8.2944e6) < 2e3, `${(full / 1e6).toFixed(2)} Mpx`);
  const city = internalScale(3840, 2160, qualityFor('high').city, null, 1);
  check('picture size: Full never supersamples the town past the glass', city <= 1.0001 && city >= 0.999, `scale ${city.toFixed(3)}`);
  const lowFull = mpx('low');
  const lowCity = internalScale(3840, 2160, qualityFor('low').city, null, 1);
  check('picture size: Full on Low draws the town at scale 1, not its 0.85', Math.abs(lowCity - 1) < 1e-6, `scale ${lowCity.toFixed(3)}`);
  check('picture size: Full on Low is every pixel too, not 0.85 of them', Math.abs(lowFull - 8.2944e6) < 2e3, `${(lowFull / 1e6).toFixed(2)} Mpx`);
  globalThis.window.innerWidth = 1920;
  globalThis.window.innerHeight = 1080;
  const vp2 = { w: 1920, h: 1080 };
  const pr2 = pixelRatioFor('high', 1, vp2);
  check('picture size: a 1080p screen is untouched by Full', Math.abs(1920 * 1080 * pr2 * pr2 - 2.0736e6) < 2e3);
  /* RESOLUTION (2026-12-26): so many lines are that many on every preset and
   * in every pipeline, under the preset's ceiling and over it, and never more
   * than the glass has. */
  for (const [w, h, dpr] of [[3840, 2160, 1], [1920, 1080, 2], [1920, 1080, 1], [1366, 768, 1], [3440, 1440, 1], [430, 932, 2]]) {
    globalThis.window.innerWidth = w;
    globalThis.window.innerHeight = h;
    globalThis.window.devicePixelRatio = dpr;
    const off = [];
    for (const v of ['720', '900', '1080', '1440', '2160']) {
      setPictureSize(v);
      const want = Math.min(Number(v), Math.min(w, h) * dpr);
      for (const id of GRAPHICS_IDS) {
        const got = [pixelRatioFor(id, 1, { w, h }), internalScale(w, h, qualityFor(id).city, null, 1)].map((k) => Math.min(w, h) * k);
        if (got.some((n) => Math.abs(n - want) > 1)) {
          off.push(`${v} on ${id}: ${got.map(Math.round)}`);
        }
      }
    }
    check(`resolution: as many lines as were asked for, ${w} by ${h} at ${dpr}`, off.length === 0, off.slice(0, 3).join('; '));
  }
  setPictureSize('sharp');
  check('resolution: what was Sharper is 1440 lines', pictureSizeNow() === '1440');
  setPictureSize('bogus');
  check('picture size: an unknown value is Standard', pictureSizeNow() === 'standard');
  globalThis.window = saved;
}

const w = Math.max(...rows.map((r) => r[0].length));
console.log('quality-check: the presets, against the machines they name\n');
for (const [name, status, detail] of rows) {
  console.log(`${status === 'ok' ? ' ok ' : 'FAIL'}  ${name.padEnd(w)}  ${detail}`);
}
console.log(`\n${rows.length - failed} of ${rows.length} checks clean`);
process.exit(failed === 0 ? 0 : 1);
