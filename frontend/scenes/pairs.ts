import { frontAt, glassAt, HOME, pairsAt, spokenAt } from '@/drawing/pairs';
import { painter } from '@/drawing/picture';
import { clamp } from '@/drawing/plot';
import { bitcoin } from '@/lib/results';
import { enter } from '@/lib/scroll';
import { hover } from './drag';
import { keyed } from './keys';
import { reader } from './readings';

export function pairs(root: HTMLElement, signal: AbortSignal) {
  const [box, plot] = [root.querySelector<HTMLElement>('.pairs')!, root.querySelector('.plot')!];
  const last = bitcoin.length - 1;
  const paint = painter(root);
  const read = reader(root);
  let at = HOME;
  let taken = false;

  function look(loan: number) {
    if (loan === at) return;
    at = loan;
    const says = spokenAt(at);
    paint(glassAt(at));
    read(says);
    box.setAttribute('aria-valuenow', String(at));
    box.setAttribute('aria-valuetext', `${says.money} ${says.verdict}`);
  }
  function take(loan: number) {
    taken = true;
    look(loan);
  }

  hover(
    box,
    ({ clientX }) => {
      const { left, width } = plot.getBoundingClientRect();
      take(clamp(Math.floor(((clientX - left) / width) * bitcoin.length), 0, last));
    },
    signal,
  );
  box.addEventListener(
    'keydown',
    (event) => {
      const loan = keyed(event, at, last);
      if (loan != null) take(loan);
    },
    { signal },
  );
  enter(
    box,
    0.9,
    0.3,
    (place) => {
      paint(pairsAt(place));
      if (!taken) look(frontAt(place));
    },
    signal,
  );
}
