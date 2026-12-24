import loanFile from '@/data/loan.json' with { type: 'json' };
import payrollFile from '@/data/payroll.json' with { type: 'json' };

const HOUR = 3_600_000;

/** When a strategy looks for the `i`th time: at the first price, and from then on at every step counted from midnight. */
const clock = (start: string, hours: number) => (i: number) =>
  i ? (Math.floor(Date.parse(start) / (hours * HOUR)) + i) * hours * HOUR : Date.parse(start);

/** A year of one loan, with a value for each check. Money is in USDT, `short` in bitcoin. */
export const loan = {
  ...loanFile,
  time: clock(loanFile.start, 4),
  last: loanFile.price.length - 1,
  /** The check at which the lender has sold the coins of the loan without the guard. */
  soldAt: loanFile.without.floor.length,
};

/** How a loan went: when the lender sold it, or empty when it stayed open all year, and the money left. */
export interface Outcome {
  sold: string;
  left: number;
}

export interface Loan {
  coin: string;
  opened: string;
  without: Outcome;
  guarded: Outcome;
}

export const loans: readonly Loan[] = (loanFile.loans as [string, string, string, number, string, number][]).map(
  ([coin, opened, sold, left, soldGuarded, leftGuarded]) => ({
    coin,
    opened,
    without: { sold, left },
    guarded: { sold: soldGuarded, left: leftGuarded },
  }),
);

export const falls = loanFile.october.falls as [coin: string, percent: number][];

const dayOf = clock(payrollFile.start, 24);

/** A year of a payroll, with a value for each day. */
export const payroll = {
  ...payrollFile,
  time: dayOf,
  last: payrollFile.money.length - 1,
  /** The days on which a wage is paid. */
  due: payrollFile.paydays.map((payday) => payrollFile.money.findIndex((_, day) => dayOf(day) >= Date.parse(payday))),
};

const count = <T>(all: readonly T[], which: (one: T) => boolean) => all.filter(which).length;
const hundreds = (value: number) => Math.round(value / 100) * 100;
const average = (values: readonly number[]) => hundreds(values.reduce((sum, value) => sum + value) / values.length);

/** The value that a share of all values does not exceed. */
function below(values: readonly number[], share: number) {
  const sorted = values.toSorted((a, b) => a - b);
  const at = (sorted.length - 1) * share;
  const low = sorted[Math.floor(at)]!;
  return hundreds(low + (sorted[Math.ceil(at)]! - low) * (at % 1));
}

export const bitcoin = loans.filter((one) => one.coin === 'BTC');
const october = loans.filter((one) => one.guarded.sold > loanFile.october.at && one.guarded.sold.startsWith('2025-10-10'));
const money = [bitcoin.map((one) => one.guarded.left), bitcoin.map((one) => one.without.left), loanFile.noLoan];

/** What the sentences of the page say. */
export const facts = {
  loans: loans.length,
  sold: count(loans, (one) => one.without.sold !== ''),
  soldGuarded: count(loans, (one) => one.guarded.sold !== ''),
  saved: count(loans, (one) => one.without.sold !== '' && one.guarded.sold === ''),
  soldInOctober: october.length,
  belowZeroInOctober: count(october, (one) => one.guarded.left < 0),
  coinsPastTheSetting: count(falls, ([, percent]) => percent > 50),
  bitcoin: bitcoin.length,
  less: count(bitcoin, (one) => one.guarded.left < one.without.left),
  more: count(bitcoin, (one) => one.guarded.left > one.without.left),
  wagesPaidWithout: count(payroll.due, (day) => payroll.without[day]! >= 0),
  /** Bitcoin loans with the guard, without it, and bitcoin without a loan. */
  worth: {
    sold: [count(bitcoin, (one) => one.guarded.sold !== ''), count(bitcoin, (one) => one.without.sold !== '')],
    tenth: money.map((values) => below(values, 0.1)),
    half: money.map((values) => below(values, 0.5)),
    average: money.map(average),
  },
};
