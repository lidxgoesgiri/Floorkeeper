import { expect, test, type Page } from '@playwright/test';
import { DEEPEST, frontAt, HOME, spokenAt } from '@/drawing/pairs';
import { bitcoin, falls } from '@/lib/results';
import { rest, troubles } from './texts';
import { swipe } from './touch';

const years = (page: Page) => page.getByRole('slider', { name: '71 bitcoin loans by the month they were opened' });
const spoken = (loan: number) => `${spokenAt(loan).money} ${spokenAt(loan).verdict}`;
const read = (page: Page) => page.locator('.cost .read');

/** Puts the top of a drawing at a share of the height of the window. */
async function put(page: Page, selector: string, share: number) {
  await page.evaluate(([selector, share]) => window.scrollTo({ top: scrollY + document.querySelector(selector)!.getBoundingClientRect().top - share * innerHeight, behavior: 'instant' }), [selector, share] as const);
  await rest(page, '.costs');
}

test('every dot leaves its ring as the drawing comes up, and the reading goes along to one loan', async ({ page }) => {
  await page.goto('/');
  const dots = async () => (await page.locator('.pairs .dot').getAttribute('d'))!.match(/M\d+ \d+/g)!;
  const rings = (await page.locator('.pairs .ring').getAttribute('d'))!.match(/M\d+ \d+/g)!;
  const end = await dots();
  await put(page, '.pairs', 0.89);
  expect((await dots()).filter((dot, n) => dot !== rings[n]).length).toBeLessThan(5);
  await put(page, '.pairs', 0.7);
  const front = frontAt((0.9 - 0.7) / 0.6);
  expect(front).toBeGreaterThan(0);
  expect(front).toBeLessThan(HOME);
  await expect(read(page)).toHaveText(spoken(front));
  await put(page, '.pairs', 0.25);
  expect(await dots()).toEqual(end);
  await expect(read(page)).toHaveText(spoken(HOME));
});

test('a bitcoin loan is read with the pointer and with the arrow keys', async ({ page }) => {
  await page.goto('/');
  await put(page, '.pairs', 0.25);
  const plot = (await page.locator('.pairs .plot').boundingBox())!;
  const at = (loan: number) => [plot.x + ((loan + 0.5) / bitcoin.length) * plot.width, plot.y + 100] as const;
  await page.mouse.move(...at(50));
  await expect(read(page)).toHaveText(spoken(50));
  const glass = (await page.locator('.pairs .glass').boundingBox())!;
  expect(glass.x + glass.width / 2).toBeCloseTo(at(50)[0], 0);
  await put(page, '.pairs', 0.6); // somebody reads: the scroll leaves it alone
  await expect(years(page)).toHaveAttribute('aria-valuetext', spoken(50));

  await years(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(years(page)).toHaveAttribute('aria-valuenow', '51');
  await expect(years(page)).toHaveAttribute('aria-valuetext', spoken(51));
  await page.keyboard.press('Home');
  await expect(read(page)).toHaveText(spoken(0));
  await page.keyboard.press('Alt+ArrowRight'); // belongs to the browser
  await expect(read(page)).toHaveText(spoken(0));
});

test('all coins fall alike, six of them past the setting, and each gets its number where it stops', async ({ page }) => {
  await page.goto('/');
  const bars = () =>
    page.locator('.falls i').evaluateAll((bars) =>
      bars.map((bar) => ({ height: bar.getBoundingClientRect().height / bar.parentElement!.getBoundingClientRect().height, broke: (bar as HTMLElement).dataset.broke, told: bar.firstElementChild!.checkVisibility({ visibilityProperty: true }) })),
    );
  await put(page, '.falls', 0.6);
  const way = await bars();
  const fallen = Math.max(...way.map(({ height }) => height * DEEPEST));
  expect(fallen).toBeCloseTo(((0.85 - 0.6) / 0.6) * 72, 0);
  expect(way.map(({ told }) => told)).toEqual(falls.map(([, deep]) => deep <= fallen + 0.1));
  expect(way.map(({ broke }) => broke)).toEqual(falls.map(() => 'false'));
  await put(page, '.falls', 0.2);
  const end = await bars();
  for (const [n, [coin, deep]] of falls.entries()) expect(end[n]!.height * DEEPEST, coin).toBeCloseTo(deep, 0);
  expect(end.map(({ told }) => told)).toEqual(falls.map(() => true));
  expect(end.map(({ broke }) => broke)).toEqual(falls.map(([, deep]) => String(deep > 50)));
});

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('a swipe sideways reads the loans, and a swipe up only scrolls', async ({ page }) => {
    await page.goto('/');
    await put(page, '.pairs', 0.25);
    const plot = (await page.locator('.pairs .plot').boundingBox())!;
    const [x, y] = [plot.x + plot.width * 0.7, plot.y + plot.height * 0.6];
    await swipe(page, [x, y], [-100, 0]);
    const loan = Math.floor(((x - 100 - plot.x) / plot.width) * bitcoin.length);
    await expect(read(page)).toHaveText(spoken(loan));
    const top = await page.evaluate(() => scrollY);
    await swipe(page, [x, y], [0, -160]);
    expect((await page.evaluate(() => scrollY)) - top).toBeGreaterThan(110);
    await expect(read(page)).toHaveText(spoken(loan));
  });
});

for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1280, 720], [1440, 900]] as const)
  test(`no label is in the way of another on the way at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const wrong = new Set<string>();
    for (const drawing of ['.pairs', '.falls'])
      for (const share of [0.8, 0.65, 0.5, 0.35, 0.2]) {
        await put(page, drawing, share);
        for (const trouble of await troubles(page, '.costs')) wrong.add(`${drawing} at ${share}: ${trouble}`);
      }
    expect([...wrong]).toEqual([]);
  });
