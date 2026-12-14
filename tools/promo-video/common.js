// Shared setup for the promo video: paths, a static server for the app, the browser, and the WRO mat.
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const APP_DIR = path.resolve(__dirname, '..', '..');
const OUT = path.join(__dirname, 'out');
const MAT_URL = 'https://wro-association.org/wp-content/uploads/WRO-2026-GameMat-Junior-Printing-File.pdf';
const MAT_PDF = path.join(OUT, 'mat', 'junior-2026.pdf');
const PORT = 8790;

// Edge or Chrome already installed on the computer (Playwright drives it, nothing else is downloaded)
const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome'
];
const browserPath = () => BROWSERS.find(p => fs.existsSync(p)) || (() => { throw new Error('Edge or Chrome not found. Add its path to BROWSERS in common.js.'); })();

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.json': 'application/json' };

function serve(port = PORT) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(APP_DIR, p);
    if (!file.startsWith(APP_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => server.listen(port, '127.0.0.1', () => r(server)));
}

// The official mat PDF from the WRO Association website, downloaded once into out/mat
function ensureMat() {
  if (fs.existsSync(MAT_PDF)) return Promise.resolve(MAT_PDF);
  fs.mkdirSync(path.dirname(MAT_PDF), { recursive: true });
  console.log('Downloading the official mat from', MAT_URL);
  return new Promise((resolve, reject) => {
    https.get(MAT_URL, res => {
      if (res.statusCode !== 200) { reject(new Error('Mat download failed: HTTP ' + res.statusCode)); return; }
      const f = fs.createWriteStream(MAT_PDF);
      res.pipe(f);
      f.on('finish', () => f.close(() => resolve(MAT_PDF)));
    }).on('error', reject);
  });
}

module.exports = { APP_DIR, OUT, MAT_PDF, PORT, serve, ensureMat, browserPath };
