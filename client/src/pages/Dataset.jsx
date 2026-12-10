import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Download, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Page } from '../App.jsx';
import { api, API_BASE, useServer, formatBytes, formatNumber, timeAgo } from '../api.js';
import { useEventListener } from '../events.jsx';
import ChakraLoader from '../components/Loader.jsx';
import { Chakra } from '../components/Sun.jsx';
import { Bars, Button, Counter, EASE, LanguageChips, Reveal, SourceTag, StatusPill } from '../components/ui.jsx';

const SCRIPT_COLORS = ['var(--color-saffron)', 'var(--color-indigo)', 'var(--color-peacock)', 'var(--color-haldi)', 'var(--color-kumkum)', 'var(--color-faint)'];

function Heading({ label, title, aside }) {
  return (
    <Reveal className="mb-6 mt-20 flex flex-wrap items-end justify-between gap-3">
      <div>
        {label && <div className="text-[15px] font-medium text-saffron-deep">{label}</div>}
        <h2 className="display mt-1 text-3xl sm:text-4xl">{title}</h2>
      </div>
      {aside}
    </Reveal>
  );
}

function Histogram({ data }) {
  const max = Math.max(...data.map(([, v]) => v), 1);
  return (
    <div>
      <div className="flex h-44 items-end gap-1.5">
        {data.map(([len, count], i) => (
          <div key={len} className="group relative flex h-full flex-1 flex-col justify-end">
            <motion.div className="rounded-t-md bg-saffron/70 transition-colors group-hover:bg-saffron"
              initial={{ height: 0 }} whileInView={{ height: `${(count / max) * 100}%` }} viewport={{ once: true }}
              transition={{ delay: i * 0.04, duration: 0.7, ease: EASE }} />
            <span className="num pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 rounded-md bg-indigo px-1.5 py-0.5 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">{count}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 border-t border-line pt-2">
        {data.map(([len]) => <span key={len} className="num flex-1 text-center text-[11px] text-muted">{len}{len === 15 ? '+' : ''}</span>)}
      </div>
      <div className="mt-1 text-center text-sm text-muted">letters per word</div>
    </div>
  );
}

function ScriptBar({ scripts }) {
  return (
    <div>
      <div className="flex h-3 gap-1">
        {scripts.map(([name, pct], i) => (
          <motion.div key={name} className="rounded-full" style={{ background: SCRIPT_COLORS[i % SCRIPT_COLORS.length] }}
            initial={{ width: 0 }} whileInView={{ width: `${pct}%` }} viewport={{ once: true }}
            transition={{ delay: i * 0.1, duration: 0.9, ease: EASE }} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
        {scripts.map(([name, pct], i) => (
          <span key={name} className="flex items-center gap-2 text-[15px] text-ink-soft">
            <span className="h-2 w-2 rounded-full" style={{ background: SCRIPT_COLORS[i % SCRIPT_COLORS.length] }} />
            {name} <span className="num text-sm text-muted">{pct}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Concordance({ id }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState(null);
  const run = (e) => { e.preventDefault(); if (q.trim()) api.kwic(id, q).then(setHits); };
  return (
    <div>
      <form onSubmit={run} className="group relative max-w-md">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-faint group-focus-within:text-saffron" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a word and press Enter"
          className="w-full rounded-full bg-surface py-3 pl-11 pr-4 text-[15px] ring-1 ring-line outline-none placeholder:text-faint focus:ring-saffron" />
      </form>
      {hits && (
        <div className="mt-4 overflow-x-auto rounded-2xl bg-surface ring-1 ring-line">
          {hits.length === 0 ? <p className="p-5 text-muted">No occurrences of “{q}” in the sample.</p> : (
            <table className="w-full text-[15px]">
              <tbody>
                {hits.map((h, i) => (
                  <motion.tr key={i} className="border-b border-line last:border-0"
                    initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}>
                    <td className="w-[45%] py-2.5 pl-5 pr-2 text-right text-muted">{h.left}</td>
                    <td className="whitespace-nowrap px-2 py-2.5 font-medium text-saffron-deep">{h.keyword}</td>
                    <td className="py-2.5 pr-5 text-muted">{h.right}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

/** The sample's numbers as a bento: one big saffron tile and three smaller ones. */
function StatsBento({ s }) {
  const tile = 'rounded-3xl bg-surface p-6 ring-1 ring-line';
  const hapaxShare = s.types ? Math.round((s.hapax / s.types) * 100) : 0;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2">
      <Reveal className="relative overflow-hidden rounded-3xl bg-[linear-gradient(150deg,#ffb547,#ea6a12_70%)] p-7 text-white sm:col-span-2 lg:row-span-2">
        <div className="absolute -bottom-24 -right-24 text-white/25"><div className="spin-slow"><Chakra size={300} /></div></div>
        <div className="relative text-white/85">Words measured</div>
        <Counter value={s.tokens} className="display relative mt-2 block text-7xl" />
        <p className="relative mt-3 max-w-xs text-white/90">
          from <b className="font-medium text-white">{formatNumber(s.records)}</b> records and <b className="font-medium text-white">{formatNumber(s.sentences)}</b> sentences,
          about <b className="font-medium text-white">{Math.round(s.avgTokensPerRecord)}</b> words in each record.
        </p>
      </Reveal>

      <Reveal delay={0.08} className={`${tile} sm:col-span-2`}>
        <div className="flex items-baseline justify-between gap-4">
          <div><Counter value={s.types} className="display block text-5xl" /><div className="mt-1 text-sm text-muted">different words (types)</div></div>
          <div className="text-right"><span className="display text-3xl text-saffron-deep">{s.ttr}</span><div className="mt-1 text-sm text-muted">type-token ratio</div></div>
        </div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-canvas ring-1 ring-line">
          <motion.div className="h-full rounded-full bg-[linear-gradient(90deg,#ffb547,#ea6a12)]" initial={{ width: 0 }}
            whileInView={{ width: `${Math.min(100, s.ttr * 100)}%` }} viewport={{ once: true }} transition={{ duration: 1.2, ease: EASE }} />
        </div>
        <p className="mt-2 text-sm text-muted">Higher means a richer vocabulary: fewer words repeat.</p>
      </Reveal>

      <Reveal delay={0.14} className={tile}>
        <Counter value={s.hapax} className="display block text-5xl" />
        <div className="mt-1 text-sm text-muted">hapax legomena</div>
        <p className="mt-4 text-sm text-ink-soft"><span className="num text-ink">{hapaxShare}%</span> of the vocabulary appears only once.</p>
      </Reveal>

      <Reveal delay={0.2} className={`${tile} jaali`}>
        <span className="display block text-5xl">{s.avgWordLength}</span>
        <div className="mt-1 text-sm text-muted">letters per word, on average</div>
        <div className="mt-4 flex gap-1" aria-hidden>
          {Array.from({ length: Math.round(s.avgWordLength) }, (_, i) => <span key={i} className="h-5 w-3 rounded-sm bg-saffron/70" />)}
        </div>
      </Reveal>
    </div>
  );
}


export default function DatasetPage() {
  const live = useServer() === 'live';
  const { id } = useParams();
  const [ds, setDs] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => api.dataset(id).then(setDs).catch((e) => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load, live]);

  // the worker tells us (through SSE) when this dataset's analysis finishes
  useEventListener((e) => {
    if (e.queue === 'analyze' && String(e.jobId).startsWith(`analyze-${id}-`) && ['active', 'completed', 'failed'].includes(e.type)) load();
  });

  if (error) return <Page><p className="py-24 text-center text-muted">{error}</p></Page>;
  if (!ds) return <Page><ChakraLoader label="Opening the dataset" className="py-40" /></Page>;

  const s = ds.stats;
  const busy = ds.status === 'queued' || ds.status === 'analyzing';
  // feature the first real word: skip single letters, numbers and markup leftovers like "frac" or "https"
  const rise = (d) => ({ initial: { opacity: 0, y: 18, filter: 'blur(8px)' }, animate: { opacity: 1, y: 0, filter: 'blur(0px)' }, transition: { duration: 0.8, delay: d, ease: EASE } });

  return (
    <Page>
      {/* sun glow and a slow chakra, centred behind the navigation */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[-300px] h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,181,71,.45),rgba(255,250,243,0))]" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[-190px] -translate-x-1/2 text-saffron/25">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.4, delay: 0.3, ease: EASE }}>
          <div className="spin-slow"><Chakra size={420} /></div>
        </motion.div>
      </div>

      <Link to="/library" className="relative mt-4 inline-flex items-center gap-1.5 text-[15px] text-ink-soft transition-colors hover:text-saffron-deep">
        <ArrowLeft className="h-4 w-4" /> Back to the library
      </Link>

      <header className="relative mt-8">
        <div>
          <motion.div {...rise(0)} className="flex flex-wrap items-center gap-3">
            <SourceTag source={ds.source} className="!text-sm" />
            <StatusPill status={ds.status} />
            <span className="text-sm text-muted">found {timeAgo(ds.discoveredAt)}</span>
          </motion.div>
          <motion.h1 {...rise(0.08)} className="display mt-4 max-w-4xl text-4xl leading-[1.1] sm:text-5xl">{ds.title}</motion.h1>
          {ds.description && (
            <motion.p {...rise(0.16)} className="mt-5 max-w-3xl whitespace-pre-line text-lg leading-relaxed text-ink-soft">
              {ds.description.slice(0, 700)}{ds.description.length > 700 && '…'}
            </motion.p>
          )}
          <motion.dl {...rise(0.24)} className="mt-8 grid max-w-3xl grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            {[['Category', ds.category], ['License', ds.license || 'Not stated'], ['Author', ds.author || 'Unknown'], ['Size', formatBytes(ds.sizeBytes) || 'Unknown']].map(([k, v]) => (
              <div key={k} className="border-l border-line-strong pl-4">
                <dt className="text-sm text-muted">{k}</dt><dd className="mt-0.5 truncate text-ink" title={v}>{v}</dd>
              </div>
            ))}
          </motion.dl>
          <motion.div {...rise(0.3)} className="mt-6"><LanguageChips languages={ds.languages} max={12} /></motion.div>
          {ds.tags.length > 0 && (
            <motion.div {...rise(0.34)} className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
              {ds.tags.slice(0, 14).map((t) => <Link key={t} to={`/library?q=${encodeURIComponent(t)}`} className="text-sm text-muted hover:text-saffron-deep">#{t}</Link>)}
            </motion.div>
          )}
          <motion.div {...rise(0.4)} className="mt-8 flex flex-wrap gap-2">
            {ds.url && <Button as="a" href={ds.url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Open at source</Button>}
            {!live
              ? ds.downloadUrl && <Button as="a" variant="ghost" href={ds.downloadUrl} target="_blank" rel="noreferrer"><Download className="h-4 w-4" />Download</Button>
              : (ds.hasFile || ds.downloadUrl) && <Button as="a" variant="ghost" href={`${API_BASE}/api/datasets/${ds.id}/download`}><Download className="h-4 w-4" />Download</Button>}
            {live && <Button variant="ghost" disabled={busy} onClick={() => api.reanalyze(ds.id).then(load)}><RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />Re-analyse</Button>}
          </motion.div>
        </div>

      </header>

      <AnimatePresence mode="wait">
        {busy && (
          <motion.div key="busy" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="mt-12 flex items-center gap-4 overflow-hidden rounded-2xl bg-haldi-soft px-6 py-5 ring-1 ring-haldi/30">
            <motion.div className="shrink-0 text-saffron" animate={{ rotate: 360 }} transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}><Chakra size={32} /></motion.div>
            <p className="text-ink-soft">The worker is {ds.status === 'queued' ? 'about to download' : 'downloading and measuring'} a sample of this dataset. This page updates by itself.</p>
          </motion.div>
        )}
        {!busy && !s && (
          <motion.div key="meta" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="jaali mt-12 rounded-2xl px-6 py-5 text-ink-soft ring-1 ring-line">
            <span className="rounded-md bg-surface/90 px-1">Only metadata is available for this dataset{ds.statusNote ? `: ${ds.statusNote}` : '.'} Open it at the source to see the data.</span>
          </motion.div>
        )}
      </AnimatePresence>

      {s && (
        <>
          <Heading label="Measured from a sample" title="Linguistic statistics"
            aside={<span className="text-sm text-muted">{formatNumber(s.sampled || s.records)} records · column “{ds.textColumn.length > 28 ? `${ds.textColumn.slice(0, 28)}…` : ds.textColumn}”</span>} />
          <StatsBento s={s} />

          <div className="grid gap-x-10 lg:grid-cols-2">
            <div>
              <Heading title="Most frequent words" />
              <Reveal className="rounded-2xl bg-surface p-6 ring-1 ring-line"><Bars data={s.topWords.slice(0, 15)} color="var(--color-saffron)" /></Reveal>
            </div>
            <div>
              <Heading title="Word lengths" />
              <Reveal className="rounded-2xl bg-surface p-6 ring-1 ring-line"><Histogram data={s.wordLengths} /></Reveal>
              <Heading title="Writing systems" />
              <Reveal className="rounded-2xl bg-surface p-6 ring-1 ring-line"><ScriptBar scripts={s.scripts} /></Reveal>
            </div>
          </div>

          {s.topBigrams?.length > 0 && (
            <>
              <Heading title="Frequent word pairs" />
              <div className="flex flex-wrap gap-2">
                {s.topBigrams.map(([bg, c], i) => (
                  <motion.span key={bg} className="rounded-full bg-surface px-4 py-1.5 text-[15px] ring-1 ring-line"
                    initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.03 }}>
                    {bg} <span className="num ml-1 text-xs text-muted">{c}</span>
                  </motion.span>
                ))}
              </div>
            </>
          )}

          <Heading label="Concordance" title="Keyword in context" />
          <Concordance id={ds.id} />

          {ds.sample?.length > 0 && (
            <>
              <Heading title="Sample records" aside={<span className="text-sm text-muted">first {Math.min(ds.sample.length, 12)}</span>} />
              <div className="overflow-x-auto rounded-2xl bg-surface ring-1 ring-line">
                <table className="w-full text-left text-[15px]">
                  <thead className="text-sm text-muted">
                    <tr className="border-b border-line">{(s.columns || Object.keys(ds.sample[0])).slice(0, 6).map((c) => (
                      <th key={c} className={`px-5 py-3 font-normal ${c === ds.textColumn ? 'text-saffron-deep' : ''}`}>{c}</th>
                    ))}</tr>
                  </thead>
                  <tbody>
                    {ds.sample.slice(0, 12).map((row, i) => (
                      <tr key={i} className="border-b border-line align-top last:border-0">
                        {(s.columns || Object.keys(row)).slice(0, 6).map((c) => (
                          <td key={c} className="max-w-md px-5 py-3 text-ink-soft"><div className="line-clamp-3">{row[c]}</div></td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </Page>
  );
}
