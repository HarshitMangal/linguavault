// Hugging Face Hub: public dataset search API + dataset viewer API for sample rows.
import { getJson } from './http.js';
import { inferCategory } from '../analysis.js';
import { normaliseCode } from '../languages.js';

const API = 'https://huggingface.co/api/datasets';

// HF descriptions are the start of a markdown README; make them readable.
function cleanDescription(text = '', titles = []) {
  let t = text.trim().replace(/^Dataset Card for\s+/i, '');
  for (const title of titles) {
    if (title && t.toLowerCase().startsWith(title.toLowerCase())) { t = t.slice(title.length); break; }
  }
  return t
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')      // links and images -> text
  .replace(/[*_`#>|]+/g, ' ')
  .replace(/\p{Extended_Pictographic}/gu, '')
  .replace(/\s+/g, ' ')
  .trim();
}
const VIEWER = 'https://datasets-server.huggingface.co';

export async function discover({ queries = ['corpus'], limit = 20 }, { emit, log }) {
  for (const query of queries) {
    log(`Hugging Face: searching "${query}"`);
    const params = new URLSearchParams({ search: query, limit: String(limit), full: 'true', sort: 'downloads', direction: '-1' });
    const results = await getJson(`${API}?${params}`);
    for (const d of results) {
      if (d.private || d.disabled) continue;
      const tags = d.tags || [];
      const tagValues = (prefix) => tags.filter((t) => t.startsWith(prefix)).map((t) => t.slice(prefix.length));
      const card = d.cardData || {};
      const languages = [...tagValues('language:'), ...[].concat(card.language || [])]
        .map(normaliseCode).filter(Boolean);
      const tasks = [...tagValues('task_categories:'), ...tagValues('task_ids:')];
      await emit({
        source: 'huggingface',
        sourceId: d.id,
        title: card.pretty_name || d.id.split('/').pop(),
        description: cleanDescription(d.description, [card.pretty_name, d.id, d.id.split('/').pop()]),
        url: `https://huggingface.co/datasets/${d.id}`,
        languages: [...new Set(languages)],
        license: tagValues('license:')[0] || '',
        author: d.author || d.id.split('/')[0],
        tags: [...tasks, ...tagValues('modality:')],
        category: inferCategory(tasks, d.id, d.description || ''),
        popularity: d.downloads || 0,
        gated: Boolean(d.gated),
      });
    }
  }
}

/** Sample rows through the dataset viewer: first split of the first config. */
export async function sample(dataset) {
  const id = encodeURIComponent(dataset.source_id);
  const splits = await getJson(`${VIEWER}/splits?dataset=${id}`);
  const first = splits.splits?.[0];
  if (!first) throw new Error('No viewable splits');
  const res = await getJson(`${VIEWER}/first-rows?dataset=${id}&config=${encodeURIComponent(first.config)}&split=${encodeURIComponent(first.split)}`);
  const columns = (res.features || []).filter((f) => f.type?.dtype === 'string' || f.type?._type === 'Value')
    .map((f) => f.name);
  const rows = (res.rows || []).map(({ row }) => {
    const flat = {};
    for (const [k, v] of Object.entries(row)) flat[k] = typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
    return flat;
  });
  return { columns: columns.length ? columns : Object.keys(rows[0] || {}), rows };
}
