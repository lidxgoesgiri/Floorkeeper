import { painter } from '@/drawing/picture';
import { clamp, SIDE, type View } from '@/drawing/plot';
import { floorOf, lifted, orders, pushed, readingsAt, replayAt, RISE_MS, spokenAt, x, y } from '@/drawing/replay';
import { SAFETY } from '@/lib/guard';
import { loan } from '@/lib/results';
import { clock, held, pin } from '@/lib/scroll';
import { drag } from './drag';
import { reader } from './readings';
import { sized } from './size';

/** The page opens a week into the loan, when the price has just been at its highest. */
export const FIRST = 39;
/** How long the button needs for the whole year. */
const YEAR_MS = 17_000;
/** While the year moves, nine readings a second are as many as an eye can follow. */
const READ_MS = 110;

/** One clock for the scroll, the button and the hand. It slows down around the sale, because that is the moment to see, and hurries after it. */
export const year = clock(
  loan.price.map((_, check) => (check > loan.soldAt + 70 ? 0.45 : 1) + 12 * Math.exp(-(((check - loan.soldAt - 14) / 28) ** 2))),
  FIRST,
  0.015,
  0.1,
);

export function replay(root: HTMLElement, signal: AbortSignal) {
  const find = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const [plot, play] = [find('.plot'), find('.play')];
  const slider = find<HTMLInputElement>('.time');
  const marks = root.querySelectorAll('.rounds i');
  const paint = painter(root);
  const read = reader(root);

  let now = held() ? FIRST : loan.last;
  let view: View;
  let readAt = 0;
  /** The next frame of the button, while it plays. */
  let playing = 0;
  /** Milliseconds since the letters began to rise, while they do. */
  let rise: number | null = null;
  /** The pointer over the drawing, and how far the floor gives way under it, in pixels of the view. */
  const hand = { x: 0, y: -1, by: 0, at: 0, frame: 0 };
  /** Where the page stands because of the button, the slider or the hand. */
  let mine: number | null = null;
  /** Whether the page has come to rest. */
  let still = true;

  function show(check: number, rest = true) {
    now = clamp(Math.round(check), 0, loan.last);
    const picture = replayAt(now, view, rise != null ? lifted(now, rise) : hand.by ? pushed(now, view, hand) : undefined);
    const flags = { 'data-start': held() && rise == null && now <= FIRST + 4, 'data-moving': !rest || playing > 0 || rise != null, 'data-rising': rise != null };
    paint({ ...picture, replay: { ...picture.replay, ...flags } });
    marks.forEach((mark, n) => mark.classList.toggle('on', orders[n]! <= now));

    const time = performance.now();
    if ((playing || !rest) && now < loan.last && time - readAt < READ_MS) return;
    readAt = time;
    slider.value = String(now);
    slider.setAttribute('aria-valuetext', spokenAt(now));
    read(readingsAt(now));
  }

  /** The floor follows the pointer a little in every frame. */
  function give(time: number) {
    const deep = hand.y - (y(floorOf(now) * SAFETY) / SIDE) * view.h;
    const ahead = now < loan.last && hand.x > (x(now) / SIDE) * view.w;
    const want = ahead && deep > 0 ? 46 * (1 - Math.exp(-deep / 60)) : 0;
    hand.by += (want - hand.by) * (1 - Math.exp(-clamp(time - hand.at, 8, 50) / 90));
    hand.at = time;
    if (Math.abs(want - hand.by) < 0.2) hand.by = want;
    hand.frame = hand.by === want ? 0 : requestAnimationFrame(give);
    show(now, still && !hand.frame);
  }
  function push() {
    if (hand.frame || !held() || rise != null) return;
    hand.at = performance.now();
    hand.frame = requestAnimationFrame(give);
  }

  const name = () => {
    play.dataset.playing = String(playing > 0);
    find('.play span').textContent = playing ? 'Pause' : now >= loan.last || now <= FIRST ? 'Play the year' : 'Play on';
  };
  function stop() {
    cancelAnimationFrame(playing);
    playing = 0;
    show(now);
    name();
  }
  function seek(check: number) {
    if (held()) {
      go(year.placeOf(clamp(Math.round(check), 0, loan.last)));
      mine = scrollY;
    }
    show(check);
    if (!playing) name();
  }
  function start() {
    let check = now < loan.last ? now : held() ? FIRST : 0;
    let drawnAt = 0;
    const all = year.spent[loan.last]!;
    const began = performance.now() - (year.spent[check]! / all) * YEAR_MS;
    const less = matchMedia('(prefers-reduced-motion: reduce)').matches;
    mine = null;
    const step = (time: number) => {
      if (mine != null && Math.abs(scrollY - mine) >= 1) return stop(); // a key, the scrollbar or the focus has moved the page
      while (check < loan.last && year.spent[check]! < ((time - began) / YEAR_MS) * all) check++;
      playing = requestAnimationFrame(step);
      if (less && check < loan.last && time - drawnAt < 700) return; // one still picture after another
      drawnAt = time;
      seek(check);
      if (check >= loan.last) stop();
    };
    playing = requestAnimationFrame(step);
    name();
  }

  play.addEventListener('click', () => (playing ? stop() : start()), { signal });
  // Whoever scrolls takes over from the button, and so does every key that moves the page or the focus. On the button itself the space bar presses it.
  const take = (event: Event) => {
    if (playing && (!(event instanceof KeyboardEvent) || /^(Tab|Home|End|Page|Arrow)/.test(event.key) || (event.key === ' ' && event.target !== play))) stop();
  };
  for (const type of ['wheel', 'touchmove', 'keydown']) addEventListener(type, take, { passive: true, signal });
  slider.addEventListener(
    'input',
    () => {
      const to = Number(slider.value);
      if (playing) stop(); // which writes the old day back
      seek(to);
    },
    { signal },
  );

  drag(
    plot,
    ({ clientX }) => {
      const { left, width } = plot.getBoundingClientRect();
      if (playing) stop();
      seek(((((clientX - left) / width) * SIDE - x(0)) / (x(loan.last) - x(0))) * loan.last);
    },
    signal,
  );
  plot.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return;
      const { left, top, width } = plot.getBoundingClientRect();
      [hand.x, hand.y] = [event.clientX - left, event.clientY - top].map((pixels) => (pixels / width) * view.w) as [number, number];
      push();
    },
    { signal },
  );
  plot.addEventListener(
    'pointerleave',
    () => {
      hand.y = -1;
      push();
    },
    { signal },
  );

  signal.addEventListener('abort', () => {
    cancelAnimationFrame(playing);
    cancelAnimationFrame(hand.frame);
  });
  sized(
    plot,
    (size) => {
      view = size;
      show(now);
    },
    signal,
    find('g.stacked'),
  );
  const go = pin(
    find('.track'),
    (place, rest) => {
      if (mine != null && Math.abs(scrollY - mine) < 1) return;
      mine = null;
      still = rest;
      if (playing) stop();
      if (!held()) rise = null;
      show(held() ? year.timeAt(place) : loan.last, rest);
      if (hand.y >= 0) push(); // the floor moves under a pointer that rests
      if (rest) name();
    },
    signal,
  );
  root.dataset.ready = 'true';

  // Once, on arrival: the letters rise and lift the floor. The words beside them are there from the first moment.
  if (!held() || document.hidden || scrollY > 80) return;
  let began: number | undefined; // the clock starts at the first picture, however long the page took to get ready
  const open = (time: number) => {
    if (signal.aborted) return;
    began ??= time;
    rise = held() && time - began < RISE_MS ? time - began : null;
    show(now, rise == null);
    if (rise != null) requestAnimationFrame(open);
  };
  rise = 0;
  show(now, false);
  requestAnimationFrame(open);
}
