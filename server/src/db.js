// SQLite storage shared by the API process and the worker process (WAL mode allows both).
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { languageName } from './languages.js';

fs.mkdirSync(path.join(config.dataDir, 'uploads'), { recursive: true });

const db = new Database(path.join(config.dataDir, 'shabdkosh.db'));
db.pragma('journal_mode = WAL');
db.pragma('busy_timeout = 5000');

db.exec(`
CREATE TABLE IF NOT EXISTS datasets (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  source        TEXT NOT NULL,              -- upload | huggingface | zenodo | github | web
  source_id     TEXT NOT NULL,              -- id at the source (or URL for web)
  title         TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  url           TEXT NOT NULL DEFAULT '',   -- landing page
  download_url  TEXT NOT NULL DEFAULT '',   -- direct file, when known
  languages     TEXT NOT NULL DEFAULT '',   -- comma separated ISO codes
  category      TEXT NOT NULL DEFAULT 'Text corpus',
  license       TEXT NOT NULL DEFAULT '',
  author        TEXT NOT NULL DEFAULT '',
  tags          TEXT NOT NULL DEFAULT '',
  file_path     TEXT NOT NULL DEFAULT '',   -- uploads only
  file_format   TEXT NOT NULL DEFAULT '',
  size_bytes    INTEGER NOT NULL DEFAULT 0,
  popularity    INTEGER NOT NULL DEFAULT 0, -- downloads / stars at the source
  status        TEXT NOT NULL DEFAULT 'discovered', -- discovered | queued | analyzing | analyzed | metadata | failed
  status_note   TEXT NOT NULL DEFAULT '',
  text_column   TEXT NOT NULL DEFAULT '',
  stats_json    TEXT NOT NULL DEFAULT '',
  sample_json   TEXT NOT NULL DEFAULT '',
  views         INTEGER NOT NULL DEFAULT 0,
  discovered_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (source, source_id)
);
CREATE TABLE IF NOT EXISTS crawl_runs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id      TEXT,
  source      TEXT NOT NULL,
  label       TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'running',  -- running | completed | failed
  found       INTEGER NOT NULL DEFAULT 0,
  added       INTEGER NOT NULL DEFAULT 0,
  error       TEXT NOT NULL DEFAULT '',
  started_at  TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT
);
CREATE TABLE IF NOT EXISTS seeds (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  url             TEXT NOT NULL UNIQUE,
  added_at        TEXT NOT NULL DEFAULT (datetime('now')),
  last_crawled_at TEXT
);
`);

if (db.prepare('SELECT COUNT(*) n FROM seeds').get().n === 0) {
  const ins = db.prepare('INSERT OR IGNORE INTO seeds (url) VALUES (?)');
  config.defaultSeeds.forEach((u) => ins.run(u));
}

// ---------------------------------------------------------------- datasets

function hydrate(row) {
  if (!row) return null;
  const codes = row.languages ? row.languages.split(',') : [];
  return {
    id: row.id, source: row.source, sourceId: row.source_id, title: row.title,
    description: row.description, url: row.url, downloadUrl: row.download_url,
    languages: codes.map((code) => ({ code, name: languageName(code) })),
    category: row.category, license: row.license, author: row.author,
    tags: row.tags ? row.tags.split(',') : [], fileFormat: row.file_format,
    sizeBytes: row.size_bytes, popularity: row.popularity, status: row.status,
    statusNote: row.status_note, textColumn: row.text_column, views: row.views,
    stats: row.stats_json ? JSON.parse(row.stats_json) : null,
    discoveredAt: row.discovered_at, updatedAt: row.updated_at,
    hasFile: Boolean(row.file_path),
  };
}

