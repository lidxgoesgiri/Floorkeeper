import { expect, test } from '@playwright/test';
import { rest, troubles } from './texts';

/** Runs in the page: how each part that shows is drawn. */
const seen = () =>
  Array.from(document.querySelectorAll<HTMLElement>('main *'))
    .filter((node) => node.getClientRects().length)
    .map((node) => [node.className, node.getAttribute('d'), node.style.cssText, node.childElementCount ? '' : node.textContent].join(' '));

test('on paper every scene shows its end, drawn for the paper', async ({ page }) => {
  await page.goto('/');
  const day = page.locator('.replay [data-read="day"]');
  await expect(day).toHaveText('7 Oct 2025'); // the letters are still rising

  // No frame comes between the event and the paper: whatever is to be read has to stand there at once
  await page.evaluate(`matchMedia('print').addEventListener('change', () => (window.printed ??= (${seen})()))`);
  await page.pdf();
  await expect(day).toHaveText('7 Oct 2025');

  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 816, height: 1056 }); // the sheet that was printed on
  await rest(page, 'main');
  await expect(day).toHaveText('1 Oct 2026');
  expect(await page.evaluate('window.printed')).toEqual(await page.evaluate(seen));
});

for (const [width, height] of [[718, 1047], [1047, 718]] as const) {
  test(`all of the page can be read on a sheet of ${width} by ${height}`, async ({ page }) => {
    await page.goto('/');
    await page.setViewportSize({ width, height }); // what the margins leave of A4
    await page.emulateMedia({ media: 'print' });
    await rest(page, 'main');
    expect(await troubles(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    for (const word of await page.locator('.stand .word').all()) expect(await word.evaluate((node) => getComputedStyle(node).transform)).toBe('none');
    await expect(page.locator('.facade .paths')).toBeVisible();
    await expect(page.locator('.live:visible')).toHaveCount(0); // a button on paper does nothing
    await expect(page.locator('.check .off')).toHaveCount(0);
    const highest = await page.locator('.check li').evaluateAll((texts) => Math.max(...texts.map((text) => text.clientHeight)));
    expect(highest).toBeLessThan(height / 2); // no text has a sheet to itself
    if (height > width) expect((await page.locator('.replay .screen').boundingBox())!.height).toBeLessThan(height); // the year and its readings share one
  });
}

test('whoever has printed is back at the text they were at', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const texts = page.locator('.check li');
  await texts.nth(1).evaluate((text) => text.scrollIntoView({ block: 'center' }));
  await expect(texts.nth(1)).not.toHaveClass(/off/);
  await expect(page.locator('.check .off')).toHaveCount(3);
  await page.pdf();
  await expect(texts.nth(1)).not.toHaveClass(/off/);
  await expect(page.locator('.check .off')).toHaveCount(3);
});
