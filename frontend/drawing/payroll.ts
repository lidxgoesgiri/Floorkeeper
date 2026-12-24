import { date, number } from '@/lib/format';
import { facts, payroll } from '@/lib/results';
import { cells, pillar } from './letters';
import type { Part, Picture } from './picture';
import { at, between, clamp, line, SIDE, soft, type Point } from './plot';

const TOP = Math.max(...payroll.money, ...payroll.without) * 1.04;
const BOTTOM = -42_000;
/** The floor starts left of the first day and goes on after the last. The page cuts it off. */
const [LEFT, RIGHT] = [-600, SIDE + 600];

export const x = (day: number) => (day / payroll.last) * SIDE;
export const y = (money: number) => ((TOP - money) / (TOP - BOTTOM)) * SIDE;

const paydays = payroll.due.map((day) => x(day));
export const WAGES = paydays.length;

/** The day on which the money without the guard runs out. */
export const empty = payroll.without.findIndex((money) => money < 0);

/** The year as it was. */
export const year = {
  money: line(payroll.money.map((money, day) => [x(day), y(money)])),
  without: line(payroll.without.map((money, day) => [x(day), y(money)])),
};

/** In every month the floor stands on the number of wages still to pay, 1,000 high, to be stretched to its height. The cut is the one with the nearer proportions. */
export const months = paydays.map((payday, month) => {
  const left = (month ? paydays[month - 1]! : -280) + 40;
  const wages = WAGES - month;
  const number = (tall: boolean) => cells(String(wages), left, payday - 40, { gap: 40, tall }).map((cell) => pillar(cell, 1_000, () => 0, undefined, Infinity)).join('');
  return { wages, tall: wages > 2 ? number(true) : undefined, wide: wages < 7 ? number(false) : undefined };
});

/** Wages paid by a day. A payday takes its step off the floor within the next five days. */
const paidBy = (day: number) => payroll.due.reduce((paid, payday) => paid + soft(clamp((day - payday) / 5, 0, 1)), 0);

/** The treasury on a day of the year: the past as it was, and from here on a floor that every payday lowers by one step. */
export function payrollAt(day: number): Picture {
  const paid = paidBy(day);
  const level = (month: number, share = 1) => y((WAGES - Math.min(month, paid)) * payroll.wage * share);
  const floor = (share: number): Point[] => [
    [LEFT, level(0, share)],
    ...paydays.flatMap((payday, month): Point[] => [[payday, level(month, share)], [payday, month < WAGES - 1 ? level(month + 1, share) : y(0)]]),
    [RIGHT, y(0)],
  ];
  const over = day >= payroll.last;
  return {
    payroll: { 'data-empty': day >= empty, 'data-end': day >= payroll.last - 1 },
    past: { clipPath: `inset(-20px ${over ? '-60px' : `${(100 - x(day) / 100).toFixed(3)}%`} -20px -20px)` },
    ...Object.fromEntries(
      months.map((_, month): [string, Part] => [
        `month-${month}`,
        { transform: `translateY(${level(month).toFixed(1)}px) scaleY(${((y(0) - level(month)) / 1_000).toFixed(4)})` },
      ]),
    ),
    paint: { d: between(floor(1.02), floor(1)) },
    edge: { d: line(floor(1)) },
  };
}

/** The wages paid by a day, with the guard and without it. */
export function wagesAt(day: number) {
  const due = payroll.due.filter((payday) => payday <= day).length;
  return { 'paid-kept': String(due), 'paid-bare': String(Math.min(due, facts.wagesPaidWithout)) };
}

/** What a day of the year says. */
export function spokenAt(day: number) {
  const wages = WAGES - payroll.due.filter((payday) => payday <= day).length;
  const owed = wages ? `${wages} ${wages === 1 ? 'wage' : 'wages'} to pay, ${number(wages * payroll.wage)} USDT.` : 'No wage is left to pay.';
  const without = payroll.without[day]!;
  return {
    day: `${date(payroll.time(day))}.`,
    text: `${owed} The team has ${number(payroll.money[day]!)} with Floorkeeper. Without it, ${without < 0 ? `${number(-without)} is missing` : `the team has ${number(without)}`}.`,
  };
}

/** The mark of the day that is being read. */
export const readingAt = (day: number): Picture => ({
  bar: { transform: at(x(day), 0) },
  'bar-kept': { transform: at(x(day), y(payroll.money[day]!)) },
  'bar-bare': { transform: at(x(day), y(payroll.without[day]!)) },
});
