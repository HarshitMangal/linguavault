<p align="center">
  <img src="docs/banner.jpg" alt="शब्दकोश Shabdkosh, a dataset library for linguistic development research" width="100%">
</p>

<p align="center">
  <a href="https://shabdkosh.pages.dev"><b>Open the live site</b></a>
  &nbsp;·&nbsp;
  <a href="#run-it-on-your-laptop">Run it locally</a>
  &nbsp;·&nbsp;
  <a href="#how-it-is-built">How it works</a>
</p>

<p align="center">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-22-25265e?style=flat-square&labelColor=fff4e6">
  <img alt="BullMQ and Redis" src="https://img.shields.io/badge/BullMQ-Redis-b84a05?style=flat-square&labelColor=fff4e6">
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-better--sqlite3-0f766e?style=flat-square&labelColor=fff4e6">
  <img alt="React and Vite" src="https://img.shields.io/badge/React-Vite-ea6a12?style=flat-square&labelColor=fff4e6">
</p>

<br>

*Shabd* means word and *kosh* means treasury. **Shabdkosh** is a library of language datasets that fills
itself. A scheduled crawler searches Hugging Face, Zenodo, GitHub and the open web for corpora, treebanks,
word lists and speech corpora. A background worker then downloads a small sample of each find and
measures it: how many words, how varied the vocabulary is, which scripts it is written in, which words
and word pairs come up most.

The website updates while this happens. When a crawl starts, its job travels across the crawler page;
when a dataset is measured, its numbers appear without a reload.

<table>
  <tr>
    <td align="center"><b>255</b><br><sub>datasets found</sub></td>
    <td align="center"><b>159</b><br><sub>languages</sub></td>
    <td align="center"><b>121</b><br><sub>measured from a sample</sub></td>
    <td align="center"><b>1.3 million</b><br><sub>words counted</sub></td>
    <td align="center"><b>4</b><br><sub>sources crawled on a schedule</sub></td>
  </tr>
</table>

<sub>Counts from the snapshot in <code>client/public/data</code>. The live library keeps growing.</sub>

Minor project by **Harshit Mangal**.

<br>

<img src="docs/section-look.jpg" alt="झलक, a look around" width="100%">

<br>

<p align="center">
  <img src="docs/shot-home.jpg" alt="Home page: Find data for every language, with the word for language cycling through Indian scripts" width="100%">
  <br><sub>The home page. The last word of the heading cycles through <i>language</i> in Indian scripts: भाषा, ভাষা, மொழி, భాష and more.</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/shot-library.jpg" alt="The library page with search, filters and dataset cards"><br><sub><b>पुस्तकालय · the library.</b> Search, then filter by source, language and kind of data.</sub></td>
    <td width="50%"><img src="docs/shot-dataset.jpg" alt="A Sinhala story corpus with its statistics"><br><sub><b>One dataset.</b> A Sinhala story corpus: 11,637 words, type-token ratio 0.252, top words in Sinhala script.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/shot-crawler.jpg" alt="The crawler page with live counts, the pipeline and the sources"><br><sub><b>खोजी · the crawler.</b> Live job counts, the next scheduled runs and a button to crawl a source now.</sub></td>
    <td width="50%"><img src="docs/shot-footer.jpg" alt="The Add data page and the footer with the large शब्दकोश wordmark"><br><sub><b>Add data.</b> Upload your own text file and it is measured the same way.</sub></td>
  </tr>
</table>

<br>

<img src="docs/section-built.jpg" alt="बनावट, how it is built" width="100%">

<a id="how-it-is-built"></a>

<p align="center">
  <img src="docs/architecture.jpg" alt="Scheduler, queue, worker, SQLite library, API and website, with crawl and analysis jobs moving between them" width="100%">
</p>

The project has two halves that only meet through Redis and the database.

- **The scheduler** (BullMQ job schedulers, the Node version of Celery beat) puts a `discover` job on
  the queue for each source: Hugging Face every 6 hours, Zenodo and GitHub every 12, the open web once a day.
- **The worker** takes jobs off the queue. A `discover` job crawls one source and saves every dataset it
  finds. Each new dataset that has readable data gets an `analyze` job, which downloads a sample and
  works out its statistics.
