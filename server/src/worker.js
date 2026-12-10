// Background worker (like `celery worker` + `celery beat` in Python).
// Run it as its own process:  npm run worker
import { Worker, UnrecoverableError } from 'bullmq';
import { connection, discoverQueue, enqueueAnalysis } from './queue.js';
import { config } from './config.js';
import { crawlers, canSample } from './crawlers/index.js';
import { computeStats, guessTextColumn } from './analysis.js';
import * as db from './db.js';

// Scripts used by (almost) one language only; Devanagari/Latin/Arabic are shared, so not guessed.
const SCRIPT_LANGUAGE = { Tamil: 'ta', Telugu: 'te', Kannada: 'kn', Malayalam: 'ml', Gujarati: 'gu',
  Gurmukhi: 'pa', Oriya: 'or', Sinhala: 'si', Thai: 'th', Hangul: 'ko', Hiragana: 'ja', Katakana: 'ja',
  Georgian: 'ka', Armenian: 'hy', Greek: 'el', Khmer: 'km', Lao: 'lo', Myanmar: 'my' };

// Keeps the library on-topic: a find needs clearly linguistic wording. On Hugging Face a
// language tag is also enough, because only text/speech datasets carry one.
const LINGUISTIC = /corpus|corpora|linguist|language|treebank|lexic|morpholog|phonolog|phonet|syntax|translat|parallel|bilingual|multilingual|speech|spoken|dialect|low-resource|nlp|natural language|annotat|transcri|tokeni|wordnet|vocabular|grammar|dictionar|sentence|utterance|conll|universal dependencies|indic|code-mix/i;
const isRelevant = (item) => (item.source === 'huggingface' && item.languages?.length > 0) ||
  LINGUISTIC.test([item.title, item.description, ...(item.tags || [])].join(' '));

// ---------------------------------------------------------------- discover jobs

async function runDiscovery(job) {
  const { source } = job.data;
  const crawler = crawlers[source];
  if (!crawler?.discover) throw new Error(`Unknown source "${source}"`);

  const data = { ...job.data };
  if (source === 'web' && !data.seeds?.length) data.seeds = db.listSeeds().map((s) => s.url);
  const label = data.queries?.join(', ') || data.seeds?.map((s) => new URL(s).host).join(', ') || '';
  const runId = db.startRun(job.id, source, label);

  let found = 0, added = 0, lastProgress = {};
  const progress = async (extra = {}) => {
    lastProgress = { ...lastProgress, ...extra };
    db.updateRun(runId, { found, added });
    await job.updateProgress({ found, added, ...lastProgress });
  };

  const emit = async (item) => {
    if (!isRelevant(item)) return;
    found++;
    const { id, isNew } = db.upsertDataset(item);
    if (isNew) {
      added++;
      const row = db.getRaw(id);
      if (canSample(row) && !item.gated) {
        db.setStatus(id, 'queued');
        await enqueueAnalysis(id);
      } else {
        db.setStatus(id, 'metadata', item.gated ? 'Gated dataset: requires accepting terms at the source' : 'Metadata only');
      }
    }
    if (found % 5 === 0) await progress();
  };

  try {
    await crawler.discover(data, {
      emit,
      progress,
      log: (msg) => job.log(msg),
      onSeed: (url) => db.touchSeed(url),
    });
    await progress();
    db.finishRun(runId, { found, added });
    return { found, added };
  } catch (err) {
    db.finishRun(runId, { found, added, error: err.message });
    throw err;
  }
}

// ---------------------------------------------------------------- analyze jobs

async function runAnalysis(job) {
  const row = db.getRaw(job.data.datasetId);
  if (!row) return { skipped: 'deleted' };
  db.setStatus(row.id, 'analyzing');
  await job.updateProgress({ stage: 'downloading sample' });

  try {
    const { columns, rows } = await crawlers[row.source].sample(row);
    if (!rows.length) throw new Error('No records found in the sample');
    const textColumn = row.text_column || guessTextColumn(columns, rows);
    const texts = rows.map((r) => String(r[textColumn] ?? '')).filter((t) => t.trim());
    if (!texts.length) throw new Error(`Column "${textColumn}" has no text`);

    await job.updateProgress({ stage: 'computing statistics' });
    const stats = computeStats(texts);
    stats.columns = columns;
    stats.sampled = rows.length;

    const [script, share] = stats.scripts[0] || [];
    const guessed = share >= 60 && SCRIPT_LANGUAGE[script] ? [SCRIPT_LANGUAGE[script]] : [];

    db.saveAnalysis(row.id, { stats, sample: rows.slice(0, 50), textColumn, languages: guessed });
    return { tokens: stats.tokens, types: stats.types };
  } catch (err) {
    // A dataset we cannot sample is still useful: keep it as metadata-only.
    // HTTP 4xx/501 and parse errors will not fix themselves, so don't retry those.
    const network = ['TimeoutError', 'AbortError'].includes(err.name) || err.message === 'fetch failed';
    const permanent = !network && (!err.status || err.status >= 400)
      && !(err.status >= 400 && [429, 502, 503, 504].includes(err.status));
    const final = permanent || job.attemptsMade + 1 >= (job.opts.attempts || 1);
    db.setStatus(row.id, final ? 'metadata' : 'queued', err.message.slice(0, 300));
    throw permanent ? new UnrecoverableError(err.message) : err;
  }
}

// ---------------------------------------------------------------- start

const discoverWorker = new Worker('discover', runDiscovery, { connection, concurrency: 2 });
const analyzeWorker = new Worker('analyze', runAnalysis, { connection, concurrency: 4 });

for (const w of [discoverWorker, analyzeWorker]) {
  w.on('completed', (job, result) => console.log(`[${w.name}] ${job.name} #${job.id} done`, result));
  w.on('failed', (job, err) => console.warn(`[${w.name}] ${job?.name} #${job?.id} failed: ${err.message}`));
}

// Repeating schedules: the "celery beat" part.
for (const s of config.schedules) {
  await discoverQueue.upsertJobScheduler(`schedule:${s.id}`, { every: s.every },
    { name: `discover:${s.data.source}`, data: s.data });
}

console.log(`Worker running. Redis: ${config.redisUrl}. Schedules: ${config.schedules.map((s) => s.id).join(', ')}`);

const shutdown = async () => {
  await Promise.all([discoverWorker.close(), analyzeWorker.close()]);
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
