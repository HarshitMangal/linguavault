// BullMQ queues: the Node.js equivalent of Celery task queues.
//   discover - crawl a source and store the datasets it finds
//   analyze  - download a sample of one dataset and compute statistics
import { Queue } from 'bullmq';
import { config } from './config.js';

const url = new URL(config.redisUrl);
export const connection = {
  host: url.hostname,
  port: Number(url.port || 6379),
  username: url.username || undefined,
  password: url.password ? decodeURIComponent(url.password) : undefined,
  tls: url.protocol === 'rediss:' ? {} : undefined,   // Upstash and other hosted Redis use TLS
  maxRetriesPerRequest: null,
};

const defaultJobOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 10_000 },
  removeOnComplete: { count: 200 },
  removeOnFail: { count: 200 },
};

export const discoverQueue = new Queue('discover', { connection, defaultJobOptions });
export const analyzeQueue = new Queue('analyze', { connection, defaultJobOptions });

export const SOURCES = ['huggingface', 'zenodo', 'github', 'web'];

export function enqueueAnalysis(datasetId, priority = 5) {
  return analyzeQueue.add('analyze', { datasetId }, { jobId: `analyze-${datasetId}-${Date.now()}`, priority });
}

export function enqueueDiscovery(data) {
  return discoverQueue.add(`discover:${data.source}`, data);
}
