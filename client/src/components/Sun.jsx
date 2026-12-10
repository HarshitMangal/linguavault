// The rising sun behind the hero: an orange-to-white glow and a thin 24-spoke chakra
// (a quiet nod to the Ashoka Chakra) turning very slowly.
import { motion, useScroll, useTransform } from 'framer-motion';
import { EASE } from './ui.jsx';

export function Chakra({ size = 560, className = '' }) {
  const r = size / 2;
  const spokes = Array.from({ length: 24 }, (_, i) => (i * 360) / 24);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className} aria-hidden>
      <g fill="none" stroke="currentColor">
        <circle cx={r} cy={r} r={r - 2} strokeWidth="1" />
        <circle cx={r} cy={r} r={r * 0.86} strokeWidth="0.75" strokeDasharray="2 6" />
        <circle cx={r} cy={r} r={r * 0.62} strokeWidth="0.75" />
        <circle cx={r} cy={r} r={r * 0.12} strokeWidth="1" />
        {spokes.map((a) => (
          <line key={a} x1={r} y1={r - r * 0.12} x2={r} y2={r - r * 0.86} strokeWidth="0.75"
            transform={`rotate(${a} ${r} ${r})`} />
        ))}
        {spokes.map((a) => (
          <circle key={`d${a}`} cx={r} cy={r - r * 0.93} r="2" fill="currentColor" stroke="none"
            transform={`rotate(${a + 7.5} ${r} ${r})`} />
        ))}
      </g>
    </svg>
  );
}

const MOTES = Array.from({ length: 18 }, (_, i) => ({
  x: `${20 + ((i * 37) % 60)}%`, y: 140 + ((i * 53) % 220), s: 2 + (i % 4) * 1.6,
  d: 5 + (i % 5), delay: (i * 0.7) % 6,
}));

export default function Sun() {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 700], [0, 160]);
  const fade = useTransform(scrollY, [0, 600], [1, 0.4]);
  return (
    <motion.div aria-hidden style={{ y, opacity: fade }} className="pointer-events-none absolute inset-x-0 top-0 h-[760px] overflow-hidden">
      {/* the glow rises into place on load */}
      <motion.div className="absolute left-1/2 top-[-560px] h-[1000px] w-[1600px] -translate-x-1/2 rounded-full"
        style={{ background: 'radial-gradient(closest-side, #ff9e3d 0%, #ffb35c 30%, rgba(255,190,120,.35) 58%, rgba(255,250,243,0) 100%)' }}
        initial={{ opacity: 0, scale: 0.7, y: 120 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 2, ease: EASE }} />
      <motion.div className="absolute left-1/2 top-[-420px] -translate-x-1/2 text-white/60"
        initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 2.4, delay: 0.3, ease: EASE }}>
        <div className="spin-slow"><Chakra size={640} /></div>
      </motion.div>
      {/* motes of light drifting up through the glow */}
      {MOTES.map((m, i) => (
        <motion.span key={i} className="absolute rounded-full bg-white"
          style={{ left: m.x, top: m.y, width: m.s, height: m.s, filter: `blur(${m.s > 5 ? 2 : 0.5}px)` }}
          animate={{ y: [0, -140], opacity: [0, 0.9, 0] }}
          transition={{ duration: m.d, delay: m.delay, repeat: Infinity, ease: 'easeOut' }} />
      ))}
      <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-b from-transparent to-canvas" />
    </motion.div>
  );
}
