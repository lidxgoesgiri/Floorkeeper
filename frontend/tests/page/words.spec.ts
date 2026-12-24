import { expect, test } from '@playwright/test';
import loanFile from '@/data/loan.json' with { type: 'json' };
import { FLOOR, SHORT, valuesAt } from '@/drawing/check';
import { COINS } from '@/drawing/wall';
import { dayOfYear, hour, number, wholeMonth } from '@/lib/format';
import { SAFETY } from '@/lib/guard';
import { facts, loans, payroll } from '@/lib/results';

test.use({ javaScriptEnabled: false });

const inWords = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

test('the numbers written into the texts are those of the results', async ({ page }) => {
  await page.goto('/');
  const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');

  const [before, worst, after] = [valuesAt(1), valuesAt(2), valuesAt(4)];
  const months = loans.map((loan) => loan.opened).toSorted();
  const { at } = loanFile.october;
  const sentences = [
    `coins worth ${number(before.coins)} USDT, with ${number(before.owed)} of that borrowed`,
    `You owe ${number(before.owed)}, so the floor is ${number(FLOOR)}. The coins can lose ${(1 - FLOOR / before.coins) * 100}% before they meet it.`,
    `If the coins halved before the next check, they would land at ${number(worst.supposed)}, under the floor.`,
    `The rule sells ${number(SHORT)} USDT of the perpetual contract: the floor times ${(SHORT / FLOOR).toFixed(2)}`,
    `(${SAFETY.toFixed(2)} − ${(before.coins / FLOOR).toFixed(2)} × 0.50) ÷ 0.50`,
    `The short has earned ${number(after.earned)}, so you owe ${number(after.owed)} and the floor is ${number(Math.floor(after.floor))}.`,
    `${facts.loans} loans, one a month in ${inWords[COINS.length]} coins`,
    `opened between ${wholeMonth(months[0]!)} and ${wholeMonth(months.at(-1)!)}`,
    `On ${dayOfYear(at)} ${new Date(at).getUTCFullYear()} ${inWords[facts.coinsPastTheSetting]} coins lost more than half of their price between two checks.`,
    `after the check at ${hour(at)} UTC`,
    `All ${inWords[payroll.due.length]} wages get paid. Without it the money runs out after the ${inWords[facts.wagesPaidWithout]}h.`,
  ];
  for (const sentence of sentences) expect(text).toContain(sentence);
});
