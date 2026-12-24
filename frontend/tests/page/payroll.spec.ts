import { expect, test, type Page } from '@playwright/test';
import { empty } from '@/drawing/payroll';
import { date } from '@/lib/format';
import { payroll } from '@/lib/results';
import { year } from '@/scenes/payroll';
import { hold } from './pins';
import { rest, troubles } from './texts';
import { swipe } from './touch';

const dateOf = (day: number) => `${date(payroll.time(Math.round(day)))}.`;
const day = (page: Page) => page.locator('.payroll [data-read="day"]');
const treasury = (page: Page) => page.getByRole('slider', { name: 'A year of a payroll treasury in ether' });

/** Scrolls the page to a share of the scene and waits until the drawing has come along. Gives the day that belongs there. */
async function go(page: Page, share: number) {
  const place = await hold(page, '.payroll', share);
  expect(place).toBeCloseTo(share, 2);
  await expect(day(page)).toHaveText(dateOf(year.timeAt(place)));
  return year.timeAt(place);
}

test('the year follows the scroll, and every payday that has come is marked', async ({ page }) => {
  await page.goto('/');
  for (const share of [0, 0.3, 0.6, 1, 0.45]) {
    const now = await go(page, share);
    const due = payroll.due.filter((payday) => payday <= now).length;
    await expect(page.locator('.wages i.on')).toHaveCount(2 * due);
    await expect(page.locator('.payroll')).toHaveAttribute('data-empty', String(now >= empty));
  }
});

test('a day that has passed can be read, and one that is still to come brings the page there', async ({ page }) => {
  await page.goto('/');
  const now = await go(page, 0.5);
  const plot = (await page.locator('.payroll .plot').boundingBox())!;
  const at = (day: number): [number, number] => [plot.x + (plot.width * day) / payroll.last, plot.y + 150];
  await page.mouse.move(...at(40));
  await expect(day(page)).toHaveText(dateOf(40));
  await page.mouse.move(...at(300));
  await expect(day(page)).toHaveText(dateOf(now));
  await page.mouse.click(...at(300));
  await page.mouse.move(plot.x + 5, plot.y - 200);
  await expect(day(page)).toHaveText(dateOf(300));
});

test('the arrow keys read the year day by day', async ({ page }) => {
  await page.goto('/');
  await go(page, 1);
  await rest(page, '.payroll');
  await treasury(page).evaluate((box) => box.focus({ preventScroll: true }));
  await page.keyboard.press('ArrowLeft');
  await expect(day(page)).toHaveText(dateOf(payroll.last - 1));
  await page.keyboard.press('PageDown');
  await expect(treasury(page)).toHaveAttribute('aria-valuenow', String(payroll.last - 13));
  await expect(treasury(page)).toHaveAttribute('aria-valuetext', new RegExp(`^${dateOf(payroll.last - 13)} 1 wage to pay, 10,000 USDT\\.`));
  await page.keyboard.press('Home');
  await expect(day(page)).toHaveText(dateOf(0));
});

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('a swipe sideways reads a day that has passed, and a swipe up only scrolls', async ({ page }) => {
    await page.goto('/');
    await go(page, 0.7);
    const plot = (await page.locator('.payroll .plot').boundingBox())!;
    const [x, y] = [plot.x + plot.width * 0.5, plot.y + plot.height * 0.7];
    const top = await page.evaluate(() => scrollY);
    await swipe(page, [x, y], [-90, 0]);
    await expect(day(page)).toHaveText(dateOf(((x - 90 - plot.x) / plot.width) * payroll.last));
    expect(await page.evaluate(() => scrollY)).toBe(top);
    await swipe(page, [x, y], [0, -160]);
    await rest(page, '.payroll .pin');
    expect((await page.evaluate(() => scrollY)) - top).toBeGreaterThan(110);
  });
});

for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1280, 720], [1440, 900]] as const) {
  test(`no label is in the way of another on the way at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.addStyleTag({ content: '* { transition: none !important }' });
    for (const share of [0, 0.25, 0.5, 0.62, 0.75, 1]) {
      await go(page, share);
      expect(await troubles(page, '.payroll')).toEqual([]);
    }
  });
}
