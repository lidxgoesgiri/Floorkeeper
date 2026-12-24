import { expect, test } from '@playwright/test';
import { troubles } from './texts';

const windows = [
  [320, 640],
  [390, 844],
  [820, 1180],
  [1101, 800],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
] as const;

/** What a visitor sees of every drawing at the end of its story. */
const drawings = {
  '.replay .pillar': 11,
  '.replay .price': 1,
  '.replay .cross': 1,
  '.sheet .pillar': 1,
  '.sheet .price': 1,
  '.check .pillar': 1,
  '.pairs .dot': 1,
  '.falls i': 10,
  '.payroll .pillar': 12,
  '.payroll .price': 2,
};

for (const scripts of [false, true]) {
  test.describe(scripts ? 'with reduced motion' : 'without scripts', () => {
    test.use({ javaScriptEnabled: scripts, contextOptions: { reducedMotion: 'reduce' } });

    for (const [width, height] of windows) {
      test(`the page is complete at ${width} x ${height}`, async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(String(error)));
        page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
        await page.setViewportSize({ width, height });
        await page.goto('/', { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);

        expect(await troubles(page)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        const wall = scripts ? { '.wall canvas': 1 } : { '.wall .block': 3 };
        for (const [selector, count] of Object.entries({ ...drawings, ...wall }))
          await expect(page.locator(selector).filter({ visible: true }), selector).toHaveCount(count);
        await expect(page.locator('.live').filter({ visible: true })).toHaveCount(scripts ? await page.locator('.live').count() : 0);
        expect(errors).toEqual([]);
      });
    }
  });
}
