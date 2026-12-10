// Parsing dataset files and computing linguistic statistics.
// Unicode property escapes (\p{L}, \p{M}) make this work for every script.
import { parse as parseCsv } from 'csv-parse/sync';

export const ANALYSABLE_FORMATS = ['txt', 'csv', 'tsv', 'json', 'jsonl', 'conllu'];

const WORD = /[\p{L}\p{M}\p{N}]+/gu;               // letters + combining marks (matras) + digits
const SENTENCE_SPLIT = /(?<=[.!?।॥؟。！？])\s+|\n+/u;

const SCRIPTS = ['Latin', 'Devanagari', 'Bengali', 'Gurmukhi', 'Gujarati', 'Oriya', 'Tamil', 'Telugu',
  'Kannada', 'Malayalam', 'Sinhala', 'Arabic', 'Hebrew', 'Cyrillic', 'Greek', 'Armenian', 'Georgian',
  'Han', 'Hiragana', 'Katakana', 'Hangul', 'Thai', 'Lao', 'Khmer', 'Myanmar', 'Tibetan', 'Ethiopic']
  .map((name) => [name, new RegExp(`\\p{Script=${name}}`, 'u')]);

const TEXT_COLUMN_HINTS = ['text', 'sentence', 'content', 'utterance', 'transcript', 'transcription',
  'review', 'tokens', 'word', 'source', 'src', 'translation', 'premise', 'question'];

export function formatFromName(name = '') {
  const lower = name.toLowerCase().split('?')[0];
  const ext = lower.endsWith('.jsonl') ? 'jsonl' : lower.split('.').pop();
  return ANALYSABLE_FORMATS.includes(ext) ? ext : null;
}

/** Parse raw text into { columns, rows }. `truncated` drops a cut-off last line. */
export function parseContent(raw, format, { truncated = false } = {}) {
  let text = raw.replace(/^﻿/, '');
  if (truncated && text.includes('\n')) text = text.slice(0, text.lastIndexOf('\n'));

  switch (format) {
    case 'txt':
      return { columns: ['text'], rows: lines(text).map((t) => ({ text: t })) };
    case 'conllu':
      return parseConllu(text);
    case 'csv':
    case 'tsv': {
      const rows = parseCsv(text, {
        columns: true, delimiter: format === 'tsv' ? '\t' : ',', skip_empty_lines: true,
        relax_column_count: true, relax_quotes: true, trim: true, bom: true,
      });
      return { columns: rows.length ? Object.keys(rows[0]) : [], rows };
    }
    case 'jsonl':
      return fromRecords(lines(text).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }));
    case 'json': {
      let data = JSON.parse(text);
      if (!Array.isArray(data)) data = Object.values(data).find(Array.isArray) || [data];
      return fromRecords(data);
    }
    default:
      throw new Error(`Unsupported format: ${format}`);
  }
}

const lines = (t) => t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

function fromRecords(records) {
  const columns = [];
  const rows = records.map((r) => {
    const row = r && typeof r === 'object' && !Array.isArray(r) ? r : { text: r };
    const flat = {};
    for (const [k, v] of Object.entries(row)) {
      if (!columns.includes(k)) columns.push(k);
      flat[k] = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    }
    return flat;
  });
  return { columns, rows };
}

// CoNLL-U (Universal Dependencies): the "# text =" comment holds each sentence.
function parseConllu(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^#\s*text\s*=\s*(.+)$/);
    if (m) rows.push({ text: m[1].trim() });
  }
  return { columns: ['text'], rows };
}

export function guessTextColumn(columns, rows) {
  const lower = new Map(columns.map((c) => [c.toLowerCase(), c]));
  for (const hint of TEXT_COLUMN_HINTS) if (lower.has(hint)) return lower.get(hint);
  const sample = rows.slice(0, 200);
  const avg = (c) => sample.reduce((s, r) => s + String(r[c] ?? '').length, 0) / (sample.length || 1);
  return [...columns].sort((a, b) => avg(b) - avg(a))[0] || '';
}

