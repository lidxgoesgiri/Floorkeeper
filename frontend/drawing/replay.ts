import { SAFETY } from '@/lib/guard';
import { loan } from '@/lib/results';
import { calm, cells, pillar } from './letters';
import { measure } from './measure';
import type { Part, Picture } from './picture';
import { at, between, clamp, line, percent, SIDE, type Point, type View } from './plot';

/** The prices at the top and at the bottom of the drawing. The bottom leaves the letters room to be read when the floor is lowest. */
const TOP = 128_000;
const BOTTOM = 30_000;

export const x = (check: number) => 280 + (9_280 * check) / loan.last;
export const y = (price: number) => ((TOP - price) / (TOP - BOTTOM)) * SIDE;

/** At the end nothing is owed, so the last floor is the one of the check before. */
export const floorOf = (check: number) => loan.floor[Math.min(check, loan.last - 1)]!;

/** The floor nobody lowers: from the first check to the sale. */
export const old = { x: x(loan.soldAt), start: y(loan.without.floor[0]!), y: y(loan.without.floor.at(-1)!) };
/** Its pieces after the sale, as shares of what is right of the break, and the degrees each turns on its way down. */
const pieces = [
  { from: 0, to: 0.13, turn: 7 },
  { from: 0.13, to: 0.31, turn: -5 },
  { from: 0.31, to: 0.46, turn: 9 },
  { from: 0.46, to: 0.7, turn: -4 },
  { from: 0.7, to: 1, turn: 3 },
];
const span = SIDE - old.x + 146;
/** How thick it is, in pixels, in both layouts. */
const THICK = { wide: 22, tall: 18 };

const steps = (share: number): Point[] => [
  [0, y(floorOf(0) * share)],
  ...loan.price.map((_, check): Point => [x(check), y(floorOf(check) * share)]),
  [SIDE, y(floorOf(loan.last) * share)],
];

/** The year as it was, from beginning to end. */
export const year = {
  paint: between(steps(SAFETY), steps(1)),
  edge: line(steps(1)),
  price: line(loan.price.map((price, check) => [x(check), y(price)])),
};

/** The floor at places this many units apart. */
const SAMPLE = 10;
const samples = Array.from({ length: SIDE / SAMPLE + 1 }, (_, n) => y(floorOf(clamp(Math.floor(((n * SAMPLE - x(0)) / (x(1) - x(0)))), 0, loan.last))));
const lookUp = (values: readonly number[]) => (place: number) => values[clamp(Math.round(place / SAMPLE), 0, values.length - 1)]!;
const floorAt = lookUp(samples);

/** The name of the product holds the floor up. `flat` is a letter under a level floor, 1,000 high, to be stretched to its height. */
const word = (tall: boolean) => {
  const smoothAt = lookUp(calm(samples, tall ? 25 : 13));
  const under = (cell: Parameters<typeof pillar>[0], floor: (place: number) => number, smooth: (place: number) => number) =>
    pillar(cell, SIDE, floor, smooth, tall ? 40 : 20);
  return cells('FLOORKEEPER', 0, SIDE, { gap: tall ? 103 : 83, tall }).map((cell) => ({
    ...cell,
    flat: pillar(cell, 1_000, () => 0, undefined, Infinity),
    past: under(cell, floorAt, smoothAt),
    /** While the price is above a letter, the left of it stands under the floor of the past and the right under the one ahead. */
    now: (place: number, ahead: number) => under(cell, (q) => (q < place ? floorAt(q) : ahead), (q) => (q < place ? smoothAt(q) : ahead)),
  }));
};
const words = { wide: word(false), tall: word(true) };

