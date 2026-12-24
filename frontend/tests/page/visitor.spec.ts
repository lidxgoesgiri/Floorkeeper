import { expect, test } from '@playwright/test';
import { troubles } from './texts';

/** Controls whose reading stands below them. Whoever moves one with the arrow keys has to see what it says. */
const readings = { '.wall .plot': '.wall .loan', '.pairs': '.cost .read', '.treasury': '.payroll .read' };

for (const [width, height] of [[1440, 900], [390, 660]] as const)
  test(`the Tab key brings every control into sight, with what it reads, at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.waitForSelector('.replay[data-ready] .play');
    const count = await page.locator('a, button, input, [tabindex="0"]').evaluateAll((all) => all.filter((one) => one.checkVisibility()).length);
    const seen: string[] = [];
    const wrong: string[] = [];
    for (;;) {
      await page.keyboard.press('Tab');
      const one = await page.evaluate(async (readings) => {
        for (let still = 0, y = -1; still < 8; still = scrollY === y ? still + 1 : 0, y = scrollY) await new Promise(requestAnimationFrame);
        const node = document.activeElement!;
        if (node === document.body) return null;
        const name = node.getAttribute('aria-label') ?? (node as HTMLInputElement).labels?.[0]?.textContent ?? node.textContent!;
        const whole = (element: Element) => {
          const { top, bottom, left, right } = element.getBoundingClientRect();
          const edge = element.matches('.pen') ? 18 : 1; // the pen can be taken from beside its mark
          return top > -edge && left > -edge && bottom < innerHeight + edge && right < innerWidth + edge;
        };
        const reading = Object.entries(readings).find(([control]) => node.matches(control))?.[1];
        const troubles = [];
        if (!whole(node)) troubles.push('is not whole in the window');
        if (reading && !whole(document.querySelector(reading)!)) troubles.push('hides what it reads');
        if (!node.matches(':focus-visible')) troubles.push('has no ring');
        return { name, troubles };
      }, readings);
      if (!one) break;
      seen.push(one.name);
      for (const trouble of one.troubles) wrong.push(`${one.name}: ${trouble}`);
    }
    expect(wrong).toEqual([]);
    expect(seen).toHaveLength(count - 1); // the two sides of the switch are one stop
  });

test.describe('with the colours of the visitor', () => {
  test.use({ contextOptions: { forcedColors: 'active', reducedMotion: 'reduce' }, colorScheme: 'dark' });
  test('the drawings and what is chosen can still be told from the ground', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.wall[data-ready]');
    const same = await page.evaluate(() => {
      const ground = getComputedStyle(document.body).backgroundColor === 'rgba(0, 0, 0, 0)' ? getComputedStyle(document.documentElement).backgroundColor : getComputedStyle(document.body).backgroundColor;
      const parts = { fill: ['.replay .pillar', '.crash .pillar', '.check .pillar', '.payroll .pillar'], stroke: ['.replay .price', '.crash .price', '.payroll .price', '.costs .stem'], color: ['.run h2', '.run pre', '.foot p', '.titleblock dt'], backgroundColor: ['.chip[aria-pressed="true"]', '.switch input:checked + span', '.falls i', '.wages .paid', '.key .saved', '.key .open', '.treasury .bar', '.pairs .rule'] } as const;
      const light = (color: string) => {
        const [r, g, b] = color.match(/[\d.]+/g)!.map(Number) as [number, number, number];
        const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
        return 0.2126 * x + 0.7152 * y + 0.0722 * z;
      };
      const dark = light(ground);
      return Object.entries(parts).flatMap(([property, selectors]) =>
        selectors.filter((selector) => {
          const one = light(getComputedStyle(document.querySelector(selector)!)[property as 'fill']);
          return (Math.max(one, dark) + 0.05) / (Math.min(one, dark) + 0.05) < 3;
        }),
      );
    });
    expect(same).toEqual([]);
  });
});

for (const [text, width, height] of [[200, 1440, 900], [150, 1280, 720], [150, 820, 1180], [125, 390, 844]] as const)
  test(`with text at ${text}% in the settings of the browser everything still has its place at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const client = await page.context().newCDPSession(page);
    await client.send('Page.setFontSizes', { fontSizes: { standard: (16 * text) / 100 } });
    await page.goto('/');
    await page.waitForSelector('.wall[data-ready]');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize) / 16)).toBeGreaterThan((text / 100) * 1.05);
    const wrong = [];
    // On a phone the texts of one check pass behind their drawing.
    for (const part of ['.top', '.replay', '.crash', '.check header', '.check .steps', '.check .view', '.wall', '.costs', '.payroll', '.run', '.foot']) wrong.push(...(await troubles(page, part)));
    expect(wrong).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