export const tokenize = (text) => String(text).match(WORD) || [];

export function computeStats(texts) {
  const counts = new Map();
  const bigrams = new Map();
  const scripts = new Map();
  const lengths = new Map();
  let tokens = 0, sentences = 0, chars = 0, letters = 0;

  for (const text of texts) {
    chars += text.length;
    sentences += text.split(SENTENCE_SPLIT).filter((s) => s.trim()).length || 1;
    const words = tokenize(text);
    tokens += words.length;
    let prev = null;
    for (const w of words) {
      const lw = w.toLowerCase();
      counts.set(lw, (counts.get(lw) || 0) + 1);
      // visible length: don't count combining marks (Hindi matras)
      const len = Math.min(w.replace(/\p{M}/gu, '').length || 1, 15);
      lengths.set(len, (lengths.get(len) || 0) + 1);
      if (prev) { const bg = `${prev} ${lw}`; bigrams.set(bg, (bigrams.get(bg) || 0) + 1); }
      prev = lw;
    }
    if (letters < 200_000) {
      for (const ch of text) {
        if (!/\p{L}/u.test(ch)) continue;
        letters++;
        const found = SCRIPTS.find(([, re]) => re.test(ch));
        const name = found ? found[0] : 'Other';
        scripts.set(name, (scripts.get(name) || 0) + 1);
      }
    }
  }

  const types = counts.size;
  const hapax = [...counts.values()].filter((c) => c === 1).length;
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  const round = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
  const totalLetters = [...scripts.values()].reduce((a, b) => a + b, 0) || 1;

  return {
    records: texts.length,
    sentences,
    tokens,
    types,
    chars,
    ttr: tokens ? round(types / tokens) : 0,
    hapax,
    hapaxRatio: types ? round(hapax / types) : 0,
    avgTokensPerRecord: texts.length ? round(tokens / texts.length, 2) : 0,
    avgWordLength: tokens ? round([...lengths].reduce((s, [l, c]) => s + l * c, 0) / tokens, 2) : 0,
    topWords: top(counts, 25),
    topBigrams: top(bigrams, 15),
    wordLengths: [...lengths.entries()].sort((a, b) => a[0] - b[0]),
    scripts: top(scripts, 10).map(([s, c]) => [s, round((100 * c) / totalLetters, 1)]),
  };
}

/** Keyword-in-context concordance. */
export function kwic(texts, query, window = 6, limit = 100) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out = [];
  for (const text of texts) {
    const words = tokenize(text);
    words.forEach((w, i) => {
      if (out.length < limit && w.toLowerCase() === q) {
        out.push({ left: words.slice(Math.max(0, i - window), i).join(' '), keyword: w,
                   right: words.slice(i + 1, i + 1 + window).join(' ') });
      }
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Infer a dataset category from its tags, title and description. */
export function inferCategory(...parts) {
  const t = parts.flat().join(' ').toLowerCase();
  if (/translation|parallel|bitext|aligned|mt\b/.test(t)) return 'Parallel corpus';
  if (/speech|audio|asr|transcri|spoken/.test(t)) return 'Speech';
  if (/treebank|pos\b|part-of-speech|ner\b|named entit|token-classification|conll|dependency|morpholog/.test(t)) return 'Annotated';
  if (/lexicon|word ?list|dictionary|wordnet|vocabulary|glossary/.test(t)) return 'Lexicon';
  if (/sentiment|classification|emotion|hate|toxic/.test(t)) return 'Classification';
  if (/question|qa\b|reading comprehension|dialog/.test(t)) return 'QA & dialogue';
  return 'Text corpus';
}

export const CATEGORIES = ['Text corpus', 'Parallel corpus', 'Annotated', 'Speech', 'Lexicon',
  'Classification', 'QA & dialogue'];
