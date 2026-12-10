// REST API + live events (Server-Sent Events) + the built React app.
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { QueueEvents } from 'bullmq';
import { config } from './config.js';
import * as db from './db.js';
import { connection, discoverQueue, analyzeQueue, enqueueAnalysis, enqueueDiscovery, SOURCES } from './queue.js';
import { SOURCE_INFO } from './crawlers/index.js';
import { CATEGORIES, formatFromName, kwic, parseContent } from './analysis.js';
import { parseLanguageInput } from './languages.js';
import { seedFromSnapshot } from './seed.js';

seedFromSnapshot();
const startedAt = new Date().toISOString();

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({
  dest: path.join(config.dataDir, 'uploads'),
  limits: { fileSize: 20 * 1024 * 1024 },
});

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const id = (req) => Number(req.params.id);

// the website calls this to find out whether the server is awake
app.get('/api/health', (req, res) => res.json({ ok: true, startedAt, datasets: db.countDatasets() }));

// ---------------------------------------------------------------- datasets

app.get('/api/summary', (req, res) => res.json(db.summary()));
app.get('/api/languages', (req, res) => res.json(db.languageCounts()));
app.get('/api/categories', (req, res) => res.json(CATEGORIES));

app.get('/api/datasets', (req, res) => {
  const { q, language, source, category, status, sort } = req.query;
  res.json(db.searchDatasets({
    q, language, source, category, status, sort,
    page: Math.max(1, Number(req.query.page) || 1),
    limit: Math.min(60, Math.max(1, Number(req.query.limit) || 24)),
  }));
});

app.get('/api/datasets/:id', (req, res) => {
  const ds = db.getDataset(id(req));
  if (!ds) return res.status(404).json({ error: 'Not found' });
  db.addView(ds.id);
  res.json({ ...ds, sample: db.getSample(ds.id) });
});

app.get('/api/datasets/:id/kwic', (req, res) => {
  const ds = db.getDataset(id(req));
  const sample = db.getSample(id(req));
  if (!ds || !sample) return res.status(404).json({ error: 'No analysed sample for this dataset' });
  const texts = sample.map((r) => String(r[ds.textColumn] ?? ''));
  res.json(kwic(texts, String(req.query.q || '')));
});

app.get('/api/datasets/:id/download', (req, res) => {
  const row = db.getRaw(id(req));
  if (!row) return res.status(404).json({ error: 'Not found' });
  if (row.file_path) return res.download(row.file_path, `${row.title.replace(/[^\w.-]+/g, '_')}.${row.file_format}`);
  res.redirect(row.download_url || row.url);
});

app.post('/api/datasets/:id/reanalyze', wrap(async (req, res) => {
  const row = db.getRaw(id(req));
  if (!row) return res.status(404).json({ error: 'Not found' });
  db.setStatus(row.id, 'queued');
  await enqueueAnalysis(row.id, 1);
  res.json({ ok: true });
}));

app.post('/api/datasets', upload.single('file'), wrap(async (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'Choose a file to upload' });
  const format = formatFromName(file.originalname);
  const fail = (msg) => { fs.rmSync(file.path, { force: true }); res.status(400).json({ error: msg }); };
  if (!format) return fail('Supported formats: .txt, .csv, .tsv, .json, .jsonl, .conllu');
  const { title, description = '', languages = '', category = '', license = '', tags = '' } = req.body;
  if (!title?.trim()) return fail('Title is required');

  // validate the file now so the user gets an immediate error for broken files
  try {
    const { rows } = parseContent(fs.readFileSync(file.path, 'utf8'), format);
    if (!rows.length) return fail('The file contains no records');
  } catch (err) {
    return fail(`Could not parse the file: ${err.message}`);
  }

  const { id: newId } = db.upsertDataset({
    source: 'upload', sourceId: `${Date.now()}-${file.filename}`, title, description,
    languages: parseLanguageInput(languages), category: CATEGORIES.includes(category) ? category : 'Text corpus',
    license, tags: tags.split(',').map((t) => t.trim()), author: 'Uploaded by a researcher',
    filePath: file.path, fileFormat: format, sizeBytes: file.size,
  });
  db.setStatus(newId, 'queued');
  await enqueueAnalysis(newId, 1);
  res.status(201).json(db.getDataset(newId));
}));

