import glyphs from './glyphs.json' with { type: 'json' };
import { line, type Point } from './plot';

/** The outline of a letter: `w` is its width when it is 1 high, and every point has x from 0 to 1 and its height above the ground. */
interface Glyph {
  w: number;
  rings: Point[][];
}

const cuts = glyphs as unknown as Record<'wide' | 'tall', Record<string, Glyph>>;

export interface Cell {
  left: number;
  right: number;
  rings: Point[][];
}

/** Where each letter of a word stands between left and right. */
export function cells(word: string, left: number, right: number, { gap = 0, tall = false } = {}): Cell[] {
  const letters = [...word].map((letter) => cuts[tall ? 'tall' : 'wide'][letter]!);
  const scale = (right - left - gap * (letters.length - 1)) / letters.reduce((sum, { w }) => sum + w, 0);
  let next = left;
  return letters.map(({ w, rings }) => {
    const cell = { left: next, right: next + w * scale, rings };
    next = cell.right + gap;
    return cell;
  });
}

/**
 * A letter that holds up a floor: it reaches from the foot to the line above it.
 * `smooth` is the same line without its small moves, which keeps the inside of the letter readable.
 * Flat bars are cut into pieces of at most `piece` units, so that they can bend with the line. Below the bars that matters less.
 */
export function pillar({ left, right, rings }: Cell, foot: number, floor: (x: number) => number, smooth = floor, piece = 20) {
  const width = right - left;
  return rings
    .map((ring) => {
      const points: Point[] = [];
      let [u0, v0] = ring.at(-1)!;
      for (const [u, v] of ring) {
        const pieces = Math.max(1, Math.ceil((Math.abs(u - u0) * width) / (Math.max(v0, v) > 0.6 ? piece : 6 * piece)));
        for (let i = 1; i <= pieces; i++) {
          const x = left + (u0 + ((u - u0) * i) / pieces) * width;
          const high = v0 + ((v - v0) * i) / pieces;
          const calm = smooth(x);
          points.push([x, foot - high * (foot - calm) - high ** 9 * (calm - floor(x))]);
        }
        [u0, v0] = [u, v];
      }
      return `${line(points)}z`;
    })
    .join('');
}

/** A moving average, twice: the same line without its small moves. */
export function calm(values: readonly number[], reach: number) {
  const once = (list: readonly number[]) =>
    list.map((_, i) => {
      const near = list.slice(Math.max(0, i - reach), i + reach + 1);
      return near.reduce((sum, value) => sum + value) / near.length;
    });
  return once(once(values));
}
