import { expect, test } from '@playwright/test';

const title = '#draw-h .word';

test('a title stands up from its ground line while it comes into the window', async ({ page }) => {
  await page.goto('/');
  const height = (word: number) => page.locator(title).nth(word).evaluate((node) => node.getBoundingClientRect().height / (node as HTMLElement).offsetHeight);
  /** Puts the upper edge of the title at a share of the height of the window. */
  const put = (share: number) =>
    page.evaluate(async ([title, share]) => {
      window.scrollTo({ top: scrollY + document.querySelector(title)!.parentElement!.getBoundingClientRect().top - share * innerHeight, behavior: 'instant' });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }, [title, share] as const);

  await put(0.99);
  expect(await height(6)).toBeCloseTo(0, 1);
  await put(0.85);
  expect(await height(0)).toBeGreaterThan(await height(6));
  await put(0.65);
  for (const word of [0, 3, 6]) expect(await height(word)).toBeCloseTo(1, 2);
});

test.describe('when less motion is asked for', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('titles stand from the beginning', async ({ page }) => {
    await page.goto('/');
    for (const word of await page.locator('.word').all()) expect(await word.evaluate((node) => getComputedStyle(node).transform)).toBe('none');
  });
});
