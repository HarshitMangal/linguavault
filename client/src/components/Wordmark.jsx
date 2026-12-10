// The big शब्दकोश wordmark in the footer.
// Rendered as ONE string so the conjuncts and the shirorekha (top line) stay joined,
// then revealed left to right with a soft wipe, the way a pen would write it.
import { motion } from 'framer-motion';
import { EASE } from './ui.jsx';

export default function Wordmark({ delay = 0.2 }) {
  return (
    <div className="flex flex-col items-center">
      {/* The wipe runs on a wrapper and the gradient text sits inside it. A blur filter on the
          gradient (background-clip: text) itself can leave it invisible in mobile Chrome. */}
      <motion.div
        aria-label="Shabdkosh"
        className="select-none px-4 pb-2 pt-4"
        initial={{ clipPath: 'inset(0 100% 0 0)', opacity: 0.2 }}
        whileInView={{ clipPath: 'inset(0 0% 0 0)', opacity: 1 }} viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 1.6, delay, ease: EASE }}
      >
        <span className="wordmark wordmark-fill block text-[64px] leading-[1.15] sm:text-[128px]">शब्दकोश</span>
      </motion.div>
      <motion.p
        className="mt-1 flex items-center gap-3 text-[15px] text-ink-soft"
        initial={{ opacity: 0, y: 8, filter: 'blur(6px)' }}
        whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }} viewport={{ once: true }}
        transition={{ duration: 0.8, delay: delay + 1.2, ease: EASE }}
      >
        <span><i className="text-saffron-deep">shabd</i> word</span>
        <span className="h-1 w-1 rotate-45 bg-saffron" />
        <span><i className="text-saffron-deep">kosh</i> treasury</span>
      </motion.p>
    </div>
  );
}
