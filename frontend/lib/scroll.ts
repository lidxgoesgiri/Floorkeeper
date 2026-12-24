import { clamp } from '@/drawing/plot';

/*
 * Scenes that follow the scroll. The page scrolls as it always does: a scene only reads how far the page has come and draws that moment,
 * so scrolling back takes everything back.
 */

/** Scenes hold the screen only when this is true. Otherwise every scene shows its end. The stylesheets ask the same, word for word. */
export const HELD = 'screen and (scripting: enabled) and (min-height: 33.75em) and (prefers-reduced-motion: no-preference)';

let query: MediaQueryList | undefined;
export const held = () => (query ??= matchMedia(HELD)).matches;

interface Scene {
  /** Where the page is in the scene, from 0 to 1, or null when the scene is out of sight. */
  read: () => number | null;
  /** Shows a place. `rest` tells that the scene stays there for now. */
  draw: (place: number, rest: boolean) => void;
  /** The place that is shown, or null for the end that is shown out of sight. Nothing before the first look. */
  at?: number | null;
}

const scenes = new Set<Scene>();
let frame = 0;
let asked = 0;

/** Asks for a frame in which every scene looks where the page is. */
export function wake() {
  if (frame || !scenes.size) return;
  asked = performance.now();
  frame = requestAnimationFrame(tick);
}

function tick(now: number) {
  frame = 0;
  const near = 1 - Math.exp(-clamp(now - asked, 8, 50) / 70); // a scene settles a moment after the page does
  const goals = Array.from(scenes, (one) => [one, one.read()] as const); // all measuring comes before any drawing, so the page is laid out once
  for (const [one, goal] of goals) {
    if (goal === one.at) continue;
    if (goal == null) {
      one.at = null;
      one.draw(1, true); // for whoever reads or searches ahead
      continue;
    }
    one.at = one.at == null || Math.abs(goal - one.at) < 0.0005 ? goal : one.at + (goal - one.at) * near;
    one.draw(one.at, one.at === goal);
    if (one.at !== goal) wake();
  }
}

export function scene(read: Scene['read'], draw: Scene['draw'], signal: AbortSignal) {
  const one: Scene = { read, draw };
  scenes.add(one);
  signal.addEventListener('abort', () => scenes.delete(one));
  const look = () => wake(); // one listener for each scene, so that each can leave without the others
  addEventListener('scroll', look, { passive: true, signal });
  addEventListener('resize', look, { signal });
  matchMedia(HELD).addEventListener('change', look, { signal });
  matchMedia('print').addEventListener(
    'change',
    ({ matches }) => {
      one.at = null;
      if (matches) draw(1, true); // no frame comes before the paper
      else wake();
    },
    { signal },
  );
  wake();
}

/** Follows an element on its way up: 0 when its top is at `from` of the height of the window, 1 when it is at `to` or the page ends. */
export const enter = (element: Element, from: number, to: number, draw: Scene['draw'], signal: AbortSignal) =>
  scene(
    () => {
      if (!held()) return 1;
      const { top, bottom } = element.getBoundingClientRect();
      if (bottom < -40 || top > innerHeight + 40) return null;
      return scrollY + innerHeight > document.documentElement.scrollHeight - 2 ? 1 : clamp((from - top / innerHeight) / (from - to), 0, 1);
    },
    draw,
    signal,
  );

/** Follows a track whose pin holds the screen, see `.track` in globals.css. Gives back a way to scroll the page to a place in the scene. */
export function pin(track: Element, draw: Scene['draw'], signal: AbortSignal) {
  const pinned = track.querySelector(':scope > .pin')!;
  scene(
    () => {
      if (!held()) return 1;
      const { top, bottom, height } = track.getBoundingClientRect();
      if (bottom < -40 || top > innerHeight + 40) return null;
      const part = pinned.getBoundingClientRect();
      return clamp((part.top - top) / (height - part.height || 1), 0, 1);
    },
    draw,
    signal,
  );
  return (place: number, behavior: ScrollBehavior = 'instant') => {
    const { top, height } = track.getBoundingClientRect();
    const part = pinned.getBoundingClientRect().height;
    scrollTo({ top: scrollY + top + part - innerHeight + place * (height - part), behavior });
  };
}

/** A clock for a scene: every step of time has its place on the track, and a heavier step takes more scroll. */
export function clock(weights: readonly number[], first: number, lead: number, rest: number) {
  const last = weights.length - 1;
  const room = 1 - lead - rest;
  let sum = 0;
  const spent = weights.map((weight) => (sum += weight));
  const from = spent[first]!;
  const all = spent[last]! - from;
  return {
    /** The weight of all steps up to each one. */
    spent,
    placeOf: (time: number) => (time >= last ? 1 : lead + clamp((spent[time]! - from) / all, 0, 1) * room),
    timeAt(place: number) {
      const want = from + clamp((place - lead) / room, 0, 1) * all;
      let [low, high] = [first, last];
      while (low < high) {
        const middle = (low + high) >> 1;
        if (spent[middle]! < want) low = middle + 1;
        else high = middle;
      }
      return low === first ? low : low - (spent[low]! - want) / weights[low]!;
    },
  };
}
