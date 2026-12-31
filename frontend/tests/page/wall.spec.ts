import { expect, test, type Page } from '@playwright/test';
import { blocks, COINS, momentAt, MONTHS, spokenAt, wallAt, WITH, type State } from '@/drawing/wall';
import { hold, placeIn } from './pins';
import { face, rest, troubles } from './texts';
import { swipe } from './touch';

const find = (coin: string, opened: string) => blocks.findIndex(({ loan }) => loan.coin === coin && loan.opened === opened);
const says = (page: Page, name: string) => page.locator(`.wall [data-read="${name}"]`);
const count = (page: Page) => page.locator('.count .digits .sr');
/** What is read out. */
const told = (page: Page) => page.locator('.wall [role="status"]');
const wall = (page: Page) => page.getByRole('application', { name: '687 loans. Use the arrow keys to read them one by one.' });
const choice = (page: Page, name: string) => page.locator('.switch').getByText(name);
const radio = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });

async function go(page: Page, place: number) {
  const now = wallAt(momentAt(await hold(page, '.wall', place)));
  await rest(page, '.wall .pin');
  return now;
}

const paints: Record<string, State> = { '223,226,223,255': 'ahead', '169,175,171,255': 'open', '20,154,96,255': 'saved', '143,42,27,255': 'sold' };
/** What the canvas shows at the place of every loan. A block that has fallen is empty above. */
async function painted(page: Page) {
  const colors = await page.evaluate(
    (places) => {
      const canvas = document.querySelector<HTMLCanvasElement>('.wall canvas')!;
      const { data, width, height } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      const color = (x: number, y: number) => {
        const pixel = 4 * (Math.floor(y) * width + Math.floor(x));
        return data.slice(pixel, pixel + 4).join();
      };
      return places.map(([across, down, foot]) => [color(across * width, foot * height - 3), color(across * width, down * height)] as const);
    },
    blocks.map(({ row, column }) => [(column + 0.5) / MONTHS, (row + 0.35) / COINS.length, (row + 1) / COINS.length] as const),
  );
  return colors.map(([foot, above]) => (paints[foot] === 'sold' ? above === '0,0,0,0' : above === foot) && paints[foot]);
}

test('the years and the guard go by with the scroll, and every block, sum and date is that of the moment', async ({ page }) => {
  await page.goto('/');
  for (const place of [0, 0.2, 0.45, 0.6, 0.8, 1, 0.3]) {
    const { states, texts } = await go(page, place);
    await expect(says(page, 'by')).toHaveText(texts.by!);
    await expect(count(page)).toHaveText(texts.sold!);
    await expect.poll(() => face(page, '.count')).toBe(texts.sold);
    expect(await page.locator('.shelves b').allTextContents()).toEqual(COINS.map((_, row) => texts[`sold-${row}`]));
    await expect.poll(() => painted(page)).toEqual(states);
  }
});

