// Saves the current library as static JSON files inside the client, so the frontend
// can be deployed on its own (no API, no Redis). Run while the API is running:
//   node scripts/export-snapshot.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = process.env.API_URL || 'http://localhost:4000/api';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../client/public/data');
const get = async (p) => {
  const res = await fetch(API + p);
  if (!res.ok) throw new Error(`${p}: ${res.status}`);
  return res.json();
};
const save = (name, data) => fs.writeFileSync(path.join(out, name), JSON.stringify(data));

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'datasets'), { recursive: true });

const summary = await get('/summary');
save('summary.json', summary);
save('languages.json', await get('/languages'));
save('categories.json', await get('/categories'));

// every dataset, 60 per request (the API's page limit)
const items = [];
for (let page = 1; ; page++) {
  const r = await get(`/datasets?sort=recent&limit=60&page=${page}`);
  items.push(...r.items);
  if (items.length >= r.total || !r.items.length) break;
}
save('datasets.json', items);

// full details (with the sample rows) for each dataset
for (const d of items) save(`datasets/${d.id}.json`, await get(`/datasets/${d.id}`));

// crawler page: keep counts and history, but nothing is running or scheduled offline
const crawler = await get('/crawler');
save('crawler.json', {
  ...crawler,
  jobs: [],
  // per-source totals from the library itself, so they match the home page
  sources: crawler.sources.map((s) => ({ ...s, count: summary.bySource?.[s.id] || 0, next: null })),
  queues: { discover: { active: 0, waiting: 0, delayed: 0, completed: crawler.queues.discover.completed },
            analyze: { active: 0, waiting: 0, delayed: 0, completed: summary.analyzed } },
});
save('meta.json', { exportedAt: new Date().toISOString() });

console.log(`Exported ${items.length} datasets to ${out}`);
