// Deterministic Frame-by-Frame Headless Chrome CDP Capture for 3D WebGL Vite Builds
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const args = process.argv.slice(2);
const getArg = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const width = parseInt(getArg('width', '840'), 10);
const height = parseInt(getArg('height', '480'), 10);
const frames = parseInt(getArg('frames', '56'), 10);
const fps = parseInt(getArg('fps', '20'), 10);
const outDir = getArg('outDir', '/tmp/ae3d-frames');
const setupExpr = getArg('setup', '');
const cueExpr = getArg('cues', '() => {}');
const serveDir = path.resolve(getArg('dir', '/home/antigravity/astral-edge/docs'));
const screenshotFrame = parseInt(getArg('screenshotFrame', '-1'), 10);
const screenshotOut = getArg('screenshot', '');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = path.join(serveDir, rel);
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(full);
  res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const debugPort = 9222 + Math.floor(Math.random() * 600);

const chrome = spawn(
  '/usr/bin/google-chrome',
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    `--remote-debugging-port=${debugPort}`,
    `--window-size=${width},${height}`,
    'about:blank',
  ],
  { stdio: ['ignore', 'pipe', 'pipe'] }
);

async function waitForDevTools() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Chrome DevTools failed to start');
}

const wsUrl = await waitForDevTools();
const ws = new WebSocket(wsUrl);
await new Promise((r, rej) => {
  ws.addEventListener('open', r);
  ws.addEventListener('error', rej);
});

let msgId = 1;
const pending = new Map();
const consoleErrors = [];
ws.addEventListener('message', (ev) => {
  const data = JSON.parse(ev.data);
  if (data.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(data.params?.exceptionDetails?.text || JSON.stringify(data.params));
  }
  if (data.id && pending.has(data.id)) {
    const { resolve, reject } = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) reject(new Error(data.error.message));
    else resolve(data.result);
  }
});

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = msgId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 520,
  });

  await send('Page.navigate', { url: `http://127.0.0.1:${port}/` });
  await sleep(1100);

  const initRes = await send('Runtime.evaluate', {
    expression: `(() => {
      if (!window.game) return 'NO_GAME';
      window.game.manualCapture = true;
      window.__cue = ${cueExpr};
      ${setupExpr};
      window.game.render();
      return 'OK';
    })()`,
    returnByValue: true,
  });

  if (initRes.result?.value !== 'OK') {
    throw new Error('Capture init failed: ' + JSON.stringify(initRes) + ' errors=' + JSON.stringify(consoleErrors));
  }

  const dt = 1 / fps;
  for (let i = 0; i < frames; i++) {
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.__cue(${i}, window.game);
        window.game.stepCapture(${dt});
      })()`,
      returnByValue: true,
    });
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(shot.data, 'base64');
    fs.writeFileSync(path.join(outDir, `f_${String(i).padStart(4, '0')}.png`), buf);
    if (screenshotOut && i === screenshotFrame) {
      fs.writeFileSync(screenshotOut, buf);
      console.log('Saved screenshot:', screenshotOut);
    }
  }
  if (consoleErrors.length) console.error('Page errors:', consoleErrors);
  console.log(`Captured ${frames} deterministic 3D WebGL frames at ${fps}fps in ${outDir}`);
} finally {
  ws.close();
  chrome.kill('SIGKILL');
  server.close();
}
