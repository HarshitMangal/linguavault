// Shared UI building blocks for Shabdkosh.
import { animate, motion, useInView, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { forwardRef, useEffect, useRef } from 'react';
import { SOURCES, formatNumber } from '../api.js';

export const EASE = [0.22, 1, 0.36, 1];

/** Number that counts up when it scrolls into view, and animates again when it changes. */
export function Counter({ value = 0, className = '', format = formatNumber }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(Math.round(v)));
  useEffect(() => {
    if (!inView) return;
    const controls = animate(mv, value, { duration: 1.4, ease: [0.16, 1, 0.3, 1] });
    return controls.stop;
  }, [inView, value, mv]);
  return <motion.span ref={ref} className={`num ${className}`}>{text}</motion.span>;
}

/** Fade-and-rise when scrolled into view. */
export function Reveal({ children, delay = 0, y = 24, className = '', as = 'div' }) {
  const M = motion[as];
  return (
    <M className={className} initial={{ opacity: 0, y, filter: 'blur(8px)' }} whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.9, delay, ease: EASE }}>
      {children}
    </M>
  );
}

/** Card that tilts toward the cursor and shows a spotlight under it. */
export const TiltCard = forwardRef(function TiltCard({ children, className = '', max = 6, ...props }, outerRef) {
  const rx = useSpring(0, { stiffness: 200, damping: 20 });
  const ry = useSpring(0, { stiffness: 200, damping: 20 });
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    ry.set((px - 0.5) * max * 2);
    rx.set(-(py - 0.5) * max * 2);
    e.currentTarget.style.setProperty('--x', `${px * 100}%`);
    e.currentTarget.style.setProperty('--y', `${py * 100}%`);
  };
  const reset = () => { rx.set(0); ry.set(0); };
  return (
    <motion.div ref={outerRef} onMouseMove={onMove} onMouseLeave={reset}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      className={`spotlight ${className}`} {...props}>
      {children}
    </motion.div>
  );
});

