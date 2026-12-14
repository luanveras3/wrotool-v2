// Narration and music for the Reels.
//   node narrate.js --voices  -> voices each line of VOICE (record.js) with ElevenLabs and saves their lengths,
//                                so the next recording gives every scene the time its line needs
//   node narrate.js           -> mixes the voice lines (each at its scene's start) and background music into the video
//   node narrate.js --test    -> beeps instead of voice, to check timing without spending credits
// Needs ELEVENLABS_API_KEY in tools/promo-video/.env (git-ignored) or the environment, with Text to Speech access.
const fs = require('fs');
const path = require('path');
const https = require('https');
const { execFileSync, spawnSync } = require('child_process');
const ffmpeg = require('ffmpeg-static');
const { OUT } = require('./common');
const { VOICE } = require('./record');
const makeMusic = require('./music');

const TEST = process.argv.includes('--test');
const VOICES_ONLY = process.argv.includes('--voices');
const VIDEO = path.join(OUT, 'astroroute-reels.mp4');
const RESULT = path.join(OUT, TEST ? 'astroroute-reels-narrated-test.mp4' : 'astroroute-reels-narrated.mp4');
const VOICE_DIR = path.join(OUT, 'voice');

// Settings: .env next to this file, or the environment
const env = {};
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const setting = k => process.env[k] || env[k] || '';
const API_KEY = setting('ELEVENLABS_API_KEY');
const VOICE_ID = setting('ELEVENLABS_VOICE_ID') || 'TX3LPaxmHKxFdv7VOQHJ'; // "Liam", a premade English voice
const MODEL_ID = setting('ELEVENLABS_MODEL_ID') || 'eleven_multilingual_v2';
// Music volume under the voice, in dB (more negative = quieter)
const MUSIC_DB = +(setting('MUSIC_DB') || -21);

function api(urlPath, body) {
  return new Promise((resolve, reject) => {
    const req = https.request({ method: 'POST', host: 'api.elevenlabs.io', path: urlPath, headers: { 'xi-api-key': API_KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' } }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        if (res.statusCode !== 200) reject(new Error(`ElevenLabs ${res.statusCode}: ${buf.toString().slice(0, 300)}`));
        else resolve(buf);
      });
    });
    req.on('error', reject);
    req.write(JSON.stringify(body));
    req.end();
  });
}

const duration = file => {
  const r = spawnSync(ffmpeg, ['-i', file], { encoding: 'utf8' });
  const m = (r.stderr || '').match(/Duration: (\d+):(\d+):([\d.]+)/);
  return m ? (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]) : 0;
};

// One audio file per line. A line already voiced with the same text and voice is reused, so it costs no credits.
async function voiceLines() {
  fs.mkdirSync(VOICE_DIR, { recursive: true });
  const lens = {};
  for (const [name, text] of Object.entries(VOICE)) {
    const file = path.join(VOICE_DIR, `${name}${TEST ? '-test' : ''}.mp3`);
    const tag = VOICE_ID + '|' + MODEL_ID + '|' + text;
    if (TEST) {
      // A beep as long as the line would take to say (about 2.7 words per second)
      const secs = (text.split(/\s+/).length / 2.7).toFixed(2);
      execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `sine=frequency=660:duration=${secs}`, '-af', 'volume=0.3', file]);
    } else if (!(fs.existsSync(file) && fs.existsSync(file + '.txt') && fs.readFileSync(file + '.txt', 'utf8') === tag)) {
      console.log('Voicing:', name);
      const audio = await api(`/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`, {
        text, model_id: MODEL_ID,
        voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true }
      });
      fs.writeFileSync(file, audio);
      fs.writeFileSync(file + '.txt', tag);
    }
    lens[name] = duration(file);
  }
  if (!TEST) fs.writeFileSync(path.join(VOICE_DIR, 'durations.json'), JSON.stringify(lens, null, 1));
  return lens;
}

