import { crashAt, HOURS, loansOn, penned, pricesOf, SHAKE_MS, soldAt, spokenAt, TOP, verdictsAt, type Crash } from '@/drawing/crash';
import { painter } from '@/drawing/picture';
import { clamp, type View } from '@/drawing/plot';
import { clock, enter } from '@/lib/scroll';
import { drag } from './drag';
import { plain } from './keys';
import { reader } from './readings';
import { sized } from './size';

/** How long a chosen crash needs to draw itself. */
const DRAW_MS = 1_500;

export function crash(root: HTMLElement, signal: AbortSignal) {
  const find = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const [sheet, plot, pen, verdict] = [find('.sheet'), find('.plot'), find('.pen'), find('.verdict')];
  const setting = find<HTMLInputElement>('#drop');
  const chips = root.querySelectorAll<HTMLButtonElement>('.chip');
  const paint = painter(root);
  const read = reader(root);
  const less = matchMedia('(prefers-reduced-motion: reduce)');

  let prices = pricesOf('night');
  let view: View;
  /** The visitor has chosen a crash or taken the pen. */
  let taken = false;
  let held = false;
  let drawing = false;
  /** When the floor broke, while it is broken. */
  let broke: number | null = null;
  const frames = { draw: 0, shake: 0 };

  function show() {
    const drop = Number(setting.value) / 100;
    const now = performance.now();
    if (soldAt(loansOn(prices, drop).kept) == null) broke = null;
    else broke ??= less.matches ? -Infinity : now;
    const age = now - (broke ?? now);
    paint(crashAt(prices, drop, view, { quiet: held || drawing, age }));
    read(verdictsAt(prices, drop));
    pen.setAttribute('aria-valuenow', String(Math.round(prices.at(-1)! * 100)));
    pen.setAttribute('aria-valuetext', spokenAt(prices));
    cancelAnimationFrame(frames.shake);
    if (broke != null && age < SHAKE_MS) frames.shake = requestAnimationFrame(show);
  }
  function set() {
    const { value, min, max } = setting;
    setting.style.setProperty('--fill', `${((Number(value) - Number(min)) / (Number(max) - Number(min))) * 100}%`);
    find('output').textContent = `${value}%`;
    show();
  }
  function draws(on: boolean) {
    drawing = on;
    verdict.ariaBusy = String(on); // nobody wants every number on the way read out
  }
  function take(name?: Crash) {
    cancelAnimationFrame(frames.draw);
    taken = true;
    for (const chip of chips) chip.ariaPressed = String(chip.value === name);
  }
  function run(name: Crash) {
    take(name);
    const whole = pricesOf(name);
    const began = performance.now();
    const step = (time: number) => {
      const hours = less.matches ? whole.length : clamp(Math.ceil(((time - began) / DRAW_MS) * whole.length), 1, whole.length);
      prices = whole.slice(0, hours);
      draws(hours < whole.length);
      show();
      if (drawing) frames.draw = requestAnimationFrame(step);
    };
    step(began);
  }
  function put(points: readonly (readonly [hour: number, price: number])[]) {
    take();
    held = true;
    draws(false);
    for (const [hour, price] of points) prices = penned(prices, clamp(Math.round(hour), 1, HOURS), clamp(price, 0.02, TOP - 0.02));
    show();
  }

  for (const chip of chips) chip.addEventListener('click', () => run(chip.value as Crash), { signal });
  setting.addEventListener('input', set, { signal });
  drag(
    sheet,
    (event) => {
      const { left, top, width, height } = plot.getBoundingClientRect();
      const moves = event.getCoalescedEvents?.() ?? [];
      put((moves.length ? moves : [event]).map(({ clientX, clientY }) => [((clientX - left) / width) * HOURS, (1 - (clientY - top) / height) * TOP]));
    },
    signal,
    pen,
  );
  pen.addEventListener(
    'keydown',
    (event) => {
      const now = prices.length - 1;
      const price = prices[now]!;
      const to = {
        ArrowRight: [now + 4, price],
        ArrowLeft: [now - 4, prices[Math.max(0, now - 4)]!],
        ArrowUp: [now, price + 0.02],
        ArrowDown: [now, price - 0.02],
      }[event.key] as [number, number] | undefined;
      if (!to || !plain(event)) return;
      event.preventDefault();
      put([to]);
    },
    { signal },
  );

  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frames.draw);
    cancelAnimationFrame(frames.shake);
  });
  sized(
    plot,
    (size) => {
      view = size;
      set();
    },
    signal,
    find('.pillar.tall'),
  );

  // The first crash draws itself as the sheet comes up the window, until somebody takes over. Its fall of twelve hours gets a third of the way.
  const first = prices;
  const { timeAt } = clock(
    first.map((_, hour) => 1 + 12 * Math.exp(-(((hour - 78) / 9) ** 2))),
    1,
    0,
    0.08,
  );
  enter(
    sheet,
    0.58,
    0.12,
    (place) => {
      if (taken) return;
      prices = first.slice(0, Math.round(timeAt(place)) + 1);
      draws(place < 1);
      show();
    },
    signal,
  );
}
