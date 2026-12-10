// Registry of crawler sources. Each has discover(); the ones that can fetch sample rows have sample().
import fs from 'node:fs/promises';
import * as huggingface from './huggingface.js';
import * as zenodo from './zenodo.js';
import * as github from './github.js';
import * as web from './web.js';
import { parseContent } from '../analysis.js';

const upload = {
  async sample(dataset) {
    const text = await fs.readFile(dataset.file_path, 'utf8');
    return parseContent(text, dataset.file_format);
  },
};

export const crawlers = { huggingface, zenodo, github, web, upload };

export const SOURCE_INFO = {
  huggingface: { label: 'Hugging Face Hub', kind: 'API', site: 'https://huggingface.co/datasets' },
  zenodo: { label: 'Zenodo', kind: 'API', site: 'https://zenodo.org' },
  github: { label: 'GitHub', kind: 'API', site: 'https://github.com' },
  web: { label: 'Open web', kind: 'Crawler', site: null },
};

/** Can the analyze job get sample rows for this dataset? */
export function canSample(row) {
  if (row.source === 'upload' || row.source === 'huggingface') return true;
  return Boolean(row.download_url && row.file_format && ['txt', 'csv', 'tsv', 'json', 'jsonl', 'conllu'].includes(row.file_format));
}
