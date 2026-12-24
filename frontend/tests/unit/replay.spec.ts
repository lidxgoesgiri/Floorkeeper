import { expect, test } from '@playwright/test';
import { floorOf, lifted, pushed, replayAt, RISE_MS, x, y } from '@/drawing/replay';
import { SIDE, type View } from '@/drawing/plot';
import { loan } from '@/lib/results';

const view: View = { w: 1440, h: 640, tall: false };
const CHECK = 700; // before the sale
const letters = Array.from({ length: 11 }, (_, n) => `wide-${n}`);

test('the floor ahead is level at the height of the day, and the sale and the end are told once they have come', () => {
  const day = replayAt(CHECK, view);
  expect(day['ahead-edge']!.d).toBe(`M${Math.round(x(CHECK))} ${Math.round(y(floorOf(CHECK)))}l${SIDE - Math.round(x(CHECK))} 0`);
  const told = (check: number) => ['data-sold', 'data-end'].map((flag) => replayAt(check, view).replay![flag as 'data-sold']);
  expect(told(loan.soldAt - 1)).toEqual([false, false]);
  expect(told(loan.soldAt)).toEqual([true, false]);
  expect(told(loan.last)).toEqual([true, true]);
  expect(replayAt(loan.last, view)['ahead-edge']!.d).toBe('');
});

test('a hand bends the floor ahead where it is, and never what has been drawn', () => {
  const still = replayAt(CHECK, view);
  const hand = replayAt(CHECK, view, pushed(CHECK, view, { x: 1100, by: 40 }));
  const changed = letters.filter((name) => hand[name]!.d !== still[name]!.d);
  expect(changed.length).toBeGreaterThan(0);
  expect(changed.length).toBeLessThan(6);
  expect(changed).not.toContain('wide-0');
  expect(hand.past).toEqual(still.past);
  expect(hand.room).toEqual(still.room);

  const front = pushed(CHECK, view, { x: 1100, by: 40 });
  expect(front.at((1100 / view.w) * SIDE) - y(floorOf(CHECK))).toBeCloseTo((40 / view.h) * SIDE);
  expect(front.at(x(CHECK))).toBeCloseTo(y(floorOf(CHECK)));
  // Under the price itself the floor does not move, wherever the hand is.
  expect(pushed(CHECK, view, { x: (x(CHECK) / SIDE) * view.w, by: 40 }).at(x(CHECK))).toBe(y(floorOf(CHECK)));
});

test('the letters lift the floor from the ground to its place, the left side first', () => {
  const halfway = lifted(CHECK, RISE_MS / 2);
  expect(lifted(CHECK, 0).at(9_000)).toBe(SIDE);
  expect(halfway.at(6_000)).toBeLessThan(halfway.at(9_000));
  expect(lifted(CHECK, RISE_MS).at(9_000)).toBe(y(floorOf(CHECK)));
  // While it rises there is no past yet: the floor is one strip from the left edge to the right.
  expect(replayAt(CHECK, view, halfway)['ahead-edge']!.d).toMatch(/^M0 /);
});
