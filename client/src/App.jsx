import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation, Link } from 'react-router-dom';
import Explore from './pages/Explore.jsx';
import DatasetPage from './pages/Dataset.jsx';
import Crawler from './pages/Crawler.jsx';
import Upload from './pages/Upload.jsx';
import Library from './pages/Library.jsx';
import Curtain, { CURTAIN_SECONDS } from './components/Curtain.jsx';
import { useEvents } from './events.jsx';
import { EASE } from './components/ui.jsx';
import Ornament from './components/Ornament.jsx';
import Wordmark from './components/Wordmark.jsx';
import WakeBanner from './components/WakeBanner.jsx';
import { useServer } from './api.js';

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Shabdkosh home">
      <motion.span whileHover={{ rotate: 90 }} transition={{ type: 'spring', stiffness: 200, damping: 14 }}
        className="relative grid h-8 w-8 place-items-center rounded-full bg-[radial-gradient(circle_at_50%_70%,#ffb547,#ea6a12_70%)]">
        <span className="absolute inset-[3px] rounded-full border border-dashed border-white/60" />
        <span className="h-1.5 w-1.5 rounded-full bg-white" />
      </motion.span>
      <span className="text-xl font-medium tracking-tight">shabdkosh</span>
    </Link>
  );
}

const LINKS = [['/', 'Home'], ['/library', 'Library'], ['/crawler', 'Crawler'], ['/upload', 'Add data']];

// which nav item is lit: a dataset page belongs to the library
const isActive = (to, path) => (to === '/' ? path === '/' : path.startsWith(to) || (to === '/library' && path.startsWith('/dataset')));

/** The page links in a pill; the active one gets a sliding indigo background. */
function NavLinks({ pill, className = '' }) {
  const { pathname } = useLocation();
  return (
    <div className={`flex items-center rounded-full bg-surface/90 p-1 ring-1 ring-line backdrop-blur ${className}`}>
      {LINKS.map(([to, label]) => (
        <Link key={to} to={to}
          className={`relative whitespace-nowrap rounded-full px-4 py-1.5 text-[15px] transition-colors max-sm:px-3.5 max-sm:py-2 ${isActive(to, pathname) ? 'text-white' : 'text-ink-soft hover:text-ink'}`}>
          {isActive(to, pathname) && <motion.span layoutId={pill} className="absolute inset-0 rounded-full bg-indigo"
            transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
          <span className="relative">{label}</span>
        </Link>
      ))}
    </div>
  );
}

function Nav() {
  const { feed, connected } = useEvents();
  const server = useServer();
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, 'change', (v) => setScrolled(v > 24));
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const busy = feed[0] && now - feed[0].at < 4000;

  return (
    <>
    <header className={`fixed inset-x-0 top-0 z-40 transition-[background,box-shadow] duration-300 ${scrolled ? 'bg-canvas/80 shadow-[0_1px_0_var(--color-line)] backdrop-blur-lg' : ''}`}>
      <nav className="mx-auto grid h-[68px] max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-4 max-sm:flex max-sm:justify-between sm:px-6">
        <Logo />
        <NavLinks pill="nav-pill" className="max-sm:hidden" />
        <Link to="/crawler" title={server === 'waking' ? 'The free server is starting' : connected ? 'Connected to the crawler' : 'Not connected'}
          className="flex items-center gap-2 justify-self-end text-sm text-ink-soft hover:text-ink max-sm:text-xs">
          <span className="relative flex h-2 w-2">
            {(busy || connected || server === 'waking') && <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${server === 'waking' ? 'animate-ping bg-haldi' : 'bg-saffron'} ${busy ? 'animate-ping' : ''}`} />}
            <span className={`relative inline-flex h-2 w-2 rounded-full ${server === 'waking' ? 'bg-haldi' : connected ? 'bg-saffron' : 'bg-line-strong'}`} />
          </span>
          {server === 'waking' ? 'Waking server…' : busy ? 'Crawler working' : connected ? 'Crawler live' : server === 'live' ? 'Connecting…' : 'Crawler offline'}
        </Link>
      </nav>
    </header>
    <NavLinks pill="nav-pill-mobile"
      className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 shadow-[0_10px_30px_-10px_rgba(37,38,94,.35)] sm:hidden" />
    </>
  );
}

export function Page({ children, className = '' }) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.8, delay: 0.35, ease: EASE } }}
      exit={{ opacity: 0, transition: { duration: CURTAIN_SECONDS * 0.3, ease: 'easeIn' } }}
      className={`relative mx-auto max-w-6xl px-4 pb-28 pt-28 sm:px-6 ${className}`}
    >
      {children}
    </motion.main>
  );
}

function Footer() {
  return (
    <footer className="relative mt-10 overflow-hidden border-t border-line max-sm:pb-20">
      <div className="jaali absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,transparent,#000)]" />
      <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-col items-center text-center">
          <Ornament />
          <div className="mt-4"><Wordmark delay={0.1} /></div>
          <p className="mt-4 max-w-md text-muted">
            A store of words. A dataset library for linguistic development research, built as a minor project in India.
          </p>
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-line-strong/60 pt-6 text-sm text-muted sm:flex-row sm:justify-between">
          <span>Node.js · BullMQ · Redis · SQLite · React</span>
          <span>Made with चाय, regex and a lot of Unicode.</span>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  const location = useLocation();
  const first = useRef(true);
  useEffect(() => {
    const t = setTimeout(() => { first.current = false; }, 50);
    return () => clearTimeout(t);
  }, [location.pathname]);
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <Nav />
      <WakeBanner />
      {/* sunrise curtain on every page change (not on the first load) */}
      <AnimatePresence>{!first.current && <Curtain key={location.pathname} />}</AnimatePresence>
      <div className="flex-1">
        {/* jump to the top only once the old page is gone, i.e. while the curtain covers the screen */}
        <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo({ top: 0 })}>
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<Explore />} />
            <Route path="/library" element={<Library />} />
            <Route path="/dataset/:id" element={<DatasetPage />} />
            <Route path="/crawler" element={<Crawler />} />
            <Route path="/upload" element={<Upload />} />
            <Route path="*" element={<Page><p className="py-24 text-center text-muted">Page not found.</p></Page>} />
          </Routes>
        </AnimatePresence>
      </div>
      <Footer />
    </div>
  );
}