app.delete('/api/datasets/:id', (req, res) => {
  const row = db.getRaw(id(req));
  if (!row) return res.status(404).json({ error: 'Not found' });
  if (row.file_path) fs.rmSync(row.file_path, { force: true });
  db.deleteDataset(row.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- crawler

app.get('/api/crawler', wrap(async (req, res) => {
  const schedulers = await discoverQueue.getJobSchedulers();
  const [discoverCounts, analyzeCounts] = await Promise.all([
    discoverQueue.getJobCounts('active', 'waiting', 'delayed', 'completed', 'failed'),
    analyzeQueue.getJobCounts('active', 'waiting', 'delayed', 'completed', 'failed'),
  ]);
  const active = await discoverQueue.getJobs(['active', 'waiting'], 0, 20);
  const sources = SOURCES.map((s) => {
    const sch = schedulers.find((x) => x.key === `schedule:${s}` || x.id === `schedule:${s}`);
    return { id: s, ...SOURCE_INFO[s], every: sch?.every || null, next: sch?.next || null,
             count: db.summary().bySource[s] || 0 };
  });
  res.json({
    sources,
    queues: { discover: discoverCounts, analyze: analyzeCounts },
    jobs: await Promise.all(active.map(async (j) => ({
      id: j.id, name: j.name, data: j.data, progress: j.progress, state: await j.getState(),
      timestamp: j.timestamp,
    }))),
    runs: db.recentRuns(),
    seeds: db.listSeeds(),
  });
}));

app.post('/api/crawler/run', wrap(async (req, res) => {
  const { source, query } = req.body || {};
  if (!SOURCES.includes(source)) return res.status(400).json({ error: 'Unknown source' });
  const defaults = config.schedules.find((s) => s.id === source)?.data || { source };
  const data = { ...defaults };
  if (query?.trim() && source !== 'web') data.queries = [query.trim()];
  if (source === 'web' && query?.trim()) data.seeds = [query.trim()];
  const job = await enqueueDiscovery(data);
  res.status(202).json({ jobId: job.id });
}));

app.post('/api/crawler/seeds', (req, res) => {
  try {
    const url = new URL(String(req.body?.url || ''));
    if (!/^https?:$/.test(url.protocol)) throw new Error();
    db.addSeed(url.toString());
    res.status(201).json(db.listSeeds());
  } catch {
    res.status(400).json({ error: 'Enter a valid http(s) URL' });
  }
});

app.delete('/api/crawler/seeds/:id', (req, res) => {
  db.removeSeed(id(req));
  res.json(db.listSeeds());
});

// ---------------------------------------------------------------- live events (SSE)

const clients = new Set();
app.get('/api/events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  clients.add(res);
  const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
  req.on('close', () => { clearInterval(ping); clients.delete(res); });
});

function broadcast(payload) {
  const msg = `data: ${JSON.stringify(payload)}\n\n`;
  for (const c of clients) c.write(msg);
}

for (const queue of ['discover', 'analyze']) {
  const events = new QueueEvents(queue, { connection });
  for (const type of ['added', 'active', 'progress', 'completed', 'failed']) {
    events.on(type, (e) => broadcast({ queue, type, jobId: e.jobId, data: e.data ?? e.returnvalue ?? e.failedReason ?? null }));
  }
}

// ---------------------------------------------------------------- React app (production build)

if (fs.existsSync(config.clientDist)) {
  app.use(express.static(config.clientDist));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(config.clientDist, 'index.html')));
}

app.use((err, req, res, _next) => {
  console.error(err);
  const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 500;
  res.status(status).json({ error: status === 413 ? 'File is larger than 20 MB' : err.message });
});

app.listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));

// On a single free server the worker runs inside the API process (RUN_WORKER=1).
// Locally it runs as its own process with `npm run worker`.
if (process.env.RUN_WORKER === '1') await import('./worker.js');
