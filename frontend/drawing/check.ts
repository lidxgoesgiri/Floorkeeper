import { SAFETY } from '@/lib/guard';
import { number } from '@/lib/format';
import { cells, pillar } from './letters';
import { measure } from './measure';
import type { Picture } from './picture';
import { at, between, clamp, line, percent, SIDE, soft, type Point, type View } from './plot';

/** One check of the first loan, in USDT: 20,000 in coins, 10,000 owed, sold when the debt is 80% of the coins, set to survive a fall of half. */
const COINS = 20_000;
const OWED = 10_000;
const DROP = 0.5;
export const FLOOR = OWED / 0.8;
/** The floor times (1.10 - 1.60 x 0.50) / 0.50. */
export const SHORT = FLOOR * ((SAFETY - (COINS / FLOOR) * (1 - DROP)) / DROP);

/** The drawing shows 22,000 USDT. The letters stand a little below its lower edge. */
export const y = (value: number) => (1 - value / 22_000) * SIDE;
const GROUND = 10_714;
/** Where the price is drawn: over the open part of the L. */
export const PRICE_AT = 2_860;
const REACH = 0.24 * SIDE;

const words = {
  wide: cells('FLOOR', 0, 9_880, { gap: 167 }),
  tall: cells('FLOOR', 205, 9_795, { gap: 154, tall: true }),
};
const flat = {
  wide: words.wide.map((cell) => pillar(cell, 1_000, () => 0, undefined, Infinity)).join(''),
  tall: words.tall.map((cell) => pillar(cell, 1_000, () => 0, undefined, Infinity)).join(''),
};

/** A move that waits a fifth of the way at both ends, so that the drawing stands still while a text is read. */
const steps = (at: number) => Math.floor(at) + soft(clamp(((at % 1) - 0.2) / 0.6, 0, 1));

/** What the drawing shows between the texts: 0 before the loan, and 1 to 4 at the four texts. */
export function valuesAt(step: number) {
  const done = steps(step);
  const [suppose, sell, fall] = [1, 2, 3].map((before) => clamp(done - before, 0, 1)) as [number, number, number];
  const earned = SHORT * DROP * fall;
  const owed = OWED * clamp(step / 0.86, 0, 1) - earned;
  return {
    suppose,
    sell,
    fall,
    earned,
    owed,
    floor: owed / 0.8,
    coins: COINS * (1 - DROP * fall),
    supposed: COINS * (1 - DROP * suppose),
    short: SHORT * soft(clamp(sell / 0.45, 0, 1)),
  };
}

/** The large numbers beside the drawing. Each is the one that moves in it. */
export function figuresAt(step: number) {
  const { supposed, short, floor } = valuesAt(step);
  return { supposed: number(supposed), short: number(short), floor: number(Math.floor(floor)) };
}

export function checkAt(step: number, view: View): Picture {
  const { suppose, sell, fall, earned, owed, floor, coins, supposed, short } = valuesAt(step);
  const cut = view.tall ? 'tall' : 'wide';
  const [foot, safe] = [y(floor), y(floor * SAFETY)];
  const margin = foot - safe;

  // The supposed fall opens the floor like two trapdoors, and the letters under them give way. It was only supposed, so it closes again.
  const low = y(supposed);
  const sag = Math.max(0, low - foot) * clamp(1 - sell * 3, 0, 1);
  const upright = view.h / view.w; // a door keeps its length on the screen
  const slip = REACH - Math.sqrt(REACH ** 2 - Math.min(sag * upright, REACH) ** 2);
  const doors: Point[][] = sag
    ? [
        [[0, foot], [PRICE_AT - REACH, foot], [PRICE_AT - slip, foot + sag]],
        [[PRICE_AT + slip, foot + sag], [PRICE_AT + REACH, foot], [SIDE, foot]],
      ]
    : [[[0, foot], [SIDE, foot]]];

  // The short is as high as 0.60 of the floor. It is cut from the letters, set on top of them, and gets heavy when the price falls.
  const lift = soft(clamp((sell - 0.45) / 0.55, 0, 1));
  const high = (short / 22_000) * SIDE;
  const under = y(0) + (foot - y(0)) * lift;

  return {
    [cut]: sag
      ? { d: words[cut].map((cell) => pillar(cell, GROUND, (x) => foot + sag * Math.max(0, 1 - Math.abs(x - PRICE_AT) / REACH), undefined, 60)).join(''), transform: 'none' }
      : { d: flat[cut], transform: `translateY(${foot.toFixed(1)}px) scaleY(${((GROUND - foot) / 1_000).toFixed(4)})` },
    edge: { d: doors.map((door) => line(door)).join('') },
    paint: { d: doors.map((door) => between(door.map(([x, height]): Point => [x, height - margin]), door)).join('') },
    ground: { transform: at(SIDE, safe) },
    floor: { text: number(Math.floor(floor)) },
    owed: { text: number(owed) },

    supposed: { opacity: suppose && clamp(1 - sell * 3, 0, 1) },
    'supposed-line': { d: `M${PRICE_AT} ${y(COINS).toFixed()}V${low.toFixed()}` },
    'supposed-end': { transform: at(PRICE_AT, low) },
    'supposed-cross': { opacity: suppose > 0.75 ? 1 : 0 },
    'supposed-text': { opacity: suppose > 0.97 ? 1 : 0 },

    short: { top: percent(under - high), height: percent(high), opacity: sell ? 1 : 0 },
    gain: { height: `${+((earned / SHORT) * 100).toFixed(2)}%` },
    'short-text': { opacity: +clamp(lift * 4 - 2.4, 0, 1).toFixed(3) }, // once it is clear of the letters
    earned: { text: fall ? `${number(earned)} earned` : 'nothing earned yet' },

    coins: { transform: at(0, y(coins)) },
    worth: { text: number(coins) },
    // The measure makes room for the supposed fall.
    ...measure('room', PRICE_AT, y(coins), foot, `${((1 - floor / coins) * 100).toFixed(1).replace('.0', '')}% room`, {
      middle: y(coins) + (safe - y(coins)) * (view.tall ? 0.64 : 0.5),
      opacity: foot - y(coins) > (26 / view.h) * SIDE ? +Math.max(1 - suppose * 3, sell * 3 - 2, 0).toFixed(3) : 0,
    }),
  };
}
