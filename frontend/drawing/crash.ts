import { number } from '@/lib/format';
import { runLoan, SAFETY, type Moment } from '@/lib/guard';
import { calm, cells, pillar } from './letters';
import { measure } from './measure';
import type { Picture } from './picture';
import { at, between, clamp, line, percent, SIDE, type Point, type View } from './plot';

export const CHECKS = 60;
export const HOURS = CHECKS * 4;
/** The highest price of the sheet, as a share of the price at which the loan is opened. The lowest is 0. */
export const TOP = 1.32;

export const x = (hour: number) => (hour / HOURS) * SIDE;
export const y = (price: number) => (1 - price / TOP) * SIDE;

/** Ready-made crashes: check and price. */
const paths = {
  slide: [[0, 1], [6, 0.97], [14, 0.8], [22, 0.74], [30, 0.55], [40, 0.46], [50, 0.33], [60, 0.27]],
  night: [[0, 1], [8, 1.05], [16, 1.02], [18, 0.97], [19, 0.72], [21, 0.47], [25, 0.52], [34, 0.45], [46, 0.5], [60, 0.47]],
  bounce: [[0, 1], [9, 0.93], [15, 0.66], [19, 0.41], [24, 0.44], [32, 0.62], [42, 0.8], [52, 0.95], [60, 1.02]],
  cliff: [[0, 1], [12, 1.03], [22, 0.98], [22.75, 0.24], [30, 0.26]],
} satisfies Record<string, Point[]>;

export type Crash = keyof typeof paths;

/** The hourly prices of a ready-made crash. A fixed wobble keeps them from looking ruled. */
export function pricesOf(name: Crash) {
  const path: Point[] = paths[name];
  return Array.from({ length: path.at(-1)![0] * 4 + 1 }, (_, hour) => {
    const next = Math.max(1, path.findIndex(([check]) => check >= hour / 4));
    const [[from, start], [to, stop]] = [path[next - 1]!, path[next]!];
    const wobble = (Math.sin(hour * 1.7) + Math.sin(hour * 0.61 + 2) + Math.sin(hour * 3.1 + 1)) / 3;
    return (start + ((stop - start) * (hour / 4 - from)) / (to - from)) * (hour ? 1 + wobble * 0.014 : 1);
  });
}

/** The prices after the pen has come to an hour and a price: on its way right it writes the hours between, on its way left it takes hours back. */
export function penned(prices: readonly number[], hour: number, price: number) {
  const before = prices.slice(0, hour);
  const from = before.length - 1;
  const was = before[from]!;
  return [...before, ...Array.from({ length: hour - from }, (_, n) => was + ((price - was) * (n + 1)) / (hour - from))];
}

/** The loan with the guard and the one without it, on the same prices. */
export const loansOn = (prices: readonly number[], drop: number) => ({ kept: runLoan(prices, { drop }), bare: runLoan(prices, { guard: false }) });

/** The hour in which the lender has sold the coins. */
export const soldAt = (run: readonly Moment[]) => (run.at(-1)!.sold ? run.length - 1 : null);

/** Where the price meets the floor, on the way from one hour to the next. */
function meeting(run: readonly Moment[], hour: number) {
  const [before, after] = [run[hour - 1] ?? run[hour]!, run[hour]!];
  const share = clamp((before.price - before.floor) / (before.price - before.floor - after.price + after.floor || 1), 0, 1);
  return at(x(hour - 1 + share), y(before.price + (after.price - before.price) * share));
}

/** How long a floor shakes after it broke, in milliseconds. */
export const SHAKE_MS = 700;

/** The way the floor shakes, `age` milliseconds after it broke at a place: the waves run outward and get smaller. */
const wave = (place: number, age: number, { w, h }: View) => (q: number) => {
  const far = (Math.abs(q - place) / SIDE) * w;
  return ((22 * Math.exp(-age / 170 - far / 320) * Math.sin(age / 27 - far / 42)) / h) * SIDE;
};

/** `quiet`: somebody has held the pen, or a crash draws itself. `age`: how many milliseconds ago the floor broke. */
interface Hands {
  quiet?: boolean;
  age?: number;
}

