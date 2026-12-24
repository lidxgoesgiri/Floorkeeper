import { fallsAt } from '@/drawing/pairs';
import { painter } from '@/drawing/picture';
import { enter } from '@/lib/scroll';

export function falls(root: HTMLElement, signal: AbortSignal) {
  const paint = painter(root);
  enter(root, 0.85, 0.25, (place) => paint(fallsAt(place)), signal);
}
