# Shabdkosh (शब्दकोश)

*Shabd* means word, *kosh* means treasury. Shabdkosh is a dataset library for linguistic
development research. A scheduled crawler searches the internet for language datasets
(corpora, treebanks, word lists, speech corpora), saves them in a library, and a background
worker downloads a sample of each one and measures it: tokens, vocabulary, type-token ratio,
word lengths, writing systems, frequent words and word pairs.

Minor project by Harshit Mangal.

## How it works

```
Scheduler (BullMQ job schedulers, like Celery beat)
   │  every few hours
   ▼
Redis queue "discover" ──► Worker: crawls one source, saves datasets to SQLite
                                        │
                                        ▼
Redis queue "analyze"  ──► Worker: downloads a sample, computes statistics
                                        │
Express API + Server-Sent Events ◄──────┘
   │
   ▼
React website (updates live while the crawler works)
```

Sources the crawler searches:

| Source | How |
|---|---|
| Hugging Face | Hub search API, sample rows from the datasets-server API |
| Zenodo | Records search API |
| GitHub | Repository search API |
| Open web | A polite crawler: follows links from seed pages, respects robots.txt and crawl delays, records data files and schema.org Dataset pages |

## Project layout

```
server/            Node.js (Express, BullMQ, better-sqlite3)
  src/index.js       API routes and live events
  src/worker.js      the two queue workers and the schedules
  src/crawlers/      one file per source
  src/analysis.js    text statistics (Unicode aware, so Hindi matras stay inside words)
  src/db.js          SQLite tables and queries
  scripts/export-snapshot.js   saves the library as JSON for the static demo
client/            React + Vite + Tailwind + Framer Motion
  src/pages/         Home, Library, Dataset, Crawler, Upload
sample_data/       small example files to try the upload page
```

## Run it locally

Needs Node.js 20 or newer and Docker (for Redis).

```bash
npm install
npm run redis      # starts Redis in Docker
npm run dev        # API on :4000, worker, and the website on :5173
```

Open http://localhost:5173. The worker starts crawling straight away and the pages update live.

## Deployment

| Part | Where | Notes |
|---|---|---|
| Website | Cloudflare Pages | static build with a snapshot of the library in `client/public/data` |
| API + crawler worker | Render web service (free) | one process, `RUN_WORKER=1`, set up by `render.yaml` |
| Redis queues | Render Key Value (free) | `noeviction`, as BullMQ needs |

The free Render server sleeps after 15 minutes without visitors and its disk is wiped.
On each start it refills the library from the snapshot, then the crawler adds new finds.
While it wakes up (about a minute) the website shows the snapshot and a "Waking the server" note,
then switches to live data by itself.

Build the website for Cloudflare:

```bash
npm run snapshot                                   # with the API running: save the library as JSON
VITE_API_URL=https://<your-render-service>.onrender.com npm run build:static
```

Upload `client/dist` to Cloudflare Pages. Without `VITE_API_URL` the site stays on the snapshot, with the crawler shown as offline.
