import { clamp } from '@/drawing/plot';

/** With Alt, Ctrl or Cmd a key belongs to the browser: Alt and the left arrow go back a page. */
export const plain = (event: KeyboardEvent) => !(event.altKey || event.ctrlKey || event.metaKey);

/** Where a key takes a reading: one step, twelve steps, or to an end. Any other key belongs to the page. */
export function keyed(event: KeyboardEvent, at: number, last: number) {
  const to = { ArrowLeft: at - 1, ArrowRight: at + 1, PageDown: at - 12, PageUp: at + 12, Home: 0, End: last }[event.key];
  if (to == null || !plain(event)) return null;
  event.preventDefault();
  return clamp(to, 0, last);
}
