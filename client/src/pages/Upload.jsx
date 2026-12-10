import { AnimatePresence, motion } from 'framer-motion';
import { FileUp, FileText } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Page } from '../App.jsx';
import { api, useServer, formatBytes } from '../api.js';
import { Button, EASE } from '../components/ui.jsx';
import { Chakra } from '../components/Sun.jsx';
import Ornament from '../components/Ornament.jsx';

const field = 'w-full rounded-xl bg-surface px-4 py-3 text-[15px] ring-1 ring-line outline-none transition-shadow placeholder:text-faint focus:ring-saffron focus:shadow-[0_0_0_4px_rgba(234,106,18,.1)]';

export default function Upload() {
  const live = useServer() === 'live';
  const navigate = useNavigate();
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState([]);

  useEffect(() => { api.categories().then(setCategories); }, []);

  const pick = (f) => { if (f) { setFile(f); setError(''); } };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return setError('Choose a file first.');
    const form = new FormData(e.currentTarget);
    form.set('file', file);
    setBusy(true);
    try {
      const ds = await api.upload(form);
      navigate(`/dataset/${ds.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Page>
      <div aria-hidden className="pointer-events-none absolute -left-40 -top-48 h-[560px] w-[760px] rounded-full bg-[radial-gradient(closest-side,rgba(255,181,71,.4),rgba(255,250,243,0))]" />
      <section className="relative grid gap-12 pt-6 lg:grid-cols-[1fr_1.2fr]">
        <motion.div initial={{ opacity: 0, y: 20, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.9, ease: EASE }}>
          <p className="text-[15px] text-ink-soft"><span className="hindi text-xl text-ink">योगदान</span> <span className="text-saffron-deep">·</span> contribute</p>
          <h1 className="display mt-3 text-5xl leading-[1.05] sm:text-6xl">Add a dataset</h1>
          <p className="mt-5 text-lg leading-relaxed text-ink-soft">
            Upload your own corpus or word list. It is checked straight away, then the worker analyses it in the
            background just like crawled datasets.
          </p>
          <ul className="mt-8 divide-y divide-line rounded-2xl bg-surface ring-1 ring-line">
            {[['.txt', 'one sentence per line'], ['.csv / .tsv', 'with a header row'], ['.json / .jsonl', 'a list of records'], ['.conllu', 'Universal Dependencies treebanks']].map(([ext, text]) => (
              <li key={ext} className="flex items-baseline justify-between gap-4 px-5 py-3"><span className="num text-saffron-deep">{ext}</span><span className="text-ink-soft">{text}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">UTF-8 text, up to 20 MB.</p>
        </motion.div>

        {!live ? (
          <div className="jaali grid place-items-center self-start rounded-3xl px-8 py-20 text-center ring-1 ring-line">
            <div className="max-w-sm rounded-2xl bg-surface p-7 ring-1 ring-line">
              <div className="flex justify-center text-line-strong"><Chakra size={44} /></div>
              <p className="mt-4 font-medium">Uploads are offline in this demo</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">Adding a dataset needs the server and the analysis worker. Run the project locally to upload your own corpus.</p>
            </div>
          </div>
        ) : (
        <form onSubmit={submit} className="space-y-4">
          <motion.div
            onClick={() => input.current.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
            animate={{ scale: drag ? 1.02 : 1, borderColor: drag ? 'var(--color-saffron)' : 'var(--color-line-strong)' }}
            className={`relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed px-6 py-14 text-center transition-colors ${drag ? 'bg-saffron-soft' : 'bg-surface hover:bg-canvas'}`}>
            <input ref={input} type="file" hidden accept=".txt,.csv,.tsv,.json,.jsonl,.conllu" onChange={(e) => pick(e.target.files[0])} />
            <AnimatePresence mode="wait">
              {file ? (
                <motion.div key="file" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-saffron" />
                  <div className="text-left"><div className="text-ink">{file.name}</div><div className="num text-sm text-muted">{formatBytes(file.size)}</div></div>
                </motion.div>
              ) : (
                <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <motion.div animate={{ y: drag ? -6 : 0 }}><FileUp className="mx-auto h-9 w-9 text-saffron" /></motion.div>
                  <p className="mt-3 text-ink-soft">Drop a file here or click to browse</p>
                  <div className="mt-4 flex justify-center"><Ornament width={110} /></div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <input name="title" required placeholder="Title *" className={field} />
          <textarea name="description" rows={3} placeholder="Description" className={field} />
          <div className="grid gap-4 sm:grid-cols-2">
            <input name="languages" placeholder="Languages, e.g. Hindi, Tamil" className={field} />
            <select name="category" className={field}>{categories.map((c) => <option key={c}>{c}</option>)}</select>
            <input name="license" placeholder="License, e.g. CC-BY-4.0" className={field} />
            <input name="tags" placeholder="Tags, comma separated" className={field} />
          </div>

          <AnimatePresence>
            {error && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
              className="text-sm text-kumkum">{error}</motion.p>}
          </AnimatePresence>
          <Button variant="accent" className="w-full !py-3.5" disabled={busy}>
            {busy ? <><motion.span animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}><Chakra size={18} /></motion.span>Uploading…</> : 'Upload and analyse'}
          </Button>
        </form>
        )}
      </section>
    </Page>
  );
}
