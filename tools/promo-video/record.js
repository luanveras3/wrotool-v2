// AstroRoute Reels: the app at 1280x720 inside a monitor on a 1080x1920 stage.
// Focus: exact values, notes for attachments (Open/Close grabber) and the Pybricks export.
// Captured at 3x (1620x2880) and downscaled, for sharper text.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
const { OUT, PORT, serve, ensureMat, browserPath } = require('./common');
const installOverlay = require('./overlay');

const FRAMES = path.join(OUT, 'frames');
const DPR = 3;
const wait = ms => new Promise(r => setTimeout(r, ms));
// Route on the Junior 2026 mat, as fractions of the mat (x, y)
const ROUTE = [[0.785, 0.50], [0.545, 0.50], [0.545, 0.21], [0.33, 0.21], [0.33, 0.62], [0.205, 0.62]];
// Exact values typed in the route plan: [move index, value]
const EXACT = [[0, '560'], [2, '330']];
// Notes: [point index, text]. A note on point i runs when the robot arrives there.
const NOTES = [[2, 'Open grabber'], [3, 'Close grabber'], [5, 'Lower the arm']];

// Narration for ElevenLabs, one line per scene (English). Timecodes come from the recording.
const VOICE = {
  // About 2.5 words per second: each line fits the length of its scene
  intro: 'Meet AstroRoute: the free route planner for WRO RoboMission, made in Brazil.',
  mat: 'Open the official Junior 2026 mat. It stays on your device, so it works offline.',
  draw: 'Click the mat to draw your robot\'s path. Every move and every turn is measured for you, in millimeters and degrees.',
  exact: 'Need exact numbers? Click any value in the route plan and type it, like five hundred sixty millimeters. The route on the mat follows your changes.',
  notes: 'Now, the part your attachments will love. Add a note after any move: open grabber, close grabber, lower the arm. Each note is saved with the route and shows up on the mat, right where it happens, so the whole team can see what the robot does at every point.',
  python: 'Copy the route as Pybricks Python. Your notes come along as comments, right where your attachment code goes.',
  blocks: 'Prefer blocks? Download a Pybricks blocks file and import it. Your notes come along as comment blocks.',
  outro: 'AstroRoute. Free and offline. Find it at route dot astrogenius dot com dot br.'
};

