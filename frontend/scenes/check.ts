import { checkAt, figuresAt } from '@/drawing/check';
import { painter } from '@/drawing/picture';
import { clamp, type View } from '@/drawing/plot';
import { scene } from '@/lib/scroll';
import { reader } from './readings';
import { sized } from './size';

export function check(root: HTMLElement, signal: AbortSignal) {
  const texts = Array.from(root.querySelectorAll('li'));
  const paint = painter(root);
  const read = reader(root);
  const less = matchMedia('(prefers-reduced-motion: reduce)');
  /** There is no room for a drawing beside the texts, see check.css. */
  const low = matchMedia('print, (max-height: 33.6875em)');
  const narrow = matchMedia('(max-width: 56.25em)');
  let step = texts.length;
  let view: View;

  function show() {
    const nearest = Math.max(1, Math.round(step));
    paint(checkAt(less.matches ? nearest : step, view)); // with less motion, one still picture after another
    read(figuresAt(less.matches ? texts.length : step));
    texts.forEach((text, n) => text.classList.toggle('off', !low.matches && n + 1 !== nearest));
  }
  sized(
    root.querySelector<HTMLElement>('.plot')!,
    (size) => {
      view = size;
      show();
    },
    signal,
    root.querySelector('.pillar.tall')!,
  );

  /** How far the texts have come: 1 when the middle of the first is where it is read, and so on. */
  function reached() {
    const line = innerHeight * (narrow.matches ? 0.74 : 0.5); // on a phone the drawing covers the upper half
    const ways = texts.map((text) => {
      const { top, bottom } = text.getBoundingClientRect();
      return (top + bottom) / 2 - line;
    });
    const passed = ways.findLastIndex((way) => way <= 0);
    if (passed < 0) return clamp(1 - (ways[0]! / innerHeight) * 2, 0, 1);
    const next = ways[passed + 1];
    return passed + 1 + (next == null ? 0 : ways[passed]! / (ways[passed]! - next));
  }
  scene(
    () => {
      const { top, bottom } = root.getBoundingClientRect();
      if (bottom < -40 || top > innerHeight + 40) return null;
      return low.matches ? 1 : reached() / texts.length;
    },
    (place) => {
      step = place * texts.length;
      show();
    },
    signal,
  );
}