test('the switch takes the page to the end of the years or of the guard, and says what the wall shows', async ({ page }) => {
  await page.goto('/');
  await go(page, 0.3);
  await expect(radio(page, 'Without Floorkeeper')).toBeChecked(); // and still it takes the page to its end
  await page.waitForTimeout(600);
  await expect(told(page)).toBeEmpty(); // nobody has asked yet
  for (const [name, sold, place] of [['Without Floorkeeper', '386', 0.6], ['With Floorkeeper', '76', 0.96], ['Without Floorkeeper', '386', 0.6]] as const) {
    await choice(page, name).click();
    const seen = await page.evaluate(async (name) => {
      const input = Array.from(document.querySelectorAll<HTMLInputElement>('.switch input')).find((one) => one.parentElement!.textContent === name)!;
      const status = document.querySelector('.wall [role="status"]')!;
      const checked = new Set<boolean>();
      const told: string[] = [];
      let last = status.textContent!;
      for (let still = 0, y = -1; still < 60; still = scrollY === y ? still + 1 : 0, y = scrollY) {
        await new Promise(requestAnimationFrame);
        checked.add(input.checked);
        if (status.textContent !== last && (last = status.textContent!)) told.push(last);
      }
      return { checked: [...checked], told };
    }, name);
    // The switch does not jump back on the way, and the count is read out once, at the end.
    expect(seen).toEqual({ checked: [true], told: [`${sold} of 687 loans sold by the lender ${name.replace('W', 'w')}.`] });
    await expect(count(page)).toHaveText(sold);
    expect(await placeIn(page, '.wall')).toBeCloseTo(place, 2);
  }
  await go(page, 0.8);
  await expect(radio(page, 'With Floorkeeper')).toBeChecked();
  await radio(page, 'With Floorkeeper').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(count(page)).toHaveText('386');

  // Whoever scrolls on the way takes over.
  await go(page, 0.3);
  const from = await page.evaluate(() => scrollY);
  await choice(page, 'With Floorkeeper').click();
  await page.waitForFunction((from) => scrollY > from + 20, from);
  await page.keyboard.press('PageUp');
  await expect(radio(page, 'Without Floorkeeper')).toBeChecked();
  expect(await placeIn(page, '.wall')).toBeLessThan(0.3);
  await choice(page, 'With Floorkeeper').click();
  await page.waitForFunction((from) => scrollY > from + 20, from);
  await go(page, 0.3); // as somebody does who takes the scrollbar
  await expect(radio(page, 'Without Floorkeeper')).toBeChecked();
});

async function expectRead(page: Page, block: number) {
  const { loan, bare, kept } = spokenAt(block);
  await expect(says(page, 'loan')).toHaveText(loan);
  await expect(says(page, 'bare')).toHaveText(bare);
  await expect(says(page, 'kept')).toHaveText(kept);
  const [plot, frame] = [(await wall(page).boundingBox())!, (await page.locator('.wall .cursor').boundingBox())!];
  const { row, column } = blocks[block]!;
  const [x, y] = [plot.x + ((column + 0.5) / MONTHS) * plot.width, plot.y + ((row + 0.5) / COINS.length) * plot.height];
  expect(Math.abs(frame.x + frame.width / 2 - x)).toBeLessThan(1.5);
  expect(Math.abs(frame.y + frame.height / 2 - y)).toBeLessThan(3.5);
}

test('a loan is read with the pointer and with the arrow keys, and the scroll leaves it alone then', async ({ page }) => {
  await page.goto('/');
  const { latest } = await go(page, 0.3);
  await expectRead(page, latest);
  const plot = (await wall(page).boundingBox())!;
  const at = (block: number) => [plot.x + ((blocks[block]!.column + 0.5) / MONTHS) * plot.width, plot.y + ((blocks[block]!.row + 0.5) / COINS.length) * plot.height] as const;
  await page.mouse.move(...at(find('SOL', '2022-03')));
  await expectRead(page, find('SOL', '2022-03'));
  await go(page, 0.5);
  await expectRead(page, find('SOL', '2022-03'));

  await wall(page).focus();
  for (const [key, coin, opened] of [['ArrowDown', 'XRP', '2022-03'], ['ArrowRight', 'XRP', '2022-04'], ['End', 'XRP', '2025-12'], ['ArrowUp', 'SOL', '2025-12'], ['Home', 'SOL', '2020-10']] as const) {
    await page.keyboard.press(key);
    await expectRead(page, find(coin, opened));
  }
  const { loan, bare, kept } = spokenAt(find('SOL', '2020-10'));
  await expect(told(page)).toHaveText(`${loan} Without Floorkeeper: ${bare} With it: ${kept}`);
});