(async () => {
  if (!TEST && !API_KEY) {
    console.error('No ElevenLabs API key. Put ELEVENLABS_API_KEY=... in tools/promo-video/.env (it is git-ignored), or run with --test.');
    process.exit(1);
  }
  const lens = await voiceLines();
  if (VOICES_ONLY) {
    for (const [n, d] of Object.entries(lens)) console.log(n.padEnd(7), d.toFixed(1) + ' s');
    return;
  }

  // Scene times from the last recording
  const { frames, marks } = JSON.parse(fs.readFileSync(path.join(OUT, 'frames.json'), 'utf8'));
  const t0 = frames[0].t;
  const names = Object.keys(VOICE).filter(n => marks[n]);
  const scenes = names.map((n, i) => {
    const start = marks[n] - t0, end = (i + 1 < names.length ? marks[names[i + 1]] : marks.end) - t0;
    return { name: n, start, length: end - start, dur: lens[n], file: path.join(VOICE_DIR, `${n}${TEST ? '-test' : ''}.mp3`) };
  });
  for (const s of scenes) {
    // Safety net: a line longer than its scene is sped up a little (at most 12%)
    const room = s.length - 0.35;
    s.tempo = s !== scenes.at(-1) && s.dur > room ? Math.min(1.12, s.dur / room) : 1;
    const gap = s.length - 0.25 - s.dur / s.tempo;
    console.log(`${s.name.padEnd(7)} scene ${s.length.toFixed(1)} s  voice ${s.dur.toFixed(1)} s  silence ${gap.toFixed(1)} s${s.tempo > 1 ? `  sped up x${s.tempo.toFixed(2)}` : ''}`);
  }

  const videoLen = duration(VIDEO);
  const end = Math.max(videoLen, scenes.at(-1).start + 0.25 + scenes.at(-1).dur + 0.8);
  const hold = end - videoLen;

  // Background music: out/music.mp3 or out/music.wav if you put one there, otherwise music.js makes one
  const own = ['music.mp3', 'music.wav', 'music.m4a'].map(f => path.join(OUT, f)).find(f => fs.existsSync(f));
  const music = own || makeMusic(end + 1, path.join(OUT, 'music-generated.wav'));
  console.log('Music:', path.basename(music));

  const args = ['-y', '-loglevel', 'error', '-i', VIDEO];
  scenes.forEach(s => args.push('-i', s.file));
  args.push('-stream_loop', '-1', '-i', music);
  const mi = scenes.length + 1;
  const graph = scenes.map((s, i) => {
    const ms = Math.round((s.start + 0.25) * 1000);
    return `[${i + 1}:a]${s.tempo > 1 ? `atempo=${s.tempo.toFixed(3)},` : ''}adelay=${ms}|${ms},aformat=sample_rates=48000:channel_layouts=stereo[v${i}]`;
  });
  graph.push(`${scenes.map((_, i) => `[v${i}]`).join('')}amix=inputs=${scenes.length}:normalize=0,asplit=2[voice][key]`);
  // The music dips a little more while someone speaks (ducking), and fades out at the end
  graph.push(`[${mi}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${end.toFixed(2)},volume=${MUSIC_DB}dB,afade=t=in:d=1,afade=t=out:st=${(end - 2.5).toFixed(2)}:d=2.5[bed]`);
  graph.push(`[bed][key]sidechaincompress=threshold=0.03:ratio=4:attack=30:release=500[ducked]`);
  graph.push(`[voice][ducked]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]`);
  let vmap = '0:v', vcodec = ['-c:v', 'copy'];
  if (hold > 0.05) {
    // The last line runs past the video: hold the last frame until it ends
    graph.push(`[0:v]tpad=stop_mode=clone:stop_duration=${hold.toFixed(2)}[vout]`);
    vmap = '[vout]';
    vcodec = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-tune', 'animation', '-pix_fmt', 'yuv420p'];
  }
  args.push('-filter_complex', graph.join(';'), '-map', vmap, '-map', '[aout]', ...vcodec, '-c:a', 'aac', '-b:a', '192k', '-t', end.toFixed(2), '-movflags', '+faststart', RESULT);
  execFileSync(ffmpeg, args);

  const track = path.join(OUT, TEST ? 'narration-test.m4a' : 'narration.m4a');
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', RESULT, '-vn', '-c:a', 'copy', track]);
  console.log('wrote', RESULT, (fs.statSync(RESULT).size / 1e6).toFixed(1) + ' MB', end.toFixed(1) + ' s');
  console.log('wrote', track);
})().catch(e => { console.error(e.message); process.exit(1); });