(async () => {
  fs.rmSync(FRAMES, { recursive: true, force: true });
  fs.mkdirSync(FRAMES, { recursive: true });
  const MAT_PDF = await ensureMat();
  const server = await serve();
  const browser = await chromium.launch({ executablePath: browserPath(), headless: true, args: ['--force-color-profile=srgb', '--hide-scrollbars'] });
  const context = await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: DPR, serviceWorkers: 'block', acceptDownloads: true });
  await context.addInitScript(() => {
    try { localStorage.setItem('astrogenius_whats_new_seen', '2.0'); } catch (e) {}
    window.__copied = '';
    try { navigator.clipboard.writeText = async t => { window.__copied = t; }; } catch (e) {}
  });
  const page = await context.newPage();
  const downloads = [];
  page.on('download', d => downloads.push(d.suggestedFilename()));
  await page.goto(`http://127.0.0.1:${PORT}/tools/promo-video/stage.html`);
  const appFrame = () => page.frames().find(f => f !== page.mainFrame());
  await page.waitForFunction(() => document.getElementById('app').contentDocument?.getElementById('canvas'));
  let app = appFrame();
  await app.waitForLoadState();

  // --- Setup, not recorded: save the Junior mat on the "device", then reload the app clean
  await app.click('button[data-cat="Junior"]');
  await app.click('#load-official-btn');
  await wait(1800);
  await app.setInputFiles('#map-upload', MAT_PDF);
  await app.waitForFunction(() => /Junior 2026/.test(document.getElementById('file-name')?.textContent || ''), null, { timeout: 60000 });
  await wait(1200);
  await app.evaluate(() => localStorage.removeItem('astrogenius_last_mat'));
  await app.evaluate(() => location.reload());
  await wait(1500);
  app = appFrame();
  await app.waitForLoadState();
  // Video only: the map area takes the mat's exact shape, so the whole mat fills it with no grid around it
  await app.evaluate(() => {
    const st = document.createElement('style');
    st.textContent = '#map-container{flex:none!important;aspect-ratio:2362/1143}';
    document.head.appendChild(st);
    window.dispatchEvent(new Event('resize'));
  });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => { const a = document.getElementById('app').contentDocument; document.getElementById('astrogenius-logo').src = a.getElementById('astrogenius-logo').src; });
  await page.evaluate(installOverlay);
  await wait(800);

  const vo = (fn, ...args) => page.evaluate(([fn, args]) => window.__vo[fn](...args), [fn, args]);
  const rect = sel => app.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; }, sel);
  const toStage = (x, y) => page.evaluate(([x, y]) => window.toStage(x, y), [x, y]);
  const focus = async (r, ms = 1250) => { await page.evaluate(r => window.focusApp(...r), r); await wait(ms); };
  const full = async (ms = 1250) => { await page.evaluate(() => window.setCam(1, 0, 0)); await wait(ms); };
  const matRect = () => rect('#canvas');
  const matPt = async ([fx, fy]) => { const [x, y, w, h] = await matRect(); return [x + w * fx, y + h * fy]; };
  const centerOf = async sel => { const [x, y, w, h] = await rect(sel); return [x + w / 2, y + h / 2]; };
  const moveTo = async (appPt, ms = 650) => { const [x, y] = await toStage(...appPt); await vo('move', x, y, ms); await page.mouse.move(x, y); return [x, y]; };
  const click = async (appPt, ms) => { const [x, y] = await moveTo(appPt, ms); await wait(120); await vo('ripple'); await page.mouse.click(x, y); };
  // Scroll only the app's sidebar so an element sits at a given height in it
  // The route list has its own scroll inside the sidebar: bring the element into view in the list first
  const sidebarTo = async (sel, frac = 0.5) => {
    await app.evaluate(s => {
      const list = document.getElementById('action-list'), el = document.querySelector(s);
      if (!list.contains(el) || list.scrollHeight <= list.clientHeight) return;
      const r = el.getBoundingClientRect(), lr = list.getBoundingClientRect();
      list.scrollTo({ top: list.scrollTop + (r.top + r.height / 2) - (lr.top + lr.height / 2), behavior: 'smooth' });
    }, sel);
    await settle('action-list');
    await app.evaluate(([s, frac]) => {
      const bar = document.getElementById('center-bar'), el = document.querySelector(s);
      const r = el.getBoundingClientRect(), br = bar.getBoundingClientRect();
      bar.scrollTo({ top: bar.scrollTop + (r.top + r.height / 2) - (br.top + br.height * frac), behavior: 'smooth' });
    }, [sel, frac]);
  };
  // Wait until the sidebar stops scrolling, so measured positions are final
  const settle = async (id = 'center-bar') => {
    let last = -1;
    for (let k = 0; k < 40; k++) {
      const top = await app.evaluate(id => document.getElementById(id).scrollTop, id);
      if (top === last) return;
      last = top;
      await wait(90);
    }
  };
  const type = async (text, delay = 95) => { for (const ch of text) { await page.keyboard.type(ch); await wait(delay); } };

  // --- Recording
  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', async f => {
    const file = path.join(FRAMES, `raw-${String(frames.length).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
    frames.push({ t: f.metadata.timestamp, file });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: 540 * DPR, maxHeight: 960 * DPR, everyNthFrame: 1 });
  const marks = { start: Date.now() / 1000 };
  const scene = name => { marks[name] = Date.now() / 1000; };

  // 1. Intro
  scene('intro');
  await vo('card', 'intro');
  await wait(5200);
  await vo('card', null);
  await wait(900);

  // 2. Open the official Junior 2026 mat
  scene('mat');
  await vo('caption', 'Open the official <b>WRO Junior 2026</b> mat', 150);
  const fm = await rect('button[data-cat="Junior"]');
  await focus([900, fm[1] - 80, 380, 214], 1300);
  await vo('place', 470, 720);
  await vo('showCursor', true);
  await click(await centerOf('button[data-cat="Junior"]'), 900);
  await wait(500);
  await click(await centerOf('#load-official-btn'), 650);
  await app.waitForFunction(() => /Junior 2026/.test(document.getElementById('file-name')?.textContent || ''), null, { timeout: 20000 });
  await wait(400);
  await vo('showCursor', false);
  await full(1600);
  await wait(1200);

  // 3. Draw the route
  scene('draw');
  await vo('caption', null);
  await focus(await matRect(), 1300);
  await vo('caption', 'Click the mat. Get every <b>distance</b> and <b>turn</b>.', 150);
  await vo('showCursor', true);
  for (let i = 0; i < ROUTE.length; i++) {
    await click(await matPt(ROUTE[i]), i === 0 ? 900 : 700);
    await wait(520);
  }
  await wait(900);
  await vo('showCursor', false);

  // 4. Exact values, typed in the route plan
  scene('exact');
  await vo('caption', null);
  await app.evaluate(() => document.getElementById('center-bar').scrollTo({ top: 0 }));
  await focus([920, 72, 360, 203], 1300);
  await vo('caption', 'Click a value. <b>Type it exactly.</b>', 150);
  await vo('showCursor', true);
  for (const [i, v] of EXACT) {
    const sel = `#action-list li[data-flash="segment"][data-index="${i}"] .step-value`;
    await sidebarTo(sel, 0.42);
    await settle();
    const r = await rect(sel);
    await focus([920, r[1] - 110, 360, 203], 1000);
    await click(await centerOf(sel), 750);
    await wait(450);
    await page.keyboard.press('Control+A');
    await type(v, 140);
    await wait(500);
    await page.keyboard.press('Enter');
    await wait(1100);
  }
  await vo('showCursor', false);
  // The route on the mat follows
  await focus(await matRect(), 1300);
  await wait(1300);

  // 5. Notes for the attachments
  scene('notes');
  await vo('caption', null);
  await wait(300);
  await vo('caption', 'Add notes for your attachments', 150);
  for (const [pt, text] of NOTES) {
    const sel = `#action-list .note-btn[data-point="${pt}"][data-key="note"]`;
    await sidebarTo(sel, 0.45);
    await settle();
    const r = await rect(sel);
    await focus([920, r[1] - 100, 360, 203], 1000);
    await vo('showCursor', true);
    const row = await rect(`#action-list li[data-flash="segment"][data-index="${pt - 1}"]`);
    await moveTo([row[0] + row[2] * 0.55, row[1] + row[3] / 2], 650);
    await wait(250);
    await click(await centerOf(sel), 500);
    await wait(450);
    await type(text, 85);
    await wait(450);
    await page.keyboard.press('Enter');
    await wait(1000);
    const ok = await app.evaluate(t => [...document.querySelectorAll('#action-list li.step-note span')].some(e => e.textContent === t), text);
    if (!ok) throw new Error('Note not added: ' + text);
  }
  await vo('showCursor', false);
  // The notes show up on the mat, where they happen
  await vo('caption', null);
  await focus(await matRect(), 1300);
  await vo('caption', 'Each note sits <b>where it happens</b>', 150);
  await wait(3200);

  // 6. Pybricks Python: notes become comments
  scene('python');
  await vo('caption', null);
  await sidebarTo('#pybricks-python-btn', 0.6);
  await settle();
  await page.evaluate(() => { const s = document.getElementById('screen'); s.scrollLeft = 0; s.scrollTop = 0; });
  const py = await rect('#pybricks-python-btn');
  await focus([920, py[1] - 130, 360, 203], 1300);
  await vo('caption', 'Notes become <b>Pybricks comments</b>', 150);
  await vo('showCursor', true);
  await click(await centerOf('#pybricks-python-btn'), 800);
  await wait(400);
  const code = await app.evaluate(() => window.__copied);
  const main = code.split('\n');
  const from = main.findIndex(l => l.startsWith('# The main'));
  await page.evaluate(() => window.footer(false));
  await vo('code', main.slice(from).filter(Boolean).join('\n'));
  await wait(6500);
  await vo('code', null);
  await page.evaluate(() => window.footer(true));
  await wait(600);

  // 7. Pybricks blocks file
  scene('blocks');
  await vo('caption', null);
  const pb = await rect('#pybricks-blocks-btn');
  await focus([920, pb[1] - 130, 360, 203], 1000);
  await vo('caption', 'Or download <b>Pybricks blocks</b>', 150);
  await click(await centerOf('#pybricks-blocks-btn'), 800);
  await wait(500);
  const fileName = downloads.at(-1) || 'junior_2026_route.py';
  await vo('showCursor', false);
  await vo('chip', fileName + '  ·  Import it in Pybricks');
  await wait(1200);
  // Read the app's own confirmation under the buttons
  await sidebarTo('#pybricks-note', 0.5);
  await settle();
  const nt = await rect('#pybricks-note');
  await focus([920, nt[1] - 100, 360, 203], 1100);
  await wait(3600);
  await vo('chip', null);

  // 8. Outro
  scene('outro');
  await vo('caption', null);
  await vo('card', 'outro');
  await wait(6000);
  marks.end = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  await wait(300);

  fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify({ frames, marks, code, downloads }, null, 1));

  // Narration script with timecodes taken from this recording
  const t0 = frames[0].t;
  const tc = s => { const v = Math.max(0, s - t0); return `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, '0')}`; };
  const names = Object.keys(VOICE);
  let md = '# AstroRoute Reels — narration (English)\n\nPaste each line into ElevenLabs and place it at its timecode. Lines are written to fit the time of each scene.\n\n| Start | End | Scene | Narration |\n|---|---|---|---|\n';
  names.forEach((n, i) => { md += `| ${tc(marks[n])} | ${tc(i + 1 < names.length ? marks[names[i + 1]] : marks.end)} | ${n} | ${VOICE[n]} |\n`; });
  md += '\n## Full script, in one piece\n\n' + names.map(n => VOICE[n]).join('\n\n') + '\n';
  fs.writeFileSync(path.join(OUT, 'narration.md'), md);

  console.log('frames', frames.length, 'seconds', (marks.end - marks.start).toFixed(1), 'downloads', downloads.join(','));
  await browser.close();
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
