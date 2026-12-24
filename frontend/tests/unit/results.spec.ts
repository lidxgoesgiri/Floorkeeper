import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { facts, loan, loans, payroll, type Outcome } from '@/lib/results';

const entries = new URL('../../../backend/entries/', import.meta.url);
const text = (path: string) => readFileSync(new URL(path, entries), 'utf8');
const result = (path: string) => JSON.parse(text(`${path}/result.json`));
const ending = (path: string) => Number(result(path).currencies[0].endingBalance.toFixed(2));

/** The rows of a table as objects, by the names in its first line. */
const table = (path: string) => {
  const [names = '', ...rows] = text(path).trim().split('\n');
  return rows.map((row) => Object.fromEntries(row.split(',').map((value, i) => [names.split(',')[i], value])));
};

test('the loan is the one of the committed results', () => {
  const kept = result('loan');
  const [money] = kept.currencies;
  expect(loan.left).toBe(ending('loan'));
  expect(loan.fees).toBe(Number(money.totalCommissions.toFixed(2)));
  expect(loan.drawdownPercent).toBe(Number(money.maxDrawdownPercent.toFixed(2)));
  expect(loan.orders).toHaveLength(kept.totalOrders);
  expect(loan.interest).toBe(-kept.moduleCharges.reduce((sum: number, charge: { amount: number }) => sum + charge.amount, 0));
  expect(loan.without.left).toBe(ending('loan/compare/btc-no-guard'));
  expect(loan.last).toBe(365 * 6);
  expect(new Date(loan.time(loan.last)).toISOString()).toBe('2026-10-01T00:00:00.000Z');
  expect(new Date(loan.time(loan.soldAt)).toISOString()).toBe('2026-02-03T20:00:00.000Z');
});

test('money, price and floor tell the same debt at every check', () => {
  const coins = Number(result('loan').fills[0].lastQty);
  // What is owed is what the coins are worth less the money left, and the lender sells when it is 80% of their worth.
  const apart = loan.floor.slice(0, -1).map((floor, i) => Math.abs((loan.price[i]! - 0.8 * floor!) * coins - loan.money[i]!));
  expect(apart).toHaveLength(loan.last);
  expect(Math.max(...apart)).toBeLessThan(1);
});

test('every loan of the table is on the page', () => {
  const rows = new Map(table('loan/tables/loans.csv').map((row) => [`${row.coin} ${row.opened} ${row.setting}`, row]));
  expect(loans).toHaveLength(rows.size / 2);
  const wrong = loans.filter(({ coin, opened, without, guarded }) => {
    const same = (one: Outcome, setting: string) => {
      const row = rows.get(`${coin} ${opened} ${setting}`)!;
      return one.sold === row.liquidated_at && Math.abs(one.left - Number(row.ending_balance)) <= 0.5;
    };
    return !same(without, 'none') || !same(guarded, 'guard');
  });
  expect(wrong).toEqual([]);
});

test('the payroll is the one of the committed results', () => {
  expect(payroll.left).toBe(ending('payroll'));
  expect(payroll.leftWithout).toBe(ending('payroll/compare/eth-no-guard'));
  expect(payroll.money).toHaveLength(366);
  expect(payroll.due).toHaveLength(12);
  expect(payroll.without.filter((_, day) => payroll.due.includes(day) && payroll.without[day]! >= 0)).toHaveLength(facts.wagesPaidWithout);
});

test('the sentences of the page say what the tables say', () => {
  expect(facts).toEqual({
    loans: 687,
    sold: 386,
    soldGuarded: 81,
    saved: 308,
    soldInOctober: 71,
    belowZeroInOctober: 71,
    coinsPastTheSetting: 6,
    bitcoin: 71,
    less: 41,
    more: 30,
    wagesPaidWithout: 8,
    worth: {
      sold: [0, 25],
      tenth: [4700, 2300, 5400],
      half: [14300, 16700, 14800],
      average: [22700, 23800, 18200],
    },
  });
});
