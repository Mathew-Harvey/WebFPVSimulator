/*
 * filmsave.js: a film made into a video file, in the Steam edition only.
 * The owner, 2026-12-22: "on steam you should be able to save the film". The
 * film screen (src/ui/filmscreen.js) fetches this file when Save film is
 * pressed, and it has that button nowhere else.
 *
 * The film is played once from the top while the browser's own recorder
 * takes the canvas, and what the game sounds of, a second at a time. Each
 * second goes straight to the desktop shell, which writes it into the
 * player's own Videos folder (desktop/videos.cjs in the Steam repository),
 * so a race of ten minutes is never held in the page's memory: at this many
 * bits it would be near two gigabytes. A shell without that door gets the
 * whole file at the end, as a download. Nothing is sent anywhere.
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

import { whenDrawn } from '../render/whendrawn.js';
import { writeWebmDuration } from './orbitcache.js';

/* What this browser can write, the one the most players open first. */
const KINDS = [
  ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'mp4'],
  ['video/mp4;codecs=avc1.640028,opus', 'mp4'],
  ['video/webm;codecs=vp9,opus', 'webm'],
  ['video/webm;codecs=vp8,opus', 'webm'],
  ['video/webm', 'webm'],
];

/* Enough of the wire that flat ink does not crawl. */
const BITS = 24e6;
/*
 * The most picture a film is made of. A canvas past this is drawn down to it
 * first: at 4K the recorder without a graphics card's help kept two frames
 * in two seconds, and at 5120 across it refused to start.
 */
export const FILM_W = 1920;
export const FILM_H = 1088;
/* How much of the front of the file is kept back to have the length put in. */
const HEAD = 16384;

/* The size a film of this canvas is, both even, which the codec asks. */
export function filmSize(w, h) {
  const k = Math.min(1, FILM_W / w, FILM_H / h);
  return { w: Math.max(2, Math.round((w * k) / 2) * 2), h: Math.max(2, Math.round((h * k) / 2) * 2) };
}

/* The length, in the front of an MP4: the recorder writes none, and a player
 * that trusts the front shows a film of no seconds. True where it went in. */
export function writeMp4Duration(bytes, ms) {
  for (let i = 0; i + 40 < bytes.length; i += 1) {
    if (bytes[i] === 0x6D && bytes[i + 1] === 0x76 && bytes[i + 2] === 0x68 && bytes[i + 3] === 0x64) {
      const v = new DataView(bytes.buffer, bytes.byteOffset + i + 4, 36);
      if (v.getUint8(0) === 1) {
        v.setBigUint64(24, BigInt(Math.round((ms * v.getUint32(20)) / 1000)));
      } else {
        v.setUint32(16, Math.round((ms * v.getUint32(12)) / 1000));
      }
      return true;
    }
  }
  return false;
}

/*
 * THE FRONT OF THE FILE, as it comes: `head` so far and the next piece of it,
 * up to HEAD bytes. The first piece alone is not enough. On a machine with too
 * much to do it is the two dozen bytes that say MP4 and no more, the place for
 * the length is in the second, and the film was saved without one.
 */
export function frontOf(head, bytes) {
  if (head && head.length >= HEAD) {
    return head;
  }
  const had = head ? head.length : 0;
  const all = new Uint8Array(Math.min(HEAD, had + bytes.length));
  if (had) {
    all.set(head);
  }
  all.set(bytes.subarray(0, all.length - had), had);
  return all;
}

/* The front put back into the pieces it came in. */
export function putFront(parts, head) {
  let at = 0;
  for (let i = 0; i < parts.length && at < head.length; i += 1) {
    const bit = head.subarray(at, at + parts[i].length);
    parts[i].set(bit);
    at += bit.length;
  }
}

/* What the shell said of a file it would not write. `full` is a disk with no
 * room, which is the one a player can do something about, and it can be found
 * out at the first second, in the middle or at the last. */
const refused = (r, or) => Object.assign(new Error((r && r.reason) || or), { full: Boolean(r && r.full) });

/* Where the seconds go: a file in the player's Videos the shell holds open,
 * or a list to be handed over as a download. */
async function openSink(name, ext, type) {
  const app = typeof window !== 'undefined' && window.webfpvDesktop && window.webfpvDesktop.app;
  if (app && app.videoOpen) {
    const r = await app.videoOpen(`${name}.${ext}`);
    if (!r || !r.ok) {
      throw refused(r, 'no file to write to');
    }
    return {
      write: async (bytes) => {
        const w = await app.videoWrite(r.id, bytes);
        if (!w || !w.ok) {
          throw refused(w, 'the file could not be written');
        }
      },
      close: async (head) => {
        const c = await app.videoClose(r.id, head);
        if (!c || !c.ok) {
          throw refused(c, 'the file could not be finished');
        }
        return { path: c.path };
      },
      drop: () => app.videoDrop(r.id),
    };
  }
  const parts = [];
  return {
    write: async (bytes) => {
      parts.push(bytes);
    },
    close: async (head) => {
      if (head) {
        putFront(parts, head);
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(parts, { type }));
      a.download = `${name}.${ext}`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      return { path: '' };
    },
    drop: async () => {
      parts.length = 0;
    },
  };
}

