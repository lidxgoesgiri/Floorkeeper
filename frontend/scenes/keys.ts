import { clamp } from '@/drawing/plot';

/** Where a key takes a reading: one step, twelve steps, or to an end. Any other key belongs to the page. */
export function keyed(event: KeyboardEvent, at: number, last: number) {
  const to = { ArrowLeft: at - 1, ArrowRight: at + 1, PageDown: at - 12, PageUp: at + 12, Home: 0, End: last }[event.key];
  if (to == null) return null;
  event.preventDefault();
  return clamp(to, 0, last);
}
