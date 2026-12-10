// Live job events from the server (Server-Sent Events), shared through React context.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { API_BASE, useServer } from './api.js';

const EventsContext = createContext({ feed: [], connected: false, subscribe: () => () => {} });

export function EventsProvider({ children }) {
  const [feed, setFeed] = useState([]);
  const [connected, setConnected] = useState(false);
  const listeners = useRef(new Set());

  const serverState = useServer();

  useEffect(() => {
    if (serverState !== 'live') return undefined;   // nothing to listen to until the server is awake
    const source = new EventSource(`${API_BASE}/api/events`);
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.onmessage = (msg) => {
      const event = { ...JSON.parse(msg.data), at: Date.now(), key: `${Date.now()}-${Math.random()}` };
      listeners.current.forEach((fn) => fn(event));
      if (event.type !== 'progress' || event.queue === 'discover') {
        setFeed((f) => [event, ...f].slice(0, 40));
      }
    };
    return () => source.close();
  }, [serverState]);

  const subscribe = (fn) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  };

  return <EventsContext.Provider value={{ feed, connected, subscribe }}>{children}</EventsContext.Provider>;
}

export const useEvents = () => useContext(EventsContext);

/** Call `fn` for every event (fn can change between renders). */
export function useEventListener(fn) {
  const { subscribe } = useEvents();
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => subscribe((e) => ref.current(e)), []); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Re-run `fn` at most once every `ms` while events keep arriving. */
export function useThrottledRefresh(fn, ms = 1500, filter = () => true) {
  const timer = useRef(null);
  useEventListener((e) => {
    if (!filter(e) || timer.current) return;
    timer.current = setTimeout(() => { timer.current = null; fn(); }, ms);
  });
}
