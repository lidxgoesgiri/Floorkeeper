/**
 * Every drawing has this many units on each side, whatever its shape on the screen, so the server can draw it before anyone knows its size.
 * Lines keep their width when it is stretched, and texts are HTML on top of it.
 */
export const SIDE = 10_000;

/** The size of a drawing in pixels, as if its texts had their usual size, and whether it is narrow enough for the tall cut of the letters. */
export interface View {
  w: number;
  h: number;
  tall: boolean;
}

export type Point = readonly [x: number, y: number];

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Slow at both ends. */
export const soft = (share: number) => share * share * (3 - 2 * share);

/** The `d` of a line through points. After the first, each is written as whole units from the one before, which halves its length. */
export function line(points: Iterable<Point>): string {
  let start = '';
  let atX = 0;
  let atY = 0;
  const steps: string[] = [];
  for (const point of points) {
    const x = Math.round(point[0]);
    const y = Math.round(point[1]);
    if (!start) start = `M${x} ${y}`;
    else if (x !== atX || y !== atY) steps.push(`${x - atX}${y < atY ? '' : ' '}${y - atY}`);
    atX = x;
    atY = y;
  }
  return steps.length ? `${start}l${steps.join(' ')}` : start;
}

/** The area between two lines that run the same way. */
export const between = (above: readonly Point[], below: readonly Point[]) => `${line([...above, ...below.toReversed()])}z`;

export const percent = (units: number) => `${+((units / SIDE) * 100).toFixed(2)}%`;

/** Puts a mark at a place of the drawing. Its distance from there in pixels is up to the stylesheet. */
export const at = (x: number, y: number) => `translate(${+((x / SIDE) * 100).toFixed(3)}cqw, ${+((y / SIDE) * 100).toFixed(3)}cqh)`;
