// Turns the screencast frames (irregular timing) into a 30 fps MP4, plus review stills.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ffmpeg = require('ffmpeg-static');
const { OUT } = require('./common');

const out = process.argv[2] || path.join(OUT, 'astroroute-reels.mp4');
const { frames, marks } = JSON.parse(fs.readFileSync(path.join(OUT, 'frames.json'), 'utf8'));
const SEQ = path.join(OUT, 'seq');
fs.rmSync(SEQ, { recursive: true, force: true });
fs.mkdirSync(SEQ);

// The screencast only sends a frame when the screen changes, so hold the last one until the end mark
const FPS = 30, t0 = frames[0].t, dur = Math.max(frames.at(-1).t, marks.end) - t0;
let j = 0, n = 0;
for (let i = 0; i * (1 / FPS) <= dur; i++, n++) {
  const t = t0 + i / FPS;
  while (j + 1 < frames.length && frames[j + 1].t <= t) j++;
  fs.linkSync(frames[j].file, path.join(SEQ, `${String(i).padStart(5, '0')}.jpg`));
}
execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', SEQ + '/%05d.jpg',
  '-vf', 'scale=1080:1920:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-tune', 'animation',
  '-profile:v', 'high', '-movflags', '+faststart', '-r', String(FPS), out]);
console.log('wrote', out, n, 'frames', (n / FPS).toFixed(1) + 's', (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');

// Review stills: a contact sheet, one frame every 3 seconds
const sheet = path.join(OUT, 'contact-sheet.jpg');
execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', out, '-vf', 'fps=1/3,scale=216:384,tile=8x4', '-frames:v', '1', sheet]);
console.log('sheet', sheet);

// Cover image for the post, from the intro
const cover = path.join(OUT, 'astroroute-reels-cover.jpg');
execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', '3', '-i', out, '-frames:v', '1', '-q:v', '2', cover]);
console.log('cover', cover);
fs.rmSync(SEQ, { recursive: true, force: true });
