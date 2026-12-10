// Zenodo: research data repository (CERN). Public REST API, no key needed.
import { getJson, getText } from './http.js';
import { formatFromName, inferCategory, parseContent } from '../analysis.js';
import { normaliseCode } from '../languages.js';

const API = 'https://zenodo.org/api/records';
const stripHtml = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

export async function discover({ queries = ['linguistic corpus'], limit = 15 }, { emit, log }) {
  for (const query of queries) {
    log(`Zenodo: searching "${query}"`);
    const params = new URLSearchParams({ q: query, type: 'dataset', size: String(limit), sort: 'mostviewed' });
    const data = await getJson(`${API}?${params}`, { minDelayMs: 1000 });
    for (const rec of data.hits?.hits || []) {
      const m = rec.metadata || {};
      const files = rec.files || [];
      // prefer a small file we can analyse
      const analysable = files
        .filter((f) => formatFromName(f.key) && f.size <= 50 * 1024 * 1024)
        .sort((a, b) => a.size - b.size)[0];
      await emit({
        source: 'zenodo',
        sourceId: String(rec.id),
        title: m.title,
        description: stripHtml(m.description),
        url: rec.links?.self_html || `https://zenodo.org/records/${rec.id}`,
        downloadUrl: analysable?.links?.self || '',
        fileFormat: analysable ? formatFromName(analysable.key) : '',
        languages: [].concat(m.language || []).map(normaliseCode).filter(Boolean),
        license: m.license?.id || '',
        author: (m.creators || []).map((c) => c.name).slice(0, 3).join('; '),
        tags: m.keywords || [],
        category: inferCategory(m.keywords || [], m.title || ''),
        sizeBytes: files.reduce((s, f) => s + (f.size || 0), 0),
        popularity: rec.stats?.downloads || 0,
      });
    }
  }
}

export async function sample(dataset) {
  if (!dataset.download_url) throw new Error('No analysable file in this record');
  const { text, truncated } = await getText(dataset.download_url, { respectRobots: false });
  return parseContent(text, dataset.file_format, { truncated });
}
