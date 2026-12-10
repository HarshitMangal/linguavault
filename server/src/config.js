// Central configuration. Everything can be overridden with environment variables.
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const config = {
  port: Number(process.env.PORT || 4000),
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  dataDir: process.env.DATA_DIR || path.resolve(here, '../data'),
  clientDist: path.resolve(here, '../../client/dist'),
  githubToken: process.env.GITHUB_TOKEN || '',

  // Identifies the crawler to website owners, as polite bots should.
  userAgent: 'ShabdkoshBot/1.0 (+https://github.com/HarshitMangal/linguavault; academic dataset discovery)',

  // Default crawl schedules (BullMQ job schedulers, the Celery-beat equivalent).
  schedules: [
    { id: 'huggingface', every: 6 * 60 * 60 * 1000,
      data: { source: 'huggingface', queries: ['linguistic', 'treebank', 'parallel corpus', 'multilingual', 'indic', 'low-resource', 'dialect', 'speech corpus'], limit: 20 } },
    { id: 'zenodo', every: 12 * 60 * 60 * 1000,
      data: { source: 'zenodo', queries: ['linguistic corpus', 'language corpus', 'treebank', 'lexicon', 'speech corpus'], limit: 15 } },
    { id: 'github', every: 12 * 60 * 60 * 1000,
      data: { source: 'github', queries: ['corpus nlp', 'linguistic dataset', 'treebank', 'parallel corpus'], limit: 10 } },
    { id: 'web', every: 24 * 60 * 60 * 1000,
      data: { source: 'web', maxPages: 60, maxDepth: 2 } },
  ],

  // Starting points for the open-web crawler. Users can add more from the Crawler page.
  defaultSeeds: [
    'https://universaldependencies.org/',
    'https://opus.nlpl.eu/',
    'https://wortschatz.uni-leipzig.de/en/download',
    'https://www.statmt.org/',
    'https://tatoeba.org/en/downloads',
  ],

  // Only files up to this size are downloaded for analysis.
  maxSampleBytes: 2 * 1024 * 1024,
};
