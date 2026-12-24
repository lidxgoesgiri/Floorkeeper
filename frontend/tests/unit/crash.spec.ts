import { expect, test } from '@playwright/test';
import { checkAt, figuresAt } from '@/drawing/check';
import { crashAt, HOURS, penned, pricesOf, verdictsAt, type Crash } from '@/drawing/crash';

const view = { w: 848, h: 659, tall: false };

test('the pen writes the hours between when it goes right, and takes hours back when it goes left', () => {
  const near = (...prices: number[]) => prices.map((price) => expect.closeTo(price, 9));
  expect(penned([1, 0.9], 5, 0.5)).toEqual(near(1, 0.9, 0.8, 0.7, 0.6, 0.5));
  expect(penned([1, 0.9, 0.8, 0.7], 2, 0.5)).toEqual(near(1, 0.9, 0.5));
  expect(penned([1, 0.9], 1, 0.4)).toEqual(near(1, 0.4));
});

test('what becomes of the two loans in the ready-made crashes', () => {
  const states = (name: Crash, drop: number) => {
    const { 'data-kept': kept, 'data-bare': bare } = crashAt(pricesOf(name), drop, view).crash!;
    return [kept, bare];
  };
  // Set to survive a fall of half, only the one of three quarters between two checks breaks the loan with the guard.
  for (const name of ['slide', 'night', 'bounce'] as const) expect(states(name, 0.5)).toEqual(['open', 'sold']);
  expect(states('cliff', 0.5)).toEqual(['sold', 'sold']);
  expect(crashAt(pricesOf('cliff'), 0.5, view).hint!.text).toMatch(/^Fell 7\d% between two checks$/);
  expect(verdictsAt(pricesOf('cliff'), 0.5)).toMatchObject({ 'kept-left': '618', 'kept-how': 'of 10,000 USDT, sold' });
  expect(verdictsAt(pricesOf('cliff'), 0.4)).toMatchObject({ 'kept-left': '0', 'kept-how': 'of 10,000 USDT, sold, 1,439 still owed' });
  // A setting of 55% is enough: at the last check before it the coins had more room than the loan began with.
  expect(states('cliff', 0.55)).toEqual(['open', 'sold']);
});

test('the pictures of a crash leave the sheet for whole, and only its label says where the pen is wanted', () => {
  const open = crashAt([1, 1], 0.5, view);
  expect(open.hint!.text).toBe('Drag from anywhere');
  expect(crashAt([1, 1], 0.5, view, { quiet: true }).hint!.text).toBe('');
  expect(crashAt(Array(HOURS + 1).fill(1), 0.5, view).pen!.transform).toBe('translate(100cqw, 24.242cqh)');
});

test('the numbers beside the drawing of one check move with it and end at what the texts say', () => {
  expect(figuresAt(1)).toEqual({ supposed: '20,000', short: '0', floor: '12,500' });
  expect(figuresAt(2)).toEqual({ supposed: '10,000', short: '0', floor: '12,500' });
  expect(figuresAt(3)).toEqual({ supposed: '10,000', short: '7,500', floor: '12,500' });
  expect(figuresAt(4)).toEqual({ supposed: '10,000', short: '7,500', floor: '7,812' });
  expect(checkAt(4, view).floor!.text).toBe('7,812');
});
