import { expect, test } from '@playwright/test';
import { calm, cells, pillar } from '@/drawing/letters';
import { line } from '@/drawing/plot';

/** The points of a path that `line` wrote. */
function pointsOf(path: string) {
  const points: [number, number][] = [];
  for (const part of path.split('M').slice(1)) {
    const [x = 0, y = 0, ...steps] = part.match(/-?\d+/g)!.map(Number);
    points.push([x, y]);
    for (let i = 0; i < steps.length; i += 2) {
      const [atX, atY] = points.at(-1)!;
      points.push([atX + steps[i]!, atY + steps[i + 1]!]);
    }
  }
  return points;
}

test('a line written in steps passes through its points', () => {
  const points = Array.from({ length: 500 }, (_, i): [number, number] => [i * 3.3, 5_000 + 4_000 * Math.sin(i / 7)]);
  expect(pointsOf(line(points))).toEqual(points.map((point) => point.map(Math.round)));
  expect(line([[1, 2]])).toBe('M1 2');
  expect(line([])).toBe('');
});

test('the letters of a word fill its width with one gap between all of them', () => {
  for (const tall of [false, true]) {
    const word = cells('FLOORKEEPER', 0, 10_000, { gap: 80, tall });
    expect(word).toHaveLength(11);
    expect(word[0]!.left).toBeCloseTo(0);
    expect(word.at(-1)!.right).toBeCloseTo(10_000);
    for (const [i, cell] of word.entries()) if (i) expect(cell.left - word[i - 1]!.right).toBeCloseTo(80);
  }
});

test('every letter stands on the ground and touches the floor above it', () => {
  const floor = (x: number) => 3_000 + x / 5 + 200 * Math.sin(x / 90);
  for (const cell of cells('FLORKEPNSD0123456789', 0, 10_000, { gap: 60 })) {
    const points = pointsOf(pillar(cell, 9_000, floor, (x) => 3_000 + x / 5));
    const above = points.map(([x, y]) => floor(x) - y);
    expect(Math.max(...points.map(([, y]) => y))).toBe(9_000);
    expect(Math.max(...above)).toBeLessThan(9);
    expect(Math.max(...above)).toBeGreaterThan(-9);
  }
});

test('a smoothed line keeps its level and loses its small moves', () => {
  const rough = Array.from({ length: 400 }, (_, i) => 50 + (i % 2 ? 10 : -10));
  for (const value of calm(rough, 9)) expect(Math.abs(value - 50)).toBeLessThan(2);
});
