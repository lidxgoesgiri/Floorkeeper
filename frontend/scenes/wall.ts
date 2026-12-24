import { painter } from '@/drawing/picture';
import { clamp } from '@/drawing/plot';
import { blockAt, blocks, boxOf, FALLEN, frameAt, HOME, momentAt, nextTo, spokenAt, STATES, wallAt, WITH, WITHOUT, type Moment } from '@/drawing/wall';
import { held, pin } from '@/lib/scroll';
import { hover } from './drag';
import { plain } from './keys';
import { reader, teller } from './readings';
import { sized } from './size';

const FALL_MS = 280;
/** While the wall moves, nine readings a second are as many as an eye can follow. */
const READ_MS = 110;
/** A page that has not scrolled for this long has arrived. Not every browser says so itself, with `scrollend`. */
const STILL_MS = 300;

export function wall(root: HTMLElement, signal: AbortSignal) {
  const find = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const [plot, canvas] = [find('.plot'), find<HTMLCanvasElement>('canvas')];
  const ink = canvas.getContext('2d')!;
  const choices = root.querySelectorAll('input');
  const paint = painter(root);
  const read = reader(root);
  const say = teller(root, signal);
  const less = matchMedia('(prefers-reduced-motion: reduce)');
  const styles = getComputedStyle(plot);
  const colors = Object.fromEntries(STATES.map((state) => [state, styles.getPropertyValue(`--${state}`)]));

  let now = WITH;
  const { states } = wallAt(now);
  /** What every block shows, how high it stood when that changed, and when. 687 elements would be too many to move at once on a phone. */
  const all = blocks.map((block, n) => ({ block, state: states[n]!, from: 1, since: -Infinity, box: boxOf(block, 0, 0, 0) }));
  /** The blocks that have to be painted. */
  const moving = new Set(all);
  let frame = 0;
  let readAt = 0;
  /** The block that is read, and whether somebody chose it. Until then the reading follows the sales. */
  let at = HOME;
  let taken = false;
  /** What the switch was set to, until the page has come there. */
  let aim: boolean | null = null;
  /** Runs out once the page has stood still since somebody used the switch. */
  let way = 0;

  const restOf = ({ state }: (typeof all)[number]) => (state === 'sold' ? FALLEN : 1);
  /** How high a block stands, as a share of its box. One that is sold falls faster and faster. */
  function heightOf(one: (typeof all)[number], time: number) {
    const to = restOf(one);
    const way = less.matches ? 1 : clamp((time - one.since) / FALL_MS, 0, 1);
    return way === 1 ? to : one.from + (to - one.from) * (to < one.from ? way ** 3 : 1 - (1 - way) ** 3);
  }
  function draw(time: number) {
    for (const one of moving) {
      const [left, top, width, height] = one.box;
      const high = heightOf(one, time);
      const gone = Math.round(height * (1 - high));
      ink.clearRect(left, top, width, height);
      ink.fillStyle = colors[one.state]!;
      ink.fillRect(left, top + gone, width, height - gone);
      if (high === restOf(one)) moving.delete(one);
    }
    frame = moving.size ? requestAnimationFrame(draw) : 0;
  }

  function show(moment: Moment, rest = true) {
    now = moment;
    const { states, texts, picture, latest } = wallAt(now);
    const time = performance.now();
    for (const [n, one] of all.entries()) {
      if (one.state === states[n]) continue;
      one.from = heightOf(one, time);
      one.since = time;
      one.state = states[n]!;
      moving.add(one);
    }
    if (moving.size) {
      cancelAnimationFrame(frame);
      draw(time);
    }
    paint({ ...picture, wall: { 'data-moving': !rest } });
    const kept = now.guard >= 0;
    if (aim === kept) aim = null;
    for (const choice of choices) choice.checked = (choice.value === 'with') === (aim ?? kept);

    if (!rest && time - readAt < READ_MS) return;
    readAt = time;
    read(texts);
    if (!taken && latest !== at) look(latest);
  }
  function look(block: number) {
    at = block;
    paint(frameAt(block));
    read(spokenAt(block));
  }
  function take(block: number) {
    taken = true;
    look(block);
    const { loan, bare, kept } = spokenAt(block);
    say(`${loan} Without Floorkeeper: ${bare} With it: ${kept}`);
  }

  hover(
    plot,
    ({ clientX, clientY }) => {
      const { left, top, width, height } = plot.getBoundingClientRect();
      take(blockAt((clientX - left) / width, (clientY - top) / height));
    },
    signal,
  );
  plot.addEventListener(
    'keydown',
    (event) => {
      const next = plain(event) ? nextTo(at, event.key) : null;
      if (next == null) return;
      event.preventDefault();
      take(next);
    },
    { signal },
  );

  for (const choice of choices)
    choice.addEventListener(
      'click', // also on the one that is chosen: it stays so from the first loan on
      () => {
        const kept = choice.value === 'with';
        if (held()) {
          aim = kept; // the page glides to that place, and the wall changes on the way
          go(kept ? 0.96 : 0.6, 'smooth');
        } else show(kept ? WITH : WITHOUT);
        wait();
      },
      { signal },
    );
  /** The page has arrived, or somebody has stopped it: the switch tells what the wall shows. */
  const arrive = () => {
    if (aim == null) return;
    aim = null;
    show(now);
  };
  const wait = () => {
    clearTimeout(way);
    way = window.setTimeout(() => {
      way = 0;
      arrive();
      const { sold, by } = wallAt(now).texts;
      say(`${sold} of ${blocks.length} loans sold by the lender ${by}.`);
    }, STILL_MS);
  };
  addEventListener('scroll', () => way && wait(), { passive: true, signal });
  for (const type of ['wheel', 'touchmove']) addEventListener(type, arrive, { passive: true, signal });

  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    clearTimeout(way);
  });
  sized(
    plot,
    () => {
      const dots = devicePixelRatio;
      [canvas.width, canvas.height] = [Math.round(plot.clientWidth * dots), Math.round(plot.clientHeight * dots)];
      canvas.style.width = `${canvas.width / dots}px`; // a pixel of the canvas is one of the screen
      for (const one of all) {
        one.box = boxOf(one.block, canvas.width, canvas.height, parseFloat(styles.getPropertyValue('--gap')) * dots);
        moving.add(one);
      }
      show(now);
    },
    signal,
  );
  const go = pin(find('.track'), (place, rest) => show(held() ? momentAt(place) : WITH, rest), signal);
  root.dataset.ready = 'true';
}
