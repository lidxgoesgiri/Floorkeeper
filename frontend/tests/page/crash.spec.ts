import { expect, test, type Page } from '@playwright/test';
import { HOURS, pricesOf, TOP, verdictsAt, type Crash } from '@/drawing/crash';
import { rest, troublesOnTheWay } from './texts';
import { swipe } from './touch';

const section = (page: Page) => page.locator('.crash');
const pen = (page: Page) => page.getByRole('slider', { name: /^The pen/ });
const says = (page: Page, name: string) => page.locator(`.crash [data-read="${name}"]`);

/** Puts the upper edge of the sheet at a share of the height of the window and waits until the crash that draws itself has come along. */
async function put(page: Page, share: number) {
  await page.evaluate((share) => window.scrollTo({ top: scrollY + document.querySelector('.sheet')!.getBoundingClientRect().top - share * innerHeight, behavior: 'instant' }), share);
  await rest(page, '.crash');
}
const hours = async (page: Page) => Number(await pen(page).getAttribute('aria-valuetext').then((text) => /^Hour (\d+)/.exec(text!)![1]));
/** What is read out. */
const told = (page: Page) => page.locator('.crash [role="status"]');
/** The crash that draws itself has come to its last hour. */
const finished = (page: Page, name: Crash = 'night') => expect(pen(page)).toHaveAttribute('aria-valuetext', new RegExp(`^Hour ${pricesOf(name).length - 1},`));

async function expectVerdicts(page: Page, prices: readonly number[], drop = 0.5) {
  for (const [name, text] of Object.entries(verdictsAt(prices, drop))) {
    const node = says(page, name);
    await expect((await node.locator('.sr').count()) ? node.locator('.sr') : node, name).toHaveText(text);
  }
}

test('the first crash draws itself with the scroll, until somebody takes the pen', async ({ page }) => {
  await page.goto('/');
  await put(page, 0.6);
  expect(await hours(page)).toBeLessThan(3);
  await expect(section(page)).toHaveAttribute('data-bare', 'open');
  await put(page, 0.35);
  const half = await hours(page);
  expect(half).toBeGreaterThan(20);
  expect(half).toBeLessThan(HOURS - 20);
  await put(page, 0.1);
  expect(await hours(page)).toBe(HOURS);
  await expect(section(page)).toHaveAttribute('data-bare', 'sold');
  await finished(page);
  await expectVerdicts(page, pricesOf('night'));
  await put(page, 0.35);
  const again = await hours(page);
  expect(Math.abs(again - half)).toBeLessThan(3); // the page scrolls by whole pixels

  await pen(page).focus();
  await page.keyboard.press('ArrowRight');
  const taken = await hours(page);
  expect(taken).toBe(again + 4);
  await put(page, 0.1);
  expect(await hours(page)).toBe(taken);
});

test('every ready-made crash draws itself and ends as the rule says', async ({ page }) => {
  await page.goto('/');
  await put(page, 0.1);
  for (const [name, text] of [['slide', 'Slow slide'], ['cliff', 'Straight down'], ['bounce', 'Crash and recovery'], ['night', 'Overnight crash']] as const) {
    const chip = page.getByRole('button', { name: text });
    await chip.click();
    expect(await hours(page)).toBeLessThan(pricesOf(name).length - 1);
    await finished(page, name);
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.chip[aria-pressed="true"]')).toHaveCount(1);
    await expectVerdicts(page, pricesOf(name));
  }
});

test('the pen can be drawn from anywhere in the sheet, also while a crash draws itself', async ({ page }) => {
  await page.goto('/');
  await put(page, 0.1);
  const plot = (await page.locator('.sheet .plot').boundingBox())!;
  const at = (hour: number, price: number): [number, number] => [plot.x + (hour / HOURS) * plot.width, plot.y + (1 - price / TOP) * plot.height];
  await page.getByRole('button', { name: 'Slow slide' }).click();
  await page.mouse.move(...at(60, 0.8));
  await page.mouse.down();
  await expect(pen(page)).toHaveAttribute('aria-valuetext', /^Hour 60,/);
  await page.mouse.move(...at(100, 0.6), { steps: 5 });
  await page.mouse.move(...at(100, 0.4), { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('.chip[aria-pressed="true"]')).toHaveCount(0);
  await page.waitForTimeout(300);
  await expect(pen(page)).toHaveAttribute('aria-valuetext', /^Hour 100, 40% of the price at the start/);
  await page.mouse.move(...at(20, 0.4));
  await page.mouse.down();
  await expect(pen(page)).toHaveAttribute('aria-valuetext', /^Hour 20, 40%/);
  await page.mouse.up();
});

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('a swipe up scrolls the page over the sheet, one sideways draws, and the pen goes wherever it is taken', async ({ page }) => {
    await page.goto('/');
    await put(page, 0.1);
    const plot = (await page.locator('.sheet .plot').boundingBox())!;
    const spoken = () => pen(page).getAttribute('aria-valuetext');
    const before = await spoken();
    const from = await page.evaluate(() => scrollY);
    await swipe(page, [plot.x + 100, plot.y + 300], [0, 60]);
    expect(await page.evaluate(() => scrollY)).toBeLessThan(from - 30);
    expect(await spoken()).toBe(before);

    await put(page, 0.1);
    await swipe(page, [plot.x + 60, plot.y + 100], [100, 0]);
    expect(await spoken()).toMatch(new RegExp(`^Hour ${Math.round((160 / plot.width) * HOURS)},`));

    const taken = (await pen(page).boundingBox())!;
    const stood = await page.evaluate(() => scrollY);
    await swipe(page, [taken.x + taken.width / 2, taken.y + taken.height / 2], [0, 120]);
    expect(await page.evaluate(() => scrollY)).toBe(stood);
    const price = (1 - (taken.y + taken.height / 2 + 120 - plot.y) / plot.height) * TOP;
    expect(await spoken()).toMatch(new RegExp(`, ${Math.round(price * 100)}% of the price`));
  });
});