const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Insert or refresh a discovered dataset. Returns { id, isNew }. */
export function upsertDataset(item) {
  const existing = db.prepare('SELECT id FROM datasets WHERE source = ? AND source_id = ?')
    .get(item.source, item.sourceId);
  const values = {
    source: item.source, source_id: item.sourceId, title: clean(item.title, 300) || item.sourceId,
    description: clean(item.description, 4000), url: item.url || '', download_url: item.downloadUrl || '',
    languages: (item.languages || []).join(','), category: item.category || 'Text corpus',
    license: clean(item.license, 100), author: clean(item.author, 200),
    tags: (item.tags || []).map((t) => clean(t, 60).toLowerCase()).filter(Boolean).slice(0, 15).join(','),
    file_path: item.filePath || '', file_format: item.fileFormat || '',
    size_bytes: item.sizeBytes || 0, popularity: item.popularity || 0,
  };
  if (existing) {
    db.prepare(`UPDATE datasets SET title=@title, description=@description, url=@url,
      download_url=@download_url, languages=CASE WHEN @languages='' THEN languages ELSE @languages END,
      license=@license, author=@author, tags=@tags, size_bytes=@size_bytes, popularity=@popularity,
      updated_at=datetime('now') WHERE id=@id`).run({ ...values, id: existing.id });
    return { id: existing.id, isNew: false };
  }
  const cols = Object.keys(values);
  const info = db.prepare(`INSERT INTO datasets (${cols.join(',')}) VALUES (${cols.map((c) => '@' + c).join(',')})`).run(values);
  return { id: Number(info.lastInsertRowid), isNew: true };
}

/** Count of datasets, used to decide whether the library needs seeding. */
export const countDatasets = () => db.prepare('SELECT COUNT(*) n FROM datasets').get().n;

/** Put back one dataset from the saved snapshot, keeping its id so old links still work. */
export function importDataset(d) {
  db.prepare(`INSERT OR IGNORE INTO datasets (id, source, source_id, title, description, url, download_url,
      languages, category, license, author, tags, file_format, size_bytes, popularity, status, status_note,
      text_column, stats_json, sample_json, discovered_at, updated_at)
    VALUES (@id, @source, @source_id, @title, @description, @url, @download_url, @languages, @category,
      @license, @author, @tags, @file_format, @size_bytes, @popularity, @status, @status_note,
      @text_column, @stats_json, @sample_json, @discovered_at, @updated_at)`).run({
    id: d.id, source: d.source, source_id: d.sourceId, title: d.title, description: d.description || '',
    url: d.url || '', download_url: d.downloadUrl || '', languages: d.languages.map((l) => l.code).join(','),
    category: d.category, license: d.license || '', author: d.author || '', tags: d.tags.join(','),
    file_format: d.fileFormat || '', size_bytes: d.sizeBytes || 0, popularity: d.popularity || 0,
    // anything that was still waiting for analysis keeps just its metadata
    status: d.status === 'analyzed' ? 'analyzed' : 'metadata', status_note: d.status === 'analyzed' ? '' : (d.statusNote || ''),
    text_column: d.textColumn || '', stats_json: d.stats ? JSON.stringify(d.stats) : '',
    sample_json: d.sample ? JSON.stringify(d.sample) : '', discovered_at: d.discoveredAt, updated_at: d.updatedAt || d.discoveredAt,
  });
}

export function setStatus(id, status, note = '') {
  db.prepare("UPDATE datasets SET status=?, status_note=?, updated_at=datetime('now') WHERE id=?").run(status, note, id);
}

export function saveAnalysis(id, { stats, sample, textColumn, languages }) {
  db.prepare(`UPDATE datasets SET stats_json=?, sample_json=?, text_column=?, status='analyzed',
      status_note='', languages=CASE WHEN languages='' THEN ? ELSE languages END,
      updated_at=datetime('now') WHERE id=?`)
    .run(JSON.stringify(stats), JSON.stringify(sample), textColumn, (languages || []).join(','), id);
}

export function getDataset(id) {
  return hydrate(db.prepare('SELECT * FROM datasets WHERE id = ?').get(id));
}

export function getRaw(id) {
  return db.prepare('SELECT * FROM datasets WHERE id = ?').get(id);
}

