// Takes README screenshots of the running website (npm run dev) through Chrome's debugging protocol.
// Usage: node --experimental-websocket docs/art/shots.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SITE = process.env.SITE || 'http://localhost:5173';
const OUT = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const PAGES = [
  ['home', '/', 5200], ['library', '/library', 7000], ['dataset', '/dataset/147', 7000, 760],
  ['crawler', '/crawler', 7000], ['footer', '/upload', 5000, 99999],
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9333', '--hide-scrollbars',
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'shots-'))}`, 'about:blank']);
await wait(2000);
const [target] = (await (await fetch('http://127.0.0.1:9333/json')).json()).filter((t) => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m.result); });
const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });

await send('Page.enable');
await send('Runtime.enable');
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') console.log('ERR', m.params.exceptionDetails.exception?.description?.slice(0, 200)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.log('CONSOLE', JSON.stringify(m.params.args.map(a => a.value || a.description)).slice(0, 200)); });
await send('Page.bringToFront');
await send('Emulation.setFocusEmulationEnabled', { enabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1.5, mobile: false });
const only = process.argv.slice(2);
for (const [name, path, ms, scroll] of PAGES) {
  if (only.length && !only.includes(name)) continue;
  await send('Page.navigate', { url: SITE + path });
  await wait(ms); // fonts, data and the entry animation
  if (scroll) { await send('Runtime.evaluate', { expression: `window.scrollTo(0, ${scroll})` }); await wait(3000); }
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
  writeFileSync(join(OUT, `shot-${name}.jpg`), Buffer.from(data, 'base64'));
  console.log('saved', name);
}
ws.close(); chrome.kill();