test('the arrow keys move the pen by one check and by two percent', async ({ page }) => {
  await page.goto('/');
  await put(page, 0.1);
  await pen(page).focus();
  for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowUp']) await page.keyboard.press(key);
  const price = Math.round((pricesOf('night')[HOURS - 8]! - 0.02) * 100);
  await expect(pen(page)).toHaveAttribute('aria-valuetext', new RegExp(`^Hour ${HOURS - 8}, ${price}%`));
});

test('a result is read out once, when it is there, and only to whoever has asked for it', async ({ page }) => {
  await page.goto('/');
  await put(page, 0.6);
  await put(page, 0.1);
  await page.waitForTimeout(600);
  await expect(told(page)).toBeEmpty(); // the crash that the scroll draws

  await told(page).evaluate((node) => {
    const heard: string[] = [];
    Object.assign(window, { heard });
    new MutationObserver(() => node.textContent && heard.push(node.textContent)).observe(node, { childList: true });
  });
  const heard = () => page.evaluate(() => (window as unknown as { heard: string[] }).heard.splice(0));
  const { 'kept-left': left, 'bare-left': bare } = verdictsAt(pricesOf('slide'), 0.5);
  const slide = `With Floorkeeper: ${left} of 10,000 USDT, open. Without: ${bare} of 10,000 USDT, sold.`;
  const cliff = verdictsAt(pricesOf('cliff'), 0.5);
  for (const again of [false, true]) {
    await page.getByRole('button', { name: 'Slow slide' }).click();
    await finished(page, 'slide');
    await expect(told(page), again ? 'the same again' : 'the first').toHaveText(slide);
    await page.waitForTimeout(600);
    expect(await heard()).toEqual([slide]);
  }
  await page.getByRole('button', { name: 'Straight down' }).click();
  await expect(told(page)).toHaveText(`With Floorkeeper: ${cliff['kept-left']} of 10,000 USDT, sold. Without: 0 of 10,000 USDT, sold, 232 still owed.`);
  await page.getByRole('slider', { name: /^The one setting/ }).focus();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(100); // steps of one hand, of which only the last is read out
  }
  await expect(told(page)).toHaveText(/^With Floorkeeper: [\d,]+ of 10,000 USDT, open\. Without: /);
  await page.waitForTimeout(600);
  expect(await heard()).toHaveLength(2);
  await pen(page).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(told(page)).not.toBeEmpty();
  expect(await heard()).toHaveLength(1);
});

test('the one setting decides whether the deepest fall breaks the loan', async ({ page }) => {
  await page.goto('/');
  await put(page, 0.1);
  await page.getByRole('button', { name: 'Straight down' }).click();
  await finished(page, 'cliff');
  await expect(section(page)).toHaveAttribute('data-kept', 'sold');
  await expect(page.locator('.crash .hint')).toHaveText('Fell 75% between two checks');
  await page.getByRole('slider', { name: /^The one setting/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.setting output')).toHaveText('55%');
  await expect(section(page)).toHaveAttribute('data-kept', 'open');
  await expectVerdicts(page, pricesOf('cliff'), 0.55);
});

/** Chooses the crash that breaks the floor and gives the line of the floor in every frame after that. */
const breaks = (page: Page) =>
  page.evaluate(async () => {
    const [root, edge] = [document.querySelector<HTMLElement>('.crash')!, document.querySelector('.crash [data-part="edge"]')!];
    document.querySelector<HTMLElement>('.chip[value="cliff"]')!.click();
    const lines: string[] = [];
    for (const end = performance.now() + 3_000; performance.now() < end; await new Promise(requestAnimationFrame))
      if (root.dataset.kept === 'sold') lines.push(edge.getAttribute('d')!);
    return lines;
  });

test('the floor shakes when it breaks and comes to rest', async ({ page }) => {
  await page.goto('/');
  await put(page, 0.1);
  const lines = await breaks(page);
  expect(new Set(lines).size).toBeGreaterThan(8);
  expect(new Set(lines.slice(-20)).size).toBe(1);
  // The same place and the same line as before the shaking: it is the drawing without it.
  await page.setViewportSize({ width: 1281, height: 720 });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(200);
  await expect(page.locator('.crash [data-part="edge"]')).toHaveAttribute('d', lines.at(-1)!);
});

test.describe('when less motion is asked for', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('a chosen crash is there at once', async ({ page }) => {
    await page.goto('/');
    expect(new Set(await breaks(page)).size).toBe(1);
    await finished(page, 'cliff');
    await expectVerdicts(page, pricesOf('cliff'));
  });
});

/** Every ready-made crash, and the pen on its way back through each of them. */
function* theCrashes() {
  const chips = document.querySelectorAll<HTMLElement>('.chip');
  for (const chip of chips) {
    chip.click();
    yield chip.textContent!;
  }
  for (const chip of chips) {
    chip.click();
    for (let checks = 1; checks < 60; checks++) {
      document.querySelector('.pen')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      yield `${chip.textContent}, ${checks} checks back`;
    }
  }
}
test.describe('with every crash there at once', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1101, 830], [1280, 720], [1440, 900], [1920, 1080]] as const) {
    test(`no label is in the way of another at ${width} x ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      expect(await troublesOnTheWay(page, '.crash', theCrashes)).toEqual([]);
    });
  }
});
