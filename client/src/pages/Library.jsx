import { AnimatePresence, motion } from 'framer-motion';
import { Search, Loader2 } from 'lucide-react';
import { forwardRef, useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Page } from '../App.jsx';
import { api, SOURCES, formatNumber, timeAgo, useServer } from '../api.js';
import { useThrottledRefresh } from '../events.jsx';
import ChakraLoader from '../components/Loader.jsx';
import { Button, Counter, EASE, LanguageChips, OrnateCard, Reveal, SourceTag, Spark, StatusPill } from '../components/ui.jsx';

// Each dataset as a card; hover shows the ornate frame.

const DatasetCard = forwardRef(function DatasetCard({ d, index }, ref) {
  return (
    <motion.div ref={ref} layout initial={{ opacity: 0, y: 20, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.5, delay: Math.min(index, 12) * 0.03, ease: EASE }}>
      <Link to={`/dataset/${d.id}`} className="block h-full">
        <OrnateCard className="flex flex-col p-6">
          <div className="flex items-center justify-between gap-2">
            <SourceTag source={d.source} />
            <StatusPill status={d.status} />
          </div>
          <h3 className="mt-4 line-clamp-2 text-lg font-medium leading-snug transition-colors group-hover:text-saffron-deep">{d.title}</h3>
          <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-muted">{d.description || 'No description given at the source.'}</p>
          <div className="mb-5 mt-4"><LanguageChips languages={d.languages} /></div>
          <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4 text-sm text-muted">
            <div>
              <div className="text-ink-soft">{d.category}</div>
              {d.stats ? <div className="num mt-0.5 text-xs">{formatNumber(d.stats.tokens)} tokens · TTR {d.stats.ttr}</div>
                : <div className="mt-0.5 text-xs">found {timeAgo(d.discoveredAt)}</div>}
            </div>
            {d.stats?.wordLengths && <Spark data={d.stats.wordLengths} color="bg-saffron" />}
          </div>
        </OrnateCard>
      </Link>
    </motion.div>
  );
});

const SORTS = [['recent', 'Newest'], ['popular', 'Most popular'], ['size', 'Most tokens'], ['title', 'A to Z']];

