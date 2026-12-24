import { expect, test, type Page } from '@playwright/test';
import { x } from '@/drawing/replay';
import { SIDE } from '@/drawing/plot';
import { date } from '@/lib/format';
import { loan } from '@/lib/results';
import { FIRST, year } from '@/scenes/replay';
import { placeIn } from './pins';
import { troubles, troublesOnTheWay } from './texts';
import { swipe } from './touch';

const dateOf = (check: number) => date(loan.time(Math.round(check)));
const section = (page: Page) => page.locator('.replay');
const day = (page: Page) => page.locator('.replay [data-read="day"]');

/** Waits until the first screen stands still. */
async function settle(page: Page) {
  await page.waitForTimeout(60);
  await expect(section(page)).toHaveAttribute('data-ready', 'true');
  await expect(section(page)).toHaveAttribute('data-moving', 'false');
}
async function open(page: Page) {
  await page.goto('/');
  await settle(page);
}
async function scrollTo(page: Page, top: number) {
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), top);
  await settle(page);
}
/** Where the page is in the scene of the first screen, from 0 to 1. */
const place = (page: Page) => placeIn(page, '.replay');

test('the year begins at its first week, follows the scroll, and goes back with it', async ({ page }) => {
  await open(page);
  await expect(day(page)).toHaveText(dateOf(FIRST));
  for (const top of [500, 1_100, 1_700]) {
    await scrollTo(page, top);
    await expect(day(page)).toHaveText(dateOf(year.timeAt(await place(page))));
  }
  await expect(section(page)).toHaveAttribute('data-sold', 'true');
  await scrollTo(page, 0);
  await expect(day(page)).toHaveText(dateOf(FIRST));
  await expect(section(page)).toHaveAttribute('data-sold', 'false');
});

test('the letters lift the floor from the ground when the page opens', async ({ page }) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const look = () => {
      const edge = document.querySelector('.replay[data-rising="true"] [data-part="ahead-edge"]');
      if (edge) seen.push(edge.getAttribute('d')!);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await open(page);
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen[0]).toMatch(/^M0 10000l/);
  expect(new Set(seen).size).toBeGreaterThan(5);
  await expect(page.locator('.replay [data-part="ahead-edge"]')).toHaveAttribute('d', /^M\d+ \d+l\d+ 0$/);
});

test('when the script never comes, the end of the year shows after a moment', async ({ page }) => {
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.replay .plot')).toBeHidden();
  await expect(page.locator('.replay .plot')).toBeVisible({ timeout: 4_000 });
  await expect(day(page)).toHaveText(dateOf(loan.last));
  await expect(day(page)).toBeVisible();
});

for (const [why, use, size] of [
  ['less motion is asked for', { contextOptions: { reducedMotion: 'reduce' as const } }, { width: 1280, height: 800 }],
  ['the window is low', {}, { width: 1280, height: 500 }],
  ['there are no scripts', { javaScriptEnabled: false }, { width: 1280, height: 800 }],
] as const) {
  test.describe(`when ${why}`, () => {
    test.use(use);
    test('nothing is held and the end of the year shows', async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/');
      const [track, pin] = await Promise.all(['.replay .track', '.replay .pin'].map((name) => page.locator(name).boundingBox()));
      expect(track!.height).toBeCloseTo(pin!.height, 0);
      await expect(day(page)).toHaveText(dateOf(loan.last));
      await expect(page.locator('.replay .kept').filter({ visible: true })).toHaveCount(1);
    });
  });
}

test('the button plays the year by scrolling the page, and whoever scrolls takes over', async ({ page }) => {
  await open(page);
  const button = page.getByRole('button', { name: 'Play the year' });
  await button.click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(150);
  await page.mouse.wheel(0, 40);
  await expect(page.getByRole('button', { name: 'Play on' })).toBeVisible();
  await settle(page);
  const stood = await page.evaluate(() => scrollY);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => scrollY)).toBe(stood);
});

for (const [what, distance, take] of [
  ['the key for a page', 250, (page: Page) => page.keyboard.press('PageDown')],
  ['the key for a line', 10, (page: Page) => page.keyboard.press('ArrowDown')],
  ['the Tab key', 250, (page: Page) => page.keyboard.press('Tab')],
  ['a hand on the scrollbar', 250, (page: Page) => page.evaluate(() => window.scrollBy({ top: 300, behavior: 'instant' }))],
] as const)
  test(`${what} stops the button too, while the focus is on it`, async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Play the year' }).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(150);
    const from = await page.evaluate(() => scrollY);
    await take(page);
    await expect(page.locator('.play')).toHaveAttribute('data-playing', 'false', { timeout: 1_000 });
    await settle(page);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(from + distance);
    await expect(page.locator(':focus')).toBeInViewport();
  });

test('while the page scrolls under a pointer that rests on the chart, the numbers keep their pace', async ({ page }) => {
  await open(page);
  const plot = (await page.locator('.replay .plot').boundingBox())!;
  await page.mouse.move(plot.x + plot.width * 0.2, plot.y + plot.height * 0.35);
  await settle(page);
  const changes = await page.evaluate(async () => {
    let changes = 0;
    const price = document.querySelector('.replay [data-read="price"] .sr')!;
    const count = new MutationObserver(() => changes++);
    count.observe(price, { childList: true });
    for (const end = performance.now() + 1_000; performance.now() < end; await new Promise(requestAnimationFrame)) window.scrollBy({ top: 14, behavior: 'instant' });
    count.disconnect();
    return changes;
  });
  expect(changes).toBeGreaterThan(3);
  expect(changes).toBeLessThan(12);
});