/** The year up to one check. Everything after it is a level floor that moves up and down with the rule. */
export function replayAt(check: number, view: View): Picture {
  const cut = view.tall ? 'tall' : 'wide';
  const [pixelX, pixelY] = [SIDE / view.w, SIDE / view.h];
  const end = check >= loan.last;
  const sold = check >= loan.soldAt;
  const floor = floorOf(check);
  const price = loan.price[check]!;
  const place = x(check);
  const [top, safe, foot] = [y(price), y(floor * SAFETY), y(floor)];
  const now = end ? SIDE : place;

  const letters = words[cut].map((letter, n): [string, Part] => [
    `${cut}-${n}`,
    now <= letter.left
      ? { d: letter.flat, transform: `translateY(${foot.toFixed(1)}px) scaleY(${((SIDE - foot) / 1_000).toFixed(4)})` }
      : { d: now >= letter.right ? letter.past : letter.now(now, foot), transform: 'none' },
  ]);

  // The text of the measure keeps clear of the old floor, and of the right edge.
  const late = place > SIDE - (view.tall ? 104 : 170) * pixelX;
  let middle = top + (safe - top) * (late && !view.tall ? 0.86 : 0.5);
  if (!sold && middle > old.y - 11 * pixelY && middle < old.y + (THICK[cut] + 13) * pixelY)
    middle = old.y - top > 26 * pixelY ? old.y - 13 * pixelY : old.y + (THICK[cut] + 15) * pixelY;
  const room = view.tall && late ? '' : `${Math.round((1 - floor / price) * 100)}% room${view.tall ? '' : ' to fall'}`;

  return {
    replay: { 'data-sold': sold, 'data-end': end, 'data-early': place - x(0) < 150 * pixelX, 'data-clear': sold || foot > old.y + THICK[cut] * pixelY },
    past: { clipPath: `inset(-120px ${end ? '-20px' : `${((SIDE - now) / 100).toFixed(3)}%`} -20px -20px)` },
    ...Object.fromEntries(letters),
    'ahead-paint': { d: end ? '' : between([[now, safe], [SIDE, safe]], [[now, foot], [SIDE, foot]]) },
    'ahead-edge': { d: end ? '' : line([[now, foot], [SIDE, foot]]) },
    // The broken floor comes down piece by piece, faster and faster.
    ...Object.fromEntries(
      pieces.map(({ from, to, turn }, n) => {
        const fallen = clamp((check - loan.soldAt - n * 6) / 30, 0, 1);
        const deep = fallen ** 2 * ((SIDE - old.y) / 100 + 14);
        return [
          `piece-${n}`,
          {
            left: percent(old.x + from * span),
            top: percent(old.y),
            width: percent((to - from) * span),
            transform: `translateY(${deep.toFixed(2)}cqh) rotate(${(turn * fallen).toFixed(2)}deg)`,
          },
        ];
      }),
    ),
    ...measure('room', place, top, foot, room, { side: late ? 'left' : 'right', middle, opacity: foot - top > 26 * pixelY ? 1 : 0 }),
    head: { transform: at(place, top) },
  };
}

/** The orders of the year, by the check at which they show. */
export const orders = loan.orders.map((order) => loan.price.findIndex((_, check) => loan.time(check) >= Date.parse(order)));

/** The first check of every month. */
export const months = loan.price.flatMap((_, check) =>
  check && new Date(loan.time(check)).getUTCMonth() === new Date(loan.time(check - 1)).getUTCMonth() ? [] : [check],
);

/** The highest price, and the highest of the last fifteen days. */
export const peak = loan.price.indexOf(Math.max(...loan.price));
export const kept = { x: x(loan.last), y: y(Math.max(...loan.price.slice(-90))) };

/** After the sale, the place where the price and the yellow line leave the most room between them for a label. */
export const roomiest = (() => {
  let best = { room: 0, x: 0, y: 0 };
  for (let middle = old.x + 830; middle < 8_300; middle += 40) {
    const near = loan.price.keys().filter((check) => Math.abs(x(check) - middle) < 850).toArray();
    const above = Math.max(...near.map((check) => y(loan.price[check]!)));
    const below = Math.min(...near.map((check) => y(floorOf(check) * SAFETY)));
    if (below - above > best.room) best = { room: below - above, x: middle, y: below };
  }
  return best;
})();
