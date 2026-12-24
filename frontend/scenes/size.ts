import type { View } from '@/drawing/plot';

/** Tells how large a drawing is, now and whenever that changes. The stylesheet shows `tall` where the tall cut of the letters fits. */
export function sized(plot: HTMLElement, tall: Element, draw: (view: View) => void, signal: AbortSignal) {
  const tell = () => draw({ w: plot.clientWidth, h: plot.clientHeight, tall: getComputedStyle(tall).display !== 'none' });
  const size = new ResizeObserver(tell);
  size.observe(plot);
  signal.addEventListener('abort', () => size.disconnect());
  tell();
}