/** The sheet after the last of these hourly prices. */
export function crashAt(prices: readonly number[], drop: number, view: View, { quiet = false, age = SHAKE_MS }: Hands = {}): Picture {
  const { kept, bare } = loansOn(prices, drop);
  const [broke, sold] = [soldAt(kept), soldAt(bare)];
  const [pixelX, pixelY] = [SIDE / view.w, SIDE / view.h];
  const margins = view.tall ? [54, 28] : [72, 40];
  const sheet = view.w + margins[0]! + margins[1]!;
  const edge = SIDE + margins[1]! * pixelX;
  const cut = view.tall ? 'tall' : 'wide';
  const end = broke == null ? 1.1 * SIDE : x(broke); // past the edge of any sheet, which cuts it off

  const shake = broke != null && age < SHAKE_MS ? wave(end, age, view) : () => 0;
  const floors = kept.map(({ floor }, hour) => y(floor) + shake(x(hour)));
  const above = kept.map(({ floor }, hour) => y(floor * SAFETY) + shake(x(hour)));
  const run = (heights: number[]): Point[] => [...heights.map((height, hour): Point => [x(hour), height]), [end, heights.at(-1)!]];
  const over = (heights: number[]) => (place: number) => heights[clamp(Math.round((place / SIDE) * HOURS), 0, heights.length - 1)]!;

  // The word that holds the floor says how the loan stands, and it is as wide as the loan is long.
  const word = cells(broke == null ? 'OPEN' : 'SOLD', 0, broke == null ? edge - 10 * pixelX : Math.max(end, 160 * pixelX), {
    gap: (view.tall ? 6 : 14) * pixelX,
    tall: view.tall,
  });
  const [floor, smooth] = [over(floors), over(calm(floors, 5))];

  // The floor nobody lowers. Its label stands beside the break, because the letters often hide the floor itself.
  const thick = (view.tall ? 14 : 22) * pixelY;
  const old = y(bare[0]!.floor);
  const brokeOff = sold == null ? edge : x(sold);
  const beside = brokeOff < edge - (view.tall ? 120 : 200) * pixelX;

  const last = prices.length - 1;
  const [px, py] = [x(last), y(prices[last]!)];
  const now = kept.at(-1)!;
  const [safe, foot] = [y(now.floor * SAFETY), y(now.floor)];
  const tight = safe - py < 56 * pixelY; // no room for a text between the pen and the paint
  let middle = tight ? py - 51 * pixelY : (py + safe) / 2 + 8.5 * pixelY;
  // The label of the broken floor is 200 pixels wide and 22 high.
  const told = sold == null ? 0 : 22 * pixelY;
  if (brokeOff + (told && 200 * pixelX) > px - 130 * pixelX && middle > old - told - 11 * pixelY && middle < old + thick + 13 * pixelY)
    middle = old - told - py > 26 * pixelY ? old - told - 13 * pixelY : old + thick + 15 * pixelY;

  const check = broke == null ? 0 : Math.floor((broke - 1) / 4) * 4; // the last one before the break
  const hint = broke == null ? (quiet ? '' : 'Drag from anywhere') : `Fell ${Math.round((1 - prices[broke]! / prices[check]!) * 100)}% between two checks`;
  const inside = (place: number, before: number, after: number) => clamp(place, before * pixelX, edge - after * pixelX);
  const hintAt =
    broke == null
      ? at(inside(px, 125 - margins[0]!, 135), py - (tight ? 78 : 38) * pixelY)
      : at(inside(x(broke) + 22 * pixelX, -margins[0]!, 390), y(prices[broke]!) - 54 * pixelY);

  return {
    crash: { 'data-kept': broke == null ? 'open' : 'sold', 'data-bare': sold == null ? 'open' : 'sold' },
    old: { top: percent(old), width: percent(brokeOff) },
    gone: { top: percent(old), left: percent(brokeOff), width: percent(edge - brokeOff) },
    torn: { transform: at(brokeOff, old) },
    lost: { transform: at(brokeOff, old), 'data-side': beside ? 'right' : 'left', opacity: sold == null ? 0 : 1 },
    [cut]: { d: word.map((cell) => pillar(cell, SIDE, floor, smooth, view.tall ? 60 : 30)).join('') },
    paint: { d: between(run(above), run(floors)) },
    edge: { d: line(run(floors)) },
    price: { d: line(prices.slice(0, (broke ?? last) + 1).map((price, hour) => [x(hour), y(price)])) },
    after: { d: broke == null ? '' : line(prices.slice(broke).map((price, hour) => [x(broke + hour), y(price)])) },
    'cross-bare': sold == null ? { opacity: 0 } : { opacity: 1, transform: meeting(bare, sold) },
    'cross-kept': broke == null ? { opacity: 0 } : { opacity: 1, transform: meeting(kept, broke) },
    ...measure('room', px, py, foot, sheet < 640 ? '' : `${Math.round((1 - now.floor / now.price) * 100)}% room to fall`, {
      side: px > edge - 150 * pixelX ? 'left' : 'right',
      middle,
      opacity: broke == null && foot - py > 26 * pixelY ? 1 : 0,
    }),
    pen: { transform: at(px, py) },
    hint: { text: hint, transform: hintAt, 'data-side': broke == null ? 'middle' : 'right' },
  };
}

/** What became of the two loans, for the texts beside the sheet. */
export function verdictsAt(prices: readonly number[], drop: number) {
  const { kept, bare } = loansOn(prices, drop);
  const left = (run: readonly Moment[]) => number(Math.max(0, run.at(-1)!.money));
  const how = (run: readonly Moment[]) => {
    const { money, sold } = run.at(-1)!;
    return `of 10,000 USDT, ${sold ? 'sold' : 'open'}${money <= -1 ? `, ${number(-money)} still owed` : ''}`;
  };
  return { 'kept-left': left(kept), 'kept-how': how(kept), 'bare-left': left(bare), 'bare-how': how(bare) };
}

/** The same as a sentence. */
export function toldAt(prices: readonly number[], drop: number) {
  const now = verdictsAt(prices, drop);
  return `With Floorkeeper: ${now['kept-left']} ${now['kept-how']}. Without: ${now['bare-left']} ${now['bare-how']}.`;
}

/** Where the pen is, for whoever does not see it. */
export const spokenAt = (prices: readonly number[]) => `Hour ${prices.length - 1}, ${Math.round(prices.at(-1)! * 100)}% of the price at the start`;
