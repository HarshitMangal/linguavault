// The big शब्दकोश wordmark in the footer.
// Rendered as ONE string so the conjuncts and the shirorekha (top line) stay joined,
// then revealed left to right with a soft wipe, the way a pen would write it.
//
// The scroll trigger sits on the outer box, which is never clipped. If the trigger sat on the
// wiped box itself, the browser would see a fully clipped element and never call it "in view".
import { motion } from 'framer-motion';
import { EASE } from './ui.jsx';

export default function Wordmark({ delay = 0.2 }) {
  const wipe = {
    hidden: { clipPath: 'inset(0 100% 0 0)', opacity: 0.2 },
    show: { clipPath: 'inset(0 0% 0 0)', opacity: 1, transition: { duration: 1.6, delay, ease: EASE } },
  };
  const gloss = {
    hidden: { opacity: 0, y: 8 },
    show: { opacity: 1, y: 0, transition: { duration: 0.8, delay: delay + 1.2, ease: EASE } },
  };

  return (
    <motion.div className="flex flex-col items-center" initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }}>
      <motion.div variants={wipe} aria-label="Shabdkosh" className="select-none px-4 pb-2 pt-4">
        {/* gradient text, kept free of filters so mobile browsers draw it */}
        <span className="wordmark wordmark-fill block text-[64px] leading-[1.15] sm:text-[128px]">शब्दकोश</span>
      </motion.div>
      <motion.p variants={gloss} className="mt-1 flex items-center gap-3 text-[15px] text-ink-soft">
        <span><i className="text-saffron-deep">shabd</i> word</span>
        <span className="h-1 w-1 rotate-45 bg-saffron" />
        <span><i className="text-saffron-deep">kosh</i> treasury</span>
      </motion.p>
    </motion.div>
  );
}
