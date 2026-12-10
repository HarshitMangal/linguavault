// A small lotus with curling tendrils, drawn line by line when it scrolls into view.
import { motion } from 'framer-motion';

const draw = (delay) => ({
  initial: { pathLength: 0, opacity: 0 },
  whileInView: { pathLength: 1, opacity: 1 },
  viewport: { once: true },
  transition: { duration: 1.4, delay, ease: 'easeInOut' },
});

const SIDE = [
  'M64 18 C54 18 50 10 42 11 C35 12 35 21 41 20 C45 19 44 14 41 15',
  'M34 18 H6',
];

export default function Ornament({ className = 'text-saffron', width = 168 }) {
  return (
    <svg viewBox="0 0 160 28" width={width} className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <motion.path d="M80 3 C85 10 85 16 80 23 C75 16 75 10 80 3Z" {...draw(0)} />
      <motion.path d="M80 23 C71 21 65 15 65 8 C72 10 77 15 80 23Z" {...draw(0.15)} />
      <motion.path d="M80 23 C89 21 95 15 95 8 C88 10 83 15 80 23Z" {...draw(0.15)} />
      {SIDE.map((d) => <motion.path key={d} d={d} {...draw(0.4)} />)}
      <g transform="translate(160 0) scale(-1 1)">
        {SIDE.map((d) => <motion.path key={`r${d}`} d={d} {...draw(0.4)} />)}
      </g>
      <motion.circle cx="3" cy="18" r="1.4" fill="currentColor" {...draw(1)} />
      <motion.circle cx="157" cy="18" r="1.4" fill="currentColor" {...draw(1)} />
    </svg>
  );
}