export function SourceTag({ source, className = '' }) {
  const s = SOURCES[source] || { label: source, color: 'var(--color-faint)' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-muted ${className}`}>
      <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

const STATUS = {
  analyzed: ['Analysed', 'bg-peacock-soft text-peacock'],
  queued: ['In queue', 'bg-haldi-soft text-[#9a6200]'],
  analyzing: ['Analysing', 'bg-haldi-soft text-[#9a6200]'],
  metadata: ['Metadata', 'bg-raised text-muted'],
  discovered: ['Discovered', 'bg-raised text-muted'],
  failed: ['Failed', 'bg-kumkum-soft text-kumkum'],
};

export function StatusPill({ status }) {
  const [label, cls] = STATUS[status] || [status, 'bg-raised text-muted'];
  const busy = status === 'queued' || status === 'analyzing';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>
      {busy && <motion.span className="h-1.5 w-1.5 rounded-full bg-haldi"
        animate={{ scale: [1, 1.6, 1], opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.1 }} />}
      {label}
    </span>
  );
}

export function LanguageChips({ languages = [], max = 3 }) {
  if (!languages.length) return <span className="text-xs text-faint">Language not stated</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {languages.slice(0, max).map((l) => (
        <span key={l.code} className="rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] text-ink-soft">{l.name}</span>
      ))}
      {languages.length > max && <span className="px-1 text-[11px] text-faint">+{languages.length - max}</span>}
    </div>
  );
}

/** Horizontal bars that grow in one after another. */
export function Bars({ data, color = 'var(--color-saffron)', format = (v) => formatNumber(v), labelWidth = 'w-28' }) {
  const max = Math.max(...data.map(([, v]) => v), 1);
  return (
    <div className="space-y-2">
      {data.map(([label, value], i) => (
        <div key={label} className="group flex items-center gap-3 text-sm">
          <span className={`${labelWidth} shrink-0 truncate text-right text-ink-soft`} title={label}>{label}</span>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-raised">
            <motion.div className="h-full rounded-full transition-[filter] group-hover:brightness-110" style={{ background: color }}
              initial={{ width: 0 }} whileInView={{ width: `${(value / max) * 100}%` }} viewport={{ once: true }}
              transition={{ delay: i * 0.04, duration: 0.9, ease: EASE }} />
          </div>
          <span className="num w-14 shrink-0 text-xs text-muted">{format(value)}</span>
        </div>
      ))}
    </div>
  );
}

/** Tiny column chart (word-length distribution) used on cards. */
export function Spark({ data = [], className = 'h-9', color = 'bg-saffron' }) {
  const max = Math.max(...data.map(([, v]) => v), 1);
  return (
    <div className={`flex items-end gap-[3px] ${className}`}>
      {data.slice(0, 12).map(([k, v], i) => (
        <motion.span key={k} className={`w-1.5 rounded-full ${color}`}
          initial={{ height: 0, opacity: 0 }} whileInView={{ height: `${Math.max((v / max) * 100, 8)}%`, opacity: 0.25 + 0.75 * (v / max) }}
          viewport={{ once: true }} transition={{ delay: 0.15 + i * 0.035, duration: 0.6, ease: EASE }} />
      ))}
    </div>
  );
}

export const Button = forwardRef(function Button({ as: As = 'button', variant = 'primary', className = '', children, ...props }, ref) {
  const styles = {
    primary: 'bg-indigo text-canvas hover:bg-ink shadow-[0_8px_20px_-10px_rgba(37,38,94,.7)]',
    accent: 'bg-saffron text-white hover:bg-saffron-deep shadow-[0_10px_24px_-12px_rgba(234,106,18,.9)]',
    ghost: 'border border-line-strong bg-surface/80 text-ink hover:border-ink-soft',
    danger: 'border border-kumkum/40 bg-surface text-kumkum hover:bg-kumkum-soft',
  }[variant];
  return (
    <As ref={ref} className={`group inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[15px] font-medium transition-all duration-200 active:scale-[.97] disabled:pointer-events-none disabled:opacity-50 ${styles} ${className}`}
      {...props}>
      {children}
    </As>
  );
});

export function Section({ title, kicker, aside, children, className = '' }) {
  return (
    <section className={`mt-20 ${className}`}>
      <Reveal className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          {kicker && <div className="mb-2 text-sm font-medium tracking-wide text-saffron">{kicker}</div>}
          <h2 className="display text-4xl sm:text-5xl">{title}</h2>
        </div>
        {aside}
      </Reveal>
      {children}
    </section>
  );
}

export function Panel({ className = '', children }) {
  return <div className={`rounded-xl border border-line bg-surface ${className}`}>{children}</div>;
}

// ---------------------------------------------------------------- ornate hover card
// Plain at rest. On hover a thin inner frame appears, like the border of an Indian
// invitation card or manuscript page: curled flourishes draw into its corners and a
// small lotus sits in a break at the top. A faint jaali lattice fades in behind.

const draw = (delay) => ({
  rest: { pathLength: 0, opacity: 0 },
  hover: { pathLength: 1, opacity: 1, transition: { duration: 0.6, delay, ease: 'easeInOut' } },
});

function Flourish({ className }) {
  return (
    <svg viewBox="0 0 22 22" className={`pointer-events-none absolute h-[22px] w-[22px] text-saffron ${className}`} aria-hidden
      fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
      <motion.path d="M1 16 C1 7 7 1 16 1" variants={draw(0.15)} />
      <motion.path d="M5 13 C5 8 8 5 13 5 C13 8 11 9 9 9" variants={draw(0.3)} />
      <motion.circle cx="16.5" cy="1" r="1.2" fill="currentColor" stroke="none" variants={{ rest: { scale: 0 }, hover: { scale: 1, transition: { delay: 0.5 } } }} />
      <motion.circle cx="1" cy="16.5" r="1.2" fill="currentColor" stroke="none" variants={{ rest: { scale: 0 }, hover: { scale: 1, transition: { delay: 0.5 } } }} />
    </svg>
  );
}

export function OrnateCard({ children, className = '' }) {
  return (
    <motion.div initial="rest" animate="rest" whileHover="hover"
      variants={{ rest: { y: 0 }, hover: { y: -4 } }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      className={`group relative isolate h-full rounded-2xl bg-surface ring-1 ring-line transition-shadow duration-300 hover:shadow-[0_22px_44px_-28px_rgba(184,74,5,.5)] ${className}`}>
      <motion.div className="jaali pointer-events-none absolute inset-0 -z-10 rounded-2xl"
        variants={{ rest: { opacity: 0 }, hover: { opacity: 0.45 } }} transition={{ duration: 0.4 }}
        style={{ maskImage: 'radial-gradient(ellipse at 50% 0%, #000, transparent 70%)' }} />
      {/* inner frame */}
      <motion.div className="pointer-events-none absolute inset-[7px] -z-10 rounded-[11px] border border-saffron/35"
        variants={{ rest: { opacity: 0, scale: 1.02 }, hover: { opacity: 1, scale: 1 } }} transition={{ duration: 0.35 }}>
        <Flourish className="-left-px -top-px" />
        <Flourish className="-right-px -top-px rotate-90" />
        <Flourish className="-bottom-px -right-px rotate-180" />
        <Flourish className="-bottom-px -left-px -rotate-90" />
        {/* lotus breaking the top line */}
        <span className="absolute -top-[7px] left-1/2 -translate-x-1/2 bg-surface px-1.5">
          <svg viewBox="0 0 24 12" className="h-3 w-6 text-saffron" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden>
            <motion.path d="M12 1 C14.5 4 14.5 7.5 12 11 C9.5 7.5 9.5 4 12 1Z" variants={draw(0.1)} />
            <motion.path d="M12 11 C8 10.5 5 8 4.5 4.5 C8 5 10.5 7.5 12 11Z" variants={draw(0.2)} />
            <motion.path d="M12 11 C16 10.5 19 8 19.5 4.5 C16 5 13.5 7.5 12 11Z" variants={draw(0.2)} />
          </svg>
        </span>
      </motion.div>
      {children}
    </motion.div>
  );
}
