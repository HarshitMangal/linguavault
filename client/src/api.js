// Data access for Shabdkosh.
// Locally the site talks to the Express API. The deployed site (VITE_STATIC=1) is hosted on
// its own; it carries a snapshot of the library in /data/*.json. If VITE_API_URL is set it
// also wakes the free Render server and switches to live data once the server answers.
import { useSyncExternalStore } from 'react';

const SNAPSHOT_BUILD = import.meta.env.VITE_STATIC === '1';
export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// ---------------------------------------------------------------- server state
// 'live'    the API answers, everything works
// 'waking'  waiting for the sleeping free server to start (about a minute)
// 'offline' no server: the saved snapshot is shown
const server = {
  state: !SNAPSHOT_BUILD ? 'live' : API_BASE ? 'waking' : 'offline',
  since: Date.now(),
};
const watchers = new Set();
const setState = (state) => { server.state = state; server.since = Date.now(); watchers.forEach((fn) => fn()); };

export const useServer = () => useSyncExternalStore(
  (fn) => { watchers.add(fn); return () => watchers.delete(fn); },
  () => server.state,
);
export const serverSince = () => server.since;

async function wake() {
  const giveUp = Date.now() + 3 * 60_000;
  while (Date.now() < giveUp) {
    try {
      const res = await fetch(`${API_BASE}/api/health`, { signal: AbortSignal.timeout(15_000) });
      if (res.ok) return setState('live');
    } catch { /* still starting */ }
    await new Promise((r) => setTimeout(r, 3000));
  }
  setState('offline');
}
if (server.state === 'waking') wake();

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}/api${path}`, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

const json = (method, data) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
});

const liveApi = {
  summary: () => request('/summary'),
  languages: () => request('/languages'),
  categories: () => request('/categories'),
  datasets: (params) => request(`/datasets?${new URLSearchParams(Object.entries(params).filter(([, v]) => v))}`),
  dataset: (id) => request(`/datasets/${id}`),
  kwic: (id, q) => request(`/datasets/${id}/kwic?q=${encodeURIComponent(q)}`),
  reanalyze: (id) => request(`/datasets/${id}/reanalyze`, { method: 'POST' }),
  upload: (form) => request('/datasets', { method: 'POST', body: form }),
  crawler: () => request('/crawler'),
  runCrawl: (source, query) => request('/crawler/run', json('POST', { source, query })),
  addSeed: (url) => request('/crawler/seeds', json('POST', { url })),
  removeSeed: (id) => request(`/crawler/seeds/${id}`, { method: 'DELETE' }),
};

// ---------------------------------------------------------------- static snapshot

const cache = {};
const file = (name) => (cache[name] ??= fetch(`/data/${name}`).then((r) => {
  if (!r.ok) throw new Error('Not found');
  return r.json();
}));
const offline = () => Promise.reject(new Error('The server is not awake yet. Try again in a minute.'));
const tokens = (text) => String(text).match(/[\p{L}\p{M}\p{N}]+/gu) || [];   // same rule as the server

const ORDER = {
  recent: (a, b) => b.discoveredAt.localeCompare(a.discoveredAt) || b.id - a.id,
  popular: (a, b) => (b.popularity || 0) - (a.popularity || 0),
  title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
  size: (a, b) => (b.stats?.tokens || 0) - (a.stats?.tokens || 0),
};

const staticApi = {
  summary: () => file('summary.json'),
  languages: () => file('languages.json'),
  categories: () => file('categories.json'),
  crawler: () => file('crawler.json'),
  meta: () => file('meta.json'),
  dataset: (id) => file(`datasets/${id}.json`),
  async datasets({ q = '', language = '', source = '', category = '', status = '', sort = 'recent', page = 1, limit = 24 } = {}) {
    const needle = q.toLowerCase();
    const all = (await file('datasets.json')).filter((d) =>
      (!needle || [d.title, d.description, d.author, ...(d.tags || [])].some((t) => t?.toLowerCase().includes(needle))) &&
      (!language || d.languages.some((l) => l.code === language)) &&
      (!source || d.source === source) &&
      (!category || d.category === category) &&
      (status !== 'analyzed' || d.status === 'analyzed'));
    all.sort(ORDER[sort] || ORDER.recent);
    const p = Number(page) || 1;
    return { total: all.length, page: p, limit, items: all.slice((p - 1) * limit, p * limit) };
  },
  async kwic(id, q) {   // keyword in context, worked out from the saved sample rows
    const ds = await file(`datasets/${id}.json`);
    const query = q.trim().toLowerCase();
    const out = [];
    for (const row of ds.sample || []) {
      const words = tokens(row[ds.textColumn] ?? '');
      words.forEach((w, i) => {
        if (out.length < 100 && w.toLowerCase() === query) {
          out.push({ left: words.slice(Math.max(0, i - 6), i).join(' '), keyword: w, right: words.slice(i + 1, i + 7).join(' ') });
        }
      });
    }
    return out;
  },
  reanalyze: offline, upload: offline, runCrawl: offline, addSeed: offline, removeSeed: offline,
};

// every call goes to the live API when the server is awake, otherwise to the snapshot
export const api = Object.fromEntries(
  [...new Set([...Object.keys(liveApi), ...Object.keys(staticApi)])].map((name) => [name,
    (...args) => (server.state === 'live' && liveApi[name] ? liveApi : staticApi)[name](...args)]),
);


export const SOURCES = {
  huggingface: { label: 'Hugging Face', color: 'var(--color-haldi)' },
  zenodo: { label: 'Zenodo', color: 'var(--color-saffron)' },
  github: { label: 'GitHub', color: 'var(--color-ink)' },
  web: { label: 'Open web', color: 'var(--color-peacock)' },
  upload: { label: 'Uploaded', color: 'var(--color-kumkum)' },
};

export const formatNumber = (n) => new Intl.NumberFormat('en', { notation: n >= 100_000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n || 0);

export function formatBytes(n) {
  if (!n) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i ? 1 : 0)} ${units[i]}`;
}

export function timeAgo(iso) {
  const t = typeof iso === 'number' ? iso : Date.parse(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 0) {
    const f = -s;
    if (f < 3600) return `in ${Math.ceil(f / 60)} min`;
    if (f < 86400) return `in ${Math.round(f / 3600)} h`;
    return `in ${Math.round(f / 86400)} d`;
  }
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