export function getSample(id) {
  const row = db.prepare('SELECT sample_json FROM datasets WHERE id = ?').get(id);
  return row?.sample_json ? JSON.parse(row.sample_json) : null;
}

export function addView(id) {
  db.prepare('UPDATE datasets SET views = views + 1 WHERE id = ?').run(id);
}

export function deleteDataset(id) {
  return db.prepare('DELETE FROM datasets WHERE id = ?').run(id).changes > 0;
}

export function searchDatasets({ q = '', language = '', source = '', category = '', status = '',
  sort = 'recent', page = 1, limit = 24 } = {}) {
  const where = ['1=1'];
  const params = {};
  if (q) { where.push('(title LIKE @q OR description LIKE @q OR tags LIKE @q OR author LIKE @q)'); params.q = `%${q}%`; }
  if (language) { where.push("(',' || languages || ',') LIKE @lang"); params.lang = `%,${language},%`; }
  if (source) { where.push('source = @source'); params.source = source; }
  if (category) { where.push('category = @category'); params.category = category; }
  if (status === 'analyzed') where.push("status = 'analyzed'");
  const order = {
    recent: 'discovered_at DESC, id DESC',
    popular: 'popularity DESC',
    title: 'title COLLATE NOCASE',
    size: "COALESCE(json_extract(NULLIF(stats_json, ''), '$.tokens'), 0) DESC",
  }[sort] || 'discovered_at DESC, id DESC';
  const w = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) n FROM datasets WHERE ${w}`).get(params).n;
  const rows = db.prepare(`SELECT * FROM datasets WHERE ${w} ORDER BY ${order} LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit, offset: (page - 1) * limit });
  return { total, page, limit, items: rows.map(hydrate) };
}

export function languageCounts() {
  const counts = new Map();
  for (const { languages } of db.prepare("SELECT languages FROM datasets WHERE languages != ''").all()) {
    for (const c of languages.split(',')) counts.set(c, (counts.get(c) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])
    .map(([code, count]) => ({ code, name: languageName(code), count }));
}

export function summary() {
  const s = db.prepare(`SELECT COUNT(*) datasets,
      COALESCE(SUM(status = 'analyzed'), 0) analyzed,
      COALESCE(SUM(json_extract(NULLIF(stats_json, ''), '$.tokens')), 0) tokens
    FROM datasets`).get();
  const bySource = db.prepare('SELECT source, COUNT(*) n FROM datasets GROUP BY source').all();
  return { ...s, languages: languageCounts().length,
    bySource: Object.fromEntries(bySource.map((r) => [r.source, r.n])) };
}

// ---------------------------------------------------------------- crawl runs

export function startRun(jobId, source, label) {
  return Number(db.prepare('INSERT INTO crawl_runs (job_id, source, label) VALUES (?,?,?)')
    .run(jobId, source, label).lastInsertRowid);
}

export function updateRun(id, { found, added }) {
  db.prepare('UPDATE crawl_runs SET found=?, added=? WHERE id=?').run(found, added, id);
}

export function finishRun(id, { found, added, error = '' }) {
  db.prepare(`UPDATE crawl_runs SET status=?, found=?, added=?, error=?, finished_at=datetime('now') WHERE id=?`)
    .run(error ? 'failed' : 'completed', found, added, error, id);
}

export function recentRuns(limit = 30) {
  return db.prepare('SELECT * FROM crawl_runs ORDER BY id DESC LIMIT ?').all(limit);
}

// ---------------------------------------------------------------- seeds

export const listSeeds = () => db.prepare('SELECT * FROM seeds ORDER BY id').all();
export const addSeed = (url) => db.prepare('INSERT OR IGNORE INTO seeds (url) VALUES (?)').run(url);
export const removeSeed = (id) => db.prepare('DELETE FROM seeds WHERE id = ?').run(id);
export const touchSeed = (url) =>
  db.prepare("UPDATE seeds SET last_crawled_at = datetime('now') WHERE url = ?").run(url);

export default db;
