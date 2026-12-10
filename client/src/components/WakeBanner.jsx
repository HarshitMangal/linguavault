// A small floating note that tells visitors what the free server is doing:
// waking up (with a running timer), awake, or not reachable.
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { serverSince, useServer } from '../api.js';
import { Chakra } from './Sun.jsx';
import { EASE } from './ui.jsx';

export default function WakeBanner() {
  const state = useServer();
  const [seconds, setSeconds] = useState(0);
  const [note, setNote] = useState(null);   // 'waking' | 'awake' | 'failed' | null
  const shownWaking = useRef(false);

  useEffect(() => {
    if (state === 'waking') {
      // skip the note when the server answers straight away
      const show = setTimeout(() => { shownWaking.current = true; setNote('waking'); }, 1500);
      const tick = setInterval(() => setSeconds(Math.round((Date.now() - serverSince()) / 1000)), 1000);
      return () => { clearTimeout(show); clearInterval(tick); };
    }
    if (!shownWaking.current) return undefined;
    setNote(state === 'live' ? 'awake' : 'failed');
    const hide = setTimeout(() => setNote(null), state === 'live' ? 4000 : 8000);
    return () => clearTimeout(hide);
  }, [state]);

  return (
    <AnimatePresence>
      {note && (
        <motion.div key={note} role="status"
          initial={{ opacity: 0, y: -12, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -12, filter: 'blur(6px)' }} transition={{ duration: 0.5, ease: EASE }}
          className="fixed left-1/2 top-[78px] z-50 w-[min(92vw,440px)] -translate-x-1/2 rounded-2xl bg-surface/95 p-4 shadow-[0_12px_40px_-12px_rgba(37,38,94,.3)] ring-1 ring-line backdrop-blur">
          <div className="flex items-start gap-3">
            <span className={`mt-0.5 shrink-0 ${note === 'failed' ? 'text-line-strong' : 'text-saffron'}`}>
              <span className={`block ${note === 'waking' ? 'animate-[spin_6s_linear_infinite]' : ''}`}><Chakra size={30} /></span>
            </span>
            <div className="min-w-0">
              {note === 'waking' && (<>
                <p className="font-medium text-ink">Waking the crawler server <span className="num text-sm text-muted">{seconds}s</span></p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">It runs on free hosting and sleeps when nobody visits. Starting takes about a minute; until then you see the saved library.</p>
              </>)}
              {note === 'awake' && (<>
                <p className="font-medium text-ink">The server is awake</p>
                <p className="mt-0.5 text-sm text-ink-soft">Live data from here on. The crawler is running.</p>
              </>)}
              {note === 'failed' && (<>
                <p className="font-medium text-ink">The server did not wake up</p>
                <p className="mt-0.5 text-sm text-ink-soft">Showing the saved library instead. Try again later.</p>
              </>)}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
