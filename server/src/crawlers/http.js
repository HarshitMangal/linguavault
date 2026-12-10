// Polite HTTP helpers shared by all crawlers:
//  - a clear User-Agent
//  - robots.txt is checked before fetching any web page
//  - at most one request per host every `minDelayMs`
//  - timeouts and a cap on how many bytes are downloaded
import robotsParser from 'robots-parser';
import { config } from '../config.js';

const lastHit = new Map();      // host -> timestamp of last request
const robotsCache = new Map();  // origin -> robots parser (or null if none)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function throttle(host, minDelayMs) {
  const wait = (lastHit.get(host) || 0) + minDelayMs - Date.now();
  lastHit.set(host, Date.now() + Math.max(wait, 0));
  if (wait > 0) await sleep(wait);
}

async function rawFetch(url, { accept = '*/*', headers = {}, timeoutMs = 20_000, minDelayMs = 1000 } = {}) {
  const u = new URL(url);
  await throttle(u.host, minDelayMs);
  return fetch(u, {
    headers: { 'User-Agent': config.userAgent, Accept: accept, ...headers },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export async function allowedByRobots(url) {
  const { origin } = new URL(url);
  if (!robotsCache.has(origin)) {
    let parser = null;
    try {
      const res = await rawFetch(`${origin}/robots.txt`, { accept: 'text/plain', timeoutMs: 10_000 });
      if (res.ok) parser = robotsParser(`${origin}/robots.txt`, await res.text());
    } catch { /* no robots.txt reachable: treat as allowed */ }
    robotsCache.set(origin, parser);
  }
  const parser = robotsCache.get(origin);
  return parser ? parser.isAllowed(url, 'ShabdkoshBot') !== false : true;
}

export function crawlDelayMs(url) {
  const parser = robotsCache.get(new URL(url).origin);
  const d = parser?.getCrawlDelay('ShabdkoshBot');
  return d ? Math.min(d * 1000, 10_000) : 1000;
}

function httpError(res, url) {
  const err = new Error(`${res.status} ${res.statusText} for ${url}`);
  err.status = res.status;
  return err;
}

/** JSON API request (APIs are designed for programs, so robots.txt does not apply). */
export async function getJson(url, { headers, minDelayMs = 500 } = {}) {
  const res = await rawFetch(url, { accept: 'application/json', headers, minDelayMs });
  if (res.status === 429) throw new Error(`Rate limited by ${new URL(url).host}`);
  if (!res.ok) throw httpError(res, url);
  return res.json();
}

/** Fetch at most `maxBytes` of a resource. Returns { text, truncated, contentType, finalUrl }. */
export async function getText(url, { maxBytes = config.maxSampleBytes, accept, respectRobots = true } = {}) {
  if (respectRobots && !(await allowedByRobots(url))) throw Object.assign(new Error('Blocked by robots.txt'), { status: 403 });
  const res = await rawFetch(url, { accept, minDelayMs: respectRobots ? crawlDelayMs(url) : 500 });
  if (!res.ok) throw httpError(res, url);
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0, truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
    if (size >= maxBytes) { truncated = true; await reader.cancel(); break; }
  }
  const text = new TextDecoder('utf-8').decode(Buffer.concat(chunks).subarray(0, maxBytes));
  return { text, truncated, contentType: res.headers.get('content-type') || '', finalUrl: res.url };
}
