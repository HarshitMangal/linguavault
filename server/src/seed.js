// On free hosting the disk is wiped whenever the server sleeps or redeploys.
// When the database starts empty, refill it from the snapshot saved in the client
// (client/public/data), so the library is never blank. The crawler then adds new finds.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as db from './db.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/public/data/datasets');

export function seedFromSnapshot() {
  if (db.countDatasets() > 0 || !fs.existsSync(dir)) return 0;
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  for (const f of files) db.importDataset(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  console.log(`Seeded ${files.length} datasets from the snapshot`);
  return files.length;
}
