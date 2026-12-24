import { empty, payrollAt, readingAt, spokenAt, wagesAt } from '@/drawing/payroll';
import { painter } from '@/drawing/picture';
import { clamp } from '@/drawing/plot';
import { payroll as run } from '@/lib/results';
import { clock, held, pin } from '@/lib/scroll';
import { keyed } from './keys';
import { reader } from './readings';

/** The clock of the scene slows down around the day on which the money without the guard runs out. */
export const year = clock(
  run.money.map((_, day) => 1 + 5 * Math.exp(-(((day - empty - 5) / 8) ** 2))),
  0,
  0.03,
  0.1,
);

export function payroll(root: HTMLElement, signal: AbortSignal) {
  const box = root.querySelector<HTMLElement>('.treasury')!;
  const plot = root.querySelector('.plot')!;
  const rows = Array.from(root.querySelectorAll('.wages p'), (row) => row.querySelectorAll('i'));
  const paint = painter(root);
  const read = reader(root);
  /** The day up to which the year is drawn, and the day that is read. */
  let now = run.last;
  let at = run.last;

  function show(day: number) {
    now = day;
    paint(payrollAt(day));
    for (const row of rows) row.forEach((wage, n) => wage.classList.toggle('on', run.due[n]! <= day));
    read(wagesAt(day));
    look(Math.round(day));
  }
  function look(day: number) {
    at = clamp(day, 0, Math.round(now));
    paint(readingAt(at));
    const says = spokenAt(at);
    read(says);
    box.setAttribute('aria-valuenow', String(at));
    box.setAttribute('aria-valuetext', `${says.day} ${says.text}`);
  }

  const under = ({ clientX }: MouseEvent) => {
    const { left, width } = plot.getBoundingClientRect();
    return clamp(Math.round(((clientX - left) / width) * run.last), 0, run.last);
  };
  /** A day that is still to come: the page goes there. */
  const go = (day: number, behavior?: ScrollBehavior) => (held() && day > now ? scroll(year.placeOf(day), behavior) : look(day));
  plot.addEventListener('pointermove', (event) => look(under(event as PointerEvent)), { signal });
  plot.addEventListener('click', (event) => go(under(event as MouseEvent), 'smooth'), { signal });
  box.addEventListener(
    'keydown',
    (event) => {
      const day = keyed(event, at, run.last);
      if (day != null) go(day);
    },
    { signal },
  );
  const scroll = pin(root.querySelector('.track')!, (place) => show(held() ? year.timeAt(place) : run.last), signal);
}