test('a link from elsewhere lands at once, one on the page glides, and the first screen is left at its end', async ({ page }) => {
  await page.addInitScript(() => {
    const places = new Set<number>();
    Object.assign(window, { places });
    const look = () => {
      places.add(scrollY);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  /** At how many heights the page has stood. */
  const places = () => page.evaluate(() => (window as unknown as { places: Set<number> }).places.size);
  await page.goto('/#loans');
  await settle(page);
  await page.waitForTimeout(400);
  await expect(page.locator('.wall .pin')).toBeInViewport();
  const landed = await places();
  expect(landed).toBeLessThan(6); // the top, the loans, and again once the letters have come
  await expect(day(page)).toHaveText(dateOf(loan.last));
  await page.getByRole('link', { name: 'Floorkeeper', exact: true }).evaluate((link) => (link as HTMLElement).click());
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  expect(await places()).toBeGreaterThan(landed + 10);
  await settle(page);
  await expect(day(page)).toHaveText(dateOf(FIRST));
});

test('the slider and the scroll move together', async ({ page }) => {
  await open(page);
  const slider = page.getByRole('slider', { name: 'Move through the year of the loan' });
  await slider.focus();
  await page.keyboard.press('End');
  await settle(page);
  await expect(day(page)).toHaveText(dateOf(loan.last));
  expect(await place(page)).toBeGreaterThan(0.89);
  await expect(page.getByRole('button', { name: 'Play the year' })).toBeVisible();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft');
  await settle(page);
  await expect(page.getByRole('button', { name: 'Play on' })).toBeVisible();
  await expect(day(page)).toHaveText(dateOf(loan.last - 6));
  await expect(slider).toHaveAttribute('aria-valuetext', new RegExp(`^${dateOf(loan.last - 6)}\\. One bitcoin costs .* sold the coins\\.$`));
});

test('the price can be taken by the hand', async ({ page }) => {
  await open(page);
  const plot = (await page.locator('.replay .plot').boundingBox())!;
  const at = (check: number) => plot.x + (x(check) / SIDE) * plot.width;
  await page.mouse.move(at(300), plot.y + 400);
  await page.mouse.down();
  await expect(day(page)).toHaveText(dateOf(300));
  await page.mouse.move(at(1_500), plot.y + 420, { steps: 8 });
  await expect(day(page)).toHaveText(dateOf(1_500));
  await page.mouse.up();
  await page.mouse.move(at(600), plot.y + 420);
  await settle(page);
  await expect(day(page)).toHaveText(dateOf(1_500));

  // A menu that opens over the chart can swallow the release: a pointer without a button holds nothing.
  await page.mouse.move(at(900), plot.y + 420);
  await page.mouse.down();
  await expect(day(page)).toHaveText(dateOf(900));
  await page.evaluate(([clientX, clientY]) => {
    const plot = document.querySelector('.replay .plot')!;
    plot.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0, clientX, clientY, bubbles: true }));
  }, [at(400), plot.y + 420] as const);
  await settle(page);
  await expect(day(page)).toHaveText(dateOf(900));
});

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('a swipe up scrolls the page, and a swipe sideways moves the year', async ({ page }) => {
    await open(page);
    for (const sideways of [0, -40]) {
      const before = await page.evaluate(() => scrollY);
      await swipe(page, [270, 640], [sideways, -160]);
      await settle(page);
      const scrolled = (await page.evaluate(() => scrollY)) - before;
      expect(scrolled).toBeGreaterThan(110);
      expect(scrolled).toBeLessThan(190);
    }
    await swipe(page, [270, 640], [-120, 0]);
    await settle(page);
    expect(x(Number(await page.locator('.replay .time').inputValue())) / SIDE).toBeCloseTo(150 / 390, 2);
  });
});

test('the floor ahead gives way under the pointer and comes back', async ({ page }) => {
  await open(page);
  const edge = page.locator('.replay [data-part="ahead-edge"]');
  const plot = (await page.locator('.replay .plot').boundingBox())!;
  const level = /^M\d+ \d+l\d+ 0$/;
  await expect(edge).toHaveAttribute('d', level);
  await page.mouse.move(plot.x + plot.width * 0.7, plot.y + plot.height * 0.8);
  await settle(page);
  await expect(edge).not.toHaveAttribute('d', level);
  await page.mouse.move(plot.x + plot.width * 0.7, plot.y - 60);
  await settle(page);
  await expect(edge).toHaveAttribute('d', level);
});

test('a reload in the middle of the year stays there', async ({ page }) => {
  await open(page);
  await scrollTo(page, 1_300);
  const before = await day(page).textContent();
  await page.reload();
  await settle(page);
  expect(await page.evaluate(() => scrollY)).toBeCloseTo(1_300, -1);
  await expect(day(page)).toHaveText(before!);
});

test('the scene survives a window that changes while it is held', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await scrollTo(page, 1_200);
  for (const [width, height] of [[900, 1100], [390, 780], [1300, 760]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    await settle(page);
    await expect(day(page)).toHaveText(dateOf(year.timeAt(await place(page))));
    expect(await troubles(page, '.replay')).toEqual([]);
  }
});

function* theYear() {
  const slider = document.querySelector<HTMLInputElement>('.replay .time')!;
  for (let check = 0; check <= Number(slider.max); check += 12) {
    slider.value = String(check);
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    yield `check ${check}`;
  }
}
for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1101, 830], [1280, 720], [1440, 900], [1920, 1080]] as const) {
  test(`no label is in the way of another in the whole year at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    expect(await troublesOnTheWay(page, '.replay', theYear)).toEqual([]);
  });
}
