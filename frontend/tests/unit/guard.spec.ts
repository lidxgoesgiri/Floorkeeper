import { expect, test } from '@playwright/test';
import { hedgeFor, runLoan } from '@/lib/guard';
import { loan } from '@/lib/results';

const COINS = 0.17507;
const yearly = { every: 1, own: loan.price[0]! * COINS - 10_000, borrowed: 10_000 };

test('the rule holds what the Engine held at every check of the year', () => {
  let above = 0;
  let below = 0;
  // At the first price the coins are bought; the short follows an hour later.
  for (let i = 1; i < loan.last; i++) {
    const price = loan.price[i]!;
    const floor = loan.floor[i]!;
    const wanted = Math.min((hedgeFor(price / floor, 0.5) * floor) / price, 1) * COINS;
    const missing = ((wanted - loan.short[i]!) * price) / (floor * COINS);
    above = Math.max(above, missing);
    below = Math.max(below, -missing);
  }
  // Up to 1% of the floor too little and 9% too much are not worth an order. An order is in steps of 0.001 BTC, 1% of the floor.
  expect(above).toBeLessThan(0.02);
  expect(below).toBeLessThan(0.1);
});

test('a loan run in the browser ends like the one in the Engine', () => {
  const months = new Set([...loan.price.keys()].filter((i) => i > 0 && new Date(loan.time(i)).toISOString().endsWith('-01T00:00:00.000Z')));
  const cost = (i: number) => (months.has(i) ? 50 : 0);
  const kept = runLoan(loan.price, { ...yearly, cost });
  const bare = runLoan(loan.price, { ...yearly, cost, guard: false });
  expect(months.size).toBe(12);
  expect(kept.at(-1)!.sold).toBe(false);
  expect(Math.abs(kept.at(-1)!.money - (loan.left - loan.funding + loan.fees))).toBeLessThan(150);
  // The Engine looks at every hour, the page has every fourth: it can only see the sale later.
  expect(bare.at(-1)!.sold).toBe(true);
  expect(bare.length - 1).toBeGreaterThanOrEqual(loan.soldAt);
  expect(bare.length - 1).toBeLessThan(loan.soldAt + 12);
});

test('a new loan survives the fall it is set for, and one fall much deeper breaks it', () => {
  const after = (fall: number, drop?: number) => runLoan([1, 1, 1, 1, 1 - fall, 1 - fall], { drop }).at(-1)!.sold;
  expect(after(0.5)).toBe(false);
  expect(after(0.65)).toBe(false);
  expect(after(0.71)).toBe(true);
  expect(after(0.2, 0.2)).toBe(false);
  expect(after(0.4, 0.2)).toBe(true);
});

test('no chain of falls within the setting breaks a loan', () => {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let run = 0; run < 2_000; run++) {
    const path = [1];
    while (path.length < 97) path.push(path.at(-1)! * (path.length % 4 === 0 ? 1 - random() * 0.5 : 1));
    expect(runLoan(path).at(-1)!.sold).toBe(false);
  }
});

test('money left without a guard is lost in full before the lender sells', () => {
  const bare = runLoan([1, 0.7, 0.6], { every: 1, guard: false });
  expect(bare.map((hour) => hour.sold)).toEqual([false, false, true]);
  expect(bare[1]!.money).toBeCloseTo(4_000);
  expect(bare[1]!.floor).toBeCloseTo(0.625);
});