/*
 * `cue()` puts the film on its first picture and `play()` starts it. `at()`
 * is where the film is, in ms, and `tell(u)` is told how far that is, nought
 * to one. Answers { path }, empty for a download.
 */
export async function saveFilm({
  canvas, audio, ms, name, signal, at, cue, play, tell,
}) {
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    throw new Error('nothing here can record a canvas');
  }
  const [type, ext] = KINDS.find(([k]) => MediaRecorder.isTypeSupported(k)) || KINDS[KINDS.length - 1];
  const plain = type.split(';')[0];
  const size = filmSize(canvas.width, canvas.height);
  /* Always by way of a canvas of its own: the game's own can change size in
   * the middle of a film (Auto finding the machine slow, a window pulled
   * wider), and a video file has one size from its first picture to its
   * last. It hands over a picture when the game has drawn one and says so,
   * because a stream left to look for itself stopped looking after a second. */
  const from = document.createElement('canvas');
  from.width = size.w;
  from.height = size.h;
  const pen = from.getContext('2d', { alpha: false });
  pen.imageSmoothingQuality = 'high';
  const sink = await openSink(name, ext, plain);
  const stream = from.captureStream(0);
  const [eye] = stream.getVideoTracks();
  let tap = null;
  if (audio && audio.ctx && audio.master) {
    tap = audio.ctx.createMediaStreamDestination();
    audio.master.connect(tap);
    for (const track of tap.stream.getAudioTracks()) {
      stream.addTrack(track);
    }
  }
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITS, audioBitsPerSecond: 192000 });
  let head = null;
  let went = 0;
  let queue = Promise.resolve();
  let bad = null;
  /* The clock of the file: what was recorded, less what it stood paused. */
  let ran = 0;
  let since = performance.now();
  const hold = () => {
    if (document.hidden && rec.state === 'recording') {
      rec.pause();
      ran += performance.now() - since;
    } else if (!document.hidden && rec.state === 'paused') {
      rec.resume();
      since = performance.now();
    }
  };
  let rolling = false;
  try {
    /* the film stands on its first picture until that has been drawn here:
     * a recorder started before it began every film with black */
    cue();
    await new Promise((done, fail) => {
      const late = setTimeout(() => fail(new Error('nothing was drawn')), 20000);
      whenDrawn(() => {
        pen.drawImage(canvas, 0, 0, size.w, size.h);
        if (rolling) {
          eye.requestFrame();
        } else {
          clearTimeout(late);
          done();
        }
      });
    });
    await new Promise((done, fail) => {
      let look = 0;
      const stop = (e) => {
        clearInterval(look);
        fail(e);
      };
      let last = -1;
      let moved = performance.now();
      look = setInterval(() => {
        const t = at();
        const now = performance.now();
        if (t !== last || document.hidden) {
          last = t;
          moved = now;
        }
        if (signal.aborted) {
          stop(new Error('stopped'));
        } else if (bad) {
          stop(bad);
        } else if (now - moved > 20000) {
          stop(new Error('the film never ended'));
        } else if (t >= ms - 40 && rec.state === 'recording') {
          clearInterval(look);
          ran += now - since;
          rec.stop();
        } else if (tell) {
          tell(Math.max(0, Math.min(1, t / ms)));
        }
      }, 40);
      rec.ondataavailable = (e) => {
        if (!e.data || !e.data.size) {
          return;
        }
        queue = queue.then(async () => {
          if (bad) {
            return;
          }
          const bytes = new Uint8Array(await e.data.arrayBuffer());
          head = frontOf(head, bytes);
          await sink.write(bytes);
          went += bytes.length;
        }).catch((err) => {
          bad = err;
        });
      };
      rec.onstop = done;
      rec.onerror = (e) => stop(e.error || new Error('the recorder stopped'));
      document.addEventListener('visibilitychange', hold);
      rec.start(1000);
      rolling = true;
      eye.requestFrame();
      play();
      since = performance.now();
    });
    await queue;
    if (bad) {
      throw bad;
    }
    if (!went) {
      throw new Error('the recorder wrote nothing');
    }
    const timed = ext === 'mp4' ? writeMp4Duration(head, ran) : writeWebmDuration(head, ran);
    return await sink.close(timed ? head : null);
  } catch (e) {
    bad = bad || e;
    await queue;
    await Promise.resolve(sink.drop()).catch(() => {});
    throw e;
  } finally {
    document.removeEventListener('visibilitychange', hold);
    whenDrawn(null);
    if (rec.state !== 'inactive') {
      rec.ondataavailable = null;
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
}
