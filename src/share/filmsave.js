/*
 * filmsave.js: a film made into a video file, in the Steam edition only.
 * The owner, 2026-12-22: "on steam you should be able to save the film". The
 * film screen (src/ui/filmscreen.js) fetches this file when Save film is
 * pressed, and it has that button nowhere else.
 *
 * The film is played once from the top while the browser's own recorder
 * takes the canvas, and what the game sounds of, into a file, which the
 * desktop shell saves as it saves any download. Nothing is sent anywhere.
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

import { stampClipDuration } from './orbitcache.js';

/* What this browser can write, the one the most players open first. */
const KINDS = [
  ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'mp4'],
  ['video/mp4;codecs=avc1.640028,opus', 'mp4'],
  ['video/webm;codecs=vp9,opus', 'webm'],
  ['video/webm;codecs=vp8,opus', 'webm'],
  ['video/webm', 'webm'],
];

/* Sixty frames, and enough of the wire that flat ink does not crawl. */
const FPS = 60;
const BITS = 24e6;

export async function saveFilm({ canvas, audio, ms, name, signal, at }) {
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    throw new Error('nothing here can record a canvas');
  }
  const [type, ext] = KINDS.find(([k]) => MediaRecorder.isTypeSupported(k)) || KINDS[KINDS.length - 1];
  const stream = canvas.captureStream(FPS);
  let tap = null;
  if (audio && audio.ctx && audio.master) {
    tap = audio.ctx.createMediaStreamDestination();
    audio.master.connect(tap);
    for (const track of tap.stream.getAudioTracks()) {
      stream.addTrack(track);
    }
  }
  const parts = [];
  const from = performance.now();
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITS, audioBitsPerSecond: 192000 });
  try {
    await new Promise((done, fail) => {
      const started = performance.now();
      const look = setInterval(() => {
        const stuck = performance.now() - started > ms * 6 + 20000;
        if (signal.aborted || stuck) {
          clearInterval(look);
          fail(new Error(stuck ? 'the film never ended' : 'stopped'));
        } else if (at() >= ms - 40 && rec.state === 'recording') {
          clearInterval(look);
          rec.stop();
        }
      }, 40);
      rec.ondataavailable = (e) => e.data && e.data.size && parts.push(e.data);
      rec.onstop = done;
      rec.onerror = (e) => {
        clearInterval(look);
        fail(e.error || new Error('the recorder stopped'));
      };
      rec.start(1000);
    });
  } finally {
    if (rec.state !== 'inactive') {
      rec.onstop = null;
      rec.stop();
    }
    if (tap) {
      audio.master.disconnect(tap);
    }
    for (const track of stream.getTracks()) {
      track.stop();
    }
  }
  const blob = await stampClipDuration(new Blob(parts, { type: type.split(';')[0] }), performance.now() - from);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.${ext}`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return 'Film saved';
}
