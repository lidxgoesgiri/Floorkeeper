import { expect, test, type Page } from '@playwright/test';
import { rest, troubles } from './texts';

/** Puts the middle of a text, or a place between it and the next one, where the drawing looks for it. */
async function put(page: Page, text: number) {
  await page.evaluate((text) => {
    const middles = Array.from(document.querySelectorAll('.check li'), (li) => {
      const { top, bottom } = li.getBoundingClientRect();
      return (top + bottom) / 2;
    });
    const [from, to] = [middles[Math.floor(text) - 1]!, middles[Math.ceil(text) - 1]!];
    const line = innerHeight * (innerWidth <= 900 ? 0.74 : 0.5);
    window.scrollTo({ top: scrollY + from + (to - from) * (text % 1) - line, behavior: 'instant' });
  }, text);
  await rest(page, '.check .plot');
}
const says = (page: Page, name: string) => page.locator(`.check [data-part="${name}"]`);
const opacity = (page: Page, name: string) => says(page, name).evaluate((node) => Number(getComputedStyle(node).opacity));

/** Texts behind the box of the short, once it stands on the floor. While it is lifted out of the letters it passes in front of everything. */
const covered = (page: Page) =>
  page.evaluate(() => {
    const [short, label] = ['.check .short', '.check .short p'].map((name) => document.querySelector(name)!) as [Element, Element];
    if (!Number(getComputedStyle(label).opacity)) return [];
    const box = short.getBoundingClientRect();
    return Array.from(document.querySelectorAll<HTMLElement>('.check .plot :is(.big, .note, .room span)'))
      .filter((text) => !short.contains(text) && text.checkVisibility({ opacityProperty: true }))
      .filter((text) => {
        const range = document.createRange();
        range.selectNodeContents(text);
        const { left, right, top, bottom } = range.getBoundingClientRect();
        return Math.min(right, box.right) - Math.max(left, box.left) > 1 && Math.min(bottom, box.bottom) - Math.max(top, box.top) > 4;
      })
      .map((text) => `behind the short: ${text.textContent}`);
  });

for (const [width, height] of [[1280, 720], [390, 844]] as const)
  test(`every text stands beside its own picture, which keeps still while the text is read, at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const pictures = [
      { worth: '20,000', floor: '12,500', supposed: 0, short: 0, figure: '37.5%' },
      { worth: '20,000', floor: '12,500', supposed: 1, short: 0, figure: '10,000' },
      { worth: '20,000', floor: '12,500', supposed: 0, short: 1, figure: '7,500' },
      { worth: '10,000', floor: '7,812', supposed: 0, short: 1, figure: '7,812' },
    ];
    for (const [n, picture] of pictures.entries())
      for (const near of [-0.15, 0, 0.15]) {
        if (n + 1 + near < 1 || n + 1 + near > 4) continue;
        await put(page, n + 1 + near);
        await expect(says(page, 'worth')).toHaveText(picture.worth);
        await expect(says(page, 'floor')).toHaveText(picture.floor);
        expect(await opacity(page, 'supposed')).toBeCloseTo(picture.supposed, 1);
        expect(await opacity(page, 'short')).toBeCloseTo(picture.short, 1);
        await expect(page.locator('.check .figure').nth(n).locator('[aria-hidden], .stand').last()).toHaveText(picture.figure);
        await expect(page.locator('.check li:not(.off)')).toHaveCount(1);
        await expect(page.locator('.check li').nth(n)).not.toHaveClass(/off/);
      }
  });

test('the large number moves with the drawing, and is read out as it ends', async ({ page }) => {
  await page.goto('/');
  await put(page, 1.5);
  const figure = page.locator('.check .figure').nth(1);
  const shown = await figure.locator('[aria-hidden]').textContent();
  expect(Number(shown!.replace(',', ''))).toBeGreaterThan(10_500);
  expect(Number(shown!.replace(',', ''))).toBeLessThan(19_500);
  await expect(figure.locator('.sr')).toHaveText('10,000');
});

test.describe('when less motion is asked for', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('the drawing changes between four still pictures', async ({ page }) => {
    await page.goto('/');
    const seen = new Set<string>();
    for (const text of [1, 1.3, 1.45, 1.55, 2, 2.4, 2.7, 3.3, 3.45, 3.6, 4]) {
      await put(page, text);
      seen.add(await page.locator('.check .plot').evaluate((node) => node.innerHTML));
    }
    expect(seen.size).toBe(4);
    for (const n of [1, 2, 3]) await expect(page.locator('.check .figure').nth(n).locator('[aria-hidden]')).toHaveText(['10,000', '7,500', '7,812'][n - 1]!);
  });
});

test('a low window shows the end and all texts alike', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 480 });
  await page.goto('/');
  await page.locator('.check li').first().scrollIntoViewIfNeeded();
  await rest(page, '.check .plot');
  await expect(says(page, 'worth')).toHaveText('10,000');
  await expect(page.locator('.check li.off')).toHaveCount(0);
});

for (const [width, height] of [[320, 568], [320, 640], [390, 844], [820, 1180], [1101, 830], [1280, 720], [1440, 900], [1920, 1080]] as const) {
  test(`no label is in the way of another on the way at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.addStyleTag({ content: '* { transition: none !important }' });
    const wrong = new Set<string>();
    for (const text of [1, 1.3, 1.5, 1.7, 2, 2.3, 2.45, 2.6, 2.75, 3, 3.3, 3.5, 3.7, 4]) {
      await put(page, text);
      for (const trouble of [...(await troubles(page, '.check .view')), ...(await covered(page))]) wrong.add(`${text}: ${trouble}`);
    }
    expect([...wrong]).toEqual([]);
  });
}
