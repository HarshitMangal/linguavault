import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Page } from '../App.jsx';
import { api, SOURCES, formatNumber, useServer } from '../api.js';
import { useThrottledRefresh } from '../events.jsx';
import Sun, { Chakra } from '../components/Sun.jsx';
import Ornament from '../components/Ornament.jsx';
import { Button, Counter, EASE, OrnateCard, Reveal, SourceTag, TiltCard } from '../components/ui.jsx';

// Every section opens the same way: a small saffron label, then a large light headline.
function SectionHead({ label, title, children, center = false }) {
  return (
    <Reveal className={`mb-10 ${center ? 'text-center' : ''}`}>
      <div className="text-[15px] font-medium text-saffron-deep">{label}</div>
      <h2 className={`display mt-2 text-4xl leading-[1.1] sm:text-5xl ${center ? 'mx-auto' : ''} max-w-3xl`}>{title}</h2>
      {children && <p className={`mt-4 max-w-2xl text-lg text-ink-soft ${center ? 'mx-auto' : ''}`}>{children}</p>}
    </Reveal>
  );
}

// ---------------------------------------------------------------- hero

// "language" in the scripts the crawler looks for; cycles under the headline
const WORD = [
  ['भाषा', 'Hindi'], ['மொழி', 'Tamil'], ['ভাষা', 'Bengali'], ['భాష', 'Telugu'], ['ಭಾಷೆ', 'Kannada'],
  ['ഭാഷ', 'Malayalam'], ['ભાષા', 'Gujarati'], ['ਭਾਸ਼ਾ', 'Punjabi'], ['ଭାଷା', 'Odia'], ['language', 'English'],
];

