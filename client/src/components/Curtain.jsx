// Page transition: a sunrise-coloured curtain rises over the old page with a turning
// chakra in the middle, then lifts away to reveal the new page.
import { motion } from 'framer-motion';
import { Chakra } from './Sun.jsx';

export default function Curtain() {
  return (
    <motion.div aria-hidden className="pointer-events-none fixed inset-0 z-[60] grid place-items-center"
      style={{ background: 'linear-gradient(to top, #ffb547 0%, #ffd9a8 35%, #fffaf3 75%)' }}
      initial={{ y: '100%' }} animate={{ y: ['100%', '0%', '0%', '-100%'] }}
      transition={{ duration: 1.15, times: [0, 0.38, 0.6, 1], ease: [0.76, 0, 0.24, 1] }}>
      <motion.div className="text-saffron-deep" initial={{ opacity: 0, scale: 0.6, rotate: -90 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.6, 1, 1, 0.9], rotate: [-90, 0, 60, 120] }}
        transition={{ duration: 1.15, times: [0, 0.38, 0.6, 1] }}>
        <Chakra size={96} />
      </motion.div>
    </motion.div>
  );
}
