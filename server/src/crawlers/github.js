// GitHub: repository search for corpora and linguistic datasets.
// Unauthenticated search allows 10 requests/minute, so queries are spaced out.
import { getJson } from './http.js';
import { config } from '../config.js';
import { inferCategory, tokenize } from '../analysis.js';
import { namesToCodes } from '../languages.js';

const API = 'https://api.github.com/search/repositories';

export async function discover({ queries = ['corpus nlp'], limit = 10 }, { emit, log }) {
  const headers = { 'X-GitHub-Api-Version': '2022-11-28' };
  if (config.githubToken) headers.Authorization = `Bearer ${config.githubToken}`;
  const minDelayMs = config.githubToken ? 2500 : 7000;

  for (const query of queries) {
    log(`GitHub: searching "${query}"`);
    const params = new URLSearchParams({ q: `${query} in:name,description,topics`, sort: 'stars', per_page: String(limit) });
    const data = await getJson(`${API}?${params}`, { headers, minDelayMs });
    for (const repo of data.items || []) {
      if (repo.fork || repo.archived) continue;
      const text = `${repo.description || ''} ${(repo.topics || []).join(' ')}`;
      await emit({
        source: 'github',
        sourceId: repo.full_name,
        title: repo.name,
        description: repo.description || '',
        url: repo.html_url,
        // language names in topics/description, e.g. "hindi", "tamil"
        languages: namesToCodes([...(repo.topics || []), ...tokenize(repo.description || '')]),
        license: repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : '',
        author: repo.owner?.login || '',
        tags: repo.topics || [],
        category: inferCategory(text, repo.name),
        sizeBytes: (repo.size || 0) * 1024,
        popularity: repo.stargazers_count || 0,
      });
    }
  }
}
