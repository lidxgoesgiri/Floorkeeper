import { useEffect, useRef } from 'react';

/** Brings the markup of a section to life. What `start` begins has to end with the signal. */
export function useScene<T extends HTMLElement>(start: (root: HTMLElement, signal: AbortSignal) => void) {
  const root = useRef<T>(null);
  useEffect(() => {
    const life = new AbortController();
    start(root.current!, life.signal);
    return () => life.abort();
  }, [start]);
  return root;
}