- **The API** (Express) serves the library and streams worker events to the browser over
  Server-Sent Events, so the website can show jobs as they run.

Because the queue sits in between, the website never waits for a crawl, and a crash in the worker does
not take the website down.

<br>

<img src="docs/section-crawler.jpg" alt="खोजी, how the crawler works" width="100%">

<br>

| Source | How the crawler searches it | What gets measured |
|---|---|---|
| **Hugging Face** | Hub search API for language and corpus keywords | sample rows from the datasets-server API |
| **Zenodo** | records search API, datasets only | the smallest text, CSV, JSON or CoNLL-U file in the record |
| **GitHub** | repository search on name, description and topics | nothing: repositories are kept as metadata |
| **Open web** | follows links from seed pages, obeys `robots.txt` and crawl delays, keeps data files and pages marked up as schema.org `Dataset` | the linked data file |
| **Your uploads** | the Add data page | the whole file, up to 20 MB |

Words are split with Unicode property classes (`\p{L}` and `\p{M}`), so a Hindi matra or a Tamil vowel
sign stays inside its word instead of breaking it in two.

| Measure | What it tells a researcher |
|---|---|
| Tokens and types | how much text there is, and how many different words |
| Type-token ratio | vocabulary richness: higher means fewer repeats |
| Hapax legomena | words that appear exactly once, and their share of the vocabulary |
| Word lengths | the spread of letters per word |
| Scripts | which writing systems the text uses: Devanagari, Latin, Tamil and so on |
| Top words and word pairs | the most frequent words and two-word sequences |

<br>

<img src="docs/section-start.jpg" alt="शुरुआत, run it on your laptop" width="100%">

<a id="run-it-on-your-laptop"></a>

You need Node.js 20 or newer and Docker, which runs Redis.

```bash
npm install
npm run redis      # Redis in Docker
npm run dev        # API on :4000, the worker, and the website on :5173
```

Open http://localhost:5173. The worker starts crawling straight away, so the crawler page comes alive
within a few seconds. The `sample_data/` folder has small files to try on the Add data page.

```
server/                Node.js: Express, BullMQ, better-sqlite3
  src/index.js           API routes and the live event stream
  src/worker.js          the two queue workers and the schedules
  src/crawlers/          one file per source
  src/analysis.js        the text statistics
  src/db.js              SQLite tables and queries
  src/seed.js            refills an empty library from the snapshot
  scripts/export-snapshot.js
client/                React, Vite, Tailwind and Framer Motion
  src/pages/             Home, Library, Dataset, Crawler, Add data
  public/data/           the snapshot: the library saved as JSON
docs/                  the README artwork; docs/art holds its source
```

<br>

<img src="docs/section-online.jpg" alt="तैनाती, where it lives online" width="100%">

<br>

| Part | Where | Notes |
|---|---|---|
| Website | Cloudflare Pages | a static build that carries a snapshot of the library |
| API and worker | Render web service, free plan | one process with `RUN_WORKER=1`, set up by `render.yaml` |
| Redis | Render Key Value, free plan | `noeviction`, which BullMQ needs |

The free Render server sleeps after 15 minutes without visitors, and its disk is wiped when it does.
On each start it refills the library from the snapshot, then the crawler carries on adding new finds.
While it wakes up, which takes about a minute, the website shows the snapshot with a
"Waking the crawler server" note, then switches to live data on its own.

To build the website for Cloudflare:

```bash
npm run snapshot          # with the API running: save the library as JSON
npm run build:static      # reads client/.env.static for the Render URL
```

Then upload `client/dist` to Cloudflare Pages. Without `VITE_API_URL` the site stays on the snapshot
and shows the crawler as offline.

<details>
<summary><b>Redrawing the README artwork</b></summary>
<br>

The banners are small HTML pages in `docs/art`, drawn with the site's own fonts, colours, chakra and
jaali pattern, then turned into images with headless Chrome.

```bash
cd docs/art && bash render.sh                        # banners and the diagram
node --experimental-websocket docs/art/shots.mjs     # screenshots, while npm run dev is running
```
</details>

<br>

<p align="center"><sub>Made with चाय, regex and a lot of Unicode.</sub></p>
