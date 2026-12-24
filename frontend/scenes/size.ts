import type { View } from '@/drawing/plot';

/**
 * Tells how large a drawing is, now and whenever that changes. The stylesheet shows the element `tall` where the tall cut of the letters fits.
 * Texts are as large as the visitor has set them, and a drawing with larger texts has as little room as a smaller one.
 */
export function sized(plot: HTMLElement, draw: (view: View) => void, signal: AbortSignal, tall?: Element) {
  const tell = () => {
    const unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    draw({ w: plot.clientWidth / unit, h: plot.clientHeight / unit, tall: tall != null && getComputedStyle(tall).display !== 'none' });
  };
  const size = new ResizeObserver(tell);
  size.observe(plot);
  matchMedia('print').addEventListener('change', tell, { signal }); // the paper has its own size
  signal.addEventListener('abort', () => size.disconnect());
  tell();
}
