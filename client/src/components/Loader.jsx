// Loading indicator: a saffron chakra turning, with a soft pulse behind it.
import { motion } from 'framer-motion';
import { Chakra } from './Sun.jsx';

export default function ChakraLoader({ label = 'Loading', size = 72, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-4 py-16 ${className}`} role="status">
      <div className="relative grid place-items-center">
        <motion.span className="absolute rounded-full bg-sun/40" style={{ width: size, height: size }}
          animate={{ scale: [0.8, 1.5], opacity: [0.6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }} />
        <motion.div className="text-saffron" animate={{ rotate: 360 }} transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}>
          <Chakra size={size} />
        </motion.div>
      </div>
      {label && <span className="text-sm text-muted">{label}…</span>}
    </div>
  );
}