test('a window that changes gets a wall that fits, with every block in its place', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await go(page, 0.75);
  for (const [width, height] of [[900, 1100], [390, 780], [1300, 760]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    await rest(page, '.wall .pin');
    const { states, texts } = wallAt(momentAt(await placeIn(page, '.wall')));
    await expect(count(page)).toHaveText(texts.sold!);
    await expect.poll(() => painted(page)).toEqual(states);
    const [canvas, plot] = await Promise.all(['canvas', '.plot'].map((name) => page.locator(`.wall ${name}`).boundingBox()));
    expect(canvas!.width).toBeCloseTo(plot!.width, 0);
  }
});

for (const [width, height] of [[320, 640], [390, 660], [390, 844], [820, 1180], [1280, 720], [1440, 900]] as const)
  test(`a link to the loans arrives when all that fall without the guard have fallen, at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/#loans');
    await expect(count(page)).toHaveText('386');
    await expect(says(page, 'by')).toHaveText('without Floorkeeper');
    await expect(page.locator('.wall .plot')).toBeInViewport({ ratio: 1 });
    if (width > 320) await expect(page.locator('.switch')).toBeInViewport({ ratio: 0.95 });
  });

test('the title stands when the wall is held', async ({ page }) => {
  await page.goto('/');
  for (const place of [0, 0.5, 1]) {
    await go(page, place);
    const heights = await page.locator('.wall .word').evaluateAll((words) => words.map((word) => word.getBoundingClientRect().height / (word as HTMLElement).offsetHeight));
    expect(Math.min(...heights)).toBeGreaterThan(0.98);
  }
});

test.describe('when less motion is asked for', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('nothing is held, and the switch changes the wall at once and for good', async ({ page }) => {
    await page.goto('/');
    await page.locator('.wall').scrollIntoViewIfNeeded();
    await expect.poll(() => painted(page)).toEqual(wallAt(WITH).states);
    await choice(page, 'Without Floorkeeper').click();
    await expect(count(page)).toHaveText('386');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await page.locator('.wall').scrollIntoViewIfNeeded();
    await expect(count(page)).toHaveText('386');
    await expect(radio(page, 'Without Floorkeeper')).toBeChecked();
    await choice(page, 'With Floorkeeper').click();
    await expect(count(page)).toHaveText('76');
  });
});

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  test('a swipe sideways and a tap read a loan, and a swipe up only scrolls', async ({ page }) => {
    await page.goto('/');
    await go(page, 0.4);
    const plot = (await wall(page).boundingBox())!;
    const [x, y] = [plot.x + plot.width * 0.7, plot.y + plot.height * 0.45];
    const top = await page.evaluate(() => scrollY);
    await swipe(page, [x, y], [-100, 0]);
    const read = blocks.findIndex(({ row, column }) => row === 4 && column === Math.floor(((x - 100 - plot.x) / plot.width) * MONTHS));
    await expectRead(page, read);
    expect(await page.evaluate(() => scrollY)).toBe(top);
    await swipe(page, [x, y], [0, -160]);
    await rest(page, '.wall .pin');
    expect((await page.evaluate(() => scrollY)) - top).toBeGreaterThan(110);
    await expectRead(page, read);
    await page.touchscreen.tap(x, y);
    expect(await page.locator('.wall canvas').evaluate((node) => (node as HTMLCanvasElement).width)).toBe(Math.round(plot.width) * 3); // sharp on this screen
    await expectRead(page, blocks.findIndex(({ row, column }) => row === 4 && column === Math.floor(((x - plot.x) / plot.width) * MONTHS)));
  });
});

for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1101, 830], [1280, 720], [1440, 900], [1920, 1080]] as const) {
  test(`no label is in the way of another on the way at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.addStyleTag({ content: '* { transition: none !important }' });
    const wrong = new Set<string>();
    for (const place of [0, 0.15, 0.3, 0.45, 0.6, 0.7, 0.85, 1]) {
      await go(page, place);
      for (const trouble of await troubles(page, '.wall')) wrong.add(`${place}: ${trouble}`);
    }
    expect([...wrong]).toEqual([]);
  });
}
