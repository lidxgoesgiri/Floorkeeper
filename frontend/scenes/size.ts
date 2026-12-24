import type { View } from '@/drawing/plot';

/** Tells how large a drawing is, now and whenever that changes. The stylesheet shows the element `tall` where the tall cut of the letters fits. */
export function sized(plot: HTMLElement, draw: (view: View) => void, signal: AbortSignal, tall?: Element) {
  const tell = () => draw({ w: plot.clientWidth, h: plot.clientHeight, tall: tall != null && getComputedStyle(tall).display !== 'none' });
  const size = new ResizeObserver(tell);
  size.observe(plot);
  signal.addEventListener('abort', () => size.disconnect());
  tell();
}
