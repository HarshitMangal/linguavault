import { AnimatePresence, motion } from 'framer-motion';
import { Play, Plus, X, Globe, ArrowRight } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Page } from '../App.jsx';
import { api, API_BASE, useServer, SOURCES, formatNumber, timeAgo } from '../api.js';
import { Chakra } from '../components/Sun.jsx';
import { useEvents, useThrottledRefresh } from '../events.jsx';
import { Button, Counter, EASE, Reveal, SourceTag } from '../components/ui.jsx';

/** Shown while there is no live server: either it is waking up or this build has none. */
function OfflineCard() {
  const state = useServer();
  const [meta, setMeta] = useState(null);
  useEffect(() => { api.meta?.().then(setMeta).catch(() => {}); }, []);
  const waking = state === 'waking';
  return (
    <div className="w-full rounded-2xl bg-surface p-6 ring-1 ring-line lg:w-80">
      <div className="flex items-center gap-3">
        <span className={waking ? 'text-saffron' : 'text-line-strong'}>
          <span className={`block ${waking ? 'animate-[spin_6s_linear_infinite]' : ''}`}><Chakra size={40} /></span>
        </span>
        <div>
          <div className="flex items-center gap-2 font-medium">
            <span className={`h-2 w-2 rounded-full ${waking ? 'animate-pulse bg-haldi' : 'bg-line-strong'}`} />
            {waking ? 'Waking the server' : 'Crawler offline'}
          </div>
          <div className="text-sm text-muted">{meta ? `Saved copy from ${new Date(meta.exportedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Saved copy'}</div>
        </div>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-ink-soft">
        {waking
          ? 'The crawler runs on a free server that sleeps when nobody visits. It is starting now, which takes about a minute. This page turns live by itself.'
          : 'The server could not be reached, so this is the saved copy of the library. Run the project locally to see the crawler work.'}
      </p>
    </div>
  );
}

/** Upcoming scheduled runs, soonest first. */
function NextRuns({ sources = [], activeSource }) {
  const list = sources.filter((s) => s.next).sort((a, b) => a.next - b.next);
  return (
    <div className="w-full rounded-2xl bg-surface p-6 ring-1 ring-line lg:w-80">
      <div className="text-sm text-muted">Next runs</div>
      <ul className="mt-3 divide-y divide-line">
        {list.map((s, i) => (
          <motion.li key={s.id} className="flex items-center justify-between py-3"
            initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.08, ease: EASE }}>
            <SourceTag source={s.id} className="!text-[15px] !text-ink" />
            <span className={`text-sm ${s.id === activeSource ? 'text-saffron-deep' : 'text-ink-soft'}`}>
              {s.id === activeSource ? 'running now' : timeAgo(s.next)}
            </span>
          </motion.li>
        ))}
        {!list.length && <li className="py-3 text-sm text-muted">Nothing scheduled.</li>}
      </ul>
    </div>
  );
}

const PIPELINE = ['Scheduler', 'Redis queue', 'Worker', 'SQLite', 'API + SSE', 'Browser'];

/** The job's path through the system; a dot travels along it for every live event. */
const STEP_NOTES = {
  Scheduler: 'starts a crawl every few hours', 'Redis queue': 'holds the waiting jobs', Worker: 'crawls and measures',
  SQLite: 'stores the library', 'API + SSE': 'serves data and live events', Browser: 'this page',
};

/** The job pipeline, with dots travelling along it as jobs move. Horizontal on wide screens, vertical on phones. */
function Pipeline() {
  const { feed } = useEvents();
  const dots = feed.slice(0, 3);
  const colour = (e) => (e.queue === 'analyze' ? 'var(--color-peacock)' : 'var(--color-saffron)');
  return (
    <div className="relative mt-6 rounded-2xl bg-surface px-6 py-7 ring-1 ring-line">
      {/* wide screens: left to right */}
      <div className="relative hidden items-center justify-between sm:flex">
        <div className="absolute inset-x-4 top-1/2 h-px -translate-y-1/2 bg-[repeating-linear-gradient(90deg,var(--color-line-strong)_0_6px,transparent_6px_12px)]" />
        <AnimatePresence>
          {dots.map((e) => (
            <motion.span key={e.key} className="absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full" style={{ background: colour(e) }}
              initial={{ left: '2%', opacity: 0 }} animate={{ left: '97%', opacity: [0, 1, 1, 0] }} exit={{ opacity: 0 }}
              transition={{ duration: 2, ease: 'easeInOut' }} />
          ))}
        </AnimatePresence>
        {PIPELINE.map((name) => (
          <span key={name} className="relative z-10 whitespace-nowrap rounded-full bg-canvas px-3 py-1.5 text-sm text-ink-soft ring-1 ring-line">{name}</span>
        ))}
      </div>

      {/* phones: top to bottom */}
      <div className="relative sm:hidden">
        <div className="absolute bottom-4 left-[7px] top-4 w-px bg-[repeating-linear-gradient(180deg,var(--color-line-strong)_0_6px,transparent_6px_12px)]" />
        <AnimatePresence>
          {dots.map((e) => (
            <motion.span key={e.key} className="absolute left-[3px] h-2.5 w-2.5 rounded-full" style={{ background: colour(e) }}
              initial={{ top: '2%', opacity: 0 }} animate={{ top: '95%', opacity: [0, 1, 1, 0] }} exit={{ opacity: 0 }}
              transition={{ duration: 2.4, ease: 'easeInOut' }} />
          ))}
        </AnimatePresence>
        <ol className="space-y-3">
          {PIPELINE.map((name) => (
            <li key={name} className="relative flex items-center gap-3">
              <span className="relative z-10 h-[15px] w-[15px] shrink-0 rounded-full bg-canvas ring-1 ring-line-strong" />
              <span className="rounded-full bg-canvas px-3 py-1 text-sm text-ink ring-1 ring-line">{name}</span>
              <span className="text-sm text-muted">{STEP_NOTES[name]}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-5 flex justify-center gap-5 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-saffron" />crawl job</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-peacock" />analysis job</span>
      </div>
    </div>
  );
}

function every(ms) {
  if (!ms) return 'manual only';
  const h = Number(ms) / 3_600_000;
  return h >= 24 ? `Every ${h / 24 === 1 ? 'day' : `${h / 24} days`}` : `Every ${h} hours`;
}

function SourceCard({ s, onRun, active, delay }) {
  const live = useServer() === 'live';
  const [query, setQuery] = useState('');
  const placeholder = s.id === 'web' ? 'Crawl one URL (optional)' : 'Custom search (optional)';
  return (
    <Reveal delay={delay}>
      <div className="flex h-full flex-col rounded-2xl bg-surface p-6 ring-1 ring-line">
        <div className="flex items-center justify-between">
          <SourceTag source={s.id} className="!text-[15px] !text-ink" />
          {active && <span className="text-xs text-saffron-deep">running</span>}
        </div>
        <div className="mt-1 text-sm text-muted">{s.kind}</div>
        <div className="mt-6 flex items-baseline gap-2">
          <Counter value={s.count} className="display text-5xl" />
          <span className="text-sm text-muted">found</span>
        </div>
        <div className="mt-4 text-sm text-ink-soft">{every(s.every)}</div>
        <div className="text-sm text-muted">{s.next ? `next run ${timeAgo(s.next)}` : 'not scheduled'}</div>
        {live && <form className="mt-6 flex items-center gap-1 rounded-full bg-canvas p-1 ring-1 ring-line focus-within:ring-saffron"
          onSubmit={(e) => { e.preventDefault(); onRun(s.id, query); setQuery(''); }}>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder}
            className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-faint" />
          <button className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo text-white transition hover:bg-saffron" title="Run now">
            <Play className="h-3.5 w-3.5 fill-current" />
          </button>
        </form>}
      </div>
    </Reveal>
  );
}

function JobRow({ job }) {
  const p = job.progress || {};
  const pct = p.maxPages ? Math.round((p.pages / p.maxPages) * 100) : null;
  let where = p.current || '';
  try { if (where) where = new URL(where).host + new URL(where).pathname; } catch { /* plain text */ }
  return (
    <motion.div layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
      className="border-b border-line px-5 py-4 last:border-0">
      <div className="flex items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-3">
          <SourceTag source={job.data.source} className="!text-sm !text-ink" />
          <span className="text-muted">{job.state === 'active' ? 'crawling' : 'waiting'}</span>
        </div>
        <span className="num text-xs text-muted">{p.found ?? 0} found · {p.added ?? 0} new</span>
      </div>
      {where && <div className="mt-1 truncate text-xs text-faint">{where}</div>}
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-raised">
        {pct != null
          ? <motion.div className="h-full rounded-full bg-saffron" animate={{ width: `${pct}%` }} transition={{ duration: 0.5 }} />
          : <motion.div className="h-full w-1/3 rounded-full bg-saffron/70" animate={{ x: ['-100%', '300%'] }} transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }} />}
      </div>
    </motion.div>
  );
}

function EventLog() {
  const live = useServer() === 'live';
  const { feed } = useEvents();
  const describe = (e) => {
    const what = e.queue === 'analyze' ? 'analysis' : 'crawl';
    if (e.type === 'completed') return [`${what} finished`, 'bg-peacock'];
    if (e.type === 'failed') return [`${what} failed · ${String(e.data).slice(0, 70)}`, 'bg-kumkum'];
    if (e.type === 'active') return [`${what} started`, 'bg-saffron'];
    if (e.type === 'added') return [`${what} queued`, 'bg-line-strong'];
    return [`${what} · ${e.data?.found != null ? `${e.data.found} found` : e.data?.stage ?? 'working'}`, 'bg-haldi'];
  };
  return (
    <div className="h-[320px] overflow-y-auto rounded-2xl bg-surface px-5 py-3 ring-1 ring-line">
      {feed.length === 0 && <p className="py-10 text-center text-sm text-muted">{!live ? 'Offline. Live events appear here when the server runs.' : 'Listening for job events…'}</p>}
      <AnimatePresence initial={false}>
        {feed.map((e) => {
          const [text, dot] = describe(e);
          return (
            <motion.div key={e.key} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 border-b border-line py-2 text-sm last:border-0">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
              <span className="flex-1 truncate text-ink-soft">{text}</span>
              <span className="num shrink-0 text-xs text-faint">{new Date(e.at).toLocaleTimeString()}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

function Heading({ title, aside }) {
  return (
    <Reveal className="mb-5 mt-20 flex flex-wrap items-end justify-between gap-3">
      <h2 className="display text-3xl sm:text-4xl">{title}</h2>
      {aside}
    </Reveal>
  );
}

export default function Crawler() {
  const serverState = useServer();
  const live = serverState === 'live';
  const [state, setState] = useState(null);
  const [seed, setSeed] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(() => api.crawler().then(setState), []);
  useEffect(() => { load(); }, [load, serverState]);
  useThrottledRefresh(load, 1200);

  const run = async (source, query) => {
    try {
      await api.runCrawl(source, query);
      setMessage(`${SOURCES[source].label} crawl added to the queue`);
      load();
    } catch (e) { setMessage(e.message); }
    setTimeout(() => setMessage(''), 3500);
  };

  const addSeed = async (e) => {
    e.preventDefault();
    try { await api.addSeed(seed); setSeed(''); load(); } catch (err) { setMessage(err.message); }
  };

  const q = state?.queues;
  const activeJob = state?.jobs.find((j) => j.state === 'active' && j.name.startsWith('discover'));
  const busy = state?.jobs.filter((j) => j.state === 'active' || j.state === 'waiting') || [];

  return (
    <Page>
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-[radial-gradient(closest-side,rgba(255,181,71,.45),rgba(255,250,243,0))]" />

      <section className="relative grid items-center gap-10 pt-6 lg:grid-cols-[1fr_auto]">
        <div>
          <p className="text-[15px] text-muted"><span className="hindi text-lg text-ink-soft">खोजी</span> · the crawler</p>
          <motion.h1 className="display mt-3 text-5xl leading-[1.05] sm:text-6xl"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
            {!live ? <>{serverState === 'waking' ? 'Waking up' : 'Offline'} <span className="text-muted">{serverState === 'waking' ? 'right now.' : 'for now.'}</span></>
              : activeJob ? <>Searching <span className="text-saffron">{SOURCES[activeJob.data.source]?.label}</span> right now.</> : <>Resting until the next run.</>}
          </motion.h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            A scheduler drops crawl jobs onto a Redis queue. A separate worker picks them up, stores every dataset it finds,
            then queues an analysis job that downloads a sample and counts its words.
          </p>
          {q && (
            <dl className="mt-8 grid max-w-xl grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4">
              {[
                ['crawls running', q.discover.active],
                ['analyses running', q.analyze.active],
                ['waiting', q.analyze.waiting + q.analyze.delayed],
                ['analysed', q.analyze.completed],
              ].map(([label, v]) => (
                <div key={label} className="border-l border-line-strong pl-4">
                  <Counter value={v} className="display block text-3xl" />
                  <dt className="text-sm text-muted">{label}</dt>
                </div>
              ))}
            </dl>
          )}
        </div>
        <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, delay: 0.15, ease: EASE }}>
          {!live ? <OfflineCard /> : <NextRuns sources={state?.sources} activeSource={activeJob?.data.source} />}
        </motion.div>
      </section>

      <Pipeline />

      <AnimatePresence>
        {message && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-indigo px-5 py-2.5 text-sm text-white shadow-[0_16px_40px_-12px_rgba(37,38,94,.6)]">
            {message}
          </motion.div>
        )}
      </AnimatePresence>

      <Heading title="Sources" aside={<span className="text-sm text-muted">{!live ? 'Counts from the snapshot' : 'Press play to crawl one now'}</span>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {state?.sources.map((s, i) => <SourceCard key={s.id} s={s} onRun={run} active={activeJob?.data.source === s.id} delay={i * 0.06} />)}
      </div>

      <div className="grid gap-x-6 lg:grid-cols-2">
        <div>
          <Heading title="In progress" />
          <div className="min-h-[320px] rounded-2xl bg-surface ring-1 ring-line">
            <AnimatePresence initial={false}>
              {busy.map((j) => <JobRow key={j.id} job={j} />)}
            </AnimatePresence>
            {state && !busy.length && (
              <div className="jaali grid h-[320px] place-items-center rounded-2xl text-center">
                <p className="rounded-full bg-surface px-4 py-2 text-sm text-muted ring-1 ring-line">{!live ? 'Nothing runs while the crawler is offline.' : 'Nothing running. Start a crawl above.'}</p>
              </div>
            )}
          </div>
        </div>
        <div>
          <Heading title="Live log" />
          <EventLog />
        </div>
      </div>

      <Heading title="Where the web crawler starts" aside={<span className="text-sm text-muted">robots.txt and crawl delays respected</span>} />
      <p className="-mt-2 mb-5 max-w-2xl text-muted">
        It follows links within each site and jumps to another site only when the link mentions corpora, datasets or treebanks.
        It records data files and pages marked up as schema.org Datasets.
      </p>
      <div className="rounded-2xl bg-surface ring-1 ring-line">
        <ul className="divide-y divide-line">
          <AnimatePresence initial={false}>
            {state?.seeds.map((s) => (
              <motion.li key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }}
                className="group flex items-center gap-3 px-5 py-3 text-[15px]">
                <Globe className="h-4 w-4 shrink-0 text-peacock" />
                <a href={s.url} target="_blank" rel="noreferrer" className="truncate text-ink-soft hover:text-saffron-deep">{s.url.replace(/^https?:\/\//, '')}</a>
                <span className="ml-auto shrink-0 text-sm text-faint">{s.last_crawled_at ? `crawled ${timeAgo(s.last_crawled_at)}` : 'not crawled yet'}</span>
                {live && <button onClick={() => api.removeSeed(s.id).then(load)} className="text-faint opacity-0 transition group-hover:opacity-100 hover:text-kumkum" title="Remove seed"><X className="h-4 w-4" /></button>}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {live && <form onSubmit={addSeed} className="flex items-center gap-2 border-t border-line px-3 py-3">
          <Plus className="ml-2 h-4 w-4 text-faint" />
          <input value={seed} onChange={(e) => setSeed(e.target.value)} placeholder="Add a page, e.g. https://example.org/language-resources"
            className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] outline-none placeholder:text-faint" />
          <Button variant="ghost" className="!py-1.5">Add <ArrowRight className="h-4 w-4" /></Button>
        </form>}
      </div>

      <Heading title="History" />
      <div className="overflow-x-auto rounded-2xl bg-surface ring-1 ring-line">
        <table className="w-full text-left text-[15px]">
          <thead className="text-sm text-muted">
            <tr className="border-b border-line">
              <th className="px-5 py-3 font-normal">Source</th><th className="px-5 py-3 font-normal">Searched for</th>
              <th className="px-5 py-3 font-normal">Result</th><th className="px-5 py-3 text-right font-normal">Found</th>
              <th className="px-5 py-3 text-right font-normal">New</th><th className="px-5 py-3 text-right font-normal">When</th>
            </tr>
          </thead>
          <tbody>
            {state?.runs.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0 hover:bg-canvas">
                <td className="px-5 py-3"><SourceTag source={r.source} className="!text-sm" /></td>
                <td className="max-w-xs truncate px-5 py-3 text-muted" title={r.label}>{r.label}</td>
                <td className="px-5 py-3" title={r.error}>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs ${r.status === 'failed' ? 'bg-kumkum-soft text-kumkum' : r.status === 'running' ? 'bg-saffron-soft text-saffron-deep' : 'bg-peacock-soft text-peacock'}`}>
                    {r.status === 'done' ? 'done' : r.status}
                  </span>
                </td>
                <td className="num px-5 py-3 text-right">{formatNumber(r.found)}</td>
                <td className="num px-5 py-3 text-right">{formatNumber(r.added)}</td>
                <td className="px-5 py-3 text-right text-muted">{timeAgo(r.started_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  );
}