export default function Library() {
  const [params, setParams] = useSearchParams();
  const serverState = useServer();   // reload when the server wakes up
  const filters = Object.fromEntries(['q', 'language', 'source', 'category', 'sort', 'status'].map((k) => [k, params.get(k) || '']));
  const [query, setQuery] = useState(filters.q);
  const [summary, setSummary] = useState(null);
  const [languages, setLanguages] = useState([]);
  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState({ items: [], total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    setParams(next, { replace: true });
  };

  const loadMeta = useCallback(() => {
    api.summary().then(setSummary);
    api.languages().then(setLanguages);
  }, []);
  useEffect(() => { loadMeta(); api.categories().then(setCategories); }, [loadMeta, serverState]);
  useThrottledRefresh(loadMeta, 2500, (e) => e.type === 'completed' || e.type === 'progress');

  const key = params.toString();
  useEffect(() => {
    setLoading(true);
    setPage(1);
    setQuery(filters.q);
    api.datasets({ ...filters, page: 1 }).then((r) => { setResult(r); setLoading(false); });
  }, [key, serverState]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setTimeout(() => query !== filters.q && set('q', query), 300);
    return () => clearTimeout(t);
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = () => {
    setMore(true);
    api.datasets({ ...filters, page: page + 1 }).then((r) => {
      setResult((prev) => ({ ...r, items: [...prev.items, ...r.items] }));
      setPage(page + 1);
      setMore(false);
    });
  };

  const select = 'rounded-full bg-surface px-4 py-2 text-[15px] ring-1 ring-line outline-none transition hover:ring-line-strong focus:ring-saffron';

  return (
    <Page>
      <div aria-hidden className="pointer-events-none absolute -left-40 -top-48 h-[560px] w-[760px] rounded-full bg-[radial-gradient(closest-side,rgba(255,181,71,.4),rgba(255,250,243,0))]" />
      <header className="relative pb-12 pt-6">
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}
          className="text-[15px] text-ink-soft"><span className="hindi text-xl text-ink">पुस्तकालय</span> <span className="text-saffron-deep">·</span> the library</motion.p>
        <motion.h1 initial={{ opacity: 0, y: 20, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.9, delay: 0.1, ease: EASE }}
          className="display mt-3 max-w-3xl text-5xl leading-[1.05] sm:text-6xl">
          <Counter value={summary?.datasets || 0} className="!font-[inherit] !tracking-[inherit]" /> datasets, in <Counter value={summary?.languages || 0} className="!font-[inherit] !tracking-[inherit] text-saffron-deep" /> languages.
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-4 max-w-2xl text-lg text-ink-soft">
          Everything the crawler has found so far. Search, or filter by language, source and kind of data.
        </motion.p>
      </header>
      <section>
          <Reveal>
            <div className="group relative">
              <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-faint transition-colors group-focus-within:text-saffron" />
              <input value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search corpora, treebanks, lexicons, authors…"
                className="w-full rounded-full bg-surface py-4 pl-14 pr-5 text-[17px] ring-1 ring-line outline-none transition-shadow placeholder:text-faint focus:shadow-[0_0_0_5px_rgba(234,106,18,.12)] focus:ring-saffron" />
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-1">
              {[['', 'All'], ...Object.entries(SOURCES).map(([k, v]) => [k, v.label])].map(([k, label]) => {
                const active = filters.source === k;
                return (
                  <button key={label} onClick={() => set('source', k)}
                    className={`relative rounded-full px-4 py-1.5 text-[15px] transition-colors ${active ? 'text-white' : 'text-ink-soft hover:text-ink'}`}>
                    {active && <motion.span layoutId="source-pill" className="absolute inset-0 rounded-full bg-indigo"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                    <span className="relative flex items-center gap-1.5">
                      {label}
                      {k && summary?.bySource?.[k] ? <span className="num text-xs opacity-60">{summary.bySource[k]}</span> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <select className={select} value={filters.language} onChange={(e) => set('language', e.target.value)}>
                <option value="">All languages</option>
                {languages.map((l) => <option key={l.code} value={l.code}>{l.name} ({l.count})</option>)}
              </select>
              <select className={select} value={filters.category} onChange={(e) => set('category', e.target.value)}>
                <option value="">All categories</option>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </select>
              <select className={select} value={filters.sort} onChange={(e) => set('sort', e.target.value)}>
                {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <label className="flex cursor-pointer items-center gap-2 px-2 text-[15px] text-ink-soft">
                <input type="checkbox" className="h-4 w-4 accent-saffron" checked={filters.status === 'analyzed'}
                  onChange={(e) => set('status', e.target.checked ? 'analyzed' : '')} />
                Only analysed
              </label>
              <span className="num ml-auto text-sm text-muted">{result.total} results</span>
            </div>
          </Reveal>

          <div className="mt-8">
            {loading && !result.items.length ? (
              <ChakraLoader label="Opening the library" />
            ) : result.items.length ? (
              <motion.div layout className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <AnimatePresence mode="popLayout">
                  {result.items.map((d, i) => <DatasetCard key={d.id} d={d} index={i % 24} />)}
                </AnimatePresence>
              </motion.div>
            ) : (
              <div className="jaali rounded-2xl py-20 text-center text-muted ring-1 ring-line">
                Nothing matches yet. <Link to="/crawler" className="text-saffron-deep hover:underline">Start a crawl</Link> to find more.
              </div>
            )}
            {result.items.length < result.total && (
              <div className="mt-10 flex justify-center">
                <Button variant="ghost" onClick={loadMore}>
                  {more && <Loader2 className="h-4 w-4 animate-spin" />}Show more
                </Button>
              </div>
            )}
          </div>
        </section>
    </Page>
  );
}
