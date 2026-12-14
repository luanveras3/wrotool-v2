// Background music, made from scratch (original, royalty-free): light electronic, 100 BPM, Am - F - C - G.
//   node music.js <seconds> <out.wav>
const fs = require('fs');

function makeMusic(seconds, file) {
  const SR = 44100, BPM = 100, beat = 60 / BPM, bar = beat * 4;
  const n = Math.ceil(seconds * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // Chords as MIDI notes: Am, F, C, G
  const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  const bars = Math.ceil(seconds / bar);
  let seed = 7;
  const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };

  // Adds a sound starting at time t: fn(age in seconds) -> sample, for len seconds, with stereo pan (-1..1)
  const add = (t, len, pan, fn) => {
    const s0 = Math.floor(t * SR), s1 = Math.min(n, Math.floor((t + len) * SR));
    const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
    for (let i = Math.max(0, s0); i < s1; i++) { const v = fn((i - s0) / SR); L[i] += v * gl; R[i] += v * gr; }
  };

  for (let b = 0; b < bars; b++) {
    const t = b * bar, ch = chords[b % 4];
    const full = b >= 2 && b < bars - 2;   // drums and bass after the first 2 bars, out for the last 2
    // Pad: soft detuned tones with slow attack
    ch.forEach((m, k) => {
      const f = hz(m);
      add(t, bar + 0.6, k - 1, a => {
        const env = Math.min(1, a / 0.5) * Math.min(1, (bar + 0.6 - a) / 0.6);
        return env * 0.035 * (Math.sin(2 * Math.PI * f * a) + 0.4 * Math.sin(2 * Math.PI * f * 2.003 * a) + 0.15 * Math.sin(2 * Math.PI * f * 3.01 * a));
      });
    });
    // Pluck arpeggio, 8th notes, an octave up
    const arp = [0, 1, 2, 1, 0, 2, 1, 2];
    arp.forEach((k, j) => {
      const f = hz(ch[k] + 12 + (j === 5 ? 12 : 0));
      add(t + j * beat / 2, 0.6, j % 2 ? 0.35 : -0.35, a => {
        const env = Math.exp(-a * 7) * Math.min(1, a / 0.004);
        const tri = 2 / Math.PI * Math.asin(Math.sin(2 * Math.PI * f * a));
        return env * 0.07 * (tri + 0.3 * Math.sin(4 * Math.PI * f * a));
      });
    });
    if (!full) continue;
    // Bass: root on beats 1 and 3, a pickup on the last 8th
    for (const [pos, len] of [[0, 1.4], [2, 1.2], [3.5, 0.45]]) {
      const f = hz(ch[0] - 12);
      add(t + pos * beat, len, 0, a => Math.exp(-a * 2.2) * Math.min(1, a / 0.01) * 0.14 * (Math.sin(2 * Math.PI * f * a) + 0.25 * Math.sin(4 * Math.PI * f * a)));
    }
    for (let q = 0; q < 4; q++) {
      const tb = t + q * beat;
      // Kick on 1 and 3
      if (q % 2 === 0) add(tb, 0.35, 0, a => { const f = 45 + 80 * Math.exp(-a * 30); return Math.exp(-a * 9) * 0.32 * Math.sin(2 * Math.PI * f * a); });
      // Soft clap on 2 and 4
      if (q % 2 === 1) { let lp = 0; add(tb, 0.25, 0.1, a => { const x = noise(); lp += 0.35 * (x - lp); return Math.exp(-a * 18) * 0.09 * (x - lp); }); }
      // Hi-hat on the off-beats
      let prev = 0;
      add(tb + beat / 2, 0.08, 0.4, a => { const x = noise(), hp = x - prev; prev = x; return Math.exp(-a * 60) * 0.035 * hp; });
    }
  }

  // Simple room echo and a fade at both ends
  const d1 = Math.floor(0.19 * SR), d2 = Math.floor(0.31 * SR);
  for (let i = n - 1; i >= 0; i--) {
    if (i >= d2) { L[i] += 0.18 * R[i - d1] + 0.1 * L[i - d2]; R[i] += 0.18 * L[i - d1] + 0.1 * R[i - d2]; }
  }
  const fadeIn = 1.5 * SR, fadeOut = 3 * SR;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const g = Math.min(1, i / fadeIn, (n - i) / fadeOut);
    L[i] *= g; R[i] *= g;
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  // 16-bit stereo WAV
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  const k = 0.9 / (peak || 1);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * k)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * k)) * 32767), 46 + i * 4);
  }
  fs.writeFileSync(file, buf);
  return file;
}

module.exports = makeMusic;
if (require.main === module) makeMusic(+(process.argv[2] || 95), process.argv[3] || 'music.wav');
