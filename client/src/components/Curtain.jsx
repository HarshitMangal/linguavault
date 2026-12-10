// Page transition: a sunrise-coloured curtain with a little film grain rises over the old
// page, a chakra turns slowly in the middle, then the curtain lifts away to show the new page.
import { motion } from 'framer-motion';
import { Chakra } from './Sun.jsx';

export const CURTAIN_SECONDS = 2;
const TIMES = [0, 0.3, 0.68, 1];   // rise, hold, lift

export default function Curtain() {
  return (
    <motion.div aria-hidden className="curtain pointer-events-none fixed inset-0 z-[60] grid place-items-center overflow-hidden"
      initial={{ y: '100%' }} animate={{ y: ['100%', '0%', '0%', '-100%'] }}
      transition={{ duration: CURTAIN_SECONDS, times: TIMES, ease: [0.76, 0, 0.24, 1] }}>
      <div className="curtain-grain" />
      <motion.div className="relative grid place-items-center text-saffron-deep"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.8, 1, 1, 0.94], rotate: [-30, 0, 45, 60] }}
        transition={{ duration: CURTAIN_SECONDS, times: TIMES, ease: 'easeInOut' }}>
        <span className="absolute h-40 w-40 rounded-full bg-white/40 blur-2xl" />
        <span className="relative"><Chakra size={96} /></span>
      </motion.div>
    </motion.div>
  );
}
