import { expect, test } from '@playwright/test';
import { blockAt, blocks, boxOf, COINS, HOME, momentAt, MONTHS, nextTo, wallAt, WITH, WITHOUT } from '@/drawing/wall';
import { month } from '@/lib/format';
import { facts, loans } from '@/lib/results';

const places = (from: number, to: number) => Array.from({ length: 80 }, (_, n) => from + ((to - from) * n) / 80);
const soldBefore = (time: number) => loans.filter(({ without }) => without.sold && Date.parse(without.sold) < time).length;
const find = (coin: string, opened: string) => blocks.findIndex(({ loan }) => loan.coin === coin && loan.opened === opened);
const rising = (values: readonly number[]) => values.every((value, n) => !n || value >= values[n - 1]!);

test('the wall ends with the sales of the results, without the guard and with it', () => {
  for (const [moment, which, sold, saved, by] of [
    [WITHOUT, 'without', facts.sold, 0, 'without Floorkeeper'],
    [WITH, 'guarded', facts.soldGuarded, facts.saved, 'with Floorkeeper'],
  ] as const) {
    const { states, texts } = wallAt(moment);
    expect(texts).toMatchObject({ sold: String(sold), by });
    expect(COINS.map((_, row) => texts[`sold-${row}`])).toEqual(COINS.map((coin) => String(loans.filter((loan) => loan.coin === coin && loan[which].sold).length)));
    expect(states.filter((state) => state === 'saved')).toHaveLength(saved);
    expect(states).not.toContain('ahead');
  }
});

test('in the years, the wall shows the loans of the day that is written', () => {
  const wrong: string[] = [];
  const days = places(0.02, 0.56).map((place) => {
    const { states, texts } = wallAt(momentAt(place));
    const day = Date.parse(`${texts.by!.replace(/^by /, '')} UTC`);
    // In a crash many are sold on one day, and they fall one after the other.
    const sold = Number(texts.sold);
    if (!(sold >= soldBefore(day) && sold <= soldBefore(day + 86_400_000))) wrong.push(`${texts.by}: ${sold} sold`);
    for (const [n, { loan }] of blocks.entries())
      if ((states[n] === 'ahead') !== Date.parse(loan.opened) > day) wrong.push(`${texts.by}: ${loan.coin} ${loan.opened} is ${states[n]}`);
    return day;
  });
  expect(wrong).toEqual([]);
  expect(rising(days)).toBe(true);
  expect(new Set(days).size).toBeGreaterThan(50);
});

test('the guard passes month after month, and the month that is written has it in all ten coins', () => {
  const [bare, kept] = [wallAt(WITHOUT).states, wallAt(WITH).states];
  const wrong: string[] = [];
  const written = places(0.68, 0.92).map((place) => {
    const { states, texts } = wallAt(momentAt(place));
    const last = Array.from({ length: MONTHS }, (_, n) => `with it to ${month(Date.UTC(2020, 1 + n))}`).indexOf(texts.by!);
    for (const [n, { column, loan }] of blocks.entries())
      if ((column <= last && states[n] !== kept[n]) || (column > last + 2 && states[n] !== bare[n])) wrong.push(`${texts.by}: ${loan.coin} ${loan.opened} is ${states[n]}`);
    return last;
  });
  expect(wrong).toEqual([]);
  expect(rising(written)).toBe(true);
  expect(written[0]).toBeGreaterThan(0);
  expect(new Set(written).size).toBeGreaterThan(50);
});

test('the reading goes from sale to sale, up to the loan of the first screen', () => {
  expect(HOME).toBe(find('BTC', '2025-10'));
  expect(blocks[wallAt(momentAt(0)).latest]!.loan.without.sold).toBe(loans.flatMap(({ without }) => without.sold || []).toSorted()[0]);
  for (const place of [0.6, 0.8, 1]) expect(wallAt(momentAt(place)).latest).toBe(HOME);
  const read = places(0.02, 0.56).map((place) => wallAt(momentAt(place)));
  expect(read.slice(5).map(({ latest, states }) => states[latest])).toEqual(read.slice(5).map(() => 'sold'));
  expect(new Set(read.map(({ latest }) => blocks[latest]!.loan.coin)).size).toBeGreaterThan(5);
});

test('a line goes along with the day and then with the guard, and is not there when the wall rests', () => {
  const line = (place: number) => wallAt(momentAt(place)).picture.scan!;
  expect([0, 0.6, 1].map((place) => line(place).opacity)).toEqual([0, 0, 0]);
  expect([0.1, 0.3, 0.7, 0.9].map((place) => line(place).opacity)).toEqual([1, 1, 1, 1]);
  expect(new Set([0.1, 0.3, 0.7, 0.9].map((place) => line(place).transform)).size).toBe(4);
});

test('the arrow keys pass over a coin that was not listed yet, and stop at the edges', () => {
  const [bnb, xrp, first, last] = [find('BNB', '2020-03'), find('XRP', '2020-03'), find('BTC', '2022-01'), find('AVAX', '2022-01')];
  expect(nextTo(bnb, 'ArrowDown')).toBe(xrp);
  expect(nextTo(xrp, 'ArrowUp')).toBe(bnb);
  expect(nextTo(bnb, 'ArrowRight')).toBe(find('BNB', '2020-04'));
  expect(nextTo(bnb, 'ArrowLeft')).toBe(bnb);
  expect(nextTo(find('BTC', '2025-12'), 'ArrowRight')).toBe(find('BTC', '2025-12'));
  expect(nextTo(first, 'ArrowUp')).toBe(first);
  expect(nextTo(last, 'ArrowDown')).toBe(last);
  expect(nextTo(first + 71, 'Home')).toBe(find('ETH', '2020-02'));
  expect(nextTo(first, 'End')).toBe(find('BTC', '2025-12'));
  expect(nextTo(first, 'Tab')).toBeNull();
});

test('every place of the wall belongs to a loan', () => {
  expect(blocks.map(({ row, column }) => blockAt((column + 0.5) / MONTHS, (row + 0.5) / COINS.length))).toEqual(blocks.map((_, n) => n));
  expect(blockAt(0, 0.35)).toBe(find('SOL', '2020-10')); // Solana was listed later
  expect(blockAt(-0.2, -0.2)).toBe(find('BTC', '2020-02'));
  expect(blockAt(1.2, 1.2)).toBe(find('AVAX', '2025-12'));
});

test('blocks stand in whole pixels and never touch, whatever the size of the wall', () => {
  for (const [w, h, gap] of [[246, 280, 1], [517, 560, 2], [1_019, 203, 2], [1_253, 380, 2], [2_506, 921, 4]] as const) {
    const boxes = blocks.map((block) => boxOf(block, w, h, gap));
    const wrong = boxes.filter(
      ([left, top, width, height], n) =>
        ![left, top, width, height].every(Number.isInteger) ||
        !(left >= 0 && top >= 0 && left + width <= w && top + height <= h && width > 0 && height > h / 20) ||
        (blocks[n + 1]?.row === blocks[n]!.row && boxes[n + 1]![0] <= left + width),
    );
    expect(wrong, `${w} x ${h}`).toEqual([]);
  }
});