function ScriptCycle() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % WORD.length), 2400);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="relative mt-1 flex h-[1.45em] items-center justify-center overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={i} className="block leading-none text-saffron-deep" title={WORD[i][1]}
          initial={{ y: '80%', opacity: 0, filter: 'blur(6px)' }} animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
          exit={{ y: '-80%', opacity: 0, filter: 'blur(6px)' }} transition={{ duration: 0.5, ease: EASE }}>
          {WORD[i][0]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Hero({ summary }) {
  const rise = (d) => ({
    initial: { opacity: 0, y: 24, filter: 'blur(10px)' }, animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { duration: 1, delay: d, ease: EASE },
  });
  return (
    <section className="relative flex flex-col items-center pt-16 text-center sm:pt-24">
      <motion.div {...rise(0.1)}><Ornament className="text-saffron-deep" width={150} /></motion.div>
      <motion.p {...rise(0.2)} className="mt-6 text-base font-medium text-ink">
        <span className="hindi text-xl">शब्दकोश</span> <span className="text-saffron-deep">·</span> a dataset library for linguistic research
      </motion.p>
      <motion.h1 {...rise(0.3)} className="display mt-5 max-w-4xl text-5xl leading-[1.05] sm:text-7xl">
        Find data for every<ScriptCycle />
      </motion.h1>
      <motion.p {...rise(0.45)} className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
        A scheduled crawler searches Hugging Face, Zenodo, GitHub and the open web for corpora, treebanks and word lists, then measures each one.
      </motion.p>
      <motion.div {...rise(0.6)} className="mt-9 flex flex-wrap justify-center gap-3">
        <Button as={Link} to="/library" variant="primary" className="!px-6 !py-3">
          Explore {summary ? formatNumber(summary.datasets) : ''} datasets
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Button>
        <Button as={Link} to="/crawler" variant="ghost" className="!px-6 !py-3">See the crawler</Button>
      </motion.div>
    </section>
  );
}

// ---------------------------------------------------------------- numbers (bento)

function Bento({ summary, languages }) {
  const sources = Object.entries(summary?.bySource || {}).sort((a, b) => b[1] - a[1]);
  const total = sources.reduce((s, [, n]) => s + n, 0) || 1;
  return (
    <section className="mt-24 grid gap-4 md:grid-cols-12">
      <Reveal className="md:col-span-7">
        <TiltCard max={3} className="h-full rounded-3xl bg-surface p-8 ring-1 ring-line">
          <div className="text-muted">Datasets in the library</div>
          <Counter value={summary?.datasets || 0} className="display mt-2 block text-7xl" />
          <div className="mt-8 flex h-2 gap-1">
            {sources.map(([s, n], i) => (
              <motion.div key={s} className="rounded-full" style={{ background: SOURCES[s]?.color }} title={`${SOURCES[s]?.label}: ${n}`}
                initial={{ width: 0 }} whileInView={{ width: `${(n / total) * 100}%` }} viewport={{ once: true }}
                transition={{ delay: 0.2 + i * 0.12, duration: 1, ease: EASE }} />
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
            {sources.map(([s, n]) => <span key={s} className="flex items-center gap-1.5"><SourceTag source={s} /><span className="num text-sm text-ink-soft">{n}</span></span>)}
          </div>
        </TiltCard>
      </Reveal>

      <Reveal delay={0.08} className="md:col-span-5">
        <TiltCard className="relative h-full overflow-hidden rounded-3xl bg-[linear-gradient(160deg,#ffb547,#ea6a12_70%)] p-8 text-white">
          <div className="absolute -bottom-24 -right-24 text-white/25"><div className="spin-slow"><Chakra size={300} /></div></div>
          <div className="relative text-white/85">Tokens measured in samples</div>
          <Counter value={summary?.tokens || 0} className="display relative mt-2 block text-6xl" />
          <div className="relative mt-8 text-white/85">from <span className="num text-white">{summary?.analyzed || 0}</span> analysed datasets</div>
        </TiltCard>
      </Reveal>

      <Reveal delay={0.05} className="md:col-span-12">
        <div className="rounded-3xl bg-surface p-8 ring-1 ring-line">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-muted">Languages covered</div>
            <div className="flex items-baseline gap-2"><Counter value={summary?.languages || 0} className="display text-4xl text-saffron-deep" /><span className="text-muted">so far</span></div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {languages.slice(0, 28).map((l, i) => (
              <motion.div key={l.code} initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                transition={{ delay: i * 0.02, duration: 0.5, ease: EASE }}>
                <Link to={`/library?language=${l.code}`}
                  className="flex items-center gap-1.5 rounded-full bg-canvas px-3.5 py-1.5 text-[15px] ring-1 ring-line transition-colors hover:bg-saffron-soft hover:text-saffron-deep hover:ring-saffron/30">
                  {l.name}<span className="num text-xs text-faint">{l.count}</span>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

// ---------------------------------------------------------------- browse by script

const SCRIPT_TILES = [
  ['hi', 'हिन्दी', 'Hindi'], ['bn', 'বাংলা', 'Bengali'], ['ta', 'தமிழ்', 'Tamil'], ['te', 'తెలుగు', 'Telugu'],
  ['mr', 'मराठी', 'Marathi'], ['gu', 'ગુજરાતી', 'Gujarati'], ['kn', 'ಕನ್ನಡ', 'Kannada'], ['ml', 'മലയാളം', 'Malayalam'],
  ['pa', 'ਪੰਜਾਬੀ', 'Punjabi'], ['or', 'ଓଡ଼ିଆ', 'Odia'], ['ur', 'اردو', 'Urdu'], ['sa', 'संस्कृतम्', 'Sanskrit'],
];

function Scripts({ languages }) {
  const counts = Object.fromEntries(languages.map((l) => [l.code, l.count]));
  return (
    <section className="mt-32">
      <SectionHead label="Browse by language" title="Twelve Indian languages, each in its own script.">
        Pick one to see every dataset the crawler has tagged with it.
      </SectionHead>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {SCRIPT_TILES.map(([code, native, name], i) => (
          <Reveal key={code} delay={(i % 4) * 0.05}>
            <Link to={`/library?language=${code}`} className="block h-full">
              <OrnateCard className="px-6 pb-5 pt-6">
                <div className="text-4xl leading-[1.35] text-ink transition-colors duration-300 group-hover:text-saffron-deep">{native}</div>
                <div className="mt-3 flex items-baseline justify-between text-[15px]">
                  <span className="text-ink-soft">{name}</span>
                  <span className="num text-sm text-muted">{counts[code] ? `${counts[code]} sets` : 'none yet'}</span>
                </div>
              </OrnateCard>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- how it works

const STEPS = [
  ['Scheduler', 'BullMQ adds a crawl job every few hours, like Celery beat.'],
  ['Crawler', 'A worker searches one source and saves what it finds.'],
  ['Analyser', 'Another job downloads a sample and counts its words.'],
  ['You', 'The page hears about each step live, over server-sent events.'],
];

function HowItWorks() {
  return (
    <section className="mt-32">
      <SectionHead label="How it works" title="Works through the night, like a good chowkidar." />
      <div className="relative grid gap-8 sm:grid-cols-4">
        <motion.div className="absolute left-0 right-0 top-[7px] hidden h-px origin-left bg-saffron/40 sm:block"
          initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.4, ease: EASE }} />
        {STEPS.map(([name, text], i) => (
          <Reveal key={name} delay={0.2 + i * 0.15} className="relative">
            <span className="block h-[15px] w-[15px] rounded-full border-2 border-saffron bg-canvas" />
            <div className="mt-5 text-lg font-medium">{name}</div>
            <p className="mt-1 text-ink-soft">{text}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export default function Explore() {
  const [summary, setSummary] = useState(null);
  const [languages, setLanguages] = useState([]);
  const serverState = useServer();   // reload when the server wakes up
  const loadMeta = useCallback(() => {
    api.summary().then(setSummary);
    api.languages().then(setLanguages);
  }, []);
  useEffect(() => { loadMeta(); }, [loadMeta, serverState]);
  useThrottledRefresh(loadMeta, 2500, (e) => e.type === 'completed' || e.type === 'progress');

  return (
    <>
      <Sun />
      <Page className="!pt-16">
        <Hero summary={summary} />
        <Bento summary={summary} languages={languages} />
        <Scripts languages={languages} />
        <HowItWorks />

        <Reveal className="relative mt-32 overflow-hidden rounded-3xl bg-indigo px-8 py-14 text-center text-white sm:py-20">
          <div aria-hidden className="absolute -bottom-40 left-1/2 h-80 w-[640px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,181,71,.55),transparent)]" />
          <div className="relative">
            <Ornament className="mx-auto text-sun" width={140} />
            <h2 className="display mx-auto mt-6 max-w-2xl text-4xl leading-tight sm:text-5xl">Open the library and start reading the data.</h2>
            <Button as={Link} to="/library" variant="accent" className="mt-8 !px-6 !py-3">
              Browse {summary ? formatNumber(summary.datasets) : ''} datasets <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Button>
          </div>
        </Reveal>
      </Page>
    </>
  );
}
