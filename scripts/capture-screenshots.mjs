import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, statSync, mkdirSync, rmSync } from 'node:fs';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = join(import.meta.dirname, '..');
const APP_DIR = join(ROOT, 'app');
const SHOTS_DIR = join(ROOT, 'screenshots');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };

mkdirSync(SHOTS_DIR, { recursive: true });

const server = createServer((req, res) => {
  const cleanPath = (req.url || '/').split('?')[0];
  const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  try {
    const data = readFileSync(join(APP_DIR, rel));
    res.writeHead(200, { 'content-type': MIME[extname(rel)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/`;

const userDataDir = join(tmpdir(), `truedrop-chrome-${Date.now()}`);
const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--remote-debugging-port=0',
  `--user-data-dir=${userDataDir}`,
  'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

const wsUrl = await new Promise((resolve, reject) => {
  let buf = '';
  const onData = (chunk) => {
    buf += chunk.toString();
    const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (m) resolve(m[1]);
  };
  chrome.stderr.on('data', onData);
  chrome.stdout.on('data', onData);
  setTimeout(() => reject(new Error('Chrome DevTools startup timeout')), 10000);
});

const debugOrigin = wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/.*$/, '');
const targets = await (await fetch(`${debugOrigin}/json/list`)).json();
const pageTarget = targets.find((t) => t.type === 'page') || targets[0];

const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve);
  ws.addEventListener('error', reject);
});

let seq = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
});

function cdp(method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

await cdp('Page.enable');
await cdp('Runtime.enable');

const shots = [
  { file: '01-cover.png', hash: '#/', width: 1280, height: 800, mobile: false },
  { file: '02-filters-compare.png', hash: '#/compare?cat=Laptops+%26+PC&min=20', width: 1280, height: 800, mobile: false },
  { file: '03-verdict-audit.png', hash: '#/?verdict=warnings&deal=beats-studio-pro-tgt', width: 1280, height: 800, mobile: false },
  { file: '04-mobile.png', hash: '#/', width: 390, height: 844, mobile: true },
];

for (const s of shots) {
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: s.width,
    height: s.height,
    deviceScaleFactor: 1,
    mobile: s.mobile,
  });
  await cdp('Page.navigate', { url: 'about:blank' });
  await cdp('Page.navigate', { url: `${baseUrl}${s.hash}` });
  await new Promise((r) => setTimeout(r, 700));

  const check = await cdp('Runtime.evaluate', {
    expression: `JSON.stringify({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, cards: document.querySelectorAll('.card').length, cmp: document.querySelectorAll('.cmp-card').length })`,
    returnByValue: true,
  });
  const metrics = JSON.parse(check.result.value);
  if (metrics.sw > s.width) {
    throw new Error(`Horizontal overflow on ${s.file}: scrollWidth=${metrics.sw} > ${s.width}`);
  }

  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  const outPath = join(SHOTS_DIR, s.file);
  writeFileSync(outPath, Buffer.from(data, 'base64'));
  const bytes = statSync(outPath).size;
  console.log(`${s.file}: ${bytes} bytes (${s.width}x${s.height}, scrollWidth=${metrics.sw}, cards=${metrics.cards}, cmp=${metrics.cmp}) <- ${s.hash}`);
  if (bytes > 262144) {
    throw new Error(`${s.file} exceeds 256 KiB (${bytes} bytes)`);
  }
}

ws.close();
await new Promise((resolve) => {
  chrome.once('exit', resolve);
  chrome.kill();
  setTimeout(resolve, 1500);
});
server.close();
try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
